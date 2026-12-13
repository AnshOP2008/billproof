/**
 * BillProof's service worker: once the app has been opened, it opens again without a network.
 * Receipts, corrections and saved exchange rates already live in IndexedDB on the device; this
 * keeps the app's own files too.
 *
 * - Pages: network first, so a new version is used as soon as it is online; the saved copy is
 *   the fallback when offline.
 * - Built files (/_next/static, content-hashed), the OCR engine, samples and the icon: cache
 *   first, since a given URL never changes.
 * - Never cached: /api/ (AI reads, answers, rates of the moment) and other sites.
 */
const CACHE = "billproof-shell-v1";
const SHELL = ["/"];
const IMMUTABLE = ["/_next/static/", "/vendor/", "/samples/", "/icon.svg", "/manifest.webmanifest"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (
    request.method !== "GET" ||
    url.origin !== self.location.origin ||
    url.pathname.startsWith("/api/")
  ) {
    return;
  }
  if (request.mode === "navigate") {
    event.respondWith(networkFirst(request));
  } else if (IMMUTABLE.some((prefix) => url.pathname.startsWith(prefix))) {
    event.respondWith(cacheFirst(request));
  }
});

async function networkFirst(request) {
  const cache = await caches.open(CACHE);
  try {
    const response = await fetch(request);
    if (response.ok) {
      await cache.put(request, response.clone());
    }
    return response;
  } catch (error) {
    const saved = (await cache.match(request)) ?? (await cache.match("/"));
    if (saved !== undefined) {
      return saved;
    }
    throw error;
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE);
  const saved = await cache.match(request);
  if (saved !== undefined) {
    return saved;
  }
  const response = await fetch(request);
  if (response.ok) {
    await cache.put(request, response.clone());
  }
  return response;
}
