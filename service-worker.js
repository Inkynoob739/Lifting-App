const CACHE_NAME = "liftio-v0.2.1";
const APP_SHELL = [
  "./", "./index.html", "./style.css?v=0.2.1", "./manifest.json?v=0.2.1",
  "./app.js?v=0.2.1", "./workout.js", "./guided-session.js", "./home.js",
  "./history.js", "./progress.js", "./calendar.js", "./nutrition.js",
  "./storage.js", "./records.js", "./backup.js", "./auth.js", "./cloud.js"
];

self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache =>
    cache.addAll(APP_SHELL).catch(error => {
      console.warn("Some LIFTIO assets could not be pre-cached:", error);
    })
  ).then(() => self.skipWaiting()));
});

self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys =>
    Promise.all(keys.filter(key => key.startsWith("liftio-") && key !== CACHE_NAME)
      .map(key => caches.delete(key)))
  ).then(() => self.clients.claim()));
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) return;
  if (request.mode === "navigate") {
    event.respondWith(fetch(request).then(response => {
      const copy = response.clone();
      caches.open(CACHE_NAME).then(cache => cache.put("./index.html", copy));
      return response;
    }).catch(async () => (await caches.match(request)) || (await caches.match("./index.html"))));
    return;
  }
  event.respondWith(caches.match(request).then(cached => {
    if (cached) return cached;
    return fetch(request).then(response => {
      if (response.ok) {
        const copy = response.clone();
        caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
      }
      return response;
    });
  }));
});
