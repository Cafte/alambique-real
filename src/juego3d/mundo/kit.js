// Utilidades de construcción: materiales compartidos, cajas con colisión, muros con huecos.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import * as T from '../motor/texturas.js';

// Muros, suelos y techos comparten un material por tipo; la repetición de la textura se lleva a
// las coordenadas UV de cada malla (antes cada tramo clonaba material y textura, y no se podían
// fusionar).
const repetidos = new Map();
function materialRepetido(mat) {
  if (!repetidos.has(mat)) {
    const m = mat.clone();
    for (const k of ['map', 'bumpMap']) if (mat[k]) { m[k] = mat[k].clone(); m[k].repeat.set(1, 1); m[k].needsUpdate = true; }
    repetidos.set(mat, m);
  }
  return repetidos.get(mat);
}
function escalarUV(geo, su, sv) {
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
  uv.needsUpdate = true;
}

let mats = null;
export function materiales() {
  if (mats) return mats;
  const std = (o) => new THREE.MeshStandardMaterial(o);
  mats = {
    piedra: std({ map: T.texturaPiedra([3, 2]), roughness: 0.92, bumpMap: T.texturaPiedra([3, 2]), bumpScale: 0.6 }),
    piedraSuelo: std({ map: T.texturaPiedra([6, 6]), roughness: 0.88, color: 0x9a8f84 }),
    ladrillo: std({ map: T.texturaLadrillo([2, 1]), roughness: 0.95 }),
    madera: std({ map: T.texturaMadera([1, 1]), roughness: 0.8 }),
    maderaClara: std({ map: T.texturaMadera([1, 1], 'clara'), roughness: 0.75 }),
    sueloMadera: std({ map: T.texturaMadera([4, 4]), roughness: 0.78 }),
    cobre: std({ map: T.texturaMetal('cobre'), color: 0xffffff, metalness: 0.85, roughness: 0.32 }),
    laton: std({ map: T.texturaMetal('laton'), metalness: 0.9, roughness: 0.3 }),
    bronce: std({ map: T.texturaMetal('bronce'), metalness: 0.8, roughness: 0.4 }),
    hierro: std({ map: T.texturaMetal('hierro'), metalness: 0.7, roughness: 0.55 }),
    vidrio: new THREE.MeshPhysicalMaterial({ color: 0xcfe8e0, transparent: true, opacity: 0.22, roughness: 0.05, metalness: 0, depthWrite: false }),
    esencia: std({ color: 0xf0a430, emissive: 0x9a4a08, emissiveIntensity: 0.9, roughness: 0.2, transparent: true, opacity: 0.92 }),
    agua: std({ color: 0x1d3b3c, roughness: 0.1, metalness: 0.2 }),
    pergamino: std({ map: T.texturaPergamino(), roughness: 0.95 }),
    alfombra: std({ map: T.texturaAlfombra(), roughness: 1 }),
    lomos: std({ map: T.texturaLomos(), roughness: 0.9 }),
    oscuro: std({ color: 0x0b0806, roughness: 1 }),
    tela: std({ color: 0x3d2b22, roughness: 1 }),
    saco: std({ color: 0x6b5a44, roughness: 1 }),
    carbon: std({ color: 0x151313, roughness: 0.9 }),
    llama: new THREE.MeshBasicMaterial({ color: 0xffb54a, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }),
    brasa: std({ color: 0x2a0d05, emissive: 0xff5a14, emissiveIntensity: 0 }),
    cera: std({ color: 0xe8dcc0, roughness: 0.7 }),
    ventana: new THREE.MeshBasicMaterial({ color: 0x2b4a73 }),
    runaApagada: std({ color: 0x2a2018, roughness: 0.8 })
  };
  return mats;
}

// Contexto de construcción: grupo, mundo de colisión y listas de oclusores.
export class Constructor {
  constructor(escena, mundo) {
    this.escena = escena;
    this.mundo = mundo;
    this.ocluyen = [];
    this.registro = null;
  }

  // Registra las mallas creadas a partir de ahora para fusionarlas después (decoración estática).
  empezarRegistro() { this.registro = []; }

