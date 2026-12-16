const CACHE_NAME = "liftio-v0.2.5.1";
const SUPABASE_MODULE = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
const APP_SHELL = [
  "./", "./index.html", "./style.css?v=0.2.5.1", "./manifest.json?v=0.2.5.1",
  "./app.js?v=0.2.5.1", "./changelog.js", "./celebration.js", "./workout.js", "./guided-session.js", "./home.js",
  "./history.js", "./progress.js", "./calendar.js", "./nutrition.js",
  "./storage.js", "./records.js", "./backup.js", "./auth.js", "./cloud.js",
  "./icons/favicon.svg", "./icons/icon-192.png", "./icons/icon-512.png", "./icons/ui-icons.svg?v=0.2.5.1"
];

self.addEventListener("message", event => {
  if (event.data?.type === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(APP_SHELL);
    try { await cache.add(SUPABASE_MODULE); }
    catch (error) { console.warn("Supabase module could not be pre-cached:", error); }
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys =>
    Promise.all(keys.filter(key => key.startsWith("liftio-") && key !== CACHE_NAME)
      .map(key => caches.delete(key)))
  ).then(() => self.clients.claim()));
});

self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);
  const isAppOrigin = url.origin === self.location.origin;
  const isSupabaseCdn = url.hostname === "cdn.jsdelivr.net";
  if (request.method !== "GET" || (!isAppOrigin && !isSupabaseCdn)) return;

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
