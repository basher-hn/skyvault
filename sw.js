const CACHE_NAME = "skyvault-v8";

const CORE_ASSETS = [
  "./",
  "./index.html",
  "./auth.html",
  "./my-files.html",
  "./file.html",
  "./profile.html",
  "./edit-profile.html",
  "./admin.html",
  "./contact.html",
  "./privacy.html",
  "./terms.html",
  "./404.html",
  "./offline.html",
  "./config.js",
  "./app.js",
  "./layout.js",
  "./style.css",
  "./manifest.json",
  "./favicon.ico",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/apple-touch-icon.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(CORE_ASSETS))
      .catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // استراتيجية Network-First للصفحات مع حماية من تخزين أخطاء 404 والروابط المتكررة ذات Query
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok && res.type === "basic" && !url.search) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(async () => {
          const cachedExact = await caches.match(req);
          if (cachedExact) return cachedExact;
          const cachedPath = await caches.match(url.pathname);
          if (cachedPath) return cachedPath;
          return (await caches.match("./offline.html")) || (await caches.match("./404.html"));
        })
    );
    return;
  }

  // للأصول المحلية (CSS / JS / Icons): Network-First للحصول على التحديثات فوراً مع Fallback سريع للكاش
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.ok && res.type === "basic") {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(req))
  );
});
