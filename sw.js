/* Takt Service Worker: App startet auch ohne Netz.
   - index.html und config.js: zuerst Netz (max. 3 s), sonst Cache. Neue Versionen kommen sofort an.
   - fonts/, vendor/, Icons: aus dem Cache, im Hintergrund aktualisiert.
   - data/schulen/*.json: erst gecacht, wenn sie gebraucht werden.
   - Nur GET auf der eigenen Origin. Supabase, claude.ai und alle anderen fremden Adressen fasst der SW nie an.
   Neue Version: VERSION erhöhen. Der neue SW übernimmt beim nächsten Start (kein skipWaiting). */
const VERSION = "v3";
const CACHE = "takt-" + VERSION;
const SCOPE = new URL("./", self.location).href;
const TIMEOUT = 3000;

/* Wird beim Installieren geladen; fehlt eine Datei, bricht die Installation nicht ab. */
const STATIC = [
  "config.js", "vendor/supabase.js", "manifest.webmanifest", "icon.svg", "icon-192.png", "icon-512.png", "apple-touch-icon.png",
  "fonts/instrument-sans-400.woff2", "fonts/instrument-sans-500.woff2", "fonts/instrument-sans-600.woff2",
  "fonts/instrument-sans-700.woff2", "fonts/schibsted-grotesk-700.woff2", "fonts/schibsted-grotesk-800.woff2"
];

const ok = r => r && r.ok && r.type === "basic";

/* Navigations-Antworten nach Weiterleitung neu verpacken (sonst lehnt der Browser sie ab). */
const clean = r => r.redirected ? r.blob().then(b => new Response(b, { status: r.status, statusText: r.statusText, headers: r.headers })) : r;

self.addEventListener("install", e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    const res = await fetch(SCOPE, { cache: "no-cache" });
    if (!ok(res)) throw new Error("index " + res.status);
    const html = await res.clone().text();
    await c.put(SCOPE, await clean(res));
    /* Skripte genau so cachen, wie index.html sie lädt (z. B. config.js?v=7) */
    const urls = new Set(STATIC);
    for (const m of html.matchAll(/<script[^>]*\ssrc="([^":#]+)"/g)) urls.add(m[1]);
    await Promise.all([...urls].map(u => c.add(new Request(u, { cache: "no-cache" })).catch(() => {})));
  })());
});

self.addEventListener("activate", e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    const alt = keys.filter(k => k.startsWith("takt-") && k !== CACHE);
    await Promise.all(alt.map(k => caches.delete(k)));
    /* Nur beim allerersten Install die offene Seite übernehmen, Updates warten auf den nächsten Start */
    if (!alt.length) await self.clients.claim();
  })());
});

/* Zuerst Netz (ohne HTTP-Cache-Abkürzung), nach TIMEOUT oder bei Fehler der Cache */
async function netzZuerst(req, key, nav) {
  const c = await caches.open(CACHE);
  const netz = fetch(nav ? req.url : req, { cache: "no-cache", credentials: "same-origin" })
    .then(async r => {
      if (nav) r = await clean(r);
      if (ok(r)) await c.put(key, r.clone());
      return r;
    });
  const ausCache = () => c.match(key).then(r => r || c.match(key, { ignoreSearch: true }));
  let timer;
  const spaet = new Promise(res => { timer = setTimeout(res, TIMEOUT) }).then(ausCache);
  try {
    /* Netz gewinnt, wenn es schneller als TIMEOUT ist; sonst Cache, falls vorhanden */
    const r = await Promise.race([netz, spaet.then(r => r || netz)]);
    return r;
  } catch (err) {
    const r = await ausCache();
    if (r) return r;
    throw err;
  } finally {
    clearTimeout(timer);
    netz.catch(() => {});
  }
}

/* Cache sofort, im Hintergrund aktualisieren */
async function cacheZuerst(e) {
  const req = e.request;
  const c = await caches.open(CACHE);
  const hit = await c.match(req);
  const netz = fetch(req).then(r => { if (ok(r)) return c.put(req, r.clone()).then(() => r); return r; });
  if (hit) {
    e.waitUntil(netz.catch(() => {}));
    return hit;
  }
  try {
    return await netz;
  } catch (err) {
    /* ohne Netz: gleiche Datei mit anderer ?v= nehmen */
    const r = await c.match(req, { ignoreSearch: true });
    if (r) return r;
    throw err;
  }
}

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || !url.href.startsWith(SCOPE)) return;
  if (req.headers.has("range")) return;
  const pfad = url.pathname.slice(new URL(SCOPE).pathname.length);

  if (req.mode === "navigate") {
    /* Die App ist eine Seite: Startseite und index.html teilen sich einen Eintrag */
    const key = (pfad === "" || pfad === "index.html") ? SCOPE : url.origin + url.pathname;
    e.respondWith(netzZuerst(req, key, true));
    return;
  }
  if (pfad === "config.js" || pfad === "index.html" || pfad === "") {
    e.respondWith(netzZuerst(req, req.url, false));
    return;
  }
  if (/^(fonts|vendor)\//.test(pfad) || /^data\/schulen\/[A-Za-z-]+\.json$/.test(pfad) ||
      /^(icon[\w-]*\.(png|svg)|apple-touch-icon\.png|og\.png|manifest\.webmanifest)$/.test(pfad)) {
    e.respondWith(cacheZuerst(e));
  }
  /* alles andere: normal übers Netz, ohne SW */
});
