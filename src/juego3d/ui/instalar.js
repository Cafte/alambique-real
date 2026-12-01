// Instalar el juego como app (PWA) en el teléfono o el computador.
// Android/Chrome/Edge: se guarda el evento beforeinstallprompt y se lanza desde el menú.
// iPhone/iPad (Safari no tiene ese evento): se explica «Compartir → Añadir a pantalla de inicio».
let aviso = null;
const oyentes = new Set();
// Se avisa sobre una copia: si un oyente se quita y se vuelve a añadir mientras se recorre el Set,
// forEach lo visitaría otra vez sin fin (eso congelaba el menú en el PC al llegar beforeinstallprompt).
const avisar = () => [...oyentes].forEach((f) => { try { f(); } catch (e) { console.warn('[PWA]', e); } });

export const esApp = () => matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches || navigator.standalone === true;
export const esIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/** 'aviso' si el navegador ofrece instalar, 'ios' si hay que hacerlo a mano, null si no aplica. */
export function modoInstalar() {
  if (esApp()) return null;
  if (aviso) return 'aviso';
  if (esIOS()) return 'ios';
  return null;
}

export async function instalar() {
  if (!aviso) return false;
  const a = aviso;
  aviso = null;
  a.prompt();
  const { outcome } = await a.userChoice;
  avisar();
  return outcome === 'accepted';
}

/** Avisa cuando cambia la disponibilidad (para redibujar el menú). */
export function alCambiar(f) { oyentes.add(f); return () => oyentes.delete(f); }

export function prepararInstalacion() {
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); aviso = e; avisar(); });
  addEventListener('appinstalled', () => { aviso = null; avisar(); });
  // Abierta como app: al primer toque pasa a pantalla completa y gira a horizontal. Se hace desde
  // el juego y no con «display: fullscreen» en el manifiesto porque en algunos Android (HyperOS
  // en un POCO X8 Pro) la app instalada a pantalla completa se quedaba en negro y no abría.
  if (esApp()) addEventListener('pointerdown', () => {
    const girar = () => { try { screen.orientation?.lock?.('landscape')?.catch?.(() => {}); } catch { /* sin bloqueo */ } };
    try {
      const p = document.fullscreenElement ? null : document.documentElement.requestFullscreen?.({ navigationUI: 'hide' });
      if (p?.then) p.then(girar, girar); else girar();
    } catch { girar(); }
  }, { once: true });
  // El service worker solo en producción, para no estorbar la recarga en caliente de Vite.
  if ('serviceWorker' in navigator && import.meta.env?.PROD) {
    addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch((err) => console.warn('[PWA] sin service worker:', err)));
  }
}
