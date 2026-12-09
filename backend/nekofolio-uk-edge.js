/**
 * Htet.uk Domain Edge Router (`htet.uk`)
 * Serves both Htet Official Personal Research Archive & the NekoFolio 10-App Ecosystem
 * without touching iCloud Mail MX/TXT/DKIM DNS records.
 *
 * Hostname mapping:
 * - htet.uk / official.htet.uk / me.htet.uk -> Htet Official (htetofficial.github.io)
 *     (Plus clean redirects from htet.uk/type, /wiki, /hub, /nekofolio -> subdomains)
 * - www.htet.uk                               -> 301 redirect to https://htet.uk
 * - nekofolio.htet.uk                         -> Full NekoFolio Web Suite
 * - type.htet.uk                              -> Direct NekoType standalone web domain
 * - wiki.htet.uk                              -> 302 redirect to https://nekofolio.htet.uk/wiki/
 * - hub.htet.uk                               -> 302 redirect to https://nekofolio.htet.uk/hub/
 */

const HTET_OFFICIAL_ORIGIN = "https://htetofficial.github.io";
const NEKOFOLIO_ORIGIN = "https://inkwell-studio-ten.vercel.app";

const NEKOTYPE_ROOT_FILES = new Set([
  "/type.css",
  "/type.js",
  "/curriculum.js",
  "/practice-packs.js",
  "/scene-fx.js",
  "/manifest.webmanifest",
]);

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

async function proxyToOrigin(request, reqUrl, originBase, upstreamPath, hostTag) {
  const upstreamUrl = new URL(`${originBase}${upstreamPath}${reqUrl.search}`);
  const fwdHeaders = new Headers(request.headers);
  fwdHeaders.set("Host", new URL(originBase).host);

  const upstreamReq = new Request(upstreamUrl.toString(), {
    method: request.method,
    headers: fwdHeaders,
    body: request.method === "GET" || request.method === "HEAD" ? undefined : request.body,
    redirect: "manual",
  });

  const upstreamRes = await fetch(upstreamReq);
  const outHeaders = new Headers(upstreamRes.headers);
  outHeaders.set("X-Neko-Edge-Host", hostTag);

  const loc = outHeaders.get("Location");
  if (loc && loc.startsWith(originBase)) {
    outHeaders.set("Location", loc.replace(originBase, `${reqUrl.protocol}//${reqUrl.host}`));
  }

  return new Response(upstreamRes.body, {
    status: upstreamRes.status,
    statusText: upstreamRes.statusText,
    headers: outHeaders,
  });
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

    if (host === "wiki.htet.uk") {
      const suffix = path === "/" ? "/wiki/" : `/wiki${path}`;
      return Response.redirect(`https://nekofolio.htet.uk${suffix}${reqUrl.search}`, 302);
    }

    if (host === "hub.htet.uk") {
      const suffix = path === "/" ? "/hub/" : `/hub${path}`;
      return Response.redirect(`https://nekofolio.htet.uk${suffix}${reqUrl.search}`, 302);
    }

    // Neko Ecosystem subdomains
    if (host === "nekofolio.htet.uk" || host === "type.htet.uk") {
      const upstreamPath = resolveNekoUpstreamPath(host, path);
      return proxyToOrigin(request, reqUrl, NEKOFOLIO_ORIGIN, upstreamPath, host);
    }

    // Preserve Neko short-paths if visited under htet.uk
    if (host === "htet.uk") {
      if (path === "/nekofolio" || path.startsWith("/nekofolio/")) {
        const rest = path.slice("/nekofolio".length) || "/";
        return Response.redirect(`https://nekofolio.htet.uk${rest}${reqUrl.search}`, 302);
      }
      if (path === "/type" || path.startsWith("/type/")) {
        const rest = path.slice("/type".length) || "/";
        return Response.redirect(`https://type.htet.uk${rest}${reqUrl.search}`, 302);
      }
      if (path === "/wiki" || path.startsWith("/wiki/") || path === "/hub" || path.startsWith("/hub/")) {
        return Response.redirect(`https://nekofolio.htet.uk${path}${reqUrl.search}`, 302);
      }
    }

    // Default for htet.uk, official.htet.uk, me.htet.uk -> Htet Official Personal Website
    return proxyToOrigin(request, reqUrl, HTET_OFFICIAL_ORIGIN, path, host);
  },
};
