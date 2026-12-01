import test from 'node:test';
import assert from 'node:assert/strict';
import { MundoColision, crearCuerpo, moverCuerpo, puedePararse } from '../src/juego3d/logica/colisiones.js';
import { Inventario } from '../src/juego3d/logica/inventario.js';
import { OBJETOS, RECETAS } from '../src/juego3d/datos/objetos.js';
import { CerraduraRunas, SecuenciaLibros, ValvulasAlivio } from '../src/juego3d/logica/acertijos.js';
import { Banderas, Misiones } from '../src/juego3d/logica/misiones.js';
import { ETAPAS, SECUNDARIAS } from '../src/juego3d/datos/misiones.js';
import { Ensayo, equilibrio, nivelPorId } from '../src/juego3d/logica/ensayo.js';
import { crearAlmacen } from '../src/juego3d/logica/guardado.js';

function suelo() {
  const m = new MundoColision();
  m.agregar([-10, -1, -10], [10, 0, 10], 'suelo');
  return m;
}

test('3D: el cuerpo cae y se apoya en el suelo', () => {
  const m = suelo(), c = crearCuerpo({ pos: [0, 2, 0] });
  for (let i = 0; i < 120; i++) { c.vel[1] -= 14 / 60; moverCuerpo(m, c, 0, c.vel[1] / 60, 0); }
  assert.ok(Math.abs(c.pos[1]) < 0.01);
  assert.equal(c.enSuelo, true);
});

test('3D: las paredes detienen al jugador incluso a gran velocidad', () => {
  const m = suelo(); m.agregar([2, 0, -5], [2.3, 4, 5], 'pared');
  const c = crearCuerpo({ pos: [0, 0, 0] });
  moverCuerpo(m, c, 0, -0.01, 0);
  moverCuerpo(m, c, 5, -0.01, 0);
  assert.ok(c.pos[0] <= 2 - c.radio + 1e-3, `x=${c.pos[0]}`);
});

test('3D: sube escalones bajos pero no cajas altas', () => {
  const m = suelo(); m.agregar([1, 0, -1], [2, 0.3, 1], 'escalon'); m.agregar([4, 0, -1], [5, 1, 1], 'caja');
  const c = crearCuerpo({ pos: [0, 0, 0] });
  moverCuerpo(m, c, 0, -0.01, 0);
  for (let i = 0; i < 20; i++) moverCuerpo(m, c, 0.1, -0.01, 0);
  assert.ok(c.pos[1] > 0.25, 'subió el escalón');
  for (let i = 0; i < 40; i++) moverCuerpo(m, c, 0.1, -0.05, 0);
  assert.ok(c.pos[0] <= 4 - c.radio + 1e-3, 'la caja alta lo detuvo');
});

test('3D: agachado pasa bajo la viga y no puede levantarse debajo', () => {
  const m = suelo(); m.agregar([-1, 1.15, -0.3], [1, 1.5, 0.3], 'viga');
  const de_pie = crearCuerpo({ pos: [0, 0, 2] });
  moverCuerpo(m, de_pie, 0, -0.01, 0);
  for (let i = 0; i < 40; i++) moverCuerpo(m, de_pie, 0, -0.01, -0.1);
  assert.ok(de_pie.pos[2] > 0.3, 'de pie choca');
  const agachado = crearCuerpo({ pos: [0, 0, 2], altura: 1.05 });
  for (let i = 0; i < 20; i++) moverCuerpo(m, agachado, 0, -0.01, -0.1);
  assert.ok(agachado.pos[2] < 0.3 && agachado.pos[2] > -0.3, 'agachado queda bajo la viga');
  assert.equal(puedePararse(m, agachado, 1.75), false);
});

test('3D: el inventario combina volante y pasador', () => {
  const inv = new Inventario(OBJETOS, RECETAS);
  inv.agregar('volante'); inv.agregar('pasador'); inv.agregar('llaveSalon');
  assert.equal(inv.combinar('volante', 'llaveSalon').ok, false);
  const r = inv.combinar('pasador', 'volante');
  assert.equal(r.ok, true);
  assert.deepEqual(inv.objetos.sort(), ['llaveSalon', 'volanteMontable'].sort());
  assert.throws(() => inv.agregar('inventado'));
});

