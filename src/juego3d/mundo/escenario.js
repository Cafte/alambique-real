// La Torre Ámbar: vestíbulo, salón del alambique, taller, biblioteca, bodega y cámara secreta.
// Este módulo levanta la arquitectura, la iluminación y la decoración estática. Los objetos
// con los que se interactúa los crea src/juego3d/mundo/historia.js.
import * as THREE from 'three';
import { materiales } from './kit.js';
import { texturaLienzo, texturaRotulo } from '../motor/texturas.js';
import { Emisor } from '../motor/particulas.js';

export const SALAS = {
  vestibulo: { x: [-4, 4], z: [10, 17], alto: 4, suelo: 'madera', nombre: 'Vestíbulo' },
  salon: { x: [-9, 9], z: [-8, 10], alto: 8, suelo: 'piedra', nombre: 'Salón del alambique' },
  taller: { x: [-16, -9], z: [0, 8], alto: 4, suelo: 'piedra', nombre: 'Taller' },
  biblioteca: { x: [9, 16], z: [0, 8], alto: 4.5, suelo: 'madera', nombre: 'Biblioteca' },
  bodega: { x: [-5, 5], z: [-15, -8], alto: 3.5, suelo: 'piedra', nombre: 'Bodega' },
  camara: { x: [16, 21], z: [2, 6], alto: 3.5, suelo: 'madera', nombre: 'Cámara del maestro' }
};

export function salaEn(x, z) {
  for (const [id, s] of Object.entries(SALAS)) if (x >= s.x[0] && x <= s.x[1] && z >= s.z[0] && z <= s.z[1]) return id;
  return 'salon';
}

