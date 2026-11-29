/*
 * The service worker of the installable clients (panel and portal), registered by core `registerServiceWorker`.
 * - Pages always come from the network, so a deploy reaches people at once. With no connection, the offline page shows.
 * - Built files under /assets/ carry a content hash and never change, so they are kept and served from the cache:
 *   the app starts fast on a slow connection. The oldest are dropped past ASSET_LIMIT, since every deploy adds new ones.
 * - The API, the websocket and other files are never touched: they go to the network as if there were no worker.
 */

const SHELL_CACHE = "kudoo-shell-v1";
const ASSET_CACHE = "kudoo-assets";
const OFFLINE_URL = "/pwa/offline.html";
const SHELL_FILES = [OFFLINE_URL, "/pwa/icon-192.png"];
const ASSET_LIMIT = 600;

self.addEventListener("install", (event) => {
    event.waitUntil(
        caches.open(SHELL_CACHE)
            .then((cache) => cache.addAll(SHELL_FILES))
            .then(() => self.skipWaiting()),
    );
});

self.addEventListener("activate", (event) => {
    event.waitUntil((async () => {
        const keep = new Set([SHELL_CACHE, ASSET_CACHE]);
        const names = await caches.keys();
        await Promise.all(names.filter((name) => name.startsWith("kudoo-") && !keep.has(name)).map((name) => caches.delete(name)));
        if (self.registration.navigationPreload) await self.registration.navigationPreload.enable();
        await self.clients.claim();
    })());
});

self.addEventListener("fetch", (event) => {
    const request = event.request;
    if (request.method !== "GET") return;
    const url = new URL(request.url);
    if (url.origin !== self.location.origin) return;
    if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/ws/")) return;

    if (request.mode === "navigate") {
        event.respondWith(page(event));
        return;
    }
    if (url.pathname.startsWith("/assets/")) {
        event.respondWith(builtFile(request));
    }
});

async function page(event) {
    try {
        const preloaded = await event.preloadResponse;
        return preloaded || await fetch(event.request);
    } catch {
        const offline = await caches.match(OFFLINE_URL);
        return offline || Response.error();
    }
}

async function builtFile(request) {
    const cache = await caches.open(ASSET_CACHE);
    const cached = await cache.match(request);
    if (cached) return cached;
    const response = await fetch(request);
    if (response.ok && response.type === "basic") {
        await cache.put(request, response.clone());
        await trim(cache);
    }
    return response;
}

/** Cache keys come back oldest first, so the files of past deploys go first. */
async function trim(cache) {
    const keys = await cache.keys();
    const excess = keys.length - ASSET_LIMIT;
    for (let index = 0; index < excess; index++) await cache.delete(keys[index]);
}
