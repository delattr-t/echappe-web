// Service worker : rend l'app installable et utilisable avec une couverture réseau faible.
// - pages et API : réseau d'abord (toujours la dernière version), cache en secours ;
// - fichiers statiques versionnés de Next (/_next/static) : cache d'abord.
const CACHE = "echappee-v2";
const SHELL = ["/", "/manifest.json", "/icons/icon-192.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
  );
  self.clients.claim();
});

const mettreEnCache = (req, res) => {
  if (res && res.ok) {
    const copie = res.clone();
    caches.open(CACHE).then((c) => c.put(req, copie)).catch(() => {});
  }
  return res;
};

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // polices Google, etc. : le navigateur gère

  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/")) {
    e.respondWith(caches.match(req).then((c) => c || fetch(req).then((r) => mettreEnCache(req, r))));
    return;
  }
  e.respondWith(
    fetch(req).then((r) => mettreEnCache(req, r)).catch(() => caches.match(req).then((c) => c || caches.match("/")))
  );
});
