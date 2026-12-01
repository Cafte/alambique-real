// Punto de entrada del juego 3D en primera persona (Three.js). La versión 2D original sigue en clasico.html.
import { Juego } from './juego.js';
import { prepararInstalacion } from './ui/instalar.js';

prepararInstalacion();

window.addEventListener('error', (e) => console.error('[ERROR JUEGO 3D]', e.message, e.error?.stack || ''));
window.addEventListener('unhandledrejection', (e) => console.error('[ERROR JUEGO 3D]', e.reason?.message || String(e.reason)));

const juego = new Juego(document.getElementById('juego'));
juego.iniciar();
// Acceso para depuración y pruebas automáticas en el navegador.
window.__alambique = juego;