test('3D: acertijos de runas, libros y válvulas', () => {
  const runas = new CerraduraRunas(['mercurio', 'sal', 'azufre']);
  runas.girar(0); runas.girar(0); runas.girar(0); // sol → sal → azufre → mercurio
  runas.girar(1);
  assert.equal(runas.abierta, false);
  assert.equal(runas.girar(2) || runas.girar(2), true);
  const libros = new SecuenciaLibros(['sol', 'luna', 'marte']);
  assert.equal(libros.tirar('sol'), 'bien');
  assert.equal(libros.tirar('venus'), 'error');
  ['sol', 'luna'].forEach((l) => libros.tirar(l));
  assert.equal(libros.tirar('marte'), 'abierta');
  const v = new ValvulasAlivio([2.1, 3.4, 1.2]);
  assert.equal(v.cerrar(0), 'error');
  assert.equal(v.cerrar(1), 'bien');
  assert.equal(v.lectura(1), 0);
  assert.equal(v.cerrar(0), 'bien');
  assert.equal(v.cerrar(2), 'resuelto');
});

test('3D: las misiones avanzan con banderas y se reconstruyen al cargar', () => {
  const b = new Banderas();
  const m = new Misiones(ETAPAS, SECUNDARIAS, b);
  assert.equal(m.actual.id, 'llegada');
  assert.equal(m.siguiente().id, 'leer');
  ['cartaLeida', 'tieneLlaveSalon', 'puertaSalonAbierta'].forEach((f) => b.poner(f));
  assert.equal(m.actualizar(), true);
  assert.equal(m.actual.id, 'despertar');
  const otra = new Misiones(ETAPAS, SECUNDARIAS, new Banderas(b.serializar()));
  otra.sincronizar();
  assert.equal(otra.actual.id, 'despertar');
  assert.deepEqual(m.progresoSecundarias()[0].total, 6);
});

test('3D: toda la historia se puede completar con las banderas que ponen los objetos', () => {
  const b = new Banderas(), m = new Misiones(ETAPAS, SECUNDARIAS, b);
  for (const etapa of ETAPAS) for (const o of etapa.objetivos) b.poner(o.bandera);
  m.actualizar();
  assert.equal(m.terminado, true);
});

test('3D: el ensayo 1 se supera con el mando de equilibrio y usa el modelo sin cambios', () => {
  const e = new Ensayo(1);
  e.fijarMandos(Math.sqrt(1.5) / 2);
  let fin = null;
  for (let i = 0; i < 60 * 130 && !fin; i++) fin = e.avanzar(1 / 60).find((ev) => ev.tipo === 'fin');
  assert.ok(fin, 'el ensayo terminó');
  assert.equal(e.resultado.superado, true);
  assert.ok(Math.abs(e.y - 1.5) < 0.15);
});

test('3D: abrir la válvula al máximo desborda y falla', () => {
  const e = new Ensayo(1); e.fijarMandos(1);
  const tipos = [];
  for (let i = 0; i < 60 * 120 && e.estado === 'corriendo'; i++) tipos.push(...e.avanzar(1 / 60).map((ev) => ev.nivel || ev.tipo));
  assert.equal(e.resultado.superado, false);
  assert.equal(e.resultado.motivo, 'desborde');
  assert.ok(tipos.includes('H') && tipos.includes('HH'));
});

test('3D: el ensayo 2 avisa del sifón y el equilibrio predice h = 4v²', () => {
  assert.ok(Math.abs(equilibrio(nivelPorId(1), 0.5, 1) - 1) < 1e-9);
  const e = new Ensayo(2); e.fijarMandos(0.5);
  const ev = [];
  for (let i = 0; i < 60 * 45; i++) ev.push(...e.avanzar(1 / 60));
  assert.ok(ev.some((x) => x.tipo === 'aviso' && x.id === 'sifonInicio'));
  assert.ok(ev.some((x) => x.tipo === 'sifonInicio'));
  assert.equal(e.perturbacionActiva, true);
});

test('3D: el guardado conserva banderas e inventario y descarta datos dañados', () => {
  const datos = new Map();
  const s = { getItem: (k) => datos.get(k) ?? null, setItem: (k, v) => datos.set(k, v), removeItem: (k) => datos.delete(k) };
  const a = crearAlmacen(s);
  assert.equal(a.hay(), false);
  a.guardar({ banderas: { cartaLeida: true }, inventario: ['volante'], punto: 'salon' });
  assert.deepEqual(a.cargar().inventario, ['volante']);
  datos.set('alambique3d.partida', '{roto');
  assert.equal(a.cargar(), null);
  assert.equal(a.cargarAjustes().teclas.interactuar, 'KeyE');
});
