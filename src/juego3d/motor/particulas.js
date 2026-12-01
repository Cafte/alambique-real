// Emisores de partículas ligeros (THREE.Points con búfer fijo): vapor, brasas, polvo, gotas.
import * as THREE from 'three';
import { texturaManchaLuz } from './texturas.js';

export class Emisor {
  constructor(escena, { max = 120, color = 0xffffff, tamano = 0.4, aditivo = false, opacidad = 0.5, origen = [0, 0, 0], dispersion = [0.1, 0.1, 0.1], velocidad = [0, 1, 0], azar = [0.2, 0.2, 0.2], vida = 2, gravedad = 0, tasa = 20, crecimiento = 1 } = {}) {
    this.cfg = { origen: new THREE.Vector3(...origen), dispersion, velocidad, azar, vida, gravedad, crecimiento };
    this.max = max; this.tasa = tasa; this.acumulado = 0; this.activo = true;
    this.pos = new Float32Array(max * 3); this.vel = new Float32Array(max * 3); this.edad = new Float32Array(max).fill(Infinity);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.material = new THREE.PointsMaterial({ color, size: tamano, map: texturaManchaLuz(), transparent: true, opacity: opacidad, depthWrite: false, blending: aditivo ? THREE.AdditiveBlending : THREE.NormalBlending, sizeAttenuation: true });
    this.puntos = new THREE.Points(g, this.material);
    this.puntos.frustumCulled = false;
    escena.add(this.puntos);
    this.opacidadBase = opacidad; this.tamanoBase = tamano;
    this.siguiente = 0;
  }

  emitir(n = 1) {
    const c = this.cfg;
    for (let k = 0; k < n; k++) {
      const i = this.siguiente; this.siguiente = (this.siguiente + 1) % this.max;
      this.pos[i * 3] = c.origen.x + (Math.random() - 0.5) * 2 * c.dispersion[0];
      this.pos[i * 3 + 1] = c.origen.y + (Math.random() - 0.5) * 2 * c.dispersion[1];
      this.pos[i * 3 + 2] = c.origen.z + (Math.random() - 0.5) * 2 * c.dispersion[2];
      this.vel[i * 3] = c.velocidad[0] + (Math.random() - 0.5) * 2 * c.azar[0];
      this.vel[i * 3 + 1] = c.velocidad[1] + (Math.random() - 0.5) * 2 * c.azar[1];
      this.vel[i * 3 + 2] = c.velocidad[2] + (Math.random() - 0.5) * 2 * c.azar[2];
      this.edad[i] = 0;
    }
  }

  actualizar(dt, intensidad = 1) {
    if (this.activo && intensidad > 0) {
      this.acumulado += dt * this.tasa * intensidad;
      const n = Math.floor(this.acumulado); this.acumulado -= n;
      if (n) this.emitir(Math.min(n, 20));
    }
    const c = this.cfg; let vivas = 0;
    for (let i = 0; i < this.max; i++) {
      if (this.edad[i] >= c.vida) { this.pos[i * 3 + 1] = -999; continue; }
      vivas++;
      this.edad[i] += dt;
      this.vel[i * 3 + 1] -= c.gravedad * dt;
      this.pos[i * 3] += this.vel[i * 3] * dt;
      this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt;
      this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
    }
    this.puntos.visible = vivas > 0;
    this.puntos.geometry.attributes.position.needsUpdate = true;
  }
}
