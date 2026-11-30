import { test, expect, type Page } from "@playwright/test";

/**
 * NekoFolio Production Safari & iPadOS Compatibility Audit Suite (Playwright WebKit)
 *
 * Covers:
 * - Cold startup & entry chunk isolation (no PDF.js / Harper / 4.7MB NLP leak on first load)
 * - Immediate online Core Editor access before Tier 1 offline caching completes
 * - Cached startup & true 100% Offline Mode
 * - Slow network resilience (exceeding legacy 2.8s nav / 4.5s manifest timeouts)
 * - Interrupted downloads, resumable Smart Delta & SHA-256 integrity verification
 * - Storage failures (blocked Cache API, QuotaExceededError, hanging SW.ready, blocked IDB/LS)
 * - Version upgrades, stale HTML / missing JS chunk recovery & strict user-data preservation
 * - Capability matrix across iPadOS 15, 16, 17, and 18 (iPad 7th Gen max OS)
 * - Memory-aware Tier 3 pause protection on constrained WebKit/touch profiles
 */

const IS_REMOTE_WAN = Boolean(
  process.env.PW_BASE_URL &&
    !process.env.PW_BASE_URL.includes("127.0.0.1") &&
    !process.env.PW_BASE_URL.includes("localhost")
);
const STUDIO_MOUNT_TIMEOUT_MS = IS_REMOTE_WAN ? 60_000 : 20_000;

async function openCoreEditorFromPortal(page: Page) {
  const launchBtn = page.locator("button.wop-launch-btn").first();
  await expect(launchBtn).toBeVisible({ timeout: IS_REMOTE_WAN ? 30_000 : 15_000 });
  await expect(launchBtn).toBeEnabled({ timeout: 10_000 });
  await launchBtn.click();

  // Wait for StudioEntry to mount (Editor canvas, Start Dashboard, or Welcome Tutorial)
  await page.waitForSelector(
    '.ProseMirror, .tutorial-modal-card, button:has-text("Back to"), button:has-text("Blank Document")',
    { timeout: STUDIO_MOUNT_TIMEOUT_MS }
  );

  // Dismiss Welcome Tutorial modal if visible
  const tutorialCard = page.locator(".tutorial-modal-card").first();
  if (await tutorialCard.isVisible().catch(() => false)) {
    const closeBtn = tutorialCard.locator("button.icon-btn").first();
    if (await closeBtn.isVisible().catch(() => false)) {
      await closeBtn.click().catch(() => undefined);
    } else {
      await page.keyboard.press("Escape").catch(() => undefined);
    }
    await page.waitForTimeout(250);
  }

  // If Start Dashboard is showing, enter the active document (or Blank Document)
  const editor = page.locator(".ProseMirror").first();
  if (!(await editor.isVisible().catch(() => false))) {
    const backBtn = page.locator('main button:has-text("Back to"), button:has-text("Blank Document")').first();
    if (await backBtn.isVisible().catch(() => false)) {
      await backBtn.click();
    }
  }

  await expect(editor).toBeVisible({ timeout: 15_000 });
  return editor;
}

