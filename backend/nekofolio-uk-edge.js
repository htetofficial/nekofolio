/**
 * Htet.uk Edge Gateway & Custom Domain Router
 * Powers Htet Official (htet.uk) & NekoFolio Ecosystem (*.htet.uk) with:
 * - Multi-origin resilient failover & 9s upstream timeout
 * - Smart Cloudflare Edge Caching for immutable/static assets + fresh HTML/SW
 * - Streaming HTMLRewriter SEO canonical & OpenGraph URL rewriting for htet.uk
 * - Security hardening headers (HSTS, X-Content-Type-Options, Referrer-Policy, Permissions-Policy)
 * - Ecosystem subdomains: nekofolio, type, wiki, hub, note, keyboard, connect, official, me
 */

const HTET_OFFICIAL_PRIMARY = "https://htetofficial.github.io";
const HTET_OFFICIAL_FALLBACK = "https://web.htetofficial.workers.dev";
const NEKOFOLIO_PRIMARY = "https://inkwell-studio-ten.vercel.app";
const NEKOFOLIO_FALLBACK = "https://htetofficial.github.io/nekofolio";

const NEKOTYPE_ROOT_FILES = new Set([
  "/type.css",
  "/type.js",
  "/curriculum.js",
  "/practice-packs.js",
  "/scene-fx.js",
  "/manifest.webmanifest",
]);

const SUBDOMAIN_REDIRECTS = {
  "wiki.htet.uk": "/wiki",
  "hub.htet.uk": "/hub",
  "note.htet.uk": "/neko-note",
  "keyboard.htet.uk": "/keyboard",
  "connect.htet.uk": "/connect",
};

function resolveNekoUpstreamPath(hostname, pathname) {
  if (hostname === "type.htet.uk") {
    if (pathname === "/" || pathname === "/index.html") {
      return "/type/index.html";
    }
    if (NEKOTYPE_ROOT_FILES.has(pathname)) {
      return `/type${pathname}`;
    }
  }
  return pathname;
}

function classifyCachePolicy(pathname, method) {
  if (method !== "GET" && method !== "HEAD") return { edgeTtl: 0, browserCache: null };
  const low = pathname.toLowerCase();
  if (
    low.endsWith("/sw.js") ||
    low.endsWith("channels.json") ||
    low.endsWith("offline-manifest.json") ||
    low === "/robots.txt" ||
    low === "/sitemap.xml"
  ) {
    return { edgeTtl: 0, browserCache: "no-cache, must-revalidate" };
  }
  if (
    low.startsWith("/assets/") ||
    low.startsWith("/fonts/") ||
    low.startsWith("/sounds/") ||
    low.startsWith("/offline-data/") ||
    low.startsWith("/offline-ai/") ||
    low.startsWith("/offline-ocr/") ||
    low.startsWith("/css/") ||
    low.startsWith("/js/") ||
    low.startsWith("/downloads/") ||
    low.startsWith("/books/") ||
    /\.(woff2?|ttf|otf|png|jpe?g|webp|svg|ico|wasm|bin|gz|mp3|ogg|pdf|zip|dmg)$/.test(low)
  ) {
    return {
      edgeTtl: 604800,
      browserCache: "public, max-age=86400, stale-while-revalidate=604800",
    };
  }
  return {
    edgeTtl: 60,
    browserCache: "public, max-age=60, stale-while-revalidate=300",
  };
}

function applySecurityHeaders(headers, host, upstreamTag, browserCache) {
  headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains; preload");
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  headers.set("X-Frame-Options", "SAMEORIGIN");
  headers.set("Permissions-Policy", "geolocation=(), camera=(self), microphone=(self)");
  headers.set("X-Neko-Edge-Host", host);
  headers.set("X-Neko-Upstream", upstreamTag);
  if (browserCache && !headers.has("Cache-Control")) {
    headers.set("Cache-Control", browserCache);
  }
}

