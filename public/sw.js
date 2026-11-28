/*
 * The installed app's offline copy (28 November 2026).
 *
 * Registered only when kestro.dk runs as an installed app — opened from a home
 * screen or a launcher (components/AppServiceWorker.tsx). In an ordinary
 * browser tab nothing registers it and nothing is stored, so a visitor who
 * never installed anything gets the site exactly as before.
 *
 * What it does, in order of how often it matters:
 *
 *   Pages: the network first, always. A page is only ever answered from the
 *   copy when the network has failed, so the app never shows yesterday's page
 *   to somebody who is online. Each public page opened successfully is kept,
 *   the last 40 of them.
 *
 *   /_next/static: from the copy first. Every file there has its content hash
 *   in its name, so a copy can never be stale — a new build is new names.
 *
 *   Pictures: the copy at once, and the network behind it to refresh the copy
 *   for next time. A picture under the same name can change.
 *
 *   Without a connection and without a copy: a short page in the reader's
 *   language that says so, with a way to try again.
 *
 * What it never touches, and why that is written as a list rather than left
 * to the branches above:
 *
 *   /admin and /api. The panel's pages are every enquiry — names, companies,
 *   addresses, message bodies — and a copy of one in a phone's storage would
 *   be a copy outside every gate in middleware.ts and lib/db.ts. The path is
 *   decoded first, as middleware decodes it, so /admin%2Fbeskeder and
 *   /%61dmin are recognised as what they are. Then, a second time: a page is
 *   only kept if its response says it may be — not `no-store`, not `private`,
 *   not `noindex` — and every panel response says at least one of those.
 *   /medarbejder is the time clock: an employee's hours are theirs and the
 *   company's, not a page to keep on a shared phone, and a clock that
 *   answered from a copy would show a status that is no longer true.
 *   /_vercel is the host's analytics, and is not ours to answer.
 *
 *   Anything not a GET (the forms), anything from another origin (Google's
 *   tag), and Next's own client-side requests (RSC), which are not documents
 *   and fall back to a full page load by themselves when they fail.
 *
 *   No navigation preload, though it would save the worker's start-up time on
 *   each page: with it on, a navigation the worker leaves alone — the panel —
 *   is requested twice, once by the preload and once by the browser.
 *
 * To retire it: replace this file with one whose install handler calls
 * self.registration.unregister(). Browsers check this file on every
 * navigation (next.config.mjs serves it with no-cache), so that reaches every
 * installed copy the next time it is opened.
 */

const VERSION = "1";
const PAGES = `kestro-pages-${VERSION}`;
const ASSETS = `kestro-assets-${VERSION}`;
const IMAGES = `kestro-images-${VERSION}`;
const LIMITS = { [PAGES]: 40, [ASSETS]: 300, [IMAGES]: 150 };

const IMAGE_FILE = /\.(?:avif|webp|jpe?g|png|gif|svg)$/i;

self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keep = new Set(Object.keys(LIMITS));
      for (const name of await caches.keys()) {
        if (name.startsWith("kestro-") && !keep.has(name)) await caches.delete(name);
      }
      await self.clients.claim();
    })(),
  );
});

/** The path as the server will read it, or null if it cannot be decoded. */
function decodedPath(pathname) {
  let form = pathname;
  for (let round = 0; round < 4; round += 1) {
    let next;
    try {
      next = decodeURIComponent(form);
    } catch {
      return null;
    }
    if (next === form) return form.toLowerCase();
    form = next;
  }
  return null;
}

function untouched(request, url) {
  if (request.method !== "GET") return true;
  if (url.origin !== self.location.origin) return true;
  if (url.searchParams.has("_rsc") || request.headers.get("RSC")) return true;
  const path = decodedPath(url.pathname);
  if (path === null) return true;
  return (
    path.startsWith("/admin") ||
    path.startsWith("/api") ||
    path.startsWith("/medarbejder") ||
    path.startsWith("/_vercel")
  );
}

/** Whether a page's response allows a copy of it to be kept. */
function keepable(response) {
  if (!response || !response.ok || response.type !== "basic" || response.redirected) return false;
  const control = response.headers.get("Cache-Control") || "";
  const robots = response.headers.get("X-Robots-Tag") || "";
  if (/no-store|private/i.test(control) || /noindex/i.test(robots)) return false;
  return (response.headers.get("Content-Type") || "").startsWith("text/html");
}

async function keep(name, request, response) {
  try {
    const cache = await caches.open(name);
    await cache.put(request, response);
    const keys = await cache.keys();
    for (let i = 0; i < keys.length - LIMITS[name]; i += 1) await cache.delete(keys[i]);
  } catch {
    /* Storage full or refused: the app works without the copy. */
  }
}

