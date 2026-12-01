// Mundo de colisión por cajas alineadas con los ejes (AABB). Sin dependencias de Three.js
// para poder probarlo con node --test. El cuerpo del jugador es una caja de base cuadrada
// (radio) y altura variable (de pie / agachado); su posición es la de los pies.

const EPS = 1e-4;

export class MundoColision {
  constructor() { this.cajas = []; }

  agregar(min, max, etiqueta = '') {
    const caja = { min: [...min], max: [...max], etiqueta, activa: true };
    this.cajas.push(caja);
    return caja;
  }

  // Caja a partir de centro y medidas (ancho x, alto y, fondo z), con la base en y.
  agregarCentro(x, y, z, ancho, alto, fondo, etiqueta = '') {
    return this.agregar([x - ancho / 2, y, z - fondo / 2], [x + ancho / 2, y + alto, z + fondo / 2], etiqueta);
  }

  quitar(caja) { const i = this.cajas.indexOf(caja); if (i >= 0) this.cajas.splice(i, 1); }

  solapan(min, max) {
    const res = [];
    for (const c of this.cajas) {
      if (!c.activa) continue;
      if (min[0] < c.max[0] - EPS && max[0] > c.min[0] + EPS &&
          min[1] < c.max[1] - EPS && max[1] > c.min[1] + EPS &&
          min[2] < c.max[2] - EPS && max[2] > c.min[2] + EPS) res.push(c);
    }
    return res;
  }

  hayEspacio(min, max) { return this.solapan(min, max).length === 0; }
}

export function cajaCuerpo(c, pos = c.pos, altura = c.altura) {
  return {
    min: [pos[0] - c.radio, pos[1], pos[2] - c.radio],
    max: [pos[0] + c.radio, pos[1] + altura, pos[2] + c.radio]
  };
}

export function crearCuerpo({ pos = [0, 0, 0], radio = 0.3, altura = 1.75, paso = 0.38 } = {}) {
  return { pos: [...pos], radio, altura, paso, vel: [0, 0, 0], enSuelo: false };
}

function moverEje(mundo, c, eje, delta) {
  if (delta === 0) return false;
  c.pos[eje] += delta;
  let choco = false;
  for (let iter = 0; iter < 4; iter++) {
    const { min, max } = cajaCuerpo(c);
    const golpes = mundo.solapan(min, max);
    if (!golpes.length) break;
    const caja = golpes[0];
    // Subida de escalones: solo en ejes horizontales y estando en el suelo.
    if (eje !== 1 && c.enSuelo) {
      const alto = caja.max[1] - c.pos[1];
      if (alto > 0 && alto <= c.paso) {
        const arriba = [c.pos[0], caja.max[1] + EPS, c.pos[2]];
        const b = cajaCuerpo(c, arriba);
        if (mundo.hayEspacio(b.min, b.max)) { c.pos[1] = caja.max[1] + EPS; continue; }
      }
    }
    choco = true;
    if (eje === 1) {
      if (delta < 0) { c.pos[1] = caja.max[1] + EPS; c.enSuelo = true; }
      else c.pos[1] = caja.min[1] - c.altura - EPS;
      c.vel[1] = 0;
    } else {
      const r = c.radio;
      c.pos[eje] = delta > 0 ? caja.min[eje] - r - EPS : caja.max[eje] + r + EPS;
    }
  }
  return choco;
}

// Mueve el cuerpo con subpasos para no atravesar paredes delgadas a alta velocidad.
export function moverCuerpo(mundo, c, dx, dy, dz) {
  const largo = Math.max(Math.abs(dx), Math.abs(dy), Math.abs(dz));
  const n = Math.max(1, Math.ceil(largo / 0.12));
  const choques = { x: false, y: false, z: false };
  c.enSuelo = false;
  for (let i = 0; i < n; i++) {
    if (moverEje(mundo, c, 1, dy / n)) choques.y = true;
    if (moverEje(mundo, c, 0, dx / n)) choques.x = true;
    if (moverEje(mundo, c, 2, dz / n)) choques.z = true;
  }
  // Detección de suelo aunque no haya caída en este cuadro.
  if (!c.enSuelo) {
    const { min, max } = cajaCuerpo(c);
    min[1] -= 0.03; max[1] = c.pos[1] + 0.01;
    c.enSuelo = mundo.solapan(min, max).length > 0 && c.vel[1] <= 0;
  }
  return choques;
}

export function puedePararse(mundo, c, alturaDePie) {
  const { min, max } = cajaCuerpo(c, c.pos, alturaDePie);
  min[1] += 0.05;
  return mundo.hayEspacio(min, max);
}
