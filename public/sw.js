// Service worker: network first, app shell from cache when offline, never caches API calls.
const VERSION = "ab-v11";
const SHELL = [
  "/",
  "/index.html",
  "/app.js",
  "/boardroom.js",
  "/share.js",
  "/styles.css",
  "/manifest.webmanifest",
  "/icons/icon.svg",
  "/icons/lat-mark.svg",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/apple-touch-icon.png",
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin || url.pathname.startsWith("/api/") || url.pathname.startsWith("/.netlify/")) return;

  // Everything (pages and app files): network first, so a new deploy shows up on the next
  // load instead of one visit late. The cache is only the offline fallback.
  e.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          const key = req.mode === "navigate" ? "/index.html" : req;
          caches.open(VERSION).then((c) => c.put(key, copy));
        }
        return res;
      })
      .catch(() => caches.match(req.mode === "navigate" ? "/index.html" : req)),
  );
});
