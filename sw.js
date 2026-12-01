/* Service worker: la app funciona sin conexión (en el monte). Sube CACHE al publicar cambios. */
const CACHE = 'gulets-v19';
const RUNTIME = 'gulets-runtime';
const ASSETS = [
  './', 'index.html', 'manifest.webmanifest', 'css/styles.css',
  'js/i18n.js', 'js/data.js', 'js/charts.js', 'js/recipes.js', 'js/recipes-more.js', 'js/recipes-extra.js', 'js/recipes-4.js', 'js/culinary.js', 'js/app.js',
  'js/cloud.js', 'js/firebase-config.js',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png'
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== RUNTIME).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

const networkFirst = (req, cacheName) => fetch(req).then(res => {
  if (res.ok || res.type === 'opaque') { const copy = res.clone(); caches.open(cacheName).then(c => c.put(req, copy)); }
  return res;
}).catch(() => caches.match(req, { ignoreSearch: true }));

const cacheFirst = (req, cacheName) => caches.match(req).then(hit => hit || fetch(req).then(res => {
  if (res.ok || res.type === 'opaque') { const copy = res.clone(); caches.open(cacheName).then(c => c.put(req, copy)); }
  return res;
}));

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Archivos de la app: red primero (actualizaciones), caché si no hay conexión
  if (url.origin === location.origin) {
    e.respondWith(networkFirst(req, CACHE).then(r => r || caches.match('index.html')));
    return;
  }
  // Librería de Firebase (versión fija): caché primero
  if (url.hostname === 'www.gstatic.com' && url.pathname.startsWith('/firebasejs/')) {
    e.respondWith(cacheFirst(req, RUNTIME));
    return;
  }
  // Librería del mapa (versión fija) y teselas del mapa: caché primero
  if ((url.hostname === 'unpkg.com' && url.pathname.startsWith('/leaflet@')) || url.hostname === 'tile.openstreetmap.org') {
    e.respondWith(cacheFirst(req, RUNTIME));
    return;
  }
  // Fotos de Wikimedia: caché primero; descripciones de Wikipedia: red primero
  if (url.hostname.endsWith('wikimedia.org')) { e.respondWith(cacheFirst(req, RUNTIME)); return; }
  if (url.hostname.endsWith('.wikipedia.org') && url.pathname.startsWith('/api/rest_v1/page/summary/')) {
    e.respondWith(networkFirst(req, RUNTIME));
  }
  // Resto (Firebase Auth / Firestore): sin intervenir
});
