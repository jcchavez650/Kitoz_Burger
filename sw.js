/* Kitoz Burger service worker: lets the site be installed and opened offline.
   Prices and code always come from the network when there is one, so an
   installed copy never shows an old menu. Change CACHE when a file in fonts/
   or vendor/ is replaced. */
const CACHE = "kitoz-v3";

// Everything the page needs to open without a signal. Each path must exist:
// one missing file stops the whole install.
const SHELL = [
  "./", "css/kitoz.css?v=3",
  "js/i18n.js?v=3", "js/data.js?v=3", "js/order.js?v=3", "js/main.js?v=3",
  "js/3d/stage.js", "js/3d/ingredients.js", "js/3d/material.js", "vendor/three.js",
  "fonts/anybody.woff2", "fonts/hanken-grotesk.woff2",
  "favicon.svg", "logo-mark.svg", "manifest.webmanifest", "icons/icon-192.png",
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE)
    .then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: "no-cache" }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

const keep = (key, res) => {
  if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(key, copy)); }
  return res;
};

self.addEventListener("fetch", (e) => {
  const req = e.request, url = new URL(req.url);
  // Orders, WhatsApp and anything else on another address: not ours to touch
  if (req.method !== "GET" || url.origin !== location.origin) return;

  if (req.mode === "navigate") {
    e.respondWith(fetch(req).then((r) => keep("./", r)).catch(() => caches.match("./")));
  } else if (/\/(fonts|vendor)\//.test(url.pathname)) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((r) => keep(req, r))));
  } else {
    e.respondWith(fetch(req.url, { cache: "no-cache" }).then((r) => keep(req, r))
      .catch(() => caches.match(req).then((hit) => hit || Response.error())));
  }
});
