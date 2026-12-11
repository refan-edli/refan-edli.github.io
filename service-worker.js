const CACHE_PREFIX = "ai-chess-companion-pwa-";
const CACHE_NAME = "ai-chess-companion-pwa-v244-move-sound-150ms-before-landing";
const CORE_FILES = [
  "./",
  "./index.html",
  "./manifest.webmanifest"
];

const OPTIONAL_FILES = [
  "./IMG_1220.png",
  "./puzzle-levels.json",
  "./queen-white.svg",
  "./queen-black.svg",
  "./stockfish-19-lite-single.js",
  "./stockfish-19-lite-single.wasm",
  "./chess-0.10.3.js",
  "./three.min.js",
  "./piece3d-engine.js",
  "./piece3d-glb-engine.js",
  "./piece3d-glb-engine-module.js",
  "./piece3d-glb-board-engine.js",
  "./piece3d-glb-board-engine-module.js",
  "./GLTFLoader.js",
  "./BufferGeometryUtils.js",
  "./three-bridge.js",
  "./THREE-LICENSE.txt",
  "./assets/move_20261210_220937.mp3",
  "./assets/black%20move_20261210_220937.mp3",
  "./assets/capture_20261210_220936.mp3",
  "./assets/castling_20261210_220937.mp3",
  "./assets/promotion_20261210_220937.mp3",
  "./assets/check_20261210_220937.mp3",
  "./assets/checkmate_20261211_072916.mp3"
];

const EXTERNAL_ASSETS = [];

function isCacheableResponse(response, allowOpaque = false) {
  if (!response) return false;
  if (response.status !== 200 && !(allowOpaque && response.type === "opaque")) return false;
  if (response.headers && /no-store|private/i.test(response.headers.get("cache-control") || "")) return false;
  return true;
}

function canCacheRequest(request) {
  return request.method === "GET" &&
    !request.headers.has("range") &&
    !request.headers.has("authorization") &&
    !["no-store", "reload", "no-cache"].includes(request.cache);
}

async function putInCache(cache, request, response, allowOpaque = false) {
  if (!isCacheableResponse(response, allowOpaque)) return;
  try {
    await cache.put(request, response.clone());
  } catch (error) {
    // Cache failure must never prevent the requested resource from loading.
    console.warn("Cache write skipped:", error);
  }
}

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(async cache => {
        try {
          await cache.addAll(CORE_FILES);
        } catch (error) {
          await caches.delete(CACHE_NAME);
          throw error;
        }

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
      .then(keys => Promise.allSettled(
        keys.filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
          .map(key => caches.delete(key))
      ))
      .then(results => {
        const failed = results.filter(result => result.status === "rejected").length;
        if (failed) console.warn("Sebagian cache lama belum terhapus:", failed);
      })
      .catch(error => {
        console.warn("Pembersihan cache lama dilewati:", error);
      })
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (!canCacheRequest(request)) return;

  const url = new URL(request.url);
  const isSameOrigin = url.origin === self.location.origin;
  const isApprovedExternalAsset = EXTERNAL_ASSETS.includes(url.href);

  if (!isSameOrigin && !isApprovedExternalAsset) return;

  event.respondWith((async () => {
    let cache;
    try {
      cache = await caches.open(CACHE_NAME);
    } catch (error) {
      // If Cache Storage is unavailable, load directly from the network.
      return fetch(request);
    }

    if (isSameOrigin && request.mode === "navigate") {
      try {
        const response = await fetch(request);
        const contentType = response.headers.get("content-type") || "";
        if (response.ok && contentType.includes("text/html")) {
          await putInCache(cache, "./index.html", response);
        }
        return response;
      } catch (error) {
        try {
          const offlinePage = await cache.match("./index.html");
          if (offlinePage) return offlinePage;
        } catch (cacheError) {
          console.warn("Halaman offline dari cache tidak tersedia:", cacheError);
        }
        return new Response("Aplikasi sedang offline. Hubungkan internet lalu coba lagi.", {
          status: 503,
          headers: { "Content-Type": "text/plain; charset=utf-8" }
        });
      }
    }

    // Puzzle bank is shared by every account/device. Prefer the canonical GitHub Pages copy online.
    // Keep the last verified copy only as an offline fallback.
    const puzzleBankPath = new URL("./puzzle-levels.json", self.registration.scope).pathname;
    if (isSameOrigin && url.pathname === puzzleBankPath) {
      try {
        const freshPuzzleBank = await fetch(request, { cache: "no-cache" });
        await putInCache(cache, request, freshPuzzleBank);
        return freshPuzzleBank;
      } catch (networkError) {
        const offlinePuzzleBank = await cache.match(request);
        if (offlinePuzzleBank) return offlinePuzzleBank;
        throw networkError;
      }
    }

    let cached = null;
    try {
      cached = await cache.match(request);
    } catch (error) {
      // A cache lookup failure should fall through to the network.
      console.warn("Cache lookup skipped:", error);
    }
    if (cached) return cached;

    try {
      const response = await fetch(request);
      await putInCache(cache, request, response, !isSameOrigin);
      return response;
    } catch (error) {
      throw error;
    }
  })());
});
