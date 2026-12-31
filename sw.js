importScripts("./offline-assets.js");

const scope = self.registration.scope;
const prefix = `cicek-koyu:${scope}:`;
const cacheName = prefix + OFFLINE_VERSION;
const home = new URL("index.html", scope).href;
const assets = new Set(OFFLINE_ASSETS.map(path => new URL(path, scope).href));
const icon = new URL("app-icon-192.png", scope).href;

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    try {
      // Fetch the snapshot from this release without reusing stale CDN/browser assets.
      const urls = [...assets];
      for (let i = 0; i < urls.length; i += 8) {
        const results = await Promise.allSettled(urls.slice(i, i + 8).map(async url => {
          const fresh = new URL(url);
          fresh.searchParams.set("release", OFFLINE_VERSION);
          const response = await fetch(fresh, { cache: "reload" });
          if (!response.ok) throw new Error(`Could not cache ${url}`);
          await cache.put(url, response);
        }));
        const failed = results.find(result => result.status === "rejected");
        if (failed) throw failed.reason;
      }
    } catch (error) {
      await caches.delete(cacheName);
      throw error;
    }
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith(prefix) && name !== cacheName) await caches.delete(name);
    }
    await self.clients.claim();
  })());
});

self.addEventListener("message", event => {
  if (event.data === "activate-update") event.waitUntil(self.skipWaiting());
});

self.addEventListener("fetch", event => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  url.search = "";
  const target = url.href === scope ? home : url.href;
  if (!assets.has(target)) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    return await cache.match(target) ?? fetch(event.request);
  })());
});

self.addEventListener("push", event => {
  let message;
  try { message = event.data?.json(); } catch { /* Use the default reminder. */ }
  const nightly = message?.kind === "nightly";
  event.waitUntil(self.registration.showNotification(
    typeof message?.title === "string" ? message.title : "Bugün Ne Yapsam?",
    {
      body: typeof message?.body === "string" ? message.body : "Çiçek Köyü’nde bugün sana güzel bir fikir var. 🌸",
      icon,
      tag: nightly ? "cicek-koyu-nightly" : "cicek-koyu-daily",
      data: { nightly },
    }
  ));
});

self.addEventListener("notificationclick", event => {
  event.notification.close();
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const game = windows.find(client => [scope, home].includes(client.url.split(/[?#]/, 1)[0]));
    const nightly = event.notification.data?.nightly === true;
    if (game) {
      if (nightly) game.postMessage("open-night-checklist");
      return game.focus();
    }
    return self.clients.openWindow(nightly ? new URL("?gece=1", scope).href : scope);
  })());
});
