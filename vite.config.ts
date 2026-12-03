import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const host = process.env.TAURI_DEV_HOST;
const rawBase = (process.env.VITE_BASE_PATH || "/").trim() || "/";
const normalizedBase = rawBase === "/" ? "/" : `/${rawBase.replace(/^\/+|\/+$/g, "")}/`;

type OfflineManifestGroup = "core" | "nlp" | "dictionary" | "fonts" | "neko" | "ocr" | "ai";

function classifyOfflineAsset(relUrl: string): {
  group: OfflineManifestGroup;
  label: string;
} {
  const lower = relUrl.toLowerCase();
  const base = path.basename(relUrl);
  if (lower.startsWith("offline-ai/")) {
    return {
      group: "ai",
      label: lower.includes("smollm2")
        ? `Offline Neural AI Model (${base})`
        : `Offline llama.cpp WASM (${base})`,
    };
  }
  if (lower.startsWith("offline-ocr/")) {
    return {
      group: "ocr",
      label: lower.endsWith(".traineddata")
        ? `Offline OCR Language (${base})`
        : `Offline OCR WASM (${base})`,
    };
  }
  if (lower.startsWith("offline-data/")) {
    return {
      group: "dictionary",
      label: `Offline Dictionary (${base})`,
    };
  }
  if (lower.startsWith("offline-export/")) {
    return {
      group: "core",
      label: `Publishing Style (${base})`,
    };
  }
  if (
    lower.startsWith("sounds/neko/") ||
    lower.startsWith("icons/") ||
    lower.startsWith("screenshots/")
  ) {
    return {
      group: "neko",
      label: lower.includes("sounds/")
        ? `Neko Voice (${base})`
        : lower.includes("screenshots/")
        ? `Studio Preview (${base})`
        : `App Icon (${base})`,
    };
  }
  if (
    lower.startsWith("fonts/") ||
    lower.endsWith(".ttf") ||
    lower.endsWith(".woff2") ||
    lower.endsWith(".woff")
  ) {
    return {
      group: "fonts",
      label: `Font (${base})`,
    };
  }
  if (
    lower.endsWith(".wasm") ||
    lower.includes("myanmar-nlp") ||
    lower.includes("harper") ||
    lower.includes("vendor-grammar") ||
    lower.includes("proofing.worker") ||
    lower.includes("vendor-pdf") ||
    lower.includes("pdf.worker") ||
    lower.includes("vendor-docx") ||
    lower.includes("vendor-academic-collab") ||
    lower.includes("paraphras")
  ) {
    return {
      group: "nlp",
      label: lower.endsWith(".wasm")
        ? "Harper Grammar WASM Engine"
        : lower.includes("pdf")
        ? `PDF Reader Engine (${base})`
        : lower.includes("docx")
        ? `DOCX & Export Engine (${base})`
        : lower.includes("academic-collab")
        ? `Citations, Math & Collab (${base})`
        : `Myanmar NLP & Proofing (${base})`,
    };
  }
  return {
    group: "core",
    label: base === "index.html" ? "NekoFolio Core Shell" : `Studio Engine (${base})`,
  };
}

