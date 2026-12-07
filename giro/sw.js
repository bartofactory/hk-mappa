const VER = 35;
const APP_CACHE = `atlantis-app-${VER}`;
const IMAGE_CACHE = "atlantis-images";
const PHOTO_CACHE = "atlantis-photos";
const TILE_CACHE = "atlantis-tiles";
const LIMITS = { [PHOTO_CACHE]: 400, [TILE_CACHE]: 800 };
const NETWORK_TIMEOUT_MS = 4000;
const BASE = new URL("./", self.location).href;

importScripts("precache.js");

self.addEventListener("install", event => {
  event.waitUntil(caches.open(APP_CACHE)
    .then(cache => cache.addAll(self.PRECACHE.map(path => new Request(path, { cache: "reload" }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener("activate", event => {
  event.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(key => (key.startsWith("atlantis-app-") && key !== APP_CACHE) || key.startsWith("giro-")).map(key => caches.delete(key))))
    .then(() => self.clients.claim()));
});

const withoutSearch = url => url.split("?")[0];

async function networkFirst(request) {
  const cache = await caches.open(APP_CACHE);
  const key = withoutSearch(request.url);
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), NETWORK_TIMEOUT_MS);
    const response = await fetch(request.url, { signal: controller.signal, cache: "no-store", credentials: "same-origin" });
    clearTimeout(timer);
    if (response.ok) await cache.put(key, response.clone());
    return response;
  } catch (error) {
    const cached = await cache.match(key) ?? (request.mode === "navigate" ? await cache.match(BASE) : undefined);
    if (cached) return cached;
    throw error;
  }
}

async function cacheFirst(request, cacheName) {
  const cached = await caches.match(request, { ignoreSearch: cacheName !== TILE_CACHE });
  if (cached) return cached;
  const cache = await caches.open(cacheName);
  const response = await fetch(request);
  if (response.ok) {
    await cache.put(request, response.clone());
    const limit = LIMITS[cacheName];
    if (limit) cache.keys().then(keys => keys.slice(0, Math.max(0, keys.length - limit)).forEach(key => cache.delete(key)));
  }
  return response;
}

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.href.startsWith(BASE)) {
    const path = url.pathname.slice(new URL(BASE).pathname.length);
    if (path === "version.json" || path === "sw.js") return;
    if (/^destinations\/[^/]+\/img\/|^icons\/|^vendor\//.test(path)) { event.respondWith(cacheFirst(request, IMAGE_CACHE)); return; }
    if (path === "" || path === "index.html" || /\.(js|css|json|webmanifest)$/.test(path)) { event.respondWith(networkFirst(request)); return; }
    return;
  }
  if (url.hostname === "upload.wikimedia.org" || url.hostname === "thumb.wikimedia.org") { event.respondWith(cacheFirst(request, PHOTO_CACHE)); return; }
  if (url.hostname === "tile.openstreetmap.org") event.respondWith(cacheFirst(request, TILE_CACHE));
});
