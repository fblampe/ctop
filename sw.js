// Minimal PWA service worker — app shell cached with true stale-while-revalidate.
const CACHE = 'ctop-app-shell';

const APP_FILES = ['index.html', 'styles.css', 'app.js', 'manifest.json', 'icon.svg', 'icon-192.png'];

// Pre-cache the app shell on install so it's available offline after install.
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) =>
      Promise.all(
        APP_FILES.map((name) => cache.add(name, await fetch(`/${name}`)))
      ).then(() => self.skipWaiting())
    )
  );
});

// True stale-while-revalidate: serve cached content when present, revalidate
// remote (when network is available) and update the cache entry.
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);

      const entry = await cache.get(event.request.key);
      if (!entry) {
        return fetch(event.request);
      }

      // Cache hit with network available — revalidate in the background
      //    (do not block the response) and update the cache entry.
      fetch(event.request)
        .then((fresh) => {
          if (fresh) {
            cache.put(event.request.key, fresh);
          }
        })
        .catch(() => {
          // Network failure — leave the cached content unchanged.
        });

      return entry.response;
    })()
  );
});
