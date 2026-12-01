// Service worker de la app instalable. Guarda en caché lo que se va cargando para que el
// juego abra rápido y funcione sin conexión una vez visitado.
// - Páginas (navegación): siempre la red; la copia guardada solo si no hay conexión. Nunca se
//   guarda ni se sirve una respuesta redirigida: en una navegación eso deja la app sin abrir.
// - Resto de archivos del mismo sitio: la copia guardada al instante y se actualiza por detrás.
// Subir la versión borra las copias anteriores.
const CACHE = 'alambique-v3';

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(['./index.html'])).catch(() => {}).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  // Solo GET del propio sitio y dentro del alcance; las peticiones por rangos (audio) no se guardan.
  if (req.method !== 'GET' || url.origin !== location.origin || !url.href.startsWith(self.registration.scope) || req.headers.has('range')) return;
  // El manifiesto va siempre a la red: si se sirve una copia vieja, Chrome instala la app con datos antiguos.
  if (url.pathname.endsWith('.webmanifest')) return;

  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).catch(() => caches.match('./index.html').then((r) => r || Response.error())));
    return;
  }

  e.respondWith(caches.open(CACHE).then((c) => c.match(req).then((guardada) => {
    const red = fetch(req).then((r) => {
      if (r.ok && r.status === 200 && !r.redirected && r.type === 'basic') c.put(req, r.clone());
      return r;
    });
    if (guardada) { red.catch(() => {}); return guardada; }
    return red;
  })));
});
