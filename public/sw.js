const version = "scoutbharat-offline-v5";
const shell = "/offline/index.html";
const assets = [shell, "/offline/offline.css", "/offline/page.js", "/offline/store.js", "/offline/fixtures.js", "/offline/dossier-engine.js"];

self.addEventListener("install", (event) => {
  const requests = assets.map((path) => new Request(path, { credentials: "omit", cache: "reload", redirect: "error" }));
  event.waitUntil(caches.open(version).then((cache) => cache.addAll(requests)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys
    .filter((key) => key.startsWith("scoutbharat-offline-") && key !== version)
    .map((key) => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (assets.includes(url.pathname) && !url.search) {
    event.respondWith(caches.open(version).then(async (cache) => (await cache.match(request)) || fetch(request)));
  } else if (request.mode === "navigate" && url.pathname === "/capture") {
    event.respondWith(fetch(request).catch(async () => (await caches.match(shell, { cacheName: version })) || Response.error()));
  }
});