async function fetchWithTimeout(url, request, originBase, edgeTtl) {
  const fwdHeaders = new Headers(request.headers);
  fwdHeaders.set("Host", new URL(originBase).host);
  const init = {
    method: request.method,
    headers: fwdHeaders,
    body: request.method === "GET" || request.method === "HEAD" ? undefined : request.body,
    redirect: "manual",
    signal: AbortSignal.timeout(9000),
  };
  if (edgeTtl > 0) {
    init.cf = {
      cacheEverything: true,
      cacheTtlByStatus: { "200-299": edgeTtl, "404": 60, "500-599": 0 },
    };
  }
  return fetch(new Request(url, init));
}

function rewriteCanonicalResponse(res, targetBase) {
  const rewriter = new HTMLRewriter()
    .on('link[rel="canonical"]', {
      element(el) {
        const href = el.getAttribute("href");
        if (href && href.startsWith(HTET_OFFICIAL_PRIMARY)) {
          el.setAttribute("href", href.replace(HTET_OFFICIAL_PRIMARY, targetBase));
        }
      },
    })
    .on('meta[property="og:url"], meta[property="og:image"], meta[property="og:image:secure_url"], meta[name="twitter:url"], meta[name="twitter:image"]', {
      element(el) {
        const val = el.getAttribute("content");
        if (val && val.startsWith(HTET_OFFICIAL_PRIMARY)) {
          el.setAttribute("content", val.replace(HTET_OFFICIAL_PRIMARY, targetBase));
        }
      },
    });
  return rewriter.transform(res);
}

async function proxyWithFailover(request, reqUrl, primaryOrigin, fallbackOrigin, upstreamPath, host, rewriteHtetSeo) {
  const policy = classifyCachePolicy(upstreamPath, request.method);
  const targetPrimary = `${primaryOrigin}${upstreamPath}${reqUrl.search}`;
  let res = null;
  let upstreamTag = "primary";

  try {
    res = await fetchWithTimeout(targetPrimary, request, primaryOrigin, policy.edgeTtl);
    if (res.status >= 500 && fallbackOrigin) {
      res = null;
    }
  } catch {
    res = null;
  }

  if (!res && fallbackOrigin) {
    const fallbackPath = fallbackOrigin.endsWith("/nekofolio")
      ? `${fallbackOrigin}${upstreamPath}`
      : `${fallbackOrigin}${upstreamPath}`;
    try {
      res = await fetchWithTimeout(`${fallbackPath}${reqUrl.search}`, request, fallbackOrigin, policy.edgeTtl);
      upstreamTag = "fallback";
    } catch {
      res = null;
    }
  }

  if (!res) {
    return new Response(
      `<!doctype html><html lang="my"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>htet.uk · Temporary Retry</title><body style="font-family:system-ui,sans-serif;max-width:560px;margin:10vh auto;padding:24px;line-height:1.6"><h2>htet.uk ခေတ္တပြန်လည်ချိတ်ဆက်နေပါသည်</h2><p>Upstream server ကို ချိတ်ဆက်မရသေးပါ။ စက္ကန့်အနည်းငယ်အတွင်း Refresh ပြန်လုပ်ကြည့်ပါ။</p></body></html>`,
      {
        status: 503,
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Retry-After": "10",
          "X-Neko-Edge-Host": host,
        },
      }
    );
  }

  const outHeaders = new Headers(res.headers);
  const loc = outHeaders.get("Location");
  if (loc && loc.startsWith(primaryOrigin)) {
    outHeaders.set("Location", loc.replace(primaryOrigin, `${reqUrl.protocol}//${reqUrl.host}`));
  }
  applySecurityHeaders(outHeaders, host, upstreamTag, policy.browserCache);

  const ctype = (outHeaders.get("Content-Type") || "").toLowerCase();

  // Rewrite sitemap.xml & robots.txt canonical URLs to https://htet.uk
  if (rewriteHtetSeo && (upstreamPath === "/sitemap.xml" || upstreamPath === "/robots.txt") && res.status === 200) {
    const text = await res.text();
    const rewrittenText = text.replaceAll(HTET_OFFICIAL_PRIMARY, "https://htet.uk");
    outHeaders.delete("Content-Length");
    return new Response(rewrittenText, { status: res.status, statusText: res.statusText, headers: outHeaders });
  }

  let outRes = new Response(res.body, {
    status: res.status,
    statusText: res.statusText,
    headers: outHeaders,
  });

  if (rewriteHtetSeo && ctype.includes("text/html") && res.status === 200) {
    const canonicalBase = `${reqUrl.protocol}//${host === "htet.uk" ? "htet.uk" : host}`;
    outRes = rewriteCanonicalResponse(outRes, canonicalBase);
  }

  return outRes;
}

