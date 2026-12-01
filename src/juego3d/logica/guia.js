// Guía del ensayo: dice a qué valor llevar cada volante y por qué. Solo lee el modelo (no lo
// cambia ni cambia el criterio para superar el ensayo). Es un controlador sencillo que el jugador
// puede imitar: apertura de equilibrio para el objetivo, compensación de la perturbación y una
// corrección proporcional al error (más lejos del objetivo = más giro).
import { PARAMETROS_TANQUES as P } from '../../modelo/tanques.js';
import { obtenerReferencia } from '../../modelo/niveles.js';

export const V2_CENTRO = 0.7;   // apertura de v₂ alrededor de la que se trabaja en la cascada (deja margen a los dos lados)
export const GANANCIA_V2 = 5;   // +0,1 de v₂ por cada 2 cm sobre el objetivo
export const GANANCIA_V1 = 1.5; // un vaso: +0,03 de v₁ por cada 2 cm bajo el objetivo
export const ANTICIPO = 5;      // segundos que la guía se adelanta a un cambio de receta
export const HOLGURA = 0.03;    // diferencia de mando que ya se considera «en su sitio»

const lim = (v) => Math.max(0, Math.min(1, v));

/**
 * @param {import('./ensayo.js').Ensayo} e
 * @returns {{ v1: number, v2: number|null, valvula: 1|2, motivo: string, tendencia: -1|0|1 }}
 */
export function sugerencia(e) {
  const n = e.nivel, t = e.t, ref = e.referencia, y = e.y, err = y - ref;
  const qd = e.perturbacion;
  const tendencia = Math.abs(err) < e.tolerancia * 0.3 ? 0 : err > 0 ? 1 : -1;
  if (n.tanques === 1) {
    // Un vaso: v₁ de equilibrio (h = 4·v²) más lo que se lleva el sifón, más la corrección.
    const v1 = lim((P.coeficienteDescarga1 * Math.sqrt(ref) + qd) / P.caudalEntradaMaximo - GANANCIA_V1 * err);
    const motivo = Math.abs(qd) > 1e-6 && Math.abs(err) < e.tolerancia ? 'El sifón extrae: compensa con la entrada'
      : tendencia > 0 ? 'El nivel está alto: cierra un poco la entrada'
      : tendencia < 0 ? 'El nivel está bajo: abre un poco la entrada' : 'Mantén la entrada así';
    return { v1, v2: null, valvula: 1, motivo, tendencia };
  }
  // Cascada: v₁ fija el caudal medio (se adelanta al cambio de receta porque el primer vaso tarda);
  // v₂ corrige rápido el vaivén del cucharón y el error.
  const refFutura = obtenerReferencia(n, t + ANTICIPO);
  const v1 = lim(V2_CENTRO * P.coeficienteDescarga2 * Math.sqrt(refFutura) / P.caudalEntradaMaximo);
  const v2 = lim(V2_CENTRO - qd / (P.coeficienteDescarga2 * Math.sqrt(Math.max(0.2, ref))) + GANANCIA_V2 * err);
  const v1Lejos = Math.abs(e.mando1 - v1) > HOLGURA;
  const motivo = v1Lejos ? (refFutura < ref - 1e-6 ? 'La receta va a bajar: baja ya la entrada' : 'Ajusta la entrada para el caudal medio')
    : tendencia > 0 ? 'El vaso sube: abre la salida'
    : tendencia < 0 ? 'El vaso baja: cierra la salida'
    : qd > 0 ? 'El cucharón saca: ve cerrando la salida' : 'El cucharón mete: ve abriendo la salida';
  return { v1, v2, valvula: v1Lejos ? 1 : 2, motivo, tendencia };
}

/** Fase del cucharón (nivel 3): si saca o mete esencia y cuánto falta para que cambie. */
export function faseCucharon(e) {
  const q = e.nivel.perturbacion;
  if (q?.tipo !== 'senoidal') return null;
  const medio = q.periodo / 2;
  const restante = medio - (e.t % medio);
  return { saca: e.perturbacion >= 0, restante };
}
