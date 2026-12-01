// El Alambique Real en 3D: horno, cucúrbita (vaso 1), cuello de cisne, serpentín en tina,
// segundo vaso (receptor), visores graduados con runas H/HH, volantes, palanca, sifón y cucharón.
// Solo representa el estado del modelo; no calcula física.
import * as THREE from 'three';
import { materiales, crearVolante, tuboEntre } from './kit.js';
import { texturaEscala, texturaRotulo } from '../motor/texturas.js';
import { Emisor } from '../motor/particulas.js';

// Escalas de los visores: altura del modelo (0–3 m) → altura visual.
const VISOR1 = { x: -1.32, z: 0.95, y0: 1.08, escala: 0.5 };
const VISOR2 = { x: 3.0, z: 3.12, y0: 0.66, escala: 0.42 };

function crearVisor(padre, cfg, M) {
  const g = new THREE.Group(); g.position.set(cfg.x, 0, cfg.z); padre.add(g);
  const alto = 3 * cfg.escala;
  const placa = new THREE.Mesh(new THREE.PlaneGeometry(0.22, alto + 0.06), new THREE.MeshStandardMaterial({ map: texturaEscala(), roughness: 0.6, emissive: 0x3a2a10, emissiveIntensity: 0.35, emissiveMap: texturaEscala() }));
  placa.position.set(-0.17, cfg.y0 + alto / 2, -0.06); g.add(placa);
  const tubo = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, alto + 0.04, 16, 1, true), M.vidrio);
  tubo.position.set(0, cfg.y0 + alto / 2, 0); g.add(tubo);
  for (const y of [cfg.y0 - 0.04, cfg.y0 + alto + 0.04]) {
    const tapa = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.07, 16), M.laton); tapa.position.set(0, y, 0); g.add(tapa);
  }
  const liquido = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 1, 14), M.esencia.clone());
  liquido.position.set(0, cfg.y0, 0); g.add(liquido);
  const anillo = (color, opacidad = 1) => {
    const m = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.012, 6, 24), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: opacidad, depthWrite: false }));
    m.rotation.x = Math.PI / 2; m.visible = false; g.add(m); return m;
  };
  const bandaInf = anillo(0xf2c35b), bandaSup = anillo(0xf2c35b), equilibrio = anillo(0x7fe0c8, 0.65);
  const runa = (h, color) => {
    const mat = new THREE.MeshStandardMaterial({ color: 0x2a2018, emissive: color, emissiveIntensity: 0, roughness: 0.6 });
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.02), mat);
    m.position.set(0.14, cfg.y0 + h * cfg.escala, 0); m.rotation.z = Math.PI / 4; g.add(m); return m;
  };
  const runaH = runa(2.4, 0xff9a1e), runaHH = runa(2.8, 0xff2a1a);
  return { g, liquido, bandaInf, bandaSup, equilibrio, runaH, runaHH, cfg, tubo, placa };
}