export default {
  async fetch(request) {
    const reqUrl = new URL(request.url);
    const host = reqUrl.hostname.toLowerCase();
    const path = reqUrl.pathname;

    if (host === "www.htet.uk") {
      const target = new URL(reqUrl.toString());
      target.hostname = "htet.uk";
      return Response.redirect(target.toString(), 301);
    }

    if (path === "/_domain-status") {
      const statusHeaders = new Headers({
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
      });
      applySecurityHeaders(statusHeaders, host, "edge-status", null);
      return new Response(
        JSON.stringify(
          {
            ok: true,
            domain: "htet.uk",
            host,
            services: {
              personal: ["https://htet.uk", "https://official.htet.uk", "https://me.htet.uk"],
              nekofolio: "https://nekofolio.htet.uk",
              nekotype: "https://type.htet.uk",
              nekowiki: "https://wiki.htet.uk",
              nekohub: "https://hub.htet.uk",
              nekonote: "https://note.htet.uk",
              nekokeyboard: "https://keyboard.htet.uk",
              nekoconnect: "https://connect.htet.uk",
            },
          },
          null,
          2
        ),
        { status: 200, headers: statusHeaders }
      );
    }

    if (path === "/.well-known/security.txt") {
      const secHeaders = new Headers({
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "public, max-age=86400",
      });
      applySecurityHeaders(secHeaders, host, "edge-security", null);
      return new Response(
        [
          "Contact: https://htet.uk/contact.html",
          "Canonical: https://htet.uk/.well-known/security.txt",
          "Preferred-Languages: my, en",
          "Policy: https://nekofolio.htet.uk/SECURITY.md",
        ].join("\n") + "\n",
        { status: 200, headers: secHeaders }
      );
    }

    if (SUBDOMAIN_REDIRECTS[host]) {
      const basePrefix = SUBDOMAIN_REDIRECTS[host];
      const suffix = path === "/" ? `${basePrefix}/` : `${basePrefix}${path}`;
      return Response.redirect(`https://nekofolio.htet.uk${suffix}${reqUrl.search}`, 302);
    }

    if (host === "nekofolio.htet.uk" || host === "type.htet.uk") {
      const upstreamPath = resolveNekoUpstreamPath(host, path);
      return proxyWithFailover(request, reqUrl, NEKOFOLIO_PRIMARY, NEKOFOLIO_FALLBACK, upstreamPath, host, false);
    }

    // Preserve Neko short-paths if visited directly under htet.uk
    if (host === "htet.uk") {
      if (path === "/nekofolio" || path.startsWith("/nekofolio/") || path === "/apps" || path === "/apps/") {
        const rest = path.startsWith("/nekofolio") ? path.slice("/nekofolio".length) || "/" : "/";
        return Response.redirect(`https://nekofolio.htet.uk${rest}${reqUrl.search}`, 302);
      }
      if (path === "/type" || path.startsWith("/type/")) {
        const rest = path.slice("/type".length) || "/";
        return Response.redirect(`https://type.htet.uk${rest}${reqUrl.search}`, 302);
      }
      if (
        path === "/wiki" ||
        path.startsWith("/wiki/") ||
        path === "/hub" ||
        path.startsWith("/hub/") ||
        path === "/neko-note" ||
        path.startsWith("/neko-note/") ||
        path === "/keyboard" ||
        path.startsWith("/keyboard/") ||
        path === "/connect" ||
        path.startsWith("/connect/")
      ) {
        return Response.redirect(`https://nekofolio.htet.uk${path}${reqUrl.search}`, 302);
      }
    }

    return proxyWithFailover(
      request,
      reqUrl,
      HTET_OFFICIAL_PRIMARY,
      HTET_OFFICIAL_FALLBACK,
      path,
      host,
      true
    );
  },
};
