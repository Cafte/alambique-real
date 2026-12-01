// Service worker de la app instalable. Guarda en caché lo que se va cargando para que el
// juego abra rápido y funcione sin conexión una vez visitado.
// - Páginas (navegación): primero la red, si no hay conexión la copia guardada.
// - Resto de archivos del mismo sitio: la copia guardada al instante y se actualiza por detrás.
const CACHE = 'alambique-v1';

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(['./', './index.html', './manifest.webmanifest'])).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  // Solo GET del propio sitio; las peticiones por rangos (audio) no se pueden guardar.
  if (req.method !== 'GET' || url.origin !== location.origin || req.headers.has('range')) return;

  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then((r) => {
      const copia = r.clone();
      caches.open(CACHE).then((c) => c.put(req, copia));
      return r;
    }).catch(() => caches.match(req).then((r) => r || caches.match('./index.html'))));
    return;
  }

  e.respondWith(caches.open(CACHE).then((c) => c.match(req).then((guardada) => {
    const red = fetch(req).then((r) => {
      if (r.ok && r.status === 200) c.put(req, r.clone());
      return r;
    }).catch(() => guardada);
    return guardada || red;
  })));
});
