const CACHE_NAME = "skyvault-v18";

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
  "./config.js?v=4.1",
  "./app.js?v=4.1",
  "./layout.js?v=4.1",
  "./qr.js?v=4.1",
  "./style.css?v=4.1",
  "./manifest.json?v=4.1",
  "./favicon.ico",
  "./og-cover.png",
  "./profile-cover.png?v=4.1",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/apple-touch-icon.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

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
        .catch(async () =>
          (await caches.match(req)) ||
          (await caches.match(url.pathname)) ||
          (await caches.match("./offline.html")) ||
          (await caches.match("./404.html"))
        )
    );
    return;
  }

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
