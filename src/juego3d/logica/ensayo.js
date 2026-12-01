// Ensayo del alambique: envuelve el modelo continuo del proyecto (src/modelo, sin modificarlo)
// y reproduce los criterios del juego original (src/juego/Simulacion.js → terminar()).
import { crearSistemaTanques, PARAMETROS_TANQUES } from '../../modelo/tanques.js';
import { Actuador } from '../../modelo/actuador.js';
import { cargarNiveles, evaluarNivel, obtenerPerturbacion, obtenerReferencia, obtenerTolerancia } from '../../modelo/niveles.js';

export const ALARMA_H = 2.4, ALARMA_H_SALE = 2.3, ALARMA_HH = 2.8, ALARMA_HH_SALE = 2.7;
export const AVISO_PREVIO = 5;

export function nivelPorId(id) {
  const nivel = cargarNiveles().find((n) => n.id === id);
  if (!nivel) throw new Error(`Nivel ${id} inexistente`);
  return nivel;
}

// Nivel de equilibrio que alcanzaría el vaso controlado con los mandos actuales (estado estacionario).
export function equilibrio(nivel, v1, v2, qd = 0) {
  const p = PARAMETROS_TANQUES, max = 3.6;
  if (nivel.tanques === 1) {
    const q = p.caudalEntradaMaximo * v1 - qd;
    return q <= 0 ? 0 : Math.min(max, (q / p.coeficienteDescarga1) ** 2);
  }
  const q = p.caudalEntradaMaximo * v1 - qd;
  if (q <= 0) return 0;
  if (v2 <= 0.001) return max;
  return Math.min(max, (q / (p.coeficienteDescarga2 * v2)) ** 2);
}

export class Ensayo {
  constructor(idNivel) {
    this.nivel = nivelPorId(idNivel);
    const h1 = this.nivel.estadoInicial[0];
    this.sistema = crearSistemaTanques(this.nivel);
    this.actuador1 = new Actuador({ velocidadMaxima: PARAMETROS_TANQUES.velocidadMaximaValvula, inicial: PARAMETROS_TANQUES.coeficienteDescarga1 * Math.sqrt(h1) / PARAMETROS_TANQUES.caudalEntradaMaximo });
    this.actuador2 = new Actuador({ velocidadMaxima: PARAMETROS_TANQUES.velocidadMaximaValvula, inicial: 1 });
    this.mando1 = this.actuador1.salida();
    this.mando2 = 1;
    this.muestras = [];
    this.alarmas = [];
    this.estadoAlarma = this.nivel.estadoInicial.map(() => ({ H: false, HH: false }));
    this.enBandaSeguido = 0;
    this.enBandaTotal = 0;
    this.estado = 'corriendo';
    this.resultado = null;
    this.avisos = new Set();
    this.perturbacionActiva = false;
    this.ultimaReferencia = obtenerReferencia(this.nivel, 0);
    this.registrar();
  }

  get t() { return this.sistema.t; }
  get alturas() { return [...this.sistema.x]; }
  get y() { const x = this.sistema.x; return this.nivel.tanques === 2 ? x[1] : x[0]; }
  get referencia() { return obtenerReferencia(this.nivel, this.t); }
  get tolerancia() { return obtenerTolerancia(this.nivel, this.t); }
  get perturbacion() { return obtenerPerturbacion(this.nivel, this.t); }
  get dentro() { return Math.abs(this.y - this.referencia) <= this.tolerancia; }
  get v1() { return this.actuador1.salida(); }
  get v2() { return this.actuador2.salida(); }
  get equilibrio() { return equilibrio(this.nivel, this.mando1, this.nivel.tanques === 2 ? this.mando2 : 1, this.nivel.perturbacion?.tipo === 'escalon' ? this.perturbacion : 0); }

  fijarMandos(m1, m2 = this.mando2) {
    this.mando1 = Math.max(0, Math.min(1, m1));
    this.mando2 = Math.max(0, Math.min(1, m2));
  }

  registrar() {
    this.muestras.push({ t: this.t, y: this.y, x: this.alturas, u: this.v1, v2: this.v2 });
  }

  // Progreso hacia el criterio, de 0 a 1 (para el HUD).
  progreso() {
    const c = this.nivel.criterio;
    if (c.tipo === 'consecutivo') return Math.min(1, this.enBandaSeguido / c.segundos);
    return this.t > 0 ? this.enBandaTotal / this.t : 0;
  }