test.describe("NekoFolio Safari & iPad 7th Gen Production Audit", () => {
  test("1. Cold startup: HTML boot shield hides cleanly & entry chunks stay isolated", async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    const fetchedJs: string[] = [];

    page.on("pageerror", (e) => pageErrors.push(e.message));
    page.on("response", (res) => {
      const url = res.url();
      if (url.includes("/assets/") && (url.endsWith(".js") || url.endsWith(".mjs"))) {
        fetchedJs.push(url.split("/").pop() || url);
      }
    });

    // Pause manifest download briefly so we inspect ONLY the initial entry script graph
    await page.route("**/offline-manifest.json*", (route) =>
      setTimeout(() => route.continue(), 2000)
    );

    await page.goto("/", { waitUntil: "domcontentloaded" });

    // Portal renders & independent HTML boot shield transitions to hidden
    await expect(page.locator("button.wop-launch-btn").first()).toBeVisible();
    const bootHidden = await page.evaluate(() =>
      document.getElementById("nf-boot-shell")?.getAttribute("data-hidden")
    );
    expect(bootHidden).toBe("true");

    // Verify NONE of the heavy optional vendor chunks leaked into the initial entry page!
    for (const heavyPrefix of [
      "vendor-pdf-",
      "vendor-docx-",
      "vendor-grammar-",
      "vendor-academic-collab-",
      "vendor-myanmar-nlp-",
      "pdf.worker",
    ]) {
      expect(
        fetchedJs.some((f) => f.startsWith(heavyPrefix)),
        `Entry page must NOT statically load ${heavyPrefix} (loaded: ${fetchedJs.join(", ")})`
      ).toBe(false);
    }

    expect(pageErrors).toEqual([]);
  });

  test("2. Online user enters Core Editor immediately before Tier 1 download completes", async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (e) => pageErrors.push(e.message));

    // Heavily throttle fonts & offline dictionaries so Tier 1 stays incomplete during launch
    await page.route("**/fonts/**", (route) => setTimeout(() => route.continue(), 8000));
    await page.route("**/offline-data/**", (route) => setTimeout(() => route.continue(), 8000));

    await page.goto("/", { waitUntil: "domcontentloaded" });

    // Launch button MUST be enabled immediately while online!
    const editor = await openCoreEditorFromPortal(page);
    await editor.click();
    await page.keyboard.type(" iPad7-Online-OK မင်္ဂလာပါ");
    await expect(editor).toContainText("iPad7-Online-OK");
    expect(pageErrors).toEqual([]);
  });

  test("3. Slow network (>2.8s navigation & >4.5s manifest) still boots without SW timeout failure", async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (e) => pageErrors.push(e.message));

    // Exceed the legacy brittle 2800ms navigation & 4500ms manifest timeouts
    let delayedNav = false;
    await page.route("**/", async (route) => {
      if (!delayedNav && route.request().isNavigationRequest()) {
        delayedNav = true;
        await new Promise((r) => setTimeout(r, 3400));
      }
      await route.continue();
    });
    await page.route("**/offline-manifest.json*", async (route) => {
      await new Promise((r) => setTimeout(r, 5000));
      await route.continue();
    });

    await page.goto("/", { waitUntil: "domcontentloaded" });
    await expect(page.locator("button.wop-launch-btn").first()).toBeVisible({ timeout: 20_000 });
    await expect(page.locator("button.wop-launch-btn").first()).toBeEnabled();
    expect(pageErrors).toEqual([]);
  });

  test("4. Cached startup & 100% Offline Mode with Service Worker", async ({ page, context }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (e) => pageErrors.push(e.message));

    // Keep test fast by fulfilling large Tier 2/3 payloads? No — test real manifest with Tier 1 & SW cache!
    // Block Tier 3 AI shards only if needed? On iPad/WebKit constrained profile, Tier 3 pauses automatically,
    // and on Desktop Safari we let Tier 1 complete then go offline to verify offline Core Studio launch!
    await page.goto("/", { waitUntil: "load" });

    // Wait for Tier 1 Core Editor & Fonts to finish caching (must be a synchronous predicate for waitForFunction!)
    await page.waitForFunction(
      () => Boolean(localStorage.getItem("inkwell_web_offline_ready_v1")),
      undefined,
      { timeout: 35_000 }
    );

    // Verify Smart Delta Cache Storage holds index.html, index chunk, and StudioEntry chunk
    const cachedCorePaths = await page.evaluate(async () => {
      const c = await caches.open("nekofolio-smart-assets-v2");
      return (await c.keys()).map((r) => new URL(r.url).pathname);
    });
    expect(cachedCorePaths.some((p) => p.endsWith("/index.html") || p === "/")).toBe(true);
    expect(cachedCorePaths.some((p) => p.includes("/assets/StudioEntry-"))).toBe(true);
    expect(cachedCorePaths.some((p) => p.includes("/assets/index-"))).toBe(true);

    // Ensure SW controls the page before going offline
    await page.reload({ waitUntil: "load" });
    const hasController = await page.evaluate(() => Boolean(navigator.serviceWorker?.controller));
    expect(hasController).toBe(true);

    // Switch completely OFFLINE and reload!
    await context.setOffline(true);
    pageErrors.length = 0;
    await page.reload({ waitUntil: "domcontentloaded" });

    const editor = await openCoreEditorFromPortal(page);
    await editor.click();
    await page.keyboard.type(" Offline-Verified-Text");
    await expect(editor).toContainText("Offline-Verified-Text");
    expect(pageErrors).toEqual([]);
    await context.setOffline(false);
  });

  test("5. Interrupted download resumes & SHA-256 verification rejects tampered asset", async ({
    browser,
    baseURL,
  }, testInfo) => {
    // Isolate from active SW cache interception so Playwright deterministically tampers the font response
    const ctx = await browser.newContext({
      ...(testInfo.project.use.viewport ? { viewport: testInfo.project.use.viewport } : {}),
      userAgent: testInfo.project.use.userAgent,
      hasTouch: testInfo.project.use.hasTouch,
      serviceWorkers: "block",
    });
    const page = await ctx.newPage();

    // 5a: Corrupt a small Tier 1 asset (/offline-export/html-book.css) until we verify SHA-256 rejection!
    let shouldTamper = true;
    await page.route("**/offline-export/html-book.css*", async (route) => {
      if (shouldTamper) {
        await route.fulfill({
          status: 200,
          contentType: "text/css",
          body: "/* CORRUPTED-TAMPERED-ASSET-BYTES */",
        });
      } else {
        await route.continue();
      }
    });

    await page.goto(baseURL || "http://127.0.0.1:4173/", { waitUntil: "domcontentloaded" });
    // Wait until download error alert banner surfaces SHA-256 integrity mismatch
    const errBanner = page.locator('.wop-error-banner[role="alert"]').first();
    await expect(errBanner).toBeVisible({ timeout: 25_000 });
    await expect(errBanner).toContainText(/SHA-256 integrity mismatch/i);

    // Verify resumable index preserved other valid downloaded files (did NOT wipe progress to 0)
    const savedIndexCount = await page.evaluate(() => {
      try {
        const raw = localStorage.getItem("nekofolio_smart_asset_index_v2");
        return raw ? Object.keys(JSON.parse(raw)).length : 0;
      } catch {
        return 0;
      }
    });
    expect(savedIndexCount).toBeGreaterThan(0);

    // Online user is STILL not locked out even after a download error!
    await expect(page.locator("button.wop-launch-btn").first()).toBeEnabled();

    // Stop tampering and tap Resume -> authentic asset passes SHA-256 & commits to index!
    shouldTamper = false;
    const resumeBtn = errBanner.locator("button.wop-retry-btn").first();
    await resumeBtn.click();
    await page.waitForFunction(
      () => {
        const raw = localStorage.getItem("nekofolio_smart_asset_index_v2");
        if (!raw) return false;
        const idx = JSON.parse(raw);
        return Object.keys(idx).some((k) => k.includes("html-book.css"));
      },
      undefined,
      { timeout: 25_000 }
    );
    await ctx.close();
  });

  test("6a. Storage failures (Cache API disabled + hanging SW.ready): Core Editor still opens", async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (e) => pageErrors.push(e.message));

    await page.addInitScript(() => {
      Object.defineProperty(window, "caches", { value: undefined, configurable: true });
      if ("serviceWorker" in navigator) {
        const never = new Promise(() => {});
        Object.defineProperty(navigator.serviceWorker, "ready", {
          get: () => never,
          configurable: true,
        });
      }
    });

    await page.goto("/", { waitUntil: "domcontentloaded" });
    const editor = await openCoreEditorFromPortal(page);
    await editor.click();
    await page.keyboard.type(" NoCache-NoSW-Works");
    await expect(editor).toContainText("NoCache-NoSW-Works");
    expect(pageErrors).toEqual([]);
  });

  test("6b. Storage quota & localStorage/IndexedDB blocked: Core Editor still works without crash", async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (e) => pageErrors.push(e.message));

    await page.addInitScript(() => {
      // Simulate strict storage failure: QuotaExceeded on caches.open & localStorage.setItem, plus blocked IDB
      if (window.caches) {
        window.caches.open = () =>
          Promise.reject(new DOMException("Storage quota exceeded", "QuotaExceededError"));
      }
      Storage.prototype.setItem = function () {
        throw new DOMException("QuotaExceededError", "QuotaExceededError");
      };
      Object.defineProperty(window, "indexedDB", { value: undefined, configurable: true });
    });

    await page.goto("/", { waitUntil: "domcontentloaded" });
    const editor = await openCoreEditorFromPortal(page);
    await editor.click();
    await page.keyboard.type(" QuotaBlocked-MemoryFallback");
    await expect(editor).toContainText("QuotaBlocked-MemoryFallback");
    expect(pageErrors).toEqual([]);
  });

  test("7. Missing JS chunk (stale HTML upgrade): independent HTML Boot Shield recovers & NEVER deletes IndexedDB or preferences", async ({
    browser,
    baseURL,
  }, testInfo) => {
    // Use SW-blocked context so Playwright deterministically serves stale HTML referencing a deleted chunk URL
    const ctx = await browser.newContext({
      ...(testInfo.project.use.viewport ? { viewport: testInfo.project.use.viewport } : {}),
      userAgent: testInfo.project.use.userAgent,
      hasTouch: testInfo.project.use.hasTouch,
      serviceWorkers: "block",
    });
    const page = await ctx.newPage();
    const targetUrl = baseURL || "http://127.0.0.1:4173/";

    // Seed a real manuscript in IndexedDB (`InkwellStudioDB`) AND user preference in localStorage!
    await page.goto(targetUrl, { waitUntil: "domcontentloaded" });
    await expect(page.locator("button.wop-launch-btn").first()).toBeVisible();

    await page.evaluate(async () => {
      localStorage.setItem("inkwell_studio_settings_v1", JSON.stringify({ fontSize: 21, marker: "KEEP_ME" }));
      await new Promise<void>((resolve, reject) => {
        const req = indexedDB.open("InkwellStudioDB", 4);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains("documents")) {
            db.createObjectStore("documents", { keyPath: "id" });
          }
          if (!db.objectStoreNames.contains("projectMeta")) {
            db.createObjectStore("projectMeta", { keyPath: "id" });
          }
        };
        req.onsuccess = () => {
          const db = req.result;
          const tx = db.transaction(["documents", "projectMeta"], "readwrite");
          tx.objectStore("documents").put({
            id: "sacred-chapter-1",
            title: "Sacred User Manuscript",
            category: "chapter",
            order: 0,
            updatedAt: Date.now(),
            markdown: "# Sacred Novel\n\nNever delete this manuscript!",
          });
          tx.objectStore("projectMeta").put({
            id: "current",
            projectId: "book-1",
            title: "Sacred Novel",
            author: "Htet",
            language: "my-MM",
            docOrder: ["sacred-chapter-1"],
            updatedAt: Date.now(),
          });
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
        req.onerror = () => reject(req.error);
      });
    });

    // Simulate real stale-HTML version mismatch: HTML references a deleted old build chunk URL
    // (`/assets/index-STALE-OLD.js`) which returns 404, while auto-repair cooldown lets us inspect Recovery UI.
    let serveStaleHtml = true;
    await page.context().route("**/*", async (route) => {
      const req = route.request();
      const url = new URL(req.url());
      if (serveStaleHtml && req.isNavigationRequest()) {
        const resp = await route.fetch();
        const html = (await resp.text()).replace(
          /\/assets\/index-[^"']+\.js/g,
          "/assets/index-STALE-OLD.js"
        );
        await route.fulfill({
          status: 200,
          contentType: "text/html; charset=utf-8",
          body: html,
        });
        return;
      }
      if (url.pathname.includes("/assets/index-STALE-OLD.js")) {
        await route.fulfill({
          status: 404,
          contentType: "text/html",
          body: "<html><body>Not Found</body></html>",
        });
        return;
      }
      await route.continue();
    });

    await page.evaluate(() => {
      sessionStorage.setItem("__nf_auto_repair_ts__", String(Date.now()));
    });

    await page.reload({ waitUntil: "domcontentloaded" });

    // Independent HTML Boot Shield MUST show Recovery & Diagnostics UI (NOT a blank white screen!)
    const bootShell = page.locator("#nf-boot-shell");
    await expect(bootShell).toHaveAttribute("data-show-recovery", "true", { timeout: 10_000 });
    await expect(bootShell).toHaveAttribute("data-state", "error");
    await expect(page.locator("#nf-boot-diag-text")).toContainText("NekoFolio Startup Diagnostics");

    // Restore fresh HTML and click "Repair App Cache"
    serveStaleHtml = false;
    await page.locator("#nf-boot-repair").click();

    // App recovers cleanly!
    await expect(page.locator("button.wop-launch-btn").first()).toBeVisible({ timeout: 15_000 });

    // STRICT REQUIREMENT #16: Verify IndexedDB manuscript & localStorage preferences are 100% PRESERVED!
    const preserved = await page.evaluate(async () => {
      const prefRaw = localStorage.getItem("inkwell_studio_settings_v1");
      const docTitle = await new Promise<string | null>((resolve) => {
        const req = indexedDB.open("InkwellStudioDB");
        req.onsuccess = () => {
          const db = req.result;
          const tx = db.transaction(["documents"], "readonly");
          const getReq = tx.objectStore("documents").get("sacred-chapter-1");
          getReq.onsuccess = () => {
            const res = getReq.result as { title?: string } | undefined;
            db.close();
            resolve(res?.title ?? null);
          };
          getReq.onerror = () => {
            db.close();
            resolve(null);
          };
        };
        req.onerror = () => resolve(null);
      });
      return { prefRaw, docTitle };
    });

    expect(preserved.docTitle).toBe("Sacred User Manuscript");
    expect(preserved.prefRaw).toContain("KEEP_ME");
    await ctx.close();
  });

  for (const profile of [
    {
      name: "iPadOS 15.0–15.3 (No lookbehind, DecompressionStream, dialog.showModal, Promise.withResolvers, URL.parse, Map.getOrInsert)",
      noLookbehind: true,
      noDecompressionStream: true,
      noDialogShowModal: true,
      noWithResolvers: true,
      noUrlParse: true,
      noSafari26Apis: true,
    },
    {
      name: "iPadOS 16.0–16.3 (No lookbehind, DecompressionStream, Promise.withResolvers, URL.parse, Map.getOrInsert)",
      noLookbehind: true,
      noDecompressionStream: true,
      noDialogShowModal: false,
      noWithResolvers: true,
      noUrlParse: true,
      noSafari26Apis: true,
    },
    {
      name: "iPadOS 17.0–17.3 (No Promise.withResolvers, URL.parse, Map.getOrInsert, Math.sumPrecise)",
      noLookbehind: false,
      noDecompressionStream: false,
      noDialogShowModal: false,
      noWithResolvers: true,
      noUrlParse: true,
      noSafari26Apis: true,
    },
    {
      name: "iPadOS 18.x (iPad 7th Gen max OS: No Map.getOrInsert, Map.getOrInsertComputed, Math.sumPrecise, dialog.closedBy)",
      noLookbehind: false,
      noDecompressionStream: false,
      noDialogShowModal: false,
      noWithResolvers: false,
      noUrlParse: false,
      noSafari26Apis: true,
    },
  ]) {
    test(`8. Capability Matrix: ${profile.name}`, async ({ page }) => {
      const pageErrors: string[] = [];
      page.on("pageerror", (e) => pageErrors.push(e.message));

      await page.addInitScript((cfg) => {
        if (cfg.noLookbehind) {
          const OrigRegExp = window.RegExp;
          const PatchedRegExp = function (pattern: string | RegExp, flags?: string) {
            if (typeof pattern === "string" && /\(\?<[=!]/.test(pattern)) {
              throw new SyntaxError(
                "Invalid regular expression: invalid group specifier name (Safari < 16.4)"
              );
            }
            return new OrigRegExp(pattern, flags);
          } as unknown as RegExpConstructor;
          PatchedRegExp.prototype = OrigRegExp.prototype;
          Object.setPrototypeOf(PatchedRegExp, OrigRegExp);
          window.RegExp = PatchedRegExp;
        }
        if (cfg.noDecompressionStream) {
          // @ts-expect-error simulating Safari < 16.4
          delete window.DecompressionStream;
        }
        if (cfg.noDialogShowModal && typeof HTMLDialogElement !== "undefined") {
          // @ts-expect-error simulating Safari 15.0-15.3
          delete HTMLDialogElement.prototype.showModal;
          // @ts-expect-error simulating Safari 15.0-15.3
          delete HTMLDialogElement.prototype.close;
        }
        if (cfg.noWithResolvers) {
          // @ts-expect-error simulating Safari < 17.4
          delete Promise.withResolvers;
        }
        if (cfg.noUrlParse) {
          // @ts-expect-error simulating Safari < 18.0
          delete URL.parse;
        }
        if (cfg.noSafari26Apis) {
          // @ts-expect-error simulating iPadOS <= 18 (lacks Safari 26+ APIs)
          delete Map.prototype.getOrInsert;
          // @ts-expect-error simulating iPadOS <= 18
          delete Map.prototype.getOrInsertComputed;
          // @ts-expect-error simulating iPadOS <= 18
          delete Math.sumPrecise;
          if (typeof HTMLDialogElement !== "undefined" && "closedBy" in HTMLDialogElement.prototype) {
            try {
              // @ts-expect-error simulating Safari without closedBy
              delete HTMLDialogElement.prototype.closedBy;
            } catch {
              // ignore non-configurable
            }
          }
        }
      }, profile);

      // Keep heavy network fast so test runs cleanly
      await page.route("**/offline-ai/**", (route) => route.abort());
      await page.route("**/offline-ocr/**", (route) => route.abort());

      await page.goto("/", { waitUntil: "domcontentloaded" });
      const editor = await openCoreEditorFromPortal(page);
      await editor.click();
      await page.keyboard.type(" SafariCompatOK မြန်မာ");
      await expect(editor).toContainText("SafariCompatOK");

      // Open Settings modal to verify <dialog> fallback works cleanly even without showModal/closedBy!
      const settingsBtn = page.locator('button[title*="Settings"], button:has-text("Settings")').first();
      if (await settingsBtn.isVisible().catch(() => false)) {
        await settingsBtn.click();
        await expect(page.locator("dialog.nf-settings-dialog").first()).toBeVisible({
          timeout: 8000,
        });
      }

      expect(pageErrors).toEqual([]);
    });
  }

  test("9. Memory-aware sync pauses Tier 3 (~156 MB OCR/AI) automatically on constrained WebKit touch profile", async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== "webkit-ipad-gen7",
      "Memory-constrained iPad touch profile check runs on webkit-ipad-gen7"
    );

    const requestedTier3Urls: string[] = [];
    await page.route("**/offline-ai/**", (route) => {
      requestedTier3Urls.push(route.request().url());
      return route.abort();
    });
    await page.route("**/offline-ocr/**", (route) => {
      requestedTier3Urls.push(route.request().url());
      return route.abort();
    });

    await page.goto("/", { waitUntil: "domcontentloaded" });

    // Wait for offline sync progress event showing either pausedReason="memory-quota" or Tier 1+2 ready
    await page.waitForFunction(
      () => {
        const banner = document.querySelector(".wop-error-banner");
        return Boolean(
          banner && /Memory & Storage Safety|Heavy OCR & Local AI paused/i.test(banner.textContent || "")
        );
      },
      undefined,
      { timeout: 35_000 }
    );

    // Zero automatic 156 MB Tier 3 downloads should have fired without user opt-in!
    expect(requestedTier3Urls).toEqual([]);
  });

  test("10. Multi-size Tablet layouts (Mini 744px / iPad 7 1080px Landscape / Pro 1366px), non-overlapping Ribbon & Built-in Touch Editing Menu", async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== "webkit-ipad-gen7",
      "Tablet layout & built-in touch editing menu audit runs on webkit-ipad-gen7"
    );

    const pageErrors: string[] = [];
    page.on("pageerror", (e) => pageErrors.push(e.message));

    // Prevent background 185-file offline manifest sync during this pure UI/layout test
    // (Use fulfill 404 rather than abort to keep WebKit NetworkProcess teardown instant)
    await page.route("**/offline-manifest.json*", (route) =>
      route.fulfill({ status: 404, contentType: "application/json", body: "{}" })
    );
    await page.route("**/sw.js*", (route) =>
      route.fulfill({ status: 404, contentType: "application/javascript", body: "" })
    );

    // Start in iPad 7th Gen Landscape (1080x810) — exact orientation from real user report!
    await page.setViewportSize({ width: 1080, height: 810 });
    await page.goto("/", { waitUntil: "domcontentloaded" });
    const editor = await openCoreEditorFromPortal(page);

    // 1. Verify iPad 7 Landscape (1080x810) profile & non-overlapping ribbon scroll buttons
    const landscapeCheck = await page.evaluate(() => {
      const html = document.documentElement;
      const bodyScrollBtn = document.querySelector<HTMLElement>(".ribbon-body-scroll-btn");
      const tabScrollBtn = document.querySelector<HTMLElement>(".ribbon-scroll-btn");
      const ribbonBody = document.querySelector<HTMLElement>(".word-ribbon-body");
      const cleanIcon = document.querySelector<SVGElement>(".top-clean-ui-btn svg.top-clean-ico");

      const bodyBtnPos = bodyScrollBtn ? getComputedStyle(bodyScrollBtn).position : "none";
      const bodyBtnSvg = bodyScrollBtn?.querySelector("svg")?.getBoundingClientRect();
      const tabBtnSvg = tabScrollBtn?.querySelector("svg")?.getBoundingClientRect();

      let overlapsRibbonBody = false;
      if (bodyScrollBtn && ribbonBody) {
        const bRect = bodyScrollBtn.getBoundingClientRect();
        const rRect = ribbonBody.getBoundingClientRect();
        // Because it is a flex sibling, right button left edge must be >= ribbonBody right edge (-2px tolerance)
        if (bodyScrollBtn.classList.contains("right") && bRect.left < rRect.right - 2) {
          overlapsRibbonBody = true;
        }
      }

      return {
        screen: html.dataset.screen,
        tabletTier: html.dataset.tabletTier,
        orientation: html.dataset.orientation,
        bodyBtnPos,
        overlapsRibbonBody,
        bodyBtnSvgW: bodyBtnSvg?.width ?? null,
        tabBtnSvgW: tabBtnSvg?.width ?? null,
        hasCleanSvg: Boolean(cleanIcon && cleanIcon.getBoundingClientRect().width >= 12),
      };
    });

    expect(landscapeCheck.screen).toBe("tablet");
    expect(landscapeCheck.tabletTier).toBe("standard");
    expect(landscapeCheck.orientation).toBe("landscape");
    expect(landscapeCheck.bodyBtnPos).not.toBe("absolute");
    expect(landscapeCheck.overlapsRibbonBody).toBe(false);
    if (landscapeCheck.bodyBtnSvgW !== null) {
      expect(landscapeCheck.bodyBtnSvgW).toBeGreaterThanOrEqual(13);
    }
    if (landscapeCheck.tabBtnSvgW !== null) {
      expect(landscapeCheck.tabBtnSvgW).toBeGreaterThanOrEqual(13);
    }
    expect(landscapeCheck.hasCleanSvg).toBe(true);

    // 2. Verify Built-in Selection Editing Menu on Touch (replaces/avoids collision with iOS system callout!)
    await editor.click();
    await page.keyboard.type("NekoFolio Tablet Selection Test");
    await page.keyboard.press("Meta+a");
    await page.waitForTimeout(250);

    // On touch/tablet, floating .mini-toolbar above text must stay hidden (zero collision with iOS system callout)
    // and bottom .tablet-quick-bar must upgrade into .selection-mode with Cut / Copy / Paste / Define / More!
    await expect(page.locator(".mini-toolbar")).toHaveCount(0);
    const quickBar = page.locator(".tablet-quick-bar.selection-mode");
    await expect(quickBar).toBeVisible();
    await expect(quickBar.locator('button:has-text("Cut")')).toBeVisible();
    await expect(quickBar.locator('button:has-text("Copy")')).toBeVisible();
    await expect(quickBar.locator('button:has-text("Define")')).toBeVisible();

    // Tap built-in "⋯ More" button -> opens upgraded NekoFolio Built-in Context Menu centered in viewport
    await quickBar.locator("button.tqb-more-btn").click();
    const ctxMenu = page.locator(".ctx-menu.ctx-menu-touch");
    await expect(ctxMenu).toBeVisible();
    await expect(ctxMenu.locator('button:has-text("Select All")')).toBeVisible();
    await expect(ctxMenu.locator('button:has-text("Clear Formatting")')).toBeVisible();

    const menuBox = await ctxMenu.boundingBox();
    expect(menuBox).not.toBeNull();
    if (menuBox) {
      expect(menuBox.x).toBeGreaterThanOrEqual(8);
      expect(menuBox.y).toBeGreaterThanOrEqual(8);
      expect(menuBox.x + menuBox.width).toBeLessThanOrEqual(1080);
      expect(menuBox.y + menuBox.height).toBeLessThanOrEqual(810);
    }

    // Dismiss cleanly via backdrop / close button
    await ctxMenu.locator("button.ctx-menu-close").click();
    await expect(ctxMenu).toBeHidden();

    // 3. Test iPad Mini Portrait (744x1133) -> tabletTier="mini", orientation="portrait", paper fits inside viewport!
    await page.setViewportSize({ width: 744, height: 1133 });
    await page.waitForTimeout(250);
    const miniCheck = await page.evaluate(() => {
      const html = document.documentElement;
      const paper = document.querySelector<HTMLElement>(".paper-sheet, .paper-page-sheet");
      return {
        tabletTier: html.dataset.tabletTier,
        orientation: html.dataset.orientation,
        paperWidth: paper ? paper.getBoundingClientRect().width : 0,
      };
    });
    expect(miniCheck.tabletTier).toBe("mini");
    expect(miniCheck.orientation).toBe("portrait");
    expect(miniCheck.paperWidth).toBeLessThanOrEqual(744);

    // 4. Test iPad Pro 13" Landscape (1366x1024) -> tabletTier="pro", orientation="landscape"
    await page.setViewportSize({ width: 1366, height: 1024 });
    await page.waitForTimeout(250);
    const proCheck = await page.evaluate(() => ({
      tabletTier: document.documentElement.dataset.tabletTier,
      orientation: document.documentElement.dataset.orientation,
    }));
    expect(proCheck.tabletTier).toBe("pro");
    expect(proCheck.orientation).toBe("landscape");

    expect(pageErrors).toEqual([]);
    await page.unrouteAll({ behavior: "ignoreErrors" });
    await page.goto("about:blank");
  });

  test("11. Supercharged Find & Replace Studio, Rich Web Status Bar, Calm Zen Mode, Full Display Exit Pill & Device-Aware Guide", async ({
    page,
  }, testInfo) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (e) => pageErrors.push(e.message));

    // Return instant 404 for heavy manifest/SW during this focused UI & interaction test
    await page.route("**/offline-manifest.json*", (route) =>
      route.fulfill({ status: 404, contentType: "application/json", body: "{}" })
    );
    await page.route("**/sw.js*", (route) =>
      route.fulfill({ status: 404, contentType: "application/javascript", body: "" })
    );

    const isIpad = testInfo.project.name === "webkit-ipad-gen7";
    const shotDir = process.env.CAPTURE_AUDIT_SHOTS_DIR || "";
    const tag = isIpad ? "ipad" : "desktop";

    if (isIpad) {
      await page.setViewportSize({ width: 1080, height: 810 });
    } else {
      await page.setViewportSize({ width: 1366, height: 840 });
    }

    await page.goto("/", { waitUntil: "domcontentloaded" });
    const editor = await openCoreEditorFromPortal(page);

    // Seed bilingual English + Myanmar text with repeated words
    await editor.click();
    await page.keyboard.press("Meta+a");
    await page.keyboard.type(
      "NekoFolio studio writing. Studio craft helps Myanmar မြန်မာ authors write clean studio drafts."
    );
    await page.waitForTimeout(200);

    // 1. Verify Rich Single-Row Web Status Bar (matches macOS screenshot tools on Web!)
    const statusBar = page.locator(".word-statusbar");
    await expect(statusBar).toBeVisible();
    const statusBox = await statusBar.boundingBox();
    expect(statusBox).not.toBeNull();
    if (statusBox) {
      // Must remain ONE crisp single-row bar (never wrapping onto 2 rows under Floating Dock!)
      expect(statusBox.height).toBeLessThanOrEqual(42);
    }
    await expect(statusBar.locator(".ws-page-pill")).toBeVisible();
    await expect(statusBar.locator(".ws-lint-pill")).toBeVisible();
    await expect(statusBar.locator(".cute-buddy-pill")).toBeVisible();
    await expect(statusBar.locator(".ws-save-pill")).toBeVisible();
    await expect(statusBar.locator(".ws-fullscreen-btn")).toBeVisible();
    await expect(statusBar.locator(".ws-guide-btn")).toBeVisible();

    // 2. Supercharged Find & Replace Studio (live inline highlights + Regex + Atomic Replace All + Undo)
    await page.keyboard.press("Meta+f");
    const findStudio = page.locator(".nf-find-studio");
    await expect(findStudio).toBeVisible({ timeout: 5000 });

    const findInput = findStudio.locator('input[aria-label="Find query"]');
    await findInput.fill("studio");
    await page.waitForTimeout(200);

    // Inline ProseMirror match highlights rendered live in the document!
    const matchCount = await page.locator(".pm-find-match").count();
    expect(matchCount).toBeGreaterThanOrEqual(3);
    await expect(page.locator(".pm-find-match-active")).toHaveCount(1);
    await expect(findStudio.locator(".nf-fs-count")).toContainText("1 / 3");

    // Expand Replace row & open Match List preview
    await findStudio.locator('button[aria-label="Toggle Replace row"]').click();
    await findStudio.locator('button[aria-label="Toggle match list"]').click();
    await expect(findStudio.locator(".nf-fs-results")).toBeVisible();
    await expect(findStudio.locator(".nf-fs-res-item")).toHaveCount(3);

    if (shotDir) {
      await page.screenshot({ path: `${shotDir}/01-find-studio-${tag}.png` });
    }

    // Preserve Case + Replace All in ONE atomic undoable ProseMirror transaction
    await findStudio.locator('button:has-text("AB→ab")').click();
    await findStudio.locator('input[aria-label="Replace with"]').fill("atelier");
    await findStudio.locator('button:has-text("All (3)")').click();
    await page.waitForTimeout(200);

    await expect(editor).toContainText("NekoFolio atelier writing. Atelier craft helps");
    await expect(editor).toContainText("clean atelier drafts.");

    // Single-step Undo restores all 3 occurrences cleanly!
    await findStudio.locator('button[aria-label="Undo replace"]').click();
    await page.waitForTimeout(200);
    await expect(editor).toContainText("NekoFolio studio writing. Studio craft helps");

    // Close Find Studio cleanly
    await findStudio.locator('button[aria-label="Close Find and Replace"]').click();
    await expect(findStudio).toBeHidden();

    // 3. Calm, Uncluttered Zen Mode (verifies ribbon, ruler, statusbar, tabs ALL hide cleanly!)
    await statusBar.locator('button[aria-label="Toggle Zen Mode"]').click();
    await page.waitForTimeout(250);

    const zenState = await page.evaluate(() => {
      const hidden = (sel: string) => {
        const el = document.querySelector<HTMLElement>(sel);
        return !el || getComputedStyle(el).display === "none";
      };
      return {
        zenAttr: document.documentElement.dataset.zenMode,
        zenWidth: document.documentElement.dataset.zenWidth,
        ribbonHidden: hidden(".ribbon-wrap"),
        rulerHidden: hidden(".page-ruler"),
        statusHidden: hidden(".word-statusbar"),
        tabsHidden: hidden(".doc-tabs-bar"),
        topbarHidden: hidden(".topbar"),
      };
    });

    expect(zenState.zenAttr).toBe("on");
    expect(zenState.zenWidth).toBe("book");
    expect(zenState.ribbonHidden).toBe(true);
    expect(zenState.rulerHidden).toBe(true);
    expect(zenState.statusHidden).toBe(true);
    expect(zenState.tabsHidden).toBe(true);
    expect(zenState.topbarHidden).toBe(true);

    const zenHud = page.locator(".nf-zen-hud");
    await expect(zenHud).toBeVisible();
    await zenHud.locator('button:has-text("Narrow")').click();
    await expect.poll(() => page.evaluate(() => document.documentElement.dataset.zenWidth)).toBe("narrow");
    await zenHud.locator('button[aria-label="Book Sepia"]').click();
    await expect.poll(() => page.evaluate(() => document.documentElement.dataset.zenTone)).toBe("sepia");

    if (shotDir) {
      await page.screenshot({ path: `${shotDir}/02-zen-mode-${tag}.png` });
    }

    // Exit Zen Mode
    await zenHud.locator(".nf-zen-exit-btn").click();
    await expect(zenHud).toBeHidden();
    await expect(statusBar).toBeVisible();

    // 4. True Full Display + Gorgeous Floating Exit Pill
    await statusBar.locator(".ws-fullscreen-btn").click();
    await page.waitForTimeout(250);

    await expect
      .poll(() => page.evaluate(() => document.documentElement.dataset.fullDisplay))
      .toBe("on");
    const exitPill = page.locator(".nf-fulldisplay-exit-pill");
    await expect(exitPill).toBeVisible();
    await expect(exitPill).toContainText("Exit Full Display");

    if (shotDir) {
      await page.screenshot({ path: `${shotDir}/03-full-display-${tag}.png` });
    }

    await exitPill.locator(".nf-fd-exit-btn").click();
    await expect(exitPill).toBeHidden();
    await expect
      .poll(() => page.evaluate(() => document.documentElement.dataset.fullDisplay))
      .toBe("off");

    // 5. Device-Aware User Guide Modal (detects iPad vs Mac Web + bilingual switcher + preview tabs)
    await statusBar.locator(".ws-guide-btn").click();
    const guideDialog = page.locator("dialog.nf-device-guide-dialog");
    await expect(guideDialog).toBeVisible({ timeout: 8000 });
    await expect(guideDialog.locator(".nf-dg-detect-banner")).toContainText(
      isIpad ? /Apple iPad/i : /Mac/i
    );

    if (shotDir) {
      await page.screenshot({ path: `${shotDir}/04-device-guide-${tag}.png` });
    }

    // Switch preview tab to Windows and language to Myanmar, then back
    await guideDialog.locator('button[role="tab"]:has-text("Windows")').click();
    await expect(guideDialog).toContainText(/Windows/i);
    await guideDialog.locator('.nf-dg-lang-seg button:has-text("မြန်မာ")').click();
    await expect(guideDialog).toContainText("လမ်းညွှန်");
    await guideDialog.locator("button.nf-dg-close-btn").click();
    await expect(guideDialog).toBeHidden();

    expect(pageErrors).toEqual([]);
    await page.unrouteAll({ behavior: "ignoreErrors" });
    await page.goto("about:blank");
  });
});