  // Junta las mallas registradas que comparten material, sombras, oclusión y clave (la sala) en
  // una sola malla: cientos de llamadas de dibujo pasan a unas pocas decenas.
  fusionarRegistro({ excluir = () => false, clave = () => '' } = {}) {
    const lista = this.registro || [];
    this.registro = null;
    this.escena.updateMatrixWorld(true);
    const grupos = new Map();
    for (const m of lista) {
      if (!m.parent || excluir(m) || Array.isArray(m.material)) continue;
      const ocluye = this.ocluyen.includes(m);
      const k = `${m.material.uuid}|${m.castShadow}|${m.receiveShadow}|${ocluye}|${clave(m)}`;
      if (!grupos.has(k)) grupos.set(k, { ocluye, mallas: [] });
      grupos.get(k).mallas.push(m);
    }
    let antes = 0, despues = 0;
    for (const { ocluye, mallas } of grupos.values()) {
      if (mallas.length < 2) continue;
      const indexadas = mallas.every((m) => m.geometry.index);
      const geos = mallas.map((m) => {
        let g = m.geometry.clone().applyMatrix4(m.matrixWorld);
        if (!indexadas && g.index) g = g.toNonIndexed();
        for (const a of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(a)) g.deleteAttribute(a);
        g.morphAttributes = {};
        return g;
      });
      const geo = mergeGeometries(geos, false);
      geos.forEach((g) => g.dispose());
      if (!geo) continue;
      const f = new THREE.Mesh(geo, mallas[0].material);
      f.castShadow = mallas[0].castShadow; f.receiveShadow = mallas[0].receiveShadow;
      f.matrixAutoUpdate = false;
      this.escena.add(f);
      for (const m of mallas) {
        m.parent.remove(m); m.geometry.dispose();
        const i = this.ocluyen.indexOf(m); if (i >= 0) this.ocluyen.splice(i, 1);
      }
      if (ocluye) this.ocluyen.push(f);
      antes += mallas.length; despues++;
    }
    return { antes, despues };
  }

  malla(geo, mat, pos, { sombra = true, recibe = true, ocluye = true, padre = this.escena, rot } = {}) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(...pos);
    if (rot) m.rotation.set(...rot);
    m.castShadow = sombra; m.receiveShadow = recibe;
    padre.add(m);
    if (ocluye) this.ocluyen.push(m);
    this.registro?.push(m);
    return m;
  }

  // Caja con base en y (x, z centrados). Por defecto choca y ocluye.
  caja(x, y, z, w, h, d, mat, { colision = true, sombra = true, ocluye = true, padre, etiqueta = '' } = {}) {
    const m = this.malla(new THREE.BoxGeometry(w, h, d), mat, [x, y + h / 2, z], { sombra, ocluye, padre });
    if (colision) m.userData.colision = this.mundo.agregarCentro(x, y, z, w, h, d, etiqueta);
    return m;
  }

  cilindro(x, y, z, r, h, mat, { colision = true, segmentos = 20, r2 = r, sombra = true, ocluye = true, padre } = {}) {
    const m = this.malla(new THREE.CylinderGeometry(r2, r, h, segmentos), mat, [x, y + h / 2, z], { sombra, ocluye, padre });
    if (colision) m.userData.colision = this.mundo.agregarCentro(x, y, z, r * 1.6, h, r * 1.6);
    return m;
  }

  // Muro recto alineado a un eje, de (a) a (b) en el eje largo, con huecos [desde, hasta, altoHueco].
  muro(eje, fijo, a, b, alto, mat, huecos = [], grosor = 0.4) {
    const tramos = [];
    let cursor = a;
    for (const [d, h, altoHueco] of [...huecos].sort((p, q) => p[0] - q[0])) {
      if (d > cursor) tramos.push([cursor, d, 0, alto]);
      tramos.push([d, h, altoHueco, alto]);
      cursor = h;
    }
    if (cursor < b) tramos.push([cursor, b, 0, alto]);
    for (const [d, h, y0, y1] of tramos) {
      if (y1 - y0 <= 0.01 || h - d <= 0.01) continue;
      const centro = (d + h) / 2, largo = h - d, altoT = y1 - y0;
      const m = eje === 'x' ? this.caja(centro, y0, fijo, largo, altoT, grosor, materialRepetido(mat), { etiqueta: 'muro' })
        : this.caja(fijo, y0, centro, grosor, altoT, largo, materialRepetido(mat), { etiqueta: 'muro' });
      escalarUV(m.geometry, largo / 3, altoT / 3);
    }
  }

  suelo(x0, z0, x1, z1, mat, y = 0) {
    const w = x1 - x0, d = z1 - z0;
    const geo = new THREE.PlaneGeometry(w, d); escalarUV(geo, w / 2.5, d / 2.5);
    const malla = this.malla(geo, materialRepetido(mat), [(x0 + x1) / 2, y, (z0 + z1) / 2], { sombra: false, rot: [-Math.PI / 2, 0, 0], ocluye: true });
    this.mundo.agregar([x0 - 0.5, y - 1, z0 - 0.5], [x1 + 0.5, y, z1 + 0.5], 'suelo');
    return malla;
  }

  techo(x0, z0, x1, z1, y, mat) {
    const w = x1 - x0, d = z1 - z0;
    const geo = new THREE.PlaneGeometry(w, d); escalarUV(geo, w / 3, d / 3);
    this.malla(geo, materialRepetido(mat), [(x0 + x1) / 2, y, (z0 + z1) / 2], { sombra: false, rot: [Math.PI / 2, 0, 0], ocluye: false });
    this.mundo.agregar([x0 - 0.5, y, z0 - 0.5], [x1 + 0.5, y + 1, z1 + 0.5], 'techo');
    // Vigas decorativas.
    const mat2 = materiales().madera;
    for (let x = x0 + 1.5; x < x1; x += 3) this.caja(x, y - 0.35, (z0 + z1) / 2, 0.3, 0.35, d, mat2, { colision: false, ocluye: false, sombra: false });
  }

  vela(x, y, z, { luz = false, color = 0xffa040, intensidad = 6, distancia = 7, padre = this.escena } = {}) {
    const M = materiales();
    this.malla(new THREE.CylinderGeometry(0.025, 0.03, 0.18, 8), M.cera, [x, y + 0.09, z], { ocluye: false, padre });
    const llama = this.malla(new THREE.SphereGeometry(0.022, 8, 6), M.llama, [x, y + 0.21, z], { sombra: false, recibe: false, ocluye: false, padre });
    llama.scale.set(1, 1.8, 1);
    let l = null;
    if (luz) {
      l = new THREE.PointLight(color, intensidad, distancia, 2);
      l.position.set(x, y + 0.35, z);
      padre.add(l);
    }
    return { llama, luz: l, base: intensidad };
  }
}

