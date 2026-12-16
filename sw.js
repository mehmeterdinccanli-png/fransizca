// Çevrimdışı çalışma: önce internetten güncelini dener, yoksa önbellekten açar.
const ONBELLEK = 'fkh-v13';
const DOSYALAR = [
  './', './index.html', './style.css', './app.js', './mantik.js', './data.js',
  './manifest.webmanifest', './icons/icon-180.png', './icons/icon-192.png', './icons/icon-512.png'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(ONBELLEK).then(c => c.addAll(DOSYALAR)));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k !== ONBELLEK).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const istek = e.request;
  if (istek.method !== 'GET' || new URL(istek.url).origin !== location.origin) return;
  e.respondWith(
    fetch(istek, { cache: 'no-cache' })
      .then(yanit => {
        const kopya = yanit.clone();
        caches.open(ONBELLEK).then(c => c.put(istek, kopya));
        return yanit;
      })
      .catch(() => caches.match(istek, { ignoreSearch: true }).then(r => r || caches.match('./index.html')))
  );
});
