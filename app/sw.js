const CACHE = 'thaimap-__VERSION__';
const FILES = ['__FILES__'];

self.addEventListener('install', (e) => {
  const reqs = FILES.map((f) => new Request(f, { cache: 'reload' }));
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(reqs)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('thaimap-') && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || e.request.url.startsWith(new URL('data/', self.registration.scope).href)) return;
  e.respondWith((async () =>
    (await (await caches.open(CACHE)).match(e.request, { ignoreSearch: true })) || fetch(e.request))());
});