function offlineManifestPlugin(baseUrl: string, isLite: boolean): Plugin {
  return {
    name: "nekofolio-offline-manifest",
    apply: "build",
    closeBundle() {
      const distDir = path.resolve(process.cwd(), isLite ? "dist-lite" : "dist");
      if (!fs.existsSync(distDir)) return;

      // Desktop Tauri bundles already ship native llama-cli + SmolLM2-360M in src-tauri/resources/models,
      // so skip embedding the 128 MB browser WASM LLM shards into the native Rust binary.
      if (process.env.TAURI_ENV_PLATFORM || isLite) {
        fs.rmSync(path.join(distDir, "offline-ai"), { recursive: true, force: true });
      }

      // Neko Desktop Lite strips heavy AI (128 MB), OCR (28 MB), Dictionaries (37.5 MB) & screenshots
      // so the core installer stays ultra-light (~15-22 MB), while keeping all 6 apps, 17 fonts & 536 KB keyboard models!
      if (isLite) {
        fs.rmSync(path.join(distDir, "offline-ocr"), { recursive: true, force: true });
        fs.rmSync(path.join(distDir, "screenshots"), { recursive: true, force: true });
        fs.rmSync(path.join(distDir, "hub"), { recursive: true, force: true });
        fs.rmSync(path.join(distDir, "sw.js"), { force: true });
        const offlineDataDir = path.join(distDir, "offline-data");
        if (fs.existsSync(offlineDataDir)) {
          for (const fname of fs.readdirSync(offlineDataDir)) {
            if (fname.endsWith(".tsv.gz")) {
              fs.rmSync(path.join(offlineDataDir, fname), { force: true });
            }
          }
        }
        // Update page title for Neko Desktop Lite
        const idxPath = path.join(distDir, "index.html");
        if (fs.existsSync(idxPath)) {
          const raw = fs.readFileSync(idxPath, "utf-8");
          fs.writeFileSync(
            idxPath,
            raw.replace(/<title>[^<]*<\/title>/, "<title>Neko Desktop Lite — Writing & Office Ecosystem</title>"),
            "utf-8"
          );
        }
      }

      // Rewrite manifest.webmanifest to align id/start_url/scope/icons with deployment base path
      const webManifestPath = path.join(distDir, "manifest.webmanifest");
      if (fs.existsSync(webManifestPath)) {
        try {
          const wm = JSON.parse(fs.readFileSync(webManifestPath, "utf-8"));
          wm.id = baseUrl;
          wm.start_url = baseUrl;
          wm.scope = baseUrl;
          if (Array.isArray(wm.icons)) {
            wm.icons = wm.icons.map((ic: { src?: string }) => ({
              ...ic,
              src:
                typeof ic.src === "string"
                  ? `${baseUrl}${ic.src.replace(/^\/+/, "")}`
                  : ic.src,
            }));
          }
          fs.writeFileSync(webManifestPath, JSON.stringify(wm, null, 2) + "\n", "utf-8");
        } catch {
          // ignore
        }
      }

      // When deployed under a subpath (e.g. GitHub Pages /nekofolio/), rewrite CSS /fonts/
      // URLs and emit .nojekyll + 404.html SPA fallback
      if (baseUrl !== "/") {
        const assetsDir = path.join(distDir, "assets");
        if (fs.existsSync(assetsDir)) {
          for (const fname of fs.readdirSync(assetsDir)) {
            if (fname.endsWith(".css")) {
              const cssPath = path.join(assetsDir, fname);
              const rawCss = fs.readFileSync(cssPath, "utf-8");
              const patched = rawCss
                .replace(/url\("\/fonts\//g, `url("${baseUrl}fonts/`)
                .replace(/url\(\/fonts\//g, `url(${baseUrl}fonts/`);
              if (patched !== rawCss) {
                fs.writeFileSync(cssPath, patched, "utf-8");
              }
            }
          }
        }
        fs.writeFileSync(path.join(distDir, ".nojekyll"), "", "utf-8");
        const indexHtml = path.join(distDir, "index.html");
        if (fs.existsSync(indexHtml)) {
          fs.copyFileSync(indexHtml, path.join(distDir, "404.html"));
        }
      }

      const assets: {
        url: string;
        bytes: number;
        hash: string;
        tier: 1 | 2 | 3;
        group: OfflineManifestGroup;
        label: string;
      }[] = [];

      const hash = crypto.createHash("sha256");

      const CORE_TIER1_FONTS = new Set([
        "Pyidaungsu-Regular.ttf",
        "Pyidaungsu-Bold.ttf",
        "Pyidaungsu-Book-Regular.ttf",
        "Pyidaungsu-Book-Bold.ttf",
        "Pyidaungsu-Numbers.ttf",
        "Padauk-Regular.ttf",
        "Padauk-Bold.ttf",
        "NotoSansMyanmar.ttf",
        "NotoSerifMyanmar-Regular.ttf",
        "NotoSerifMyanmar-Bold.ttf",
        "Myanmar3.ttf",
        "EBGaramond-Variable.ttf",
        "EBGaramond-Italic-Variable.ttf",
        "Lora-Variable.ttf",
        "Lora-Italic-Variable.ttf",
        "Inter-Variable.ttf",
        "JetBrainsMono-Variable.ttf",
      ]);

      const tierForGroup = (g: OfflineManifestGroup, relClean?: string): 1 | 2 | 3 => {
        if (g === "core") return 1;
        if (g === "fonts") {
          const baseName = relClean ? path.basename(relClean) : "";
          return CORE_TIER1_FONTS.has(baseName) || baseName.startsWith("KaTeX_") ? 1 : 2;
        }
        if (g === "neko" || g === "dictionary" || g === "nlp") return 2;
        return 3;
      };

      const walk = (dir: string) => {
        const entries = fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) =>
          a.name.localeCompare(b.name)
        );
        for (const ent of entries) {
          if (
            ent.name === ".DS_Store" ||
            ent.name === ".nojekyll" ||
            ent.name === "404.html" ||
            ent.name === "hub" ||
            ent.name === "sw.js" ||
            ent.name === "offline-manifest.json" ||
            ent.name === "_headers" ||
            ent.name === "_redirects"
          ) {
            continue;
          }
          const full = path.join(dir, ent.name);
          if (ent.isDirectory()) {
            walk(full);
          } else if (ent.isFile()) {
            const relClean = path.relative(distDir, full).split(path.sep).join("/");
            const url = `${baseUrl}${relClean}`;
            const stat = fs.statSync(full);
            const meta = classifyOfflineAsset(relClean);
            const fileHash = crypto
              .createHash("sha256")
              .update(fs.readFileSync(full))
              .digest("hex")
              .slice(0, 12);
            assets.push({
              url,
              bytes: stat.size,
              hash: fileHash,
              tier: tierForGroup(meta.group, relClean),
              group: meta.group,
              label: meta.label,
            });
            hash.update(`${url}:${stat.size}:${fileHash}\n`);
          }
        }
      };

      walk(distDir);

      // Guarantee Tier 1 Static Import Closure:
      // Every JS/CSS chunk statically imported by `index-*.js` or `StudioEntry-*.js` (transitively)
      // MUST be Tier 1 so offline launch NEVER hits a 503 missing-chunk error after Tier 1 completes!
      const assetsDirPath = path.join(distDir, "assets");
      if (fs.existsSync(assetsDirPath)) {
        const assetFiles = fs.readdirSync(assetsDirPath);
        const queue: string[] = assetFiles.filter(
          (f) => /^(?:index|StudioEntry)-.+\.(?:js|css)$/i.test(f)
        );
        const requiredCoreFiles = new Set<string>(queue);
        while (queue.length > 0) {
          const cur = queue.shift()!;
          if (!cur.endsWith(".js") && !cur.endsWith(".mjs")) continue;
          const fullPath = path.join(assetsDirPath, cur);
          if (!fs.existsSync(fullPath)) continue;
          const code = fs.readFileSync(fullPath, "utf-8");
          for (const m of code.matchAll(
            /import[^;]*?from\s*["']\.\/([^"']+)["']|import\s*["']\.\/([^"']+)["']/g
          )) {
            const dep = m[1] || m[2];
            if (dep && !requiredCoreFiles.has(dep)) {
              requiredCoreFiles.add(dep);
              queue.push(dep);
            }
          }
        }
        for (const a of assets) {
          const fname = path.basename(a.url);
          if (a.url.includes("/assets/") && requiredCoreFiles.has(fname) && a.tier !== 1) {
            a.tier = 1;
            a.group = "core";
          }
        }
      }

      const totalBytes = assets.reduce((sum, a) => sum + a.bytes, 0);
      const versionHash = hash.digest("hex").slice(0, 8);
      const versionStr = `0.3.1-${versionHash}`;

      // Stamp the exact build version into dist/index.html (and 404.html) so stale cached clients
      // can detect newer live builds reliably and apply tiny delta updates cleanly.
      const indexHtmlPath = path.join(distDir, "index.html");
      if (fs.existsSync(indexHtmlPath)) {
        const rawHtml = fs.readFileSync(indexHtmlPath, "utf-8");
        const metaTag = `<meta name="nekofolio-version" content="${versionStr}" />`;
        const stamped = rawHtml.includes('name="nekofolio-version"')
          ? rawHtml.replace(/<meta name="nekofolio-version"[^>]*>/, metaTag)
          : rawHtml.replace("</head>", `  ${metaTag}\n</head>`);
        fs.writeFileSync(indexHtmlPath, stamped, "utf-8");
        const fallback404 = path.join(distDir, "404.html");
        if (fs.existsSync(fallback404)) {
          fs.writeFileSync(fallback404, stamped, "utf-8");
        }
        // Recompute index.html size & hash after stamping so manifest matches exact bytes
        const indexUrl = `${baseUrl}index.html`;
        const idxEntry = assets.find((a) => a.url === indexUrl);
        if (idxEntry) {
          const stampedBuf = Buffer.from(stamped, "utf-8");
          idxEntry.bytes = stampedBuf.length;
          idxEntry.hash = crypto.createHash("sha256").update(stampedBuf).digest("hex").slice(0, 12);
        }
      }

      const finalTotalBytes = assets.reduce((sum, a) => sum + a.bytes, 0);
      const tier1Bytes = assets.filter((a) => a.tier === 1).reduce((s, a) => s + a.bytes, 0);
      const manifest = {
        schema: 2,
        version: versionStr,
        basePath: baseUrl,
        builtAt: new Date().toISOString(),
        whatsNewEn:
          "v0.3.1 Neko Ecosystem Release: 6 Standalone Apps (NekoFolio, NekoGrid, NekoFrame, NekoPress, NekoReader & NekoNote) united by a clean Bento App Switcher & Ecosystem Start Screen Hub! Fixes Paged.js WKWebView styleSheet crash, fixes Foliate-js loading & NaN% progress with Smooth Chapter Reader engine, and removes the cluttered topbar strip.",
        whatsNewMy:
          "v0.3.1 Neko Ecosystem ဗားရှင်းအသစ် — သီးခြား App ၆ ခု (NekoFolio, NekoGrid, NekoFrame, NekoPress, NekoReader, NekoNote) ကို Neko Ecosystem Start Screen နှင့် ရှင်းလင်းသော App Switcher ဖြင့် တည်ဆောက်ပေးထားပြီး Paged.js/Foliate-js ပြဿနာများ အားလုံးပြင်ဆင်ပြီးဖြစ်ပါသည်။",
        totalBytes: finalTotalBytes,
        tier1Bytes,
        totalFiles: assets.length,
        assets,
      };
      fs.writeFileSync(
        path.join(distDir, "offline-manifest.json"),
        JSON.stringify(manifest, null, 2) + "\n",
        "utf-8"
      );
      console.log(
        `[nekofolio-offline-manifest] Generated v2 Smart Delta manifest (base=${baseUrl}, ${assets.length} files, ${(
          finalTotalBytes /
          (1024 * 1024)
        ).toFixed(2)} MB, Tier1=${(tier1Bytes / (1024 * 1024)).toFixed(2)} MB, v=${manifest.version})`
      );
    },
  };
}

export default defineConfig(({ mode }) => {
  const isLite = mode === "lite" || process.env.VITE_NEKO_EDITION === "lite";
  return {
  base: normalizedBase,
  define: {
    "import.meta.env.VITE_NEKO_EDITION": JSON.stringify(isLite ? "lite" : "full"),
  },
  plugins: [react(), offlineManifestPlugin(normalizedBase, isLite)],
  worker: {
    format: "es",
  },
  clearScreen: false,
  build: {
    outDir: isLite ? "dist-lite" : "dist",
    target: ["es2020", "safari15", "chrome89", "firefox89"],
    cssTarget: ["safari15", "chrome89", "firefox89"],
    rollupOptions: {
      output: {
        manualChunks(id) {
          // Keep tiny shared boot utilities, and Vite's preload-helper in boot-core
          // so Rollup NEVER drags studio-services / Dexie / NLP / PDF / Tiptap bundles into the initial portal load!
          // Isolate the dependency-free CommonJS helper from portal utilities.
          if (id.includes("commonjsHelpers")) return "vendor-cjs-runtime";
          if (
            id.includes("vite/preload-helper") ||
            id.includes("/src/services/offlineWebPack") ||
            id.includes("/src/services/browserCapabilities") ||
            id.includes("/src/services/runtime") ||
            id.includes("/src/services/updateChecker") ||
            id.includes("/src/services/webVitalsMonitor")
          ) {
            return "boot-core";
          }
          if (
            /[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/.test(id)
          ) {
            return "vendor-react";
          }
          if (id.includes("\0")) {
            return undefined;
          }
          if (/[\\/]node_modules[\\/]lucide-react[\\/]/.test(id)) {
            return "vendor-icons";
          }
          if (
            /[\\/]node_modules[\\/](@tiptap|prosemirror-)/.test(id)
          ) {
            return "vendor-tiptap";
          }
          if (
            /[\\/]node_modules[\\/](@codemirror|@lezer)[\\/]/.test(id)
          ) {
            return "vendor-codemirror";
          }
          if (/[\\/]node_modules[\\/]pdfjs-dist[\\/]/.test(id)) {
            return "vendor-pdf";
          }
          if (
            /[\\/]node_modules[\\/](docx|docx-preview|mammoth|jszip)[\\/]/.test(id)
          ) {
            return "vendor-docx";
          }
          if (
            /[\\/]node_modules[\\/](harper\.js|dictionary-en|nspell|write-good)[\\/]/.test(id)
          ) {
            return "vendor-grammar";
          }
          if (
            id.includes("/src/services/bridge") ||
            id.includes("/src/services/myanmarSegmenter") ||
            id.includes("/src/services/webDictionary") ||
            id.includes("/src/services/gzipDecompress") ||
            id.includes("/src/persistence/") ||
            id.includes("/src/components/DictionaryCardView") ||
            /[\\/]node_modules[\\/]dexie[\\/]/.test(id)
          ) {
            return "studio-services";
          }
          if (
            id.includes("/src/assets/myanmar-") ||
            id.includes("/src/services/myanmarSpellEngine") ||
            id.includes("/src/services/myanmarNlp") ||
            id.includes("/src/services/englishParaphraser")
          ) {
            return "vendor-myanmar-nlp";
          }
          if (
            /[\\/]node_modules[\\/](@citation-js|katex|yjs|@hocuspocus)[\\/]/.test(id)
          ) {
            return "vendor-academic-collab";
          }
          return undefined;
        },
      },
    },
  },
  server: {
    port: 1420,
    strictPort: true,
    host: host || false,
    hmr: host
      ? {
          protocol: "ws",
          host,
          port: 1421,
        }
      : undefined,
  },
  };
});
