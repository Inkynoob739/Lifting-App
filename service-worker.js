const APP_VERSION = "0.3.1";
const CACHE_NAME = `liftio-v${APP_VERSION}`;
const SUPABASE_MODULE = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
const APP_SHELL = [
  "./", "./index.html", `./style.css?v=${APP_VERSION}`, `./manifest.json?v=${APP_VERSION}`,
  `./app.js?v=${APP_VERSION}`, "./changelog.js", "./celebration.js", "./workout.js", "./guided-session.js", "./home.js",
  "./history.js", "./progress.js", "./calendar.js", "./nutrition.js",
  "./storage.js", "./records.js", "./backup.js", "./auth.js", "./cloud.js",
  "./personalization.js", "./onboarding.js", "./icons/favicon.svg", "./icons/icon-192.png", "./icons/icon-512.png", `./icons/ui-icons.svg?v=${APP_VERSION}`
];

self.addEventListener("message", event => {
  if (event.data?.type === "SKIP_WAITING") self.skipWaiting();
  if (event.data?.type === "GET_VERSION") {
    event.ports?.[0]?.postMessage({ version: APP_VERSION });
  }
});

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(APP_SHELL);
    try {
      await cache.add(SUPABASE_MODULE);
    } catch (error) {
      console.warn("Supabase module could not be pre-cached:", error);
    }
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys.filter(key => key.startsWith("liftio-") && key !== CACHE_NAME)
          .map(key => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

// Prefer fresh files whenever online, but fall back to the app cache when offline.
// This prevents an old cached JavaScript module from silently winning over a release.
self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);
  const isAppOrigin = url.origin === self.location.origin;
  const isSupabaseCdn = url.hostname === "cdn.jsdelivr.net";

  if (request.method !== "GET" || (!isAppOrigin && !isSupabaseCdn)) return;

  event.respondWith((async () => {
    try {
      const response = await fetch(request, { cache: "no-store" });
      if (response.ok) {
        const cache = await caches.open(CACHE_NAME);
        try {
          await cache.put(request, response.clone());
        } catch (error) {
          console.warn("Could not refresh cached app resource:", request.url, error);
        }
      }
      return response;
    } catch (error) {
      const cached = await caches.match(request);
      if (cached) return cached;

      if (request.mode === "navigate") {
        const fallback = await caches.match("./index.html") || await caches.match("./");
        if (fallback) return fallback;
      }

      throw error;
    }
  })());
});
