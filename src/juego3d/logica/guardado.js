// Guardado en localStorage (inyectable para pruebas). Versión para descartar partidas viejas.
export const VERSION_GUARDADO = 1;
const CLAVE = 'alambique3d.partida';
const CLAVE_AJUSTES = 'alambique3d.ajustes';

export const AJUSTES_INICIALES = Object.freeze({
  sensibilidad: 1, invertirY: false, fov: 72, calidad: 'media', sombras: true,
  musica: 0.45, efectos: 0.8, ambiente: 0.6, balanceo: true, reducirMovimiento: false,
  teclas: {
    avanzar: 'KeyW', retroceder: 'KeyS', izquierda: 'KeyA', derecha: 'KeyD',
    saltar: 'Space', agacharse: 'KeyC', correr: 'ShiftLeft', interactuar: 'KeyE',
    inventario: 'Tab', diario: 'KeyJ', farol: 'KeyF'
  }
});

function memoria() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
}

export function crearAlmacen(storage) {
  let s = storage;
  try { if (!s) s = globalThis.localStorage; s?.getItem('x'); } catch { s = null; }
  if (!s) s = memoria();
  return {
    guardar(estado) {
      try { s.setItem(CLAVE, JSON.stringify({ version: VERSION_GUARDADO, fecha: Date.now(), ...estado })); return true; }
      catch (e) { console.warn('[GUARDADO] No se pudo guardar la partida.', e); return false; }
    },
    cargar() {
      try {
        const d = JSON.parse(s.getItem(CLAVE) || 'null');
        if (!d || d.version !== VERSION_GUARDADO || typeof d.banderas !== 'object') return null;
        return { banderas: d.banderas || {}, inventario: Array.isArray(d.inventario) ? d.inventario : [], punto: d.punto || 'vestibulo', tiempo: Number(d.tiempo) || 0, fecha: d.fecha,
          notas: Array.isArray(d.notas) ? d.notas : [], mejores: d.mejores && typeof d.mejores === 'object' ? d.mejores : {}, records: d.records && typeof d.records === 'object' ? d.records : {}, intentos: Number(d.intentos) || 0 };
      } catch { return null; }
    },
    hay() { return this.cargar() !== null; },
    borrar() { try { s.removeItem(CLAVE); } catch {} },
    cargarAjustes() {
      try {
        const d = JSON.parse(s.getItem(CLAVE_AJUSTES) || '{}');
        return { ...AJUSTES_INICIALES, ...d, teclas: { ...AJUSTES_INICIALES.teclas, ...(d.teclas || {}) } };
      } catch { return structuredClone(AJUSTES_INICIALES); }
    },
    guardarAjustes(a) { try { s.setItem(CLAVE_AJUSTES, JSON.stringify(a)); } catch {} }
  };
}
