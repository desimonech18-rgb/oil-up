/* Kassen-App: Oberfläche offline verfügbar (für Ersatzbelege im Notfall).
   Belege selbst kommen IMMER vom Kassen-PC – /api wird nie zwischengespeichert. */
const CACHE = "kasse-v2";
const CORE = ["./", "index.html", "kasse.js", "kasse.css", "vendor/qrcode.js", "style.css", "manifest.webmanifest", "img/logo-baum.png"];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== CACHE).map((x) => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.pathname.startsWith("/api/")) return;
  e.respondWith(fetch(e.request).then((res) => { const k = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, k)); return res; }).catch(() => caches.match(e.request)));
});
