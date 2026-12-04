// Browser smoke test against a built /nekofolio/ deployment.
import { chromium } from "@playwright/test";
const target = process.env.PAGES_SMOKE_URL || "http://127.0.0.1:4173/nekofolio/";
const base = new URL(target);
const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage({ serviceWorkers: "block" });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("response", response => {
    const url = new URL(response.url());
    if (url.origin === base.origin && /\.(?:js|mjs|css)$/.test(url.pathname) &&
        (response.status() >= 400 || !url.pathname.startsWith(base.pathname))) {
      errors.push("Bad asset " + response.status() + " " + url.href);
    }
  });
  const manifestResponse = await page.request.get(new URL("offline-manifest.json", base).href);
  if (!manifestResponse.ok()) throw new Error("Offline manifest: " + manifestResponse.status());
  const manifest = await manifestResponse.json();
  if (manifest.basePath !== base.pathname || !Array.isArray(manifest.assets) ||
      !manifest.assets.length || manifest.assets.some(a => !a.url.startsWith(base.pathname))) {
    throw new Error("Offline manifest does not match Pages base path");
  }
  const response = await page.goto(target, { waitUntil: "domcontentloaded", timeout: 60000 });
  if (!response?.ok()) throw new Error("Pages HTTP response: " + response?.status());
  const launch = page.locator("button.wop-launch-btn").first();
  await launch.waitFor({ state: "visible", timeout: 45000 });
  await launch.click({ timeout: 30000 });
  await page.locator('.ProseMirror:visible, .tutorial-modal-card:visible, button:has-text("Back to"):visible, button:has-text("Blank Document"):visible').first().waitFor({ state: "visible", timeout: 60000 });
  const hubUrl = new URL("hub/", base).href;
  const hubRes = await page.goto(hubUrl, { waitUntil: "domcontentloaded", timeout: 45000 });
  if (!hubRes?.ok()) throw new Error("Hub HTTP response: " + hubRes?.status());
  await page.locator(".channel-card").first().waitFor({ state: "visible", timeout: 25000 });
  await page.locator(".app-card").first().waitFor({ state: "visible", timeout: 25000 });
  const connectUrl = new URL("connect/", base).href;
  const connectRes = await page.goto(connectUrl, { waitUntil: "domcontentloaded", timeout: 45000 });
  if (!connectRes?.ok()) throw new Error("Neko Connect HTTP response: " + connectRes?.status());
  await page.locator("#myRoomQrBox svg").waitFor({ state: "visible", timeout: 25000 });
  if (errors.length) throw new Error(errors.join("\n"));
  console.log("Pages portal, Studio, Neko Hub & Neko Connect passed:", target, manifest.version);
} finally {
  await browser.close();
}
