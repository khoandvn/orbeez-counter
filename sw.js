// Lưu app vào máy để "Đếm Offline" mở được cả khi mất mạng.
// Có mạng: luôn lấy bản mới nhất. Mất mạng hoặc mạng quá chậm: dùng bản đã lưu.
const CACHE_PREFIX = 'hunex-counter-';
const CACHE = CACHE_PREFIX + 'v2';
const FILES = [
  './',
  'bo-dem.js',
  'models/khoen-chu-d.bin',
  'manifest.json',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'icons/apple-touch-icon.png'
];
const NETWORK_TIMEOUT_MS = 4000;

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(FILES.map(f => new Request(f, { cache: 'no-cache' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  // Chỉ xóa cache cũ của app này (các trang GitHub Pages khác dùng chung tên miền)
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith(CACHE_PREFIX) && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  const scope = self.registration.scope;
  if (req.method !== 'GET') return;

  const url = req.url.split(/[?#]/)[0];
  const isPage = url === scope || url === scope + 'index.html';
  const key = isPage ? scope : url;
  if (!isPage && !FILES.some(f => new URL(f, scope).href === url)) return; // Gemini API... đi thẳng ra mạng

  const network = fetch(key, { cache: 'no-cache' }).then(async res => {
    if (res.ok) await (await caches.open(CACHE)).put(key, res.clone());
    return res;
  });
  event.waitUntil(network.catch(() => {}));

  event.respondWith((async () => {
    const cached = await (await caches.open(CACHE)).match(key);
    if (!cached) return network;
    const timeout = new Promise(resolve => setTimeout(resolve, NETWORK_TIMEOUT_MS, cached));
    return Promise.race([network.then(res => (res.ok ? res : cached), () => cached), timeout]);
  })());
});
