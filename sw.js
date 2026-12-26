/* Offline-Betrieb: Beim ersten Öffnen (mit Internet) wird alles gespeichert,
   danach startet die App auch ohne Internet.
   Mit Internet wird immer zuerst die neueste Version geladen. */
const CACHE = "lieferschein-v33";
const CORE = [
  "./",
  "index.html",
  "app.js",
  "zahlen.js",
  "ueberweisungen.js",
  "bestellungen.js",
  "produkt-info.js",
  "style.css",
  "products.json",
  "manifest.webmanifest",
  "favicon.ico",
  "vendor/jspdf.umd.min.js",
  "vendor/qrcode.js",
  "img/header.jpg",
  "img/logo-baum.png",
  "img/logo-voll-hell.png",
  "img/kueste.jpg",
  "img/kueste-warm.jpg",
  "img/ernte.jpg",
  "img/karte.png",
  "img/kat-oele.jpg",
  "img/kat-balsamico.jpg",
  "img/frei/kat-oele.png",
  "img/frei/kat-balsamico.png",
  "img/kat-fruechte.jpg",
  "img/logo-baum-dunkel.png",
  "fonts/lora-600.woff2",
  "fonts/lora-700.woff2",
  "img/icons/icon-192-baum.png",
  "img/icons/icon-512-baum.png",
  "img/icons/icon-maskable-512-baum.png",
  "img/icons/apple-touch-icon-baum.png",
  "img/icons/favicon-32-baum.png"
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

/** Im Hintergrund neu laden und im Speicher ablegen */
function refresh(req) {
  return fetch(req, { cache: "no-cache" }).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
    return res;
  });
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  const isAsset = /\/(img|vendor|fonts)\//.test(new URL(req.url).pathname);

  if (isAsset) {
    // Bilder, Schrift, jsPDF: sofort aus dem Speicher, dabei im Hintergrund
    // nachsehen, ob es eine neue Version gibt (kommt beim nächsten Öffnen)
    event.respondWith(caches.match(req).then(hit => {
      const update = refresh(req).catch(() => hit);
      if (hit) { event.waitUntil(update.then(() => {}, () => {})); return hit; }
      return update;
    }));
    return;
  }

  // Seite, Programm, Preisliste: zuerst Internet (neueste Version).
  // Antwortet das Netz nicht innerhalb von 2,5 Sekunden (schlechter Empfang),
  // wird die gespeicherte Version gezeigt – das Laden läuft im Hintergrund weiter.
  event.respondWith((async () => {
    const network = refresh(req);
    event.waitUntil(network.then(() => {}, () => {}));
    const fallback = () => caches.match(req, { ignoreSearch: true }).then(hit => hit || caches.match("index.html"));
    const timeout = new Promise(resolve => setTimeout(resolve, 2500, "timeout"));
    try {
      const first = await Promise.race([network, timeout]);
      if (first !== "timeout") return first;
      const cached = await fallback();
      return cached || network;
    } catch {
      return (await fallback()) || Response.error();
    }
  })());
});
