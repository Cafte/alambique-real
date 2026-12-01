// Sistema de interacción: rayo desde el centro de la cámara, objetos interactivos registrados,
// transporte de objetos físicos (recoger, llevar, colocar en ranuras o soltar en el suelo).
import * as THREE from 'three';

const ALCANCE = 2.6;

function visibleEnEscena(o) {
  for (let p = o; p; p = p.parent) if (!p.visible) return false;
  return true;
}

export class Interaccion {
  constructor(camara, mundo, ocluyen) {
    this.camara = camara;
    this.mundo = mundo;
    this.ocluyen = ocluyen;
    this.lista = [];
    this.rayo = new THREE.Raycaster();
    this.rayo.far = 3.5; // el mayor alcance de un interactivo (páginas en alto: 3,2 m) más margen
    this.foco = null;
    this.llevando = null;
    this.centro = new THREE.Vector2(0, 0);
    this.objetivos = [];
  }

  registrar(def) {
    def.distancia ??= ALCANCE;
    def.objeto.userData.interactivo = def;
    this.lista.push(def);
    this.objetivos = null;
    return def;
  }

  quitar(def) {
    this.lista = this.lista.filter((d) => d !== def);
    delete def.objeto.userData.interactivo;
    this.objetivos = null;
    if (this.foco === def) this.foco = null;
  }

  // Busca el interactivo bajo la mira (el primer impacto, si es un oclusor, lo bloquea).
  buscar() {
    if (!this.objetivos) this.objetivos = [...this.lista.map((d) => d.objeto), ...this.ocluyen];
    this.rayo.setFromCamera(this.centro, this.camara);
    const impactos = this.rayo.intersectObjects(this.objetivos, true);
    for (const imp of impactos) {
      // El rayo de Three.js también choca con objetos ocultos (frascos aún no aparecidos en el caño,
      // objetos ya recogidos): esos no deben tapar lo que sí se ve.
      if (!visibleEnEscena(imp.object)) continue;
      let o = imp.object, def = null;
      while (o && !def) { def = o.userData.interactivo; o = o.parent; }
      if (this.llevando && def === this.llevando.def) continue;
      if (!def) return null;
      if (def.activo === false || imp.distance > def.distancia) return null;
      return { def, distancia: imp.distance, punto: imp.point };
    }
    return null;
  }

  // Devuelve el texto de ayuda para la mira ('' si no hay nada que hacer).
  actualizar() {
    const r = this.buscar();
    this.foco = null;
    if (this.llevando) {
      if (r?.def.acepta && r.def.acepta(this.llevando.id)) { this.foco = r.def; return { texto: r.def.textoColocar?.(this.llevando) || `Colocar ${this.llevando.nombre}`, tipo: 'colocar' }; }
      return { texto: `Soltar ${this.llevando.nombre}`, tipo: 'soltar' };
    }
    if (!r) return null;
    const texto = r.def.texto?.();
    if (!texto) return null;
    this.foco = r.def;
    return { texto, tipo: r.def.tipo || 'usar' };
  }

  usar() {
    if (this.llevando) {
      if (this.foco?.acepta) { const p = this.llevando; this.soltarEn(null); this.foco.colocar(p); return 'colocado'; }
      this.soltarEnSuelo();
      return 'soltado';
    }
    if (this.foco) { this.foco.usar(); return 'usado'; }
    return null;
  }

  // ---------- Transporte ----------
  tomar(portable) {
    this.llevando = portable;
    portable.objeto.userData.posAnterior = portable.objeto.position.clone();
    this.camara.add(portable.objeto);
    portable.objeto.position.set(0.32, -0.32, -0.62);
    portable.objeto.rotation.set(0.1, -0.3, 0);
    portable.objeto.traverse((m) => { if (m.isMesh) m.castShadow = false; });
    this.objetivos = null;
  }

  // Quita el objeto de las manos y lo cuelga de `padre` (o de la escena si es null).
  soltarEn(padre, pos) {
    const p = this.llevando;
    if (!p) return null;
    this.llevando = null;
    (padre || p.escena).add(p.objeto);
    if (pos) p.objeto.position.copy(pos);
    p.objeto.rotation.set(0, 0, 0);
    p.objeto.traverse((m) => { if (m.isMesh) m.castShadow = true; });
    this.objetivos = null;
    return p;
  }

  soltarEnSuelo() {
    const dir = new THREE.Vector3(); this.camara.getWorldDirection(dir); dir.y = 0; dir.normalize();
    const pos = this.camara.position.clone().addScaledVector(dir, 0.8);
    const techo = this.camara.position.y;
    const dentroDe = (c) => pos.x > c.min[0] - 0.15 && pos.x < c.max[0] + 0.15 && pos.z > c.min[2] - 0.15 && pos.z < c.max[2] + 0.15;
    // Si delante hay un muro (o algo más alto que los ojos), se deja a los pies.
    if (this.mundo.cajas.some((c) => c.activa && c.etiqueta !== 'techo' && c.etiqueta !== 'suelo' && c.min[1] < techo && c.max[1] > techo && dentroDe(c))) {
      pos.x = this.camara.position.x; pos.z = this.camara.position.z;
    }
    let suelo = 0;
    for (const c of this.mundo.cajas) {
      if (!c.activa || c.etiqueta === 'techo') continue;
      if (pos.x > c.min[0] && pos.x < c.max[0] && pos.z > c.min[2] && pos.z < c.max[2] && c.max[1] <= techo && c.max[1] > suelo) suelo = c.max[1];
    }
    pos.y = suelo;
    const p = this.soltarEn(null, pos);
    p?.alSoltar?.(pos);
  }
}
