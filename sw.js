/* Offline support: serve from the cache at once, refresh the cache in the background.
   A changed file therefore shows up the second time the app is opened with a signal. */
const CACHE = 'fp10u-v12';
const FILES = [
  './', './index.html', './styles.css', './manifest.webmanifest',
  './icons/icon.svg', './icons/icon-180.png', './icons/icon-192.png',
  './icons/icon-512.png', './icons/icon-maskable-512.png',
  './js/util.js', './js/plays-data.js', './js/drills-data.js', './js/storage.js',
  './js/field.js', './js/animation.js', './js/sim3d.js', './js/vendor/three.min.js', './js/playbook.js', './js/defense.js', './js/editor.js',
  './js/timer.js', './js/share.js', './js/vendor/qrcode.js', './js/rotation.js', './js/planner.js', './js/settings.js', './js/app.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => k.startsWith('fp10u-') && k !== CACHE).map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(req, { ignoreSearch: true });
    const refresh = fetch(req.url, { cache: 'no-cache' }).then(async (res) => {
      if (res.ok && !res.redirected) await cache.put(req.url.split('?')[0], res.clone());
      return res;
    });
    if (hit) {
      event.waitUntil(refresh.catch(() => undefined));
      return hit;
    }
    try {
      return await refresh;
    } catch (err) {
      if (req.mode === 'navigate') {
        const shell = await cache.match('./index.html');
        if (shell) return shell;
      }
      return Response.error();
    }
  })());
});
