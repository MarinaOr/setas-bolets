/* Service worker: l'app funciona sense connexió (al bosc). Puja CACHE en publicar canvis. */
const CACHE = 'gulets-v22';
const RUNTIME = 'gulets-runtime';
const TILES = 'gulets-tiles';          // mapes descarregats per fer-los servir sense cobertura
const ASSETS = [
  './', 'index.html', 'manifest.webmanifest', 'css/styles.css',
  'js/i18n.js', 'js/data.js', 'js/charts.js', 'js/recipes.js', 'js/recipes-more.js', 'js/recipes-extra.js', 'js/recipes-4.js', 'js/culinary.js', 'js/coords.js', 'js/app.js',
  'js/cloud.js', 'js/firebase-config.js',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png'
];
// Llibreries externes (versió fixa): es desen en instal·lar perquè l'app i el mapa funcionin sense cobertura
const LIBS = [
  'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js',
  'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js',
  'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js',
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css',
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js',
  'https://unpkg.com/leaflet@1.9.4/dist/images/layers.png',
  'https://unpkg.com/leaflet@1.9.4/dist/images/layers-2x.png'
];
self.addEventListener('install', e => {
  e.waitUntil(Promise.all([
    // cache: 'reload' → sempre la versió nova del servidor, no la de la memòria del navegador
    caches.open(CACHE).then(c => c.addAll(ASSETS.map(u => new Request(u, { cache: 'reload' })))),
    caches.open(RUNTIME).then(c => Promise.all(LIBS.map(u => c.match(u).then(hit => hit || fetch(u, { mode: 'cors' })
      .then(r => (r.ok ? c.put(u, r) : null)))))).catch(() => {})
  ]).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => ![CACHE, RUNTIME, TILES].includes(k)).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

const cacheFirst = (req, cacheName) => caches.match(req).then(hit => hit || fetch(req).then(res => {
  if (res.ok || res.type === 'opaque') { const copy = res.clone(); caches.open(cacheName).then(c => c.put(req, copy)); }
  return res;
}));

// Tessel·la de l'IGN: sempre amb CORS (resposta normal, no «opaca»), perquè la pàgina també la pugui llegir
// en descarregar una zona i perquè no ocupi espai de més al dispositiu.
const ignTile = req => caches.open(TILES).then(c => c.match(req.url))
  .then(hit => hit || caches.open(RUNTIME).then(c => c.match(req.url)))
  .then(hit => (hit && hit.type !== 'opaque') ? hit : fetch(req.url, { mode: 'cors', credentials: 'omit' }).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(RUNTIME).then(c => c.put(req.url, copy)); }
    return res;
  }).catch(err => hit || Promise.reject(err)));

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Fitxers de l'app: primer la còpia del dispositiu (s'obre a l'instant, amb cobertura o sense).
  // Les versions noves arriben amb un service worker nou (CACHE), que les baixa en segon pla.
  if (url.origin === location.origin) {
    e.respondWith(caches.open(CACHE)
      .then(c => c.match(req, { ignoreSearch: true }).then(hit => hit || (req.mode === 'navigate' ? c.match('index.html') : null)))
      .then(hit => hit || fetch(req))
      .catch(() => caches.match('index.html')));
    return;
  }
  // Llibreria de Firebase (versió fixa): caché primer
  if (url.hostname === 'www.gstatic.com' && url.pathname.startsWith('/firebasejs/')) {
    e.respondWith(cacheFirst(req, RUNTIME));
    return;
  }
  // Llibreria del mapa (versió fixa) i tessel·les d'OpenStreetMap: caché primer
  if ((url.hostname === 'unpkg.com' && url.pathname.startsWith('/leaflet@')) || url.hostname === 'tile.openstreetmap.org') {
    e.respondWith(cacheFirst(req, RUNTIME));
    return;
  }
  // Mapa topogràfic de l'IGN: primer els mapes descarregats, després la caché i la xarxa
  if (url.hostname === 'www.ign.es' && url.pathname.startsWith('/wmts/')) {
    e.respondWith(ignTile(req));
    return;
  }
  // Lector de text de les fotos (versió fixa): es desa el primer cop que es fa servir
  if (url.hostname === 'cdn.jsdelivr.net' && url.pathname.includes('tesseract.js')) { e.respondWith(cacheFirst(req, RUNTIME)); return; }
  // Fotos de Wikimedia: caché primer; descripcions de Wikipedia: xarxa primer
  if (url.hostname.endsWith('wikimedia.org')) { e.respondWith(cacheFirst(req, RUNTIME)); return; }
  if (url.hostname.endsWith('.wikipedia.org') && url.pathname.startsWith('/api/rest_v1/page/summary/')) {
    e.respondWith(fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(RUNTIME).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true })));
  }
  // Resta (Firebase Auth / Firestore): sense intervenir
});