export class Alambique {
  constructor(escena, construccion) {
    const M = materiales(), C = construccion;
    this.escena = escena;
    const g = this.grupo = new THREE.Group(); escena.add(g);

    // Horno de ladrillo con boca al frente (+z).
    C.caja(0, 0, 0, 2.6, 1.0, 2.6, M.ladrillo, { etiqueta: 'horno' });
    C.caja(0, 0.12, 1.31, 1.0, 0.62, 0.06, M.oscuro, { colision: false });
    this.brasa = C.malla(new THREE.BoxGeometry(0.8, 0.1, 0.5), M.brasa.clone(), [0, 0.22, 1.12], { ocluye: false });
    this.carbon = new THREE.Group();
    for (let i = 0; i < 9; i++) {
      const p = new THREE.Mesh(new THREE.DodecahedronGeometry(0.09 + Math.random() * 0.05), M.carbon);
      p.position.set((Math.random() - 0.5) * 0.65, 0.3 + Math.random() * 0.08, 1.12 + (Math.random() - 0.5) * 0.3);
      this.carbon.add(p);
    }
    this.carbon.visible = false; g.add(this.carbon);
    this.boca = C.malla(new THREE.BoxGeometry(1.0, 0.65, 0.1), new THREE.MeshBasicMaterial({ visible: false }), [0, 0.43, 1.36], { ocluye: false, sombra: false });
    this.luzFuego = new THREE.PointLight(0xff7a2a, 0, 9, 2); this.luzFuego.position.set(0, 0.6, 1.9); g.add(this.luzFuego);
    this.llamas = [];
    for (let i = 0; i < 5; i++) {
      const l = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.35, 8), M.llama.clone());
      l.position.set(-0.3 + i * 0.15, 0.45, 1.1); l.visible = false; g.add(l); this.llamas.push(l);
    }

    // Cucúrbita (vaso 1): perfil torneado.
    const perfil = [[0, 1.0], [0.6, 1.02], [0.98, 1.2], [1.1, 1.6], [1.08, 2.2], [0.95, 2.55], [0.55, 2.8], [0.42, 2.95], [0.42, 3.05]].map(([r, y]) => new THREE.Vector2(r, y));
    this.olla = C.malla(new THREE.LatheGeometry(perfil, 40), M.cobre, [0, 0, 0], { padre: g });
    C.mundo.agregar([-1.25, 0, -1.25], [1.25, 3.6, 1.25], 'alambique');
    const remaches = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.03, 8, 48), M.laton); remaches.rotation.x = Math.PI / 2; remaches.position.y = 1.6; g.add(remaches);
    const capitel = C.malla(new THREE.SphereGeometry(0.55, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2), M.cobre, [0, 3.05, 0], { padre: g });
    capitel.scale.y = 0.8;
    C.malla(new THREE.SphereGeometry(0.08, 10, 8), M.laton, [0, 3.5, 0], { padre: g, ocluye: false });
    // Cuello de cisne hacia el serpentín.
    g.add(tuboEntre([[0.2, 3.35, 0], [1.2, 3.6, -0.3], [2.4, 3.2, -0.8], [3.2, 2.2, -1.0]], 0.09, M.cobre));

    // Tina del serpentín (condensador) y caño de salida.
    C.cilindro(3.2, 0, -1.0, 0.72, 1.7, M.madera, { segmentos: 24 });
    const agua = C.malla(new THREE.CircleGeometry(0.66, 24), M.agua, [3.2, 1.62, -1.0], { padre: g, rot: [-Math.PI / 2, 0, 0], ocluye: false });
    agua.receiveShadow = true;
    for (const y of [0.25, 0.85, 1.45]) { const aro = new THREE.Mesh(new THREE.TorusGeometry(0.73, 0.025, 6, 32), M.hierro); aro.rotation.x = Math.PI / 2; aro.position.set(3.2, y, -1.0); g.add(aro); }
    const espiral = []; for (let i = 0; i <= 60; i++) { const a = i / 60 * Math.PI * 7; espiral.push([3.2 + Math.cos(a) * 0.4, 2.2 - i / 60 * 0.75, -1.0 + Math.sin(a) * 0.4]); }
    g.add(tuboEntre(espiral, 0.035, M.cobre, 200));
    g.add(tuboEntre([[3.2, 0.6, -0.4], [3.2, 0.62, -0.15], [3.2, 0.55, 0.0]], 0.04, M.cobre));
    this.posCano = new THREE.Vector3(3.2, 0.36, 0.05);
    C.caja(3.2, 0, 0.05, 0.4, 0.3, 0.4, M.piedra, { etiqueta: 'peana' });
    this.gotas = new Emisor(escena, { max: 40, color: 0xf0a430, tamano: 0.05, opacidad: 0.9, origen: [3.2, 0.52, 0.02], dispersion: [0.005, 0.005, 0.005], velocidad: [0, -0.2, 0], azar: [0, 0, 0], gravedad: 6, vida: 0.25, tasa: 0, aditivo: true });

    // Depósito de mosto (alimentación) en lo alto, con tubería a la válvula de entrada.
    C.caja(-3.3, 0, -1.4, 1.2, 2.2, 1.2, M.madera, { etiqueta: 'andamio' });
    C.cilindro(-3.3, 2.2, -1.4, 0.7, 1.3, M.cobre, { colision: false, segmentos: 24 });
    g.add(tuboEntre([[-3.3, 2.6, -0.75], [-2.4, 2.0, 0.4], [-1.3, 1.35, 1.25], [-0.55, 1.3, 1.35], [-0.2, 1.4, 1.0]], 0.06, M.laton));
    C.malla(new THREE.BoxGeometry(0.22, 0.22, 0.22), M.bronce, [-0.55, 1.3, 1.35], { padre: g });
    this.eje1 = C.malla(new THREE.CylinderGeometry(0.03, 0.03, 0.2, 8), M.hierro, [-0.55, 1.3, 1.52], { padre: g, rot: [Math.PI / 2, 0, 0] });
    this.volante1 = crearVolante(0.27);
    this.volante1.position.set(-0.55, 1.3, 1.62); this.volante1.visible = false; g.add(this.volante1);
    this.zonaVolante1 = C.malla(new THREE.CylinderGeometry(0.32, 0.32, 0.2, 12), new THREE.MeshBasicMaterial({ visible: false }), [-0.55, 1.3, 1.6], { padre: g, rot: [Math.PI / 2, 0, 0], ocluye: false, sombra: false });
    // Indicador de apertura real del vástago (aguja sobre un cuadrante).
    const cuadrante = C.malla(new THREE.CircleGeometry(0.12, 24), new THREE.MeshStandardMaterial({ map: texturaRotulo('0 · ½ · 1', 256, 64), roughness: 0.7 }), [-0.55, 1.68, 1.47], { padre: g, ocluye: false });
    cuadrante.scale.set(1.3, 0.6, 1);
    this.aguja1 = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.1, 0.01), new THREE.MeshBasicMaterial({ color: 0xb5302b }));
    this.aguja1.geometry.translate(0, 0.05, 0); this.aguja1.position.set(-0.55, 1.64, 1.48); g.add(this.aguja1);

    // Placa del fabricante.
    this.placa = C.malla(new THREE.PlaneGeometry(0.5, 0.18), new THREE.MeshStandardMaterial({ map: texturaRotulo('ALAMBIQUE REAL · MDCCLXXX'), metalness: 0.6, roughness: 0.4 }), [0.55, 1.7, 1.1], { padre: g, rot: [0, 0.35, 0], ocluye: false });

    // Palanca de ensayo.
    C.caja(0.75, 0, 1.75, 0.3, 0.5, 0.3, M.hierro, { etiqueta: 'palanca' });
    this.palanca = new THREE.Group(); this.palanca.position.set(0.75, 0.5, 1.75); g.add(this.palanca);
    const barra = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.75, 8), M.hierro); barra.position.y = 0.37; this.palanca.add(barra);
    const pomo = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8), M.laton); pomo.position.y = 0.76; this.palanca.add(pomo);
    this.palanca.rotation.x = -0.5;

    // Visores.
    this.visor1 = crearVisor(g, VISOR1, M);
    g.add(tuboEntre([[-1.08, 1.12, 0.6], [-1.32, 1.08, 0.95]], 0.025, M.laton));
    g.add(tuboEntre([[-0.98, 2.4, 0.5], [-1.32, 2.6, 0.95]], 0.025, M.laton));

    // Segundo vaso (receptor) sobre peana, conectado por gravedad al primero.
    C.caja(3.8, 0, 2.2, 1.7, 0.6, 1.7, M.piedra, { etiqueta: 'peana2' });
    const perfil2 = [[0, 0.6], [0.55, 0.62], [0.8, 0.85], [0.82, 1.6], [0.6, 1.95], [0.3, 2.05], [0.3, 2.12]].map(([r, y]) => new THREE.Vector2(r, y));
    C.malla(new THREE.LatheGeometry(perfil2, 32), M.cobre, [3.8, 0, 2.2], { padre: g });
    C.mundo.agregar([2.95, 0.6, 1.35], [4.65, 2.2, 3.05], 'vaso2');
    this.conexion = tuboEntre([[0.9, 1.15, 0.7], [1.8, 1.0, 1.4], [2.7, 1.9, 2.0], [3.6, 2.08, 2.2]], 0.05, M.cobre);
    g.add(this.conexion);
    this.juntaAbierta = C.malla(new THREE.TorusGeometry(0.07, 0.02, 6, 16), M.hierro, [2.7, 1.9, 2.0], { padre: g, ocluye: false });
    this.visor2 = crearVisor(g, VISOR2, M);
    g.add(tuboEntre([[3.25, 0.75, 2.85], [3.0, 0.7, 3.12]], 0.022, M.laton));
    // Válvula de salida (v₂) y caño al desagüe.
    g.add(tuboEntre([[4.2, 0.75, 2.8], [4.55, 0.85, 3.1], [4.9, 0.55, 3.4], [5.1, 0.05, 3.5]], 0.045, M.laton));
    this.eje2 = C.malla(new THREE.CylinderGeometry(0.03, 0.03, 0.2, 8), M.hierro, [4.55, 0.95, 3.2], { padre: g, rot: [Math.PI / 2, 0, 0] });
    this.volante2 = crearVolante(0.22, M.bronce, 5);
    this.volante2.position.set(4.55, 0.95, 3.32); this.volante2.visible = false; g.add(this.volante2);
    this.zonaVolante2 = C.malla(new THREE.CylinderGeometry(0.28, 0.28, 0.2, 12), new THREE.MeshBasicMaterial({ visible: false }), [4.55, 0.95, 3.3], { padre: g, rot: [Math.PI / 2, 0, 0], ocluye: false, sombra: false });
    this.aguja2 = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.09, 0.01), new THREE.MeshBasicMaterial({ color: 0xb5302b }));
    this.aguja2.geometry.translate(0, 0.045, 0); this.aguja2.position.set(4.55, 1.28, 3.2); g.add(this.aguja2);
    C.malla(new THREE.CircleGeometry(0.1, 24), new THREE.MeshStandardMaterial({ map: texturaRotulo('0 · ½ · 1', 256, 64), roughness: 0.7 }), [4.55, 1.31, 3.19], { padre: g, ocluye: false }).scale.set(1.3, 0.6, 1);

    // Cucharón mecánico: perturbación senoidal del nivel 3 (q_d sobre el vaso 2).
    C.caja(5.0, 0, 1.4, 0.2, 2.5, 0.2, M.madera, { etiqueta: 'poste' });
    this.brazo = new THREE.Group(); this.brazo.position.set(5.0, 2.45, 1.4); g.add(this.brazo);
    const vara = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.06, 0.06), M.madera); vara.position.x = -0.6; this.brazo.add(vara);
    const cazo = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), M.cobre); cazo.position.set(-1.2, -0.12, 0); this.brazo.add(cazo);

    // Sifón hacia la bodega (perturbación escalón del nivel 2).
    this.sifon = tuboEntre([[0, 1.1, -1.05], [0, 0.3, -1.8], [0.3, 0.2, -4], [0.6, 0.2, -7.7]], 0.07, M.hierro.clone());
    g.add(this.sifon);
    this.vapor = new Emisor(escena, { max: 90, color: 0xdedede, tamano: 0.9, opacidad: 0.16, origen: [0, 3.5, 0], dispersion: [0.2, 0.05, 0.2], velocidad: [0, 0.6, 0], azar: [0.25, 0.2, 0.25], vida: 3.5, tasa: 0 });
    this.chispas = new Emisor(escena, { max: 60, color: 0xff9a3a, tamano: 0.06, opacidad: 1, aditivo: true, origen: [0, 0.5, 1.25], dispersion: [0.35, 0.05, 0.1], velocidad: [0, 1.0, 0.2], azar: [0.3, 0.4, 0.2], vida: 1.4, tasa: 0 });
    this.desborde = new Emisor(escena, { max: 160, color: 0xf0a430, tamano: 0.14, opacidad: 0.9, origen: [0, 3.0, 0], dispersion: [0.4, 0.1, 0.4], velocidad: [0, 2.6, 0], azar: [1.6, 1.0, 1.6], vida: 1.6, gravedad: 7, tasa: 0, aditivo: true });

    this.angulo1 = 0; this.angulo2 = 0; this.fuego = 0; this.fuegoObjetivo = 0; this.t = 0;
    this.estado = { h1: 0.15, h2: 0.05 };
  }

  colocarCarbon(v) { this.carbon.visible = v; }
  encender(v) { this.fuegoObjetivo = v ? 1 : 0; }
  montarVolante(i, v) { (i === 1 ? this.volante1 : this.volante2).visible = v; }
  conectarCascada(v) { this.juntaAbierta.visible = !v; }
  estallarDesborde() { this.desborde.emitir(140); this.vapor.emitir(60); }

  // estado: { h1, h2, mando1, v1, mando2, v2, ensayo?: { tanque, ref, tol, eq, anillo }, alarmas, sifon, cucharon, goteo }
  actualizar(dt, e) {
    this.t += dt;
    // Fuego con parpadeo.
    this.fuego += (this.fuegoObjetivo - this.fuego) * Math.min(1, dt * 1.5);
    const parpadeo = 0.85 + 0.15 * Math.sin(this.t * 13) * Math.sin(this.t * 7.3);
    this.luzFuego.intensity = 14 * this.fuego * parpadeo;
    this.brasa.material.emissiveIntensity = 2.2 * this.fuego * parpadeo;
    this.llamas.forEach((l, i) => { l.visible = this.fuego > 0.1; l.scale.y = (0.6 + 0.5 * Math.abs(Math.sin(this.t * (5 + i) + i))) * this.fuego; l.material.opacity = 0.7 * this.fuego; });
    this.chispas.actualizar(dt, this.fuego > 0.3 ? 0.6 : 0); if (this.fuego > 0.3) this.chispas.tasa = 6;

    // Visores.
    const nivelVisor = (v, h) => {
      const y = Math.max(0.001, Math.min(3, h)) * v.cfg.escala;
      v.liquido.scale.y = y; v.liquido.position.y = v.cfg.y0 + y / 2;
      const alarma = h >= 2.8 ? 2 : h >= 2.4 ? 1 : 0;
      v.runaH.material.emissiveIntensity = alarma >= 1 ? 2.5 * (0.6 + 0.4 * Math.sin(this.t * 10)) : 0;
      v.runaHH.material.emissiveIntensity = alarma >= 2 ? 3 * (0.5 + 0.5 * Math.sin(this.t * 18)) : 0;
    };
    nivelVisor(this.visor1, e.h1); nivelVisor(this.visor2, e.h2);
    for (const [v, i] of [[this.visor1, 1], [this.visor2, 2]]) {
      const activo = e.ensayo && e.ensayo.tanque === i;
      v.bandaInf.visible = v.bandaSup.visible = Boolean(activo);
      v.equilibrio.visible = Boolean(activo && e.ensayo.anillo);
      if (activo) {
        const s = v.cfg.escala, y0 = v.cfg.y0;
        v.bandaInf.position.y = y0 + (e.ensayo.ref - e.ensayo.tol) * s;
        v.bandaSup.position.y = y0 + (e.ensayo.ref + e.ensayo.tol) * s;
        const dentro = Math.abs((i === 1 ? e.h1 : e.h2) - e.ensayo.ref) <= e.ensayo.tol;
        const color = dentro ? 0x9be08a : 0xf2c35b;
        v.bandaInf.material.color.setHex(color); v.bandaSup.material.color.setHex(color);
        v.equilibrio.position.y = y0 + Math.min(3, e.ensayo.eq) * s;
      }
    }

    // Volantes: el aro sigue al mando (la mano), la aguja sigue al vástago real (actuador).
    this.angulo1 += ((e.mando1 ?? 0) * Math.PI * 4 - this.angulo1) * Math.min(1, dt * 14);
    this.volante1.rotation.z = -this.angulo1;
    this.aguja1.rotation.z = Math.PI / 2 - (e.v1 ?? 0) * Math.PI;
    this.angulo2 += ((e.mando2 ?? 1) * Math.PI * 4 - this.angulo2) * Math.min(1, dt * 14);
    this.volante2.rotation.z = -this.angulo2;
    this.aguja2.rotation.z = Math.PI / 2 - (e.v2 ?? 1) * Math.PI;

    // Vapor del capitel y goteo del caño mientras destila.
    this.vapor.actualizar(dt, this.fuego * (e.destilando ? 1 : 0.15)); this.vapor.tasa = 10;
    this.gotas.tasa = e.goteo ? 8 : 0; this.gotas.actualizar(dt, e.goteo ? 1 : 0);
    this.desborde.actualizar(dt, 0);

    // Sifón: vibra y se calienta mientras extrae.
    const s = e.sifon ? 1 : 0;
    this.sifon.position.x = s ? Math.sin(this.t * 40) * 0.006 : 0;
    this.sifon.material.emissive?.setHex(0x3a1406); this.sifon.material.emissiveIntensity = s * (0.6 + 0.4 * Math.sin(this.t * 6));
    // Cucharón: ángulo según la perturbación senoidal.
    this.brazo.rotation.z = (e.cucharon ?? 0) * 6;
  }
}