async function page(event) {
  const { request } = event;
  try {
    const response = await fetch(request);
    if (keepable(response)) event.waitUntil(keep(PAGES, request, response.clone()));
    return response;
  } catch {
    const cache = await caches.open(PAGES);
    const copy =
      (await cache.match(request, { ignoreVary: true })) ||
      (await cache.match(request, { ignoreVary: true, ignoreSearch: true }));
    return copy || offline(new URL(request.url));
  }
}

async function fromCopy(event) {
  const cache = await caches.open(ASSETS);
  const copy = await cache.match(event.request);
  if (copy) return copy;
  const response = await fetch(event.request);
  if (response.ok && response.type === "basic") {
    event.waitUntil(keep(ASSETS, event.request, response.clone()));
  }
  return response;
}

async function refreshed(event) {
  const cache = await caches.open(IMAGES);
  const copy = await cache.match(event.request);
  const network = fetch(event.request).then((response) => {
    if (response.ok && response.type === "basic") {
      event.waitUntil(keep(IMAGES, event.request, response.clone()));
    }
    return response;
  });
  if (copy) {
    event.waitUntil(network.catch(() => undefined));
    return copy;
  }
  return network;
}

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (untouched(event.request, url)) return;
  if (event.request.mode === "navigate") return event.respondWith(page(event));
  if (url.pathname.startsWith("/_next/static/")) return event.respondWith(fromCopy(event));
  if (url.pathname === "/_next/image" || IMAGE_FILE.test(url.pathname)) {
    return event.respondWith(refreshed(event));
  }
  /* Everything else goes to the network as if there were no worker. */
});

const escape = (text) =>
  text.replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );

/*
 * The page for no connection and no copy.
 *
 * Written here rather than as a file under public/ so it has no address: it
 * cannot be crawled, linked or opened by anyone who is online, and it adds no
 * route for the sitemap to account for. Self-contained — no font, script or
 * picture to fetch, because there is no network to fetch them from — and set
 * in the site's colours, with the floor the rest of the site keeps: body text
 * at 75% white on the navy, a 44px target.
 */
function offline(url) {
  const en = url.pathname === "/en" || url.pathname.startsWith("/en/");
  const t = en
    ? {
        lang: "en",
        title: "No connection | Kestro",
        heading: "No connection",
        body: "The page could not be loaded because this device is offline right now. Pages you have opened before can still be shown.",
        retry: "Try again",
        home: "Go to the front page",
        homeHref: "/en",
      }
    : {
        lang: "da",
        title: "Ingen forbindelse | Kestro",
        heading: "Ingen forbindelse",
        body: "Siden kunne ikke hentes, fordi enheden ikke er på nettet lige nu. Sider, I har åbnet før, kan stadig vises.",
        retry: "Prøv igen",
        home: "Til forsiden",
        homeHref: "/",
      };
  const atHome = url.pathname === t.homeHref;
  const html = `<!doctype html>
<html lang="${t.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<meta name="theme-color" content="#080D1B">
<title>${t.title}</title>
<style>
*{box-sizing:border-box}
html{color-scheme:dark}
body{margin:0;min-height:100vh;min-height:100dvh;display:flex;align-items:center;justify-content:center;padding:24px 16px;background:#0B1426;color:#fff;font:16px/1.6 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;-webkit-font-smoothing:antialiased}
main{width:100%;max-width:28rem}
.tile{display:flex;align-items:center;justify-content:center;width:56px;height:56px;border-radius:12px;background:#1E40FF}
h1{margin:24px 0 0;font-size:1.75rem;line-height:1.2;font-weight:800;letter-spacing:-0.01em;text-wrap:balance}
p{margin:12px 0 0;color:rgb(255 255 255 / 0.75);text-wrap:pretty}
.actions{display:flex;flex-wrap:wrap;align-items:center;gap:8px 20px;margin-top:28px}
.retry{display:inline-flex;align-items:center;min-height:44px;padding:0 20px;border-radius:8px;background:#1E40FF;color:#fff;font-weight:600;text-decoration:none;white-space:nowrap}
.retry:hover{background:#1A36D6}
.home{display:inline-flex;align-items:center;min-height:44px;color:#fff;font-weight:600;text-underline-offset:3px;white-space:nowrap}
a:focus-visible{outline:2px solid #fff;outline-offset:3px}
</style>
</head>
<body>
<main>
<div class="tile" aria-hidden="true"><svg width="35" height="31" viewBox="0 0 114 100" fill="#fff"><path d="M0 0 H34 V44 L22 100 H0 Z"/><path d="M36 52 L60 0 H114 L67 52 Z"/><path d="M67 52 L114 100 H56 L36 52 Z" opacity="0.72"/></svg></div>
<h1>${t.heading}</h1>
<p>${t.body}</p>
<div class="actions">
<a class="retry" href="${escape(url.href)}">${t.retry}</a>
${atHome ? "" : `<a class="home" href="${t.homeHref}">${t.home}</a>`}
</div>
</main>
</body>
</html>`;
  return new Response(html, {
    status: 503,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex",
      "Content-Security-Policy":
        "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
    },
  });
}
