import test from 'node:test';
import assert from 'node:assert/strict';
import { Pureza, azar, precision, MULT_MAX, VENTANA_INCIDENCIA, DESLIZ_VOLANTE } from '../src/juego3d/logica/pureza.js';
import { Ensayo } from '../src/juego3d/logica/ensayo.js';

const enCentro = (t) => ({ t, y: 1.5, ref: 1.5, tol: 0.15, dentro: true });

test('pureza: la precisión vale 1 en el centro y 0 en el borde de la banda', () => {
  assert.equal(precision(1.5, 1.5, 0.15), 1);
  assert.ok(precision(1.65, 1.5, 0.15) < 1e-9);
  assert.equal(precision(1.7, 1.5, 0.15), 0);
  assert.ok(Math.abs(precision(1.575, 1.5, 0.15) - 0.5) < 1e-9);
});

test('pureza: mantenerse en el centro sube el multiplicador hasta ×5 y salir de la banda lo rompe', () => {
  const p = new Pureza({ duracion: 999, aleatorio: () => 0.99 });
  p.proxima = Infinity;
  let t = 0; const ev = [];
  for (let i = 0; i < 60 * 30; i++) { t += 1 / 60; ev.push(...p.avanzar(1 / 60, enCentro(t))); }
  assert.equal(p.mult, MULT_MAX);
  assert.ok(ev.some((e) => e.tipo === 'multiplicador' && e.mult === 2));
  const fuera = p.avanzar(1 / 60, { t, y: 2, ref: 1.5, tol: 0.15, dentro: false });
  assert.ok(fuera.some((e) => e.tipo === 'racha-rota'));
  assert.equal(p.mult, 1);
  assert.equal(p.mejorRacha, MULT_MAX);
});

test('pureza: una incidencia atendida da bono; si se deja pasar el volante resbala', () => {
  const p = new Pureza({ duracion: 999, aleatorio: azar(3) });
  let t = 0, inc = null;
  while (!inc && t < 40) { t += 1 / 60; inc = p.avanzar(1 / 60, enCentro(t)).find((e) => e.tipo === 'incidencia'); }
  assert.ok(inc, 'aparece una incidencia');
  const antes = p.puntos;
  const r = p.atender();
  assert.ok(r.bono > 0 && p.puntos > antes);
  assert.equal(p.atender(), null, 'no hay nada que atender dos veces');

  const q = new Pureza({ duracion: 999, aleatorio: () => 0.4 }); // 0.4 → tipo «volante»
  q.proxima = 0;
  q.avanzar(1 / 60, enCentro(0.1));
  assert.equal(q.incidencia.tipo, 'volante');
  let fallo = null;
  for (let s = 0; s < VENTANA_INCIDENCIA + 0.2 && !fallo; s += 1 / 60) fallo = q.avanzar(1 / 60, enCentro(0.1 + s)).find((e) => e.tipo === 'incidencia-fallida');
  assert.ok(fallo);
  assert.equal(Math.abs(fallo.desliz), DESLIZ_VOLANTE);
  assert.equal(q.falladas, 1);
});

test('pureza: no lanza incidencias cerca de los eventos del nivel (sifón, cambio de receta)', () => {
  const e = new Ensayo(2);
  const eventos = e.eventosProgramados().map((x) => x.t);
  const p = new Pureza({ duracion: e.nivel.duracion, eventos, aleatorio: azar(11) });
  let t = 0; const instantes = [];
  while (t < e.nivel.duracion) {
    t += 1 / 30;
    for (const ev of p.avanzar(1 / 30, { t, y: 1, ref: 1, tol: 0.05, dentro: true })) if (ev.tipo === 'incidencia') { instantes.push(t); p.atender(); }
  }
  assert.ok(instantes.length >= 4, `hay varias incidencias (${instantes.length})`);
  for (const ti of instantes) assert.ok(eventos.every((te) => Math.abs(te - ti) >= 7));
  assert.ok(instantes.every((ti) => ti < e.nivel.duracion - 6));
});

test('pureza: estrellas por superar, reflejos y maestría', () => {
  const p = new Pureza({ duracion: 60 });
  assert.equal(p.estrellas(false).total, 0);
  p.mejorRacha = MULT_MAX;
  assert.deepEqual(p.estrellas(true), { total: 3, reflejos: true, maestria: true });
  p.falladas = 1; p.mejorRacha = 2;
  assert.equal(p.estrellas(true).total, 1);
});