// Farol de mano: base y tapa de latón, cristal, vela con llama y asa. Mide unos 25 cm; se escala
// al colgarlo de la cámara.
export function crearFarolMano() {
  const M = materiales();
  const g = new THREE.Group();
  const add = (geo, mat, y, rot) => { const m = new THREE.Mesh(geo, mat); m.position.y = y; if (rot) m.rotation.set(...rot); g.add(m); return m; };
  add(new THREE.CylinderGeometry(0.06, 0.07, 0.025, 12), M.laton, 0);
  add(new THREE.CylinderGeometry(0.052, 0.052, 0.12, 12, 1, true), M.vidrio, 0.075);
  for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + Math.PI / 4; const v = add(new THREE.CylinderGeometry(0.005, 0.005, 0.12, 4), M.laton, 0.075); v.position.x = Math.cos(a) * 0.054; v.position.z = Math.sin(a) * 0.054; }
  add(new THREE.CylinderGeometry(0.035, 0.065, 0.04, 12), M.laton, 0.155);
  add(new THREE.CylinderGeometry(0.012, 0.018, 0.02, 8), M.laton, 0.185);
  add(new THREE.TorusGeometry(0.035, 0.005, 6, 16, Math.PI), M.laton, 0.2);
  add(new THREE.CylinderGeometry(0.014, 0.016, 0.05, 8), M.cera, 0.04);
  const llama = add(new THREE.SphereGeometry(0.011, 8, 6), M.llama, 0.08); llama.scale.set(1, 1.9, 1);
  g.traverse((m) => { if (m.isMesh) { m.castShadow = false; m.receiveShadow = false; } });
  return { g, llama };
}

// Volante de válvula: aro + radios + cubo. Devuelve un grupo que gira sobre su eje z local.
export function crearVolante(radio = 0.28, mat = materiales().bronce, radios = 5) {
  const g = new THREE.Group();
  const aro = new THREE.Mesh(new THREE.TorusGeometry(radio, radio * 0.09, 10, 28), mat);
  aro.castShadow = true; g.add(aro);
  for (let i = 0; i < radios; i++) {
    const r = new THREE.Mesh(new THREE.CylinderGeometry(radio * 0.04, radio * 0.04, radio * 1.9 / 2, 6), mat);
    const a = (i / radios) * Math.PI * 2;
    r.position.set(Math.cos(a) * radio / 2, Math.sin(a) * radio / 2, 0);
    r.rotation.z = a - Math.PI / 2;
    g.add(r);
  }
  const cubo = new THREE.Mesh(new THREE.CylinderGeometry(radio * 0.16, radio * 0.16, radio * 0.35, 12), mat);
  cubo.rotation.x = Math.PI / 2; g.add(cubo);
  const asa = new THREE.Mesh(new THREE.SphereGeometry(radio * 0.11, 8, 6), materiales().madera);
  asa.position.set(radio, 0, radio * 0.1); g.add(asa);
  return g;
}

export function tuboEntre(puntos, radio, mat, segmentos = 40) {
  const curva = new THREE.CatmullRomCurve3(puntos.map((p) => new THREE.Vector3(...p)));
  const m = new THREE.Mesh(new THREE.TubeGeometry(curva, segmentos, radio, 10, false), mat);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