  // Eventos programados del nivel (se avisan AVISO_PREVIO s antes; el reloj del salón los anuncia).
  eventosProgramados() {
    const ev = [];
    const q = this.nivel.perturbacion;
    if (q?.tipo === 'escalon') { ev.push({ id: 'sifonInicio', t: q.desde }); ev.push({ id: 'sifonFin', t: q.hasta }); }
    if (this.nivel.cambioReferencia) ev.push({ id: 'cambioReferencia', t: this.nivel.cambioReferencia.tiempo });
    return ev;
  }

  avanzar(dt) {
    const eventos = [];
    if (this.estado !== 'corriendo') return eventos;
    const tAntes = this.t;
    let restante = Math.min(Math.max(0, dt), 0.25);
    while (restante > 1e-9) {
      const paso = Math.min(restante, 0.1);
      const v1 = this.actuador1.avanzar(this.mando1, paso);
      const v2 = this.actuador2.avanzar(this.nivel.tanques === 2 ? this.mando2 : 1, paso);
      this.sistema.avanzar([v1, v2, obtenerPerturbacion(this.nivel, this.sistema.t)], paso);
      restante -= paso;
    }
    const dtReal = this.t - tAntes;
    const dentro = this.dentro;
    this.enBandaSeguido = dentro ? this.enBandaSeguido + dtReal : 0;
    if (dentro) this.enBandaTotal += dtReal;
    this.registrar();

    for (const e of this.eventosProgramados()) {
      if (!this.avisos.has(`aviso-${e.id}`) && this.t >= e.t - AVISO_PREVIO && this.t < e.t) { this.avisos.add(`aviso-${e.id}`); eventos.push({ tipo: 'aviso', id: e.id }); }
      if (!this.avisos.has(e.id) && this.t >= e.t) { this.avisos.add(e.id); eventos.push({ tipo: e.id }); }
    }
    const pert = Math.abs(this.perturbacion) > 1e-6 && this.nivel.perturbacion?.tipo === 'escalon';
    this.perturbacionActiva = pert;

    this.alturas.forEach((h, i) => {
      const prev = this.estadoAlarma[i];
      const hh = prev.HH ? h >= ALARMA_HH_SALE : h >= ALARMA_HH;
      const alta = prev.H ? h >= ALARMA_H_SALE : h >= ALARMA_H;
      if (hh && !prev.HH) { this.alarmas.push({ t: this.t, tanque: i + 1, tipo: 'HH', altura: h }); eventos.push({ tipo: 'alarma', nivel: 'HH', tanque: i + 1 }); }
      else if (alta && !prev.H) { this.alarmas.push({ t: this.t, tanque: i + 1, tipo: 'H', altura: h }); eventos.push({ tipo: 'alarma', nivel: 'H', tanque: i + 1 }); }
      if (!alta && prev.H) eventos.push({ tipo: 'alarmaDespejada', tanque: i + 1 });
      this.estadoAlarma[i] = { H: alta, HH: hh };
    });

    if (this.alturas.some((h) => h >= PARAMETROS_TANQUES.alturaMaxima)) { this.terminar(true); eventos.push({ tipo: 'fin', resultado: this.resultado }); return eventos; }
    const c = this.nivel.criterio;
    if (c.tipo === 'consecutivo' && this.enBandaSeguido >= c.segundos) { this.terminar(false); eventos.push({ tipo: 'fin', resultado: this.resultado }); return eventos; }
    if (this.t >= this.nivel.duracion) { this.terminar(false); eventos.push({ tipo: 'fin', resultado: this.resultado }); }
    return eventos;
  }

  terminar(desborde) {
    const ev = evaluarNivel(this.nivel, this.muestras, this.alarmas);
    let superado, texto;
    if (this.nivel.criterio.tipo === 'consecutivo') {
      const valor = Math.max(ev.valor, this.enBandaSeguido);
      superado = valor >= this.nivel.criterio.segundos && !desborde;
      texto = `${valor.toFixed(1).replace('.', ',')} s seguidos en banda de ${this.nivel.criterio.segundos} s`;
    } else {
      superado = ev.superado && this.t >= this.nivel.duracion && !desborde;
      texto = `${ev.valor.toFixed(1).replace('.', ',')} % del tiempo en banda (mínimo ${this.nivel.criterio.porcentaje} %)`;
    }
    let motivo = null;
    if (desborde) motivo = 'desborde';
    else if (!superado && ev.incumpleAlarma) motivo = 'alarmaHH';
    else if (!superado) motivo = 'criterio';
    this.estado = superado ? 'superado' : 'fallido';
    this.resultado = { superado, texto, motivo, desborde, alarmas: this.alarmas.length, duracion: this.t };
  }
}
