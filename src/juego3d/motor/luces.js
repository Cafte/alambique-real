// Grupo fijo de luces puntuales. Three.js calcula en cada píxel todas las luces de la escena, así
// que las ~25 velas, fuegos y destellos de la torre costaban lo mismo estuvieran donde estuvieran.
// Aquí las luces originales se sacan del renderizado (capa 31, que la cámara no ve) y solo se
// encienden las N más cercanas al jugador, copiando su posición, color e intensidad a un grupo
// fijo de N luces. El número de luces nunca cambia, así que no se recompilan sombreadores.
import * as THREE from 'three';

const CAPA_OCULTA = 31;

export class PoolLuces {
  constructor(escena, n) {
    this.fuentes = [];
    this.pool = [];
    this.asignada = new Map(); // fuente → luz del grupo
    for (let i = 0; i < n; i++) {
      const l = new THREE.PointLight(0xffffff, 0, 1, 2);
      escena.add(l);
      this.pool.push(l);
    }
    this.tmp = new THREE.Vector3();
  }

  // Toma como fuentes todas las luces puntuales de la escena menos las del grupo y las excluidas.
  registrar(escena, excluir = []) {
    escena.traverse((o) => {
      if (!o.isPointLight || this.pool.includes(o) || excluir.includes(o) || this.fuentes.includes(o)) return;
      o.layers.set(CAPA_OCULTA);
      o.userData.posMundo = new THREE.Vector3();
      this.fuentes.push(o);
    });
  }

  visible(o) {
    for (let p = o; p; p = p.parent) if (!p.visible) return false;
    return true;
  }

  actualizar(posicion) {
    const candidatas = [];
    for (const f of this.fuentes) {
      if (f.intensity <= 0.001 || !this.visible(f)) continue;
      f.getWorldPosition(f.userData.posMundo);
      const d = f.userData.posMundo.distanceTo(posicion);
      if (f.distance > 0 && d > f.distance + 1.5) continue; // fuera de su alcance: no aporta
      candidatas.push({ f, d });
    }
    candidatas.sort((a, b) => a.d - b.d);
    const elegidas = new Set(candidatas.slice(0, this.pool.length).map((c) => c.f));
    // Libera las luces del grupo cuya fuente ya no está elegida (asignación estable: sin parpadeos).
    for (const [f, l] of this.asignada) if (!elegidas.has(f)) this.asignada.delete(f);
    const usadas = new Set(this.asignada.values());
    const libres = this.pool.filter((l) => !usadas.has(l));
    for (const f of elegidas) if (!this.asignada.has(f)) this.asignada.set(f, libres.shift());
    for (const l of this.pool) l.intensity = 0;
    for (const [f, l] of this.asignada) {
      l.position.copy(f.userData.posMundo);
      l.color.copy(f.color);
      l.intensity = f.intensity;
      l.distance = f.distance;
      l.decay = f.decay;
    }
  }
}