export function construirEscenario(escena, C, calidad) {
  const M = materiales();
  const luces = { velas: [], destellos: [] };
  C.empezarRegistro();

  // ---------- Suelos y techos ----------
  for (const s of Object.values(SALAS)) {
    C.suelo(s.x[0], s.z[0], s.x[1], s.z[1], s.suelo === 'madera' ? M.sueloMadera : M.piedraSuelo);
    C.techo(s.x[0], s.z[0], s.x[1], s.z[1], s.alto, s.alto > 5 ? M.piedra : M.madera);
  }
  // Rellenos de los vanos de las puertas (suelo bajo los marcos).
  for (const [x0, z0, x1, z1] of [[-1, 9.6, 1, 10.4], [-9.3, 3, -8.7, 5], [8.7, 3, 9.3, 5], [-1, -8.3, 1, -7.7], [15.7, 3, 16.3, 5], [-0.9, 16.7, 0.9, 17.3]]) C.suelo(x0, z0, x1, z1, M.piedraSuelo, 0.002);

  // ---------- Muros ----------
  const P = M.piedra;
  // Vestíbulo
  C.muro('z', -4, 10, 17, 4, P); C.muro('z', 4, 10, 17, 4, P);
  C.muro('x', 17, -4.2, 4.2, 4, P, [[-0.9, 0.9, 2.6]]);
  // Salón (pared sur compartida con el vestíbulo; hueco de la puerta).
  C.muro('x', 10, -9.2, 9.2, 8, P, [[-0.9, 0.9, 2.4]]);
  C.muro('z', -9, -8, 10, 8, P, [[3, 5, 2.6]]);
  C.muro('z', 9, -8, 10, 8, P, [[3, 5, 2.6]]);
  C.muro('x', -8, -9.2, 9.2, 8, P, [[-1, 1, 2.5]]);
  // Taller
  C.muro('x', 0, -16.2, -9, 4, P); C.muro('x', 8, -16.2, -9, 4, P); C.muro('z', -16, 0, 8, 4, P);
  // Biblioteca
  C.muro('x', 0, 9, 16.2, 4.5, P); C.muro('x', 8, 9, 16.2, 4.5, P); C.muro('z', 16, 0, 8, 4.5, P, [[3, 5, 2.6]]);
  // Bodega
  C.muro('z', -5, -15.2, -8, 3.5, P); C.muro('z', 5, -15.2, -8, 3.5, P); C.muro('x', -15, -5.2, 5.2, 3.5, P);
  // Cámara secreta
  C.muro('x', 2, 16, 21.2, 3.5, P); C.muro('x', 6, 16, 21.2, 3.5, P); C.muro('z', 21, 2, 6, 3.5, P);

  // Marcos de puerta (latón/madera) para leer las salidas.
  const marco = (x, z, eje, ancho, alto) => {
    const w = eje === 'x' ? ancho + 0.3 : 0.5, d = eje === 'x' ? 0.5 : ancho + 0.3;
    if (eje === 'x') { C.caja(x - ancho / 2 - 0.08, 0, z, 0.16, alto, 0.5, M.madera, { colision: false }); C.caja(x + ancho / 2 + 0.08, 0, z, 0.16, alto, 0.5, M.madera, { colision: false }); }
    else { C.caja(x, 0, z - ancho / 2 - 0.08, 0.5, alto, 0.16, M.madera, { colision: false }); C.caja(x, 0, z + ancho / 2 + 0.08, 0.5, alto, 0.16, M.madera, { colision: false }); }
    C.caja(x, alto, z, w, 0.16, d, M.madera, { colision: false });
  };
  marco(0, 10, 'x', 1.8, 2.4); marco(-9, 4, 'z', 2, 2.6); marco(9, 4, 'z', 2, 2.6); marco(0, -8, 'x', 2, 2.5); marco(0, 17, 'x', 1.8, 2.6);

  // ---------- Iluminación ----------
  escena.add(new THREE.HemisphereLight(0x6a7a9c, 0x3a2414, 1.1));
  const luna = new THREE.DirectionalLight(0x8fa8d8, 1.1);
  luna.position.set(-6, 14, -16); luna.target.position.set(0, 0, 2);
  luna.castShadow = calidad.sombras;
  luna.shadow.mapSize.set(calidad.sombraMapa, calidad.sombraMapa);
  Object.assign(luna.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 50 });
  luna.shadow.bias = -0.0015; luna.shadow.normalBias = 0.03;
  escena.add(luna, luna.target);
  luces.luna = luna;

  // Ventanales del salón (pared norte, en lo alto) y luz que entra.
  for (const x of [-5.5, 5.5]) {
    const v = C.malla(new THREE.PlaneGeometry(2.2, 3.4), M.ventana, [x, 5.6, -7.79], { sombra: false, ocluye: false });
    luces.destellos.push(v);
    for (const dx of [-0.55, 0.55]) C.caja(x + dx, 3.9, -7.75, 0.08, 3.4, 0.1, M.hierro, { colision: false, ocluye: false });
    C.caja(x, 5.6, -7.75, 2.2, 0.08, 0.1, M.hierro, { colision: false, ocluye: false });
    const arco = new THREE.Mesh(new THREE.CircleGeometry(1.1, 24, 0, Math.PI), M.ventana); arco.position.set(x, 7.3, -7.79); escena.add(arco); luces.destellos.push(arco);
  }
  // Rosetón del vestíbulo, sobre la puerta.
  const roseton = C.malla(new THREE.CircleGeometry(0.7, 24), M.ventana, [0, 3.2, 16.79], { rot: [0, Math.PI, 0], sombra: false, ocluye: false });
  luces.destellos.push(roseton);

  // Velas y lámparas (pocas luces reales; el resto son llamas sin luz).
  const velaLuz = (x, y, z, i = 6, d = 7) => { const v = C.vela(x, y, z, { luz: true, intensidad: i * 2.2, distancia: d * 1.3 }); luces.velas.push(v); return v; };
  const velaSola = (x, y, z) => luces.velas.push(C.vela(x, y, z));

  // ---------- Vestíbulo ----------
  C.caja(0, 0.01, 13.5, 3.6, 0.02, 5, M.alfombra, { colision: false, sombra: false });
  C.caja(3.5, 0, 15.2, 0.6, 0.45, 2.2, M.madera, { etiqueta: 'banco' });
  // Perchero, retratos, candelabro colgante.
  C.cilindro(-3.4, 0, 11, 0.05, 1.9, M.madera, { segmentos: 8 });
  C.caja(-3.4, 1.85, 11, 0.5, 0.05, 0.05, M.madera, { colision: false });
  C.malla(new THREE.SphereGeometry(0.22, 10, 8), M.tela, [-3.25, 1.6, 11], { ocluye: false }).scale.set(0.7, 1.6, 0.5);
  for (const z of [12, 15]) C.caja(3.78, 1.4, z, 0.04, 1.0, 0.8, M.tela, { colision: false });
  C.caja(-3.5, 0, 16.2, 0.9, 2.3, 0.6, M.madera, { etiqueta: 'armario' });
  C.caja(-3.3, 0, 13.2, 0.8, 0.7, 0.8, M.maderaClara, { etiqueta: 'caja' });
  C.caja(-3.3, 0, 14.1, 0.8, 0.7, 0.8, M.maderaClara, { etiqueta: 'caja' });
  C.caja(-3.3, 0.7, 14.1, 0.75, 0.7, 0.75, M.maderaClara, { etiqueta: 'caja' });
  velaLuz(3.5, 0.45, 14.4, 5, 7);
  velaSola(3.5, 0.45, 15.9);
  const farol = velaLuz(0, 3.0, 13.2, 7, 9);
  C.cilindro(0, 3.05, 13.2, 0.02, 0.95, M.hierro, { colision: false, ocluye: false, segmentos: 6 });
  // Viga caída en el vano de la puerta del salón (hay que agacharse).
  C.caja(0, 1.15, 10.45, 2.6, 0.32, 0.36, M.madera, { etiqueta: 'viga', ocluye: false }).rotation.z = 0.05;
  C.caja(-1.6, 0, 10.6, 0.9, 0.5, 0.6, M.piedra, { etiqueta: 'escombro' });
  C.caja(1.7, 0, 10.7, 0.7, 0.4, 0.5, M.piedra, { etiqueta: 'escombro' });
  const polvo = new Emisor(escena, { max: 60, color: 0xd8c8a8, tamano: 0.03, opacidad: 0.5, origen: [0, 1.8, 13], dispersion: [3.5, 1.5, 3], velocidad: [0, -0.02, 0], azar: [0.05, 0.03, 0.05], vida: 12, tasa: 5 });

  // ---------- Salón ----------
  C.caja(0, 0.01, 5.5, 5, 0.02, 4, M.alfombra, { colision: false, sombra: false });
  // Estanterías con frascos en la pared oeste y este.
  const matsFrasco = new Map();
  const matFrasco = (c) => { if (!matsFrasco.has(c)) matsFrasco.set(c, new THREE.MeshStandardMaterial({ color: c, transparent: true, opacity: 0.8, roughness: 0.15 })); return matsFrasco.get(c); };
  const estante = (x, z, rot) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rot; escena.add(g);
    C.caja(0, 0, 0, 2.4, 2.6, 0.5, M.madera, { colision: false, padre: g });
    const coloresFrasco = [0x3a7a5a, 0x7a2a2a, 0x2a4a7a, 0xb08a3a, 0x5a3a7a];
    for (let f = 0; f < 3; f++) for (let i = 0; i < 6; i++) {
      const fr = C.malla(new THREE.CylinderGeometry(0.06, 0.08, 0.22 + Math.random() * 0.12, 10), matFrasco(coloresFrasco[(i + f) % 5]), [-1 + i * 0.4, 0.75 + f * 0.8, 0.3], { padre: g, ocluye: false });
      fr.position.y += 0.12;
    }
    for (let f = 0; f < 3; f++) C.caja(0, 0.7 + f * 0.8, 0.28, 2.3, 0.05, 0.2, M.madera, { colision: false, padre: g, ocluye: false });
    return g;
  };
  estante(-8.55, -1.5, Math.PI / 2); C.mundo.agregar([-9, 0, -2.8], [-8.3, 2.6, -0.2], 'estante');
  estante(8.55, -2.5, -Math.PI / 2); C.mundo.agregar([8.3, 0, -3.8], [9, 2.6, -1.2], 'estante');
  // Mesa de trabajo con alambiques pequeños y velas.
  C.caja(-5, 0, 6.5, 2.2, 0.9, 1.0, M.madera, { etiqueta: 'mesa' });
  velaLuz(-5.6, 0.9, 6.4, 5, 7); velaSola(-4.4, 0.9, 6.7);
  C.malla(new THREE.SphereGeometry(0.16, 16, 12), M.vidrio, [-4.9, 1.06, 6.4], { ocluye: false });
  C.malla(new THREE.CylinderGeometry(0.025, 0.025, 0.4, 8), M.vidrio, [-4.75, 1.25, 6.3], { ocluye: false, rot: [0, 0, -0.7] });
  // Galería de madera (cornisa) en el noreste, alcanzable saltando por las cajas.
  C.caja(5.9, 2.5, -6.95, 5.8, 0.2, 2.1, M.madera, { etiqueta: 'galeria' });
  for (let x = 3.2; x <= 7.3; x += 0.6) C.caja(x, 2.7, -5.95, 0.06, 0.7, 0.06, M.madera, { colision: false, ocluye: false });
  C.caja(5.15, 3.35, -5.95, 4.3, 0.06, 0.08, M.madera, { colision: false, ocluye: false });
  C.mundo.agregar([3.0, 2.7, -6.0], [7.3, 3.4, -5.9], 'baranda');
  C.caja(8.2, 0, -3.6, 0.8, 0.7, 0.8, M.maderaClara, { etiqueta: 'caja' });
  C.caja(8.2, 0, -4.5, 0.8, 1.4, 0.8, M.maderaClara, { etiqueta: 'caja' });
  C.caja(8.2, 0, -5.4, 0.8, 2.1, 0.8, M.maderaClara, { etiqueta: 'caja' });
  for (let x = 3.6; x < 8.4; x += 1.2) C.caja(x, 2.7, -7.6, 0.9, 0.6 + Math.random() * 0.5, 0.5, M.lomos, { colision: false });
  // Candelabros de pie y cadenas colgantes.
  for (const [x, z] of [[-6.5, 2.5], [6.5, 6.5]]) {
    C.cilindro(x, 0, z, 0.06, 1.7, M.hierro, { segmentos: 8 });
    velaLuz(x, 1.7, z, 7, 9);
  }
  for (const [x, z] of [[-3, -3], [3, 4], [-6, 1], [5, -2]]) C.cilindro(x, 5.2, z, 0.025, 2.8, M.hierro, { colision: false, ocluye: false, segmentos: 6 });
  // Estandartes.
  const matEstandarte = new THREE.MeshStandardMaterial({ color: 0x5a1e1a, roughness: 1 });
  for (const x of [-7, 7]) C.caja(x, 4, 9.75, 1.4, 3, 0.04, matEstandarte, { colision: false });
  // Reloj de pie (sin péndulo hasta la misión secundaria).
  C.caja(-8.5, 0, 7.6, 0.6, 2.3, 0.5, M.madera, { etiqueta: 'reloj' });
  C.malla(new THREE.CircleGeometry(0.22, 24), new THREE.MeshStandardMaterial({ map: texturaRotulo('XII', 128, 128, '#e8d8b0', '#2a1a10') }), [-8.19, 1.95, 7.6], { rot: [0, Math.PI / 2, 0], ocluye: false });
  // Bancada de válvulas de alivio y tubería en la pared oeste.
  C.cilindro(-8.7, 0, -4.5, 0.08, 3.2, M.hierro, { colision: false, segmentos: 8 }).rotation.x = 0;
  const tuberia = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 5, 10), M.hierro); tuberia.rotation.x = Math.PI / 2; tuberia.position.set(-8.65, 2.6, -4.5); escena.add(tuberia);
  // Polvo en suspensión iluminado por la luna.
  const polvoSalon = new Emisor(escena, { max: 120, color: 0xb8c8e8, tamano: 0.03, opacidad: 0.55, origen: [0, 3, 0], dispersion: [8, 3, 8], velocidad: [0.02, -0.01, 0], azar: [0.03, 0.03, 0.03], vida: 14, tasa: 8 });

  // ---------- Taller ----------
  // Banco: tablero y patas (debajo queda hueco para mirar agachado).
  C.caja(-13.25, 0.86, 0.85, 4.5, 0.09, 0.9, M.maderaClara, { colision: false });
  for (const x of [-15.4, -11.1]) for (const z of [0.5, 1.2]) C.caja(x, 0, z, 0.09, 0.86, 0.09, M.madera, { colision: false });
  C.mundo.agregar([-15.5, 0, 0.4], [-11, 0.95, 1.3], 'banco');
  C.caja(-15.6, 0, 6.8, 0.7, 0.8, 1.6, M.saco, { etiqueta: 'sacos' });
  C.malla(new THREE.SphereGeometry(0.45, 10, 8), M.saco, [-15.3, 1.0, 6.3], { ocluye: false }).scale.set(1, 0.6, 0.8);
  C.cilindro(-10, 0, 7.3, 0.4, 1.0, M.madera, { segmentos: 14 });
  // Yunque y fragua apagada.
  C.caja(-11.5, 0, 5, 0.4, 0.6, 0.4, M.madera, { etiqueta: 'tocon' });
  C.caja(-11.5, 0.6, 5, 0.7, 0.25, 0.3, M.hierro, { colision: false });
  C.caja(-15.4, 0, 3.6, 1.1, 1.0, 1.6, M.ladrillo, { etiqueta: 'fragua' });
  for (let i = 0; i < 5; i++) C.caja(-13.25 - 1.6 + i * 0.8, 1.8, 0.24, 0.06, 0.5 + (i % 2) * 0.2, 0.04, M.hierro, { colision: false, ocluye: false });
  C.caja(-13.25, 2.1, 0.22, 4, 0.06, 0.06, M.madera, { colision: false, ocluye: false });
  velaLuz(-11.2, 0.95, 0.75, 6, 8);
  velaLuz(-12.5, 2.9, 4.5, 6, 9);

  // ---------- Biblioteca ----------
  C.caja(12.5, 0.01, 4, 4, 0.02, 4, M.alfombra, { colision: false, sombra: false });
  for (const z of [0.4, 7.6]) {
    C.caja(12.5, 0, z, 6.6, 3.4, 0.5, M.madera, { etiqueta: 'libreria' });
    for (let f = 0; f < 4; f++) C.malla(new THREE.PlaneGeometry(6.4, 0.75), M.lomos, [12.5, 0.45 + f * 0.8, z + (z < 4 ? 0.26 : -0.26)], { rot: [0, z < 4 ? 0 : Math.PI, 0], ocluye: false });
  }
  C.caja(12.5, 0, 4, 1.8, 0.85, 1, M.madera, { etiqueta: 'escritorio' });
  C.caja(13.6, 0, 4, 0.5, 0.5, 0.5, M.tela, { etiqueta: 'silla' });
  velaLuz(12, 0.85, 3.7, 6, 8);
  C.cilindro(14.8, 0, 1.5, 0.12, 0.8, M.madera, { segmentos: 8 });
  C.malla(new THREE.SphereGeometry(0.38, 20, 14), new THREE.MeshStandardMaterial({ color: 0x6a5a3a, roughness: 0.6, map: texturaLienzo() }), [14.8, 1.2, 1.5]);
  C.malla(new THREE.PlaneGeometry(1.8, 1.12), new THREE.MeshStandardMaterial({ map: texturaLienzo(), roughness: 0.8 }), [9.22, 2.2, 6.6], { rot: [0, Math.PI / 2, 0], ocluye: false });
  C.caja(9.25, 1.6, 6.6, 0.06, 1.3, 2.0, M.laton, { colision: false, ocluye: false }).scale.set(1, 1, 1);
  velaLuz(15.2, 2.6, 6.5, 4, 6);

  // ---------- Bodega ----------
  const barril = (x, z, y = 0) => C.cilindro(x, y, z, 0.42, 1.0, M.madera, { segmentos: 14 });
  for (let z = -14.5; z <= -10.6; z += 0.95) barril(-3.2, z);
  for (let z = -14.5; z <= -11.6; z += 0.95) barril(-3.2, z, 1.0);
  C.caja(-4.0, 1.1, -10.15, 2.2, 0.3, 0.5, M.madera, { etiqueta: 'estanteCaido', ocluye: false });
  for (const z of [-13.5, -12]) barril(4.3, z);
  velaLuz(0, 2.9, -11.5, 6, 9);
  velaLuz(-4.4, 0.3, -13.8, 2.5, 3.5);
  // Tubería al Caldero Real.
  const tuboRey = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 3.5, 12), M.laton); tuboRey.position.set(3.5, 1.75, -14.75); escena.add(tuboRey);
  C.malla(new THREE.PlaneGeometry(1.2, 0.24), new THREE.MeshStandardMaterial({ map: texturaRotulo('AL CALDERO REAL'), metalness: 0.5, roughness: 0.5 }), [2.4, 2.1, -14.79], { ocluye: false });

  // ---------- Cámara secreta ----------
  C.caja(19.6, 0, 4, 1.6, 0.85, 0.9, M.madera, { etiqueta: 'escritorio' });
  C.caja(20.5, 0, 5.4, 0.8, 0.4, 1.0, M.tela, { etiqueta: 'catre' });
  velaLuz(19.1, 0.85, 3.8, 6, 7);
  C.malla(new THREE.PlaneGeometry(1.6, 1.0), M.pergamino, [20.78, 2.0, 4], { rot: [0, -Math.PI / 2, 0], ocluye: false });

  // Fusiona la arquitectura y la decoración fija por sala y material (las llamas se animan: fuera).
  const p = new THREE.Vector3();
  C.fusionarRegistro({
    excluir: (m) => m.material === M.llama,
    clave: (m) => { m.getWorldPosition(p); return salaEn(p.x, p.z); }
  });

  return { luces, emisores: [polvo, polvoSalon], farol };
}
