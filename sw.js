const CACHE = "sevex6-v13";
const CORE = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./asav-validator.js",
  "./asav-codec.js",
  "./intelligence.js",
  "./vehicle-manager.js",
  "./wardrobe-manager.js",
  "./save-groups.js",
  "./vehicle-3d.js",
  "./vendor/ui/vendor/three/build/three.module.min.js",
  "./vendor/ui/vendor/three/examples/jsm/loaders/GLTFLoader.js",
  "./vendor/ui/vendor/three/examples/jsm/controls/OrbitControls.js",
  "./vendor/ui/vendor/three/examples/jsm/utils/BufferGeometryUtils.js",
  "./vendor/ui/vendor/meshoptimizer/meshopt_decoder_reference.js",
  "./vehicle-catalog.json"
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(CORE))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys
          .filter(key => key.startsWith("sevex6-") && key !== CACHE)
          .map(key => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then(response => {
          const copy = response.clone();
          caches.open(CACHE).then(cache => cache.put("./index.html", copy));
          return response;
        })
        .catch(async () => {
          const cache = await caches.open(CACHE);
          return (await cache.match("./index.html")) || Response.error();
        })
    );
    return;
  }

  event.respondWith(
    caches.open(CACHE).then(async cache => {
      const cached = await cache.match(request);
      if (cached) return cached;
      const response = await fetch(request);
      if (response.ok) await cache.put(request, response.clone());
      return response;
    })
  );
});
