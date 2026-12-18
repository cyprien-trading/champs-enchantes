// Garde le jeu sur l'iPhone pour qu'il marche sans internet.
const CACHE = 'champs-enchantes-v5';
const FILES = [
  './', './index.html', './style.css', './manifest.webmanifest',
  './js/main.js', './js/data.js', './js/save.js', './js/models.js', './js/world.js', './js/plants.js',
  './js/controls.js', './js/audio.js', './js/ui.js', './js/eggs.js',
  './js/forms.js', './js/styles.js', './js/oeufs.js', './js/oeufs3d.js', './js/cultures.js',
  './js/laine.js', './js/laine-objets.js', './js/laine-champs.js',
  './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png',
  'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js',
  'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/utils/BufferGeometryUtils.js',
  'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/geometries/RoundedBoxGeometry.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(FILES.map(f => c.add(f).catch(() => null)))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Réseau d'abord pour les fichiers du jeu (mises à jour), cache si hors ligne. Cache d'abord pour three.js.
// « no-cache » : on redemande toujours au serveur si le fichier a changé, pour ne jamais mélanger
// des fichiers d'une ancienne et d'une nouvelle version après une mise à jour.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  const isCdn = url.hostname === 'cdn.jsdelivr.net';
  if (isCdn) {
    e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(res => { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return res; })));
    return;
  }
  if (url.origin !== location.origin) return;
  const fresh = e.request.mode === 'navigate' ? new Request(e.request.url, { cache: 'no-cache' }) : new Request(e.request, { cache: 'no-cache' });
  e.respondWith(fetch(fresh).then(res => { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return res; })
    .catch(() => caches.match(e.request, { ignoreSearch: true })));
});
