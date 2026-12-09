/**
 * NekoFolio / NekoType / NekoWiki Custom Domain Edge Router (`htet.uk`)
 * Streams live deployments from NekoFolio Web primary origin without mutating mail MX/TXT records.
 *
 * Hostname mapping:
 * - htet.uk / nekofolio.htet.uk -> Full NekoFolio Web Suite (/, /type/, /wiki/, /hub/, /note/, /reader/)
 * - www.htet.uk                 -> 301 redirect to https://htet.uk
 * - type.htet.uk                -> Direct NekoType standalone web domain (rewrites / -> /type/)
 * - wiki.htet.uk                -> 302 redirect to https://htet.uk/wiki/
 * - hub.htet.uk                 -> 302 redirect to https://htet.uk/hub/
 */

const PRIMARY_ORIGIN = "https://inkwell-studio-ten.vercel.app";

const NEKOTYPE_ROOT_FILES = new Set([
  "/type.css",
  "/type.js",
  "/curriculum.js",
  "/practice-packs.js",
  "/scene-fx.js",
  "/manifest.webmanifest",
]);

/** Rewrites relative Type assets on type.htet.uk to /type/* while keeping shared /hub/, /wiki/, /offline-data/ intact. */
function resolveUpstreamPath(hostname, pathname) {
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

export default {
  async fetch(request) {
    const reqUrl = new URL(request.url);
    const host = reqUrl.hostname.toLowerCase();

    if (host === "www.htet.uk") {
      const target = new URL(reqUrl.toString());
      target.hostname = "htet.uk";
      return Response.redirect(target.toString(), 301);
    }

    if (host === "wiki.htet.uk") {
      const suffix = reqUrl.pathname === "/" ? "/wiki/" : `/wiki${reqUrl.pathname}`;
      return Response.redirect(`https://htet.uk${suffix}${reqUrl.search}`, 302);
    }

    if (host === "hub.htet.uk") {
      const suffix = reqUrl.pathname === "/" ? "/hub/" : `/hub${reqUrl.pathname}`;
      return Response.redirect(`https://htet.uk${suffix}${reqUrl.search}`, 302);
    }

    const upstreamPath = resolveUpstreamPath(host, reqUrl.pathname);
    const upstreamUrl = new URL(`${PRIMARY_ORIGIN}${upstreamPath}${reqUrl.search}`);

    const fwdHeaders = new Headers(request.headers);
    fwdHeaders.set("Host", new URL(PRIMARY_ORIGIN).host);

    const upstreamReq = new Request(upstreamUrl.toString(), {
      method: request.method,
      headers: fwdHeaders,
      body: request.method === "GET" || request.method === "HEAD" ? undefined : request.body,
      redirect: "manual",
    });

    const upstreamRes = await fetch(upstreamReq);
    const outHeaders = new Headers(upstreamRes.headers);
    outHeaders.set("X-Neko-Edge-Host", host);

    // Rewrite upstream redirects back to the caller's custom htet.uk hostname.
    const loc = outHeaders.get("Location");
    if (loc && loc.startsWith(PRIMARY_ORIGIN)) {
      outHeaders.set("Location", loc.replace(PRIMARY_ORIGIN, `${reqUrl.protocol}//${reqUrl.host}`));
    }

    return new Response(upstreamRes.body, {
      status: upstreamRes.status,
      statusText: upstreamRes.statusText,
      headers: outHeaders,
    });
  },
};
