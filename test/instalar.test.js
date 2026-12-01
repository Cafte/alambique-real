import test from 'node:test';
import assert from 'node:assert/strict';

test('instalar: el aviso de Chrome no deja en bucle a un oyente que se quita y se vuelve a añadir', async () => {
  // En Node no hay window: se simulan addEventListener y matchMedia lo justo para el módulo.
  const manejadores = {};
  globalThis.addEventListener = (tipo, f) => { manejadores[tipo] = f; };
  globalThis.matchMedia = () => ({ matches: false });
  const { prepararInstalacion, alCambiar, modoInstalar } = await import('../src/juego3d/ui/instalar.js');
  prepararInstalacion();
  // Igual que el menú: cada vez que se redibuja quita su oyente y pone uno nuevo.
  let llamadas = 0, quitar = null;
  const registrar = () => { quitar?.(); quitar = alCambiar(() => { llamadas++; if (llamadas > 100) throw new Error('bucle'); registrar(); }); };
  registrar();
  manejadores.beforeinstallprompt({ preventDefault() {}, prompt() {}, userChoice: Promise.resolve({ outcome: 'dismissed' }) });
  assert.equal(llamadas, 1);
  assert.equal(modoInstalar(), 'aviso');
  delete globalThis.addEventListener; delete globalThis.matchMedia;
});
