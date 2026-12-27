// Offline support: the newest version when online, the saved copy when offline or on a very slow connection.
// Cache names start with "ccna-" because all the apps on this web address share one cache storage.
const SHELL = 'ccna-shell-v1';
const FONTS = 'ccna-fonts-v1';
const FILES = ['./', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(SHELL).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('ccna-') && k !== SHELL && k !== FONTS) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (/^fonts\.(googleapis|gstatic)\.com$/.test(url.host)) {
    e.respondWith(caches.open(FONTS).then(async (c) => {
      const hit = await c.match(req.url);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok || res.type === 'opaque') c.put(req.url, res.clone());
      return res;
    }));
    return;
  }
  if (url.origin !== location.origin) return;
  e.respondWith(caches.open(SHELL).then(async (c) => {
    const key = req.mode === 'navigate' ? './' : req;
    const saved = () => c.match(key, { ignoreSearch: true });
    const network = fetch(req, { cache: 'no-cache' }).then(async (res) => {
      if (res.ok) { c.put(key, res.clone()); return res; }
      return (await saved()) || res;
    });
    const slow = new Promise((r) => setTimeout(r, 3000)).then(saved);
    try { return await Promise.race([network, slow.then((hit) => hit || network)]); }
    catch { return (await saved()) || Response.error(); }
  }));
});
