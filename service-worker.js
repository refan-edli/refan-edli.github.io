const CACHE_NAME = "ai-chess-companion-pwa-v107";
const CORE_FILES = [
  "./",
  "./index.html",
  "./manifest.webmanifest"
];

const OPTIONAL_FILES = [
  "./IMG_1208.png",
  "./puzzle-levels.json",
  "./queen-white.svg",
  "./queen-black.svg",
  "./stockfish-19-lite-single.js",
  "./stockfish-19-lite-single.wasm"
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(async cache => {
        // Install gagal dengan aman jika app shell inti tidak tersedia.
        // Aset tambahan tetap dicoba satu per satu agar kegagalannya
        // tidak membatalkan seluruh instalasi.
        await cache.addAll(CORE_FILES);
        const results = await Promise.allSettled(
          OPTIONAL_FILES.map(file => cache.add(file))
        );
        const failed = results.filter(result => result.status === "rejected").length;
        if (failed) {
          console.warn("Beberapa aset tambahan belum tersimpan di cache:", failed);
        }
      })
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys.filter(key => key.startsWith("ai-chess-companion-pwa-") && key !== CACHE_NAME)
          .map(key => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);

  if (url.origin === self.location.origin) {
    if (request.mode === "navigate") {
      event.respondWith(
        fetch(request)
          .then(response => {
            if (response.ok) {
              const copy = response.clone();
              event.waitUntil(
                caches.open(CACHE_NAME)
                  .then(cache => cache.put("./index.html", copy))
                  .catch(() => {})
              );
            }
            return response;
          })
          .catch(() => caches.match("./index.html"))
      );
      return;
    }
    event.respondWith(
      caches.match(request).then(cached => {
        if (cached) return cached;
        return fetch(request).then(response => {
          if (response.ok) {
            const copy = response.clone();
            event.waitUntil(
              caches.open(CACHE_NAME)
                .then(cache => cache.put(request, copy))
                .catch(() => {})
            );
          }
          return response;
        });
      })
    );
    return;
  }

  event.respondWith(
    caches.match(request).then(cached => {
      if (cached) return cached;
      return fetch(request).then(response => {
        if (response.ok || response.type === "opaque") {
          const copy = response.clone();
          event.waitUntil(
            caches.open(CACHE_NAME)
              .then(cache => cache.put(request, copy))
              .catch(() => {})
          );
        }
        return response;
      });
    })
  );
});