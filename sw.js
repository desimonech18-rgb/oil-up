/* Offline-Betrieb: Beim ersten Öffnen (mit Internet) wird alles gespeichert,
   danach startet die App auch ohne Internet.
   Mit Internet wird immer zuerst die neueste Version geladen. */
const CACHE = "lieferschein-v3";
const CORE = [
  "./",
  "index.html",
  "app.js",
  "style.css",
  "products.json",
  "manifest.webmanifest",
  "favicon.ico",
  "vendor/jspdf.umd.min.js",
  "img/header.jpg",
  "img/logo-baum.png",
  "img/logo-baum-dunkel.png",
  "img/baum-hintergrund.png",
  "fonts/lora-600.woff2",
  "fonts/lora-700.woff2",
  "img/icons/icon-192.png",
  "img/icons/apple-touch-icon.png",
  "img/icons/favicon-32.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(CORE);
    // Produktfotos aus products.json mitnehmen
    try {
      const res = await fetch("products.json", { cache: "no-cache" });
      const list = await res.json();
      const imgs = [...new Set(list.map(p => p.image).filter(Boolean))];
      await Promise.all(imgs.map(src => cache.add(src).catch(() => {})));
    } catch { /* Fotos werden dann beim Anzeigen gespeichert */ }
    self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  const isAsset = /\/(img|vendor|fonts)\//.test(new URL(req.url).pathname);

  if (isAsset) {
    // Bilder und jsPDF ändern sich kaum: zuerst aus dem Speicher
    event.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    })));
    return;
  }

  // Seite, Programm, Preisliste: zuerst Internet (neueste Version), sonst Speicher
  event.respondWith(
    fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then(hit => hit || caches.match("index.html")))
  );
});
