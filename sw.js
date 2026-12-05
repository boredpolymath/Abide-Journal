const version = "abide-journal-v27";
const CACHE_PREFIX = "abide-journal:" + self.registration.scope + ":";
const CACHE = CACHE_PREFIX + version;
const files = [
  "./index.html", "./analytics.js", "./analytics.css", "./style.css", "./data.js", "./app.js", "./manifest.webmanifest",
  "./assets/dawn.jpg", "./assets/mobile-dawn.jpg", "./assets/google-sans-flex-400.woff2",
  "./assets/google-sans-flex-500.woff2", "./assets/icon-192.png", "./assets/icon-512.png",
  "./assets/morning-star-light.png", "./assets/morning-star-dark.png",
  "./assets/favicon.ico", "./assets/apple-touch-icon.png",
];
const known = new Set(files.map(file => new URL(file,self.registration.scope).href));

self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE).then(cache =>
    cache.addAll(files.map(file => new Request(file,{cache:"reload"})))));
});
self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key !== CACHE && key.startsWith(CACHE_PREFIX)) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});
self.addEventListener("message",event => {
  if (event.data === "activate") event.waitUntil(self.skipWaiting());
});
self.addEventListener("fetch",event => {
  const {request} = event;
  if (request.method !== "GET" || !request.url.startsWith(self.registration.scope)) return;
  const page = request.mode === "navigate";
  if (!page && !known.has(request.url)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(page ? new URL("index.html", self.registration.scope).href : request);
    if (cached) return cached;
    try { return await fetch(request); }
    catch (error) {
      if (!page) throw error;
      return new Response('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Journal unavailable</title><main><h1>The journal is unavailable offline</h1><p>Open the app once while the local server is reachable to prepare this browser for offline use.</p><a href="./">Try again</a></main>', {
        status:503,headers:{"Content-Type":"text/html; charset=utf-8"},
      });
    }
  })());
});
