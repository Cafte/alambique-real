import test from 'node:test';
import assert from 'node:assert/strict';
import { Ensayo } from '../src/juego3d/logica/ensayo.js';
import { sugerencia, faseCucharon } from '../src/juego3d/logica/guia.js';

// Jugador que sigue la guía con reacción humana: ve la marca con retraso, mueve el volante a
// velocidad limitada, maneja un volante a la vez y tarda en cambiar de uno a otro.
function seguirGuia(n, { retraso = 1, mano = 0.6, holgura = 0.05, cambio = 1 } = {}) {
  const e = new Ensayo(n); const dt = 1 / 30; const cola = [];
  const m = [e.mando1, e.mando2]; let activa = n === 3 ? 2 : 1, ocupado = 0;
  while (e.estado === 'corriendo') {
    cola.push({ t: e.t, s: sugerencia(e) });
    const s = (cola.find((c) => c.t >= e.t - retraso) || cola[0]).s;
    if (ocupado > 0) ocupado -= dt;
    else if (s.valvula !== activa) { activa = s.valvula; ocupado = cambio; }
    else {
      const i = activa - 1, d = (activa === 1 ? s.v1 : s.v2) - m[i];
      if (Math.abs(d) > holgura || Math.abs(d) > 0.005) m[i] += Math.sign(d) * Math.min(Math.abs(d), mano * dt);
    }
    e.fijarMandos(m[0], m[1]); e.avanzar(dt);
  }
  return e.resultado;
}

for (const n of [1, 2, 3]) {
  test(`guía: un jugador lento que la sigue supera el Ensayo ${n}`, () => {
    const r = seguirGuia(n);
    assert.equal(r.superado, true, r.texto);
  });
}

test('guía: en la cascada pide primero bajar v₁ y luego trabajar con v₂; se adelanta al cambio de receta', () => {
  const e = new Ensayo(3);
  const s0 = sugerencia(e);
  assert.equal(s0.valvula, 1);
  assert.ok(s0.v1 < e.mando1, 'pide bajar la entrada');
  e.fijarMandos(s0.v1, e.mando2);
  assert.equal(sugerencia(e).valvula, 2);
  while (e.t < 71) { const s = sugerencia(e); e.fijarMandos(s.v1, s.v2); e.avanzar(1 / 30); }
  const s70 = sugerencia(e);
  assert.ok(s70.v1 < s0.v1, 'antes de los 75 s ya pide menos entrada');
  assert.match(s70.motivo, /receta|entrada|salida|vaso|cucharón/);
});

test('guía: la fase del cucharón dice si saca o mete y cuánto falta', () => {
  const e = new Ensayo(3);
  e.avanzar(5);
  for (let i = 0; i < 60; i++) e.avanzar(0.1);
  const f = faseCucharon(e);
  assert.equal(f.saca, true);
  assert.ok(f.restante > 0 && f.restante <= 20);
  assert.equal(faseCucharon(new Ensayo(1)), null);
});
