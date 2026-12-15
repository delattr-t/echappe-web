// Service worker : rend l'app installable et utilisable avec une couverture réseau faible.
// - pages et API : réseau d'abord (toujours la dernière version), cache en secours ;
// - fichiers statiques versionnés de Next (/_next/static) : cache d'abord.
const CACHE = "echappee-v4";
const AUDIO = "echappee-audio-v1"; // MP3 du conteur (R2) : cache d'abord, jamais expirés côté serveur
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
  if (url.hostname.endsWith(".r2.dev") && url.pathname.endsWith(".mp3")) {
    e.respondWith(caches.open(AUDIO).then(async (c) => {
      const hit = await c.match(req);
      if (hit) return hit;
      // toujours en CORS : la réponse en cache garde ses en-têtes et peut passer par la scène sonore (Web Audio)
      let r;
      try { r = await fetch(new Request(req.url, { mode: "cors", credentials: "omit" })); }
      catch (_) { r = await fetch(req); }
      if (r.ok) {
        c.put(req, r.clone()).catch(() => {});
        // on garde toutes les briques (petites), et au plus 400 récits (~80 Mo)
        c.keys().then((keys) => {
          const recits = keys.filter((k) => !k.url.includes("/briques/"));
          if (recits.length > 400) recits.slice(0, recits.length - 400).forEach((k) => c.delete(k));
        }).catch(() => {});
      }
      return r;
    }));
    return;
  }
  if (url.origin !== self.location.origin) return; // polices Google, etc. : le navigateur gère

  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/")) {
    e.respondWith(caches.match(req).then((c) => c || fetch(req).then((r) => mettreEnCache(req, r))));
    return;
  }
  e.respondWith(
    fetch(req).then((r) => mettreEnCache(req, r)).catch(() => caches.match(req).then((c) => c || caches.match("/")))
  );
});
