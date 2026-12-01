// Capa de juego sobre el ensayo del alambique: puntos de «pureza», racha con multiplicador,
// incidencias que piden reflejos y estrellas al final. No toca el modelo ni el criterio para
// superar el ensayo (eso sigue en ensayo.js y src/modelo/): solo premia la precisión y mantiene
// al jugador atento mientras el nivel se asienta.

export const ZONA_PERFECTA = 0.4;      // fracción de la tolerancia que cuenta como «perfecto»
export const SEG_POR_NIVEL_RACHA = 4;  // segundos perfectos seguidos para subir el multiplicador
export const MULT_MAX = 5;
export const VENTANA_INCIDENCIA = 2.6; // segundos para reaccionar
export const BONO_INCIDENCIA = 150;
export const DESLIZ_VOLANTE = 0.06;    // cuánto cede el volante si no se sujeta

/** Generador pseudoaleatorio con semilla (mulberry32), para que las pruebas sean repetibles. */
export function azar(semilla = Date.now()) {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Calidad de 0 a 1 según lo cerca que está el nivel del objetivo (1 en el centro, 0 en el borde de la banda). */
export function precision(y, ref, tol) {
  const e = Math.abs(y - ref) / tol;
  return e >= 1 ? 0 : 1 - e;
}

export const TIPOS_INCIDENCIA = {
  vapor: { titulo: 'Vapor en la junta', texto: 'Purga la válvula de alivio' },
  volante: { titulo: 'El volante cede', texto: 'Sujétalo antes de que resbale' },
  gota: { titulo: 'Gota dorada', texto: 'Recógela en el frasco' }
};

export class Pureza {
  /**
   * @param {object} op
   * @param {number} op.duracion duración del ensayo (s)
   * @param {number[]} [op.eventos] instantes de eventos del nivel (sifón, cambio de receta): no se lanzan incidencias cerca
   * @param {boolean} [op.cascada] si hay segundo vaso (el volante que cede puede ser cualquiera)
   * @param {() => number} [op.aleatorio]
   */
  constructor({ duracion, eventos = [], cascada = false, aleatorio = Math.random } = {}) {
    this.duracion = duracion;
    this.eventos = eventos;
    this.cascada = cascada;
    this.rnd = aleatorio;
    this.puntos = 0;
    this.mult = 1;
    this.perfectoSeguido = 0;
    this.mejorRacha = 0;
    this.incidencia = null;
    this.atendidas = 0;
    this.falladas = 0;
    this.proxima = 10 + this.rnd() * 6;
    this.t = 0;
  }

  /**
   * Avanza la puntuación. Devuelve una lista de eventos para la interfaz y el sonido:
   * { tipo: 'multiplicador', mult } · { tipo: 'racha-rota' } · { tipo: 'incidencia', incidencia }
   * · { tipo: 'incidencia-fallida', incidencia } (si es del volante trae { desliz, valvula }).
   */
  avanzar(dt, { t, y, ref, tol, dentro }) {
    const ev = [];
    this.t = t;
    const q = dentro ? precision(y, ref, tol) : 0;
    // 10 puntos por segundo en banda, hasta el doble en el centro, por el multiplicador.
    this.puntos += dentro ? dt * 10 * (1 + q) * this.mult : 0;

    const perfecto = dentro && q >= 1 - ZONA_PERFECTA;
    if (perfecto) {
      this.perfectoSeguido += dt;
      const objetivo = Math.min(MULT_MAX, 1 + Math.floor(this.perfectoSeguido / SEG_POR_NIVEL_RACHA));
      if (objetivo > this.mult) { this.mult = objetivo; ev.push({ tipo: 'multiplicador', mult: this.mult }); }
    } else if (!dentro) {
      if (this.mult > 1) ev.push({ tipo: 'racha-rota' });
      this.mult = 1;
      this.perfectoSeguido = 0;
    } else {
      // En banda pero lejos del centro: la racha no crece, pero tampoco se pierde.
      this.perfectoSeguido = Math.min(this.perfectoSeguido, (this.mult - 1) * SEG_POR_NIVEL_RACHA);
    }
    this.mejorRacha = Math.max(this.mejorRacha, this.mult);

    // Incidencias.
    if (this.incidencia) {
      this.incidencia.restante -= dt;
      if (this.incidencia.restante <= 0) ev.push(this.fallar());
    } else if (t >= this.proxima && t < this.duracion - 6) {
      const cercaDeEvento = this.eventos.some((te) => Math.abs(te - t) < 7);
      if (cercaDeEvento) this.proxima = t + 3;
      else {
        const tipos = dentro ? ['vapor', 'volante', 'gota'] : ['vapor', 'volante'];
        const tipo = tipos[Math.floor(this.rnd() * tipos.length)];
        this.incidencia = { tipo, ...TIPOS_INCIDENCIA[tipo], restante: VENTANA_INCIDENCIA, ventana: VENTANA_INCIDENCIA,
          valvula: tipo === 'volante' && this.cascada && this.rnd() < 0.5 ? 2 : 1, signo: this.rnd() < 0.5 ? -1 : 1 };
        ev.push({ tipo: 'incidencia', incidencia: this.incidencia });
      }
    }
    return ev;
  }

  /** El jugador reacciona (Espacio, tocar el aviso o A del mando). Devuelve el bono o null si no había nada. */
  atender() {
    const inc = this.incidencia;
    if (!inc) return null;
    // Más rápido = más puntos (entre la mitad y el total del bono).
    const bono = Math.round(BONO_INCIDENCIA * (0.5 + 0.5 * inc.restante / inc.ventana) * this.mult);
    this.puntos += bono;
    this.atendidas++;
    this.incidencia = null;
    this.proxima = this.t + 9 + this.rnd() * 7;
    return { bono, tipo: inc.tipo };
  }

  fallar() {
    const inc = this.incidencia;
    this.falladas++;
    this.incidencia = null;
    this.proxima = this.t + 9 + this.rnd() * 7;
    const ev = { tipo: 'incidencia-fallida', incidencia: inc };
    if (inc.tipo === 'vapor') { this.mult = 1; this.perfectoSeguido = 0; }
    if (inc.tipo === 'volante') ev.desliz = DESLIZ_VOLANTE * inc.signo;
    return ev;
  }

  /**
   * Estrellas: una por superar el ensayo, otra por reflejos (ninguna incidencia fallada) y otra
   * por maestría (llegar a la racha ×5). Sin superar el ensayo no hay estrellas.
   */
  estrellas(superado) {
    if (!superado) return { total: 0, reflejos: false, maestria: false };
    const reflejos = this.falladas === 0, maestria = this.mejorRacha >= MULT_MAX;
    return { total: 1 + reflejos + maestria, reflejos, maestria };
  }
}
