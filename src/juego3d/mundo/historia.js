// Objetos interactivos y guion: puertas, cajones, objetos recogibles, ranuras, acertijos,
// páginas del Códice y eventos entre ensayos. Todo el estado se deriva de las banderas, de modo
// que al cargar una partida basta con llamar a sincronizar().
import * as THREE from 'three';
import { materiales, crearVolante } from './kit.js';
import { texturaSimbolo, texturaRotulo, dibujarSimbolo } from '../motor/texturas.js';
import { CerraduraRunas, SecuenciaLibros, ValvulasAlivio, SIMBOLOS, NOMBRE_SIMBOLO } from '../logica/acertijos.js';
import { Emisor } from '../motor/particulas.js';
import { MENSAJES, PAGINAS } from '../datos/textos.js';

export function crearHistoria(J) {
  const M = materiales(), C = J.C, B = J.banderas, inv = J.inv, A = J.alambique;
  const sincros = [];
  const sinc = (f) => sincros.push(f);
  const reg = (objeto, def) => J.inter.registrar({ objeto, ...def });
  const tiene = (id) => B.tiene(id);
  const poner = (id, v = true) => { B.poner(id, v); };
  const msg = (t) => J.ui.mensaje(t);

  // ---------- Utilidades de animación ----------
  const tween = (obj, prop, hasta, dur = 0.6, alTerminar) => {
    const desde = obj[prop]; let t = 0;
    J.animar((dt) => {
      t = Math.min(1, t + dt / dur);
      const e = 1 - Math.pow(1 - t, 3);
      obj[prop] = desde + (hasta - desde) * e;
      if (t >= 1) { alTerminar?.(); return true; }
      return false;
    });
  };

  function puerta({ x, z, eje, ancho = 1.8, alto = 2.4, mat = M.madera, angulo = 1.65, grosor = 0.1 }) {
    const piv = new THREE.Group();
    if (eje === 'x') piv.position.set(x - ancho / 2, 0, z); else piv.position.set(x, 0, z - ancho / 2);
    J.escena.add(piv);
    const hoja = new THREE.Mesh(new THREE.BoxGeometry(eje === 'x' ? ancho : grosor, alto, eje === 'x' ? grosor : ancho), mat);
    hoja.position.set(eje === 'x' ? ancho / 2 : 0, alto / 2, eje === 'x' ? 0 : ancho / 2);
    hoja.castShadow = hoja.receiveShadow = true; piv.add(hoja);
    for (const lado of [-1, 1]) {
      const tirador = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.012, 6, 14), M.laton);
      if (eje === 'x') tirador.position.set(ancho - 0.2, 1.0, lado * (grosor / 2 + 0.02)); else { tirador.position.set(lado * (grosor / 2 + 0.02), 1.0, ancho - 0.2); tirador.rotation.y = Math.PI / 2; }
      piv.add(tirador);
    }
    for (const y of [0.4, alto - 0.4]) {
      const fleje = new THREE.Mesh(new THREE.BoxGeometry(eje === 'x' ? ancho : grosor + 0.02, 0.08, eje === 'x' ? grosor + 0.02 : ancho), M.hierro);
      fleje.position.set(eje === 'x' ? ancho / 2 : 0, y, eje === 'x' ? 0 : ancho / 2); piv.add(fleje);
    }
    const caja = J.mundo.agregarCentro(x, 0, z, eje === 'x' ? ancho : 0.25, alto, eje === 'x' ? 0.25 : ancho, 'puerta');
    C.ocluyen.push(hoja);
    let abierta = false;
    return {
      piv, hoja,
      get abierta() { return abierta; },
      abrir(instantaneo = false) {
        if (abierta) return; abierta = true; caja.activa = false;
        if (instantaneo) piv.rotation.y = angulo; else { J.audio.golpe(0.25); tween(piv.rotation, 'y', angulo, 1.1); }
      }
    };
  }

  function cajon(padre, { x, y, z, ancho = 0.5, alto = 0.18, fondo = 0.45, sale = 0.32 }) {
    const g = new THREE.Group(); g.position.set(x, y, z); padre.add(g);
    const frente = new THREE.Mesh(new THREE.BoxGeometry(ancho, alto, 0.03), M.madera); frente.position.z = fondo / 2; g.add(frente);
    const fondoM = new THREE.Mesh(new THREE.BoxGeometry(ancho - 0.04, 0.02, fondo), M.maderaClara); fondoM.position.y = -alto / 2 + 0.02; g.add(fondoM);
    for (const s of [-1, 1]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.02, alto - 0.02, fondo), M.maderaClara); l.position.x = s * (ancho / 2 - 0.02); g.add(l); }
    const pomo = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), M.laton); pomo.position.set(0, 0, fondo / 2 + 0.03); g.add(pomo);
    let abierto = false; const z0 = z;
    return { g, frente, get abierto() { return abierto; }, abrir(inst = false) { if (abierto) return; abierto = true; if (inst) g.position.z = z0 + sale; else { J.audio.chasquidoGrave(0.25); tween(g.position, 'z', z0 + sale, 0.45); } } };
  }

  // Objeto recogible para el inventario: desaparece al tomarlo.
  function recogible(objeto, { id, bandera, texto, alTomar, visibleSi = () => true }) {
    J.escena.add(objeto);
    const def = reg(objeto, {
      texto: () => (objeto.visible ? texto : null),
      usar: () => {
        inv.agregar(id); objeto.visible = false; if (bandera) poner(bandera);
        J.audio.recoger(); J.ui.notificarObjeto(id); alTomar?.();
      }
    });
    sinc(() => { objeto.visible = !inv.tiene(id) && !(bandera && tiene(bandera)) && visibleSi(); def.activo = objeto.visible; });
    return def;
  }

  // Objeto físico que se lleva en las manos y se coloca en ranuras.
  const portables = {};
  function portable(id, nombre, objeto, pos, { alTomar } = {}) {
    objeto.position.copy(pos);
    J.escena.add(objeto);
    const p = { id, nombre, objeto, escena: J.escena, origen: pos.clone() };
    p.def = reg(objeto, {
      texto: () => (objeto.visible && !J.inter.llevando ? `Recoger ${nombre}` : null),
      usar: () => { J.inter.tomar(p); J.audio.recoger(); alTomar?.(); }
    });
    p.reiniciar = (visible) => {
      if (J.inter.llevando === p) J.inter.soltarEn(null);
      J.escena.add(objeto); objeto.position.copy(p.origen); objeto.rotation.set(0, 0, 0); objeto.visible = visible; p.def.activo = visible;
    };
    portables[id] = p;
    return p;
  }

  function ranura(objeto, { acepta, textoColocar, colocar, texto, usar }) {
    return reg(objeto, { acepta: (id) => (Array.isArray(acepta) ? acepta.includes(id) : acepta === id), textoColocar, colocar, texto, usar });
  }

  function frasco(color = 0xf0a430, grande = false) {
    const g = new THREE.Group();
    const cuerpo = new THREE.Mesh(new THREE.SphereGeometry(grande ? 0.11 : 0.08, 16, 12), new THREE.MeshPhysicalMaterial({ color: 0xdff2ea, transparent: true, opacity: 0.35, roughness: 0.05 }));
    cuerpo.position.y = grande ? 0.11 : 0.08; g.add(cuerpo);
    const liq = new THREE.Mesh(new THREE.SphereGeometry(grande ? 0.095 : 0.068, 14, 10), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.8 }));
    liq.position.y = cuerpo.position.y - 0.005; g.add(liq);
    const cuello = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.03, 0.1, 10), cuerpo.material); cuello.position.y = cuerpo.position.y * 2 + 0.03; g.add(cuello);
    const corcho = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.02, 0.04, 8), M.madera); corcho.position.y = cuello.position.y + 0.06; g.add(corcho);
    const luz = new THREE.PointLight(color, 0.6, 1.5, 2); luz.position.y = 0.1; g.add(luz);
    return g;
  }

  function nota(pos, rot = [-Math.PI / 2, 0, 0], tam = [0.24, 0.3]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(...tam), M.pergamino);
    m.position.copy(pos); m.rotation.set(...rot); m.receiveShadow = true; J.escena.add(m); return m;
  }

  // ===================== VESTÍBULO =====================
  const puertaPrincipal = puerta({ x: 0, z: 17, eje: 'x', ancho: 1.8, alto: 2.6, mat: M.madera });
  reg(puertaPrincipal.hoja, { texto: () => 'Probar la puerta principal', usar: () => { J.audio.golpe(0.4); J.leer('puertaPrincipal'); } });

  // Atril con la carta y un cajón con la llave.
  const cuerpoAtril = C.caja(2.2, 0, 12.8, 0.6, 1.05, 0.5, M.madera, { etiqueta: 'atril' });
  const tapaAtril = C.caja(2.2, 1.05, 12.8, 0.7, 0.05, 0.55, M.madera, { colision: false }); tapaAtril.rotation.x = -0.25;
  const carta = nota(new THREE.Vector3(2.2, 1.13, 12.8), [-Math.PI / 2 - 0.25 + Math.PI / 2 - Math.PI / 2, 0, 0], [0.26, 0.34]);
  carta.rotation.set(-Math.PI / 2 + 0.25, 0, 0);
  reg(carta, { texto: () => 'Leer la carta', usar: () => J.leer('cartaMaestro', 'cartaLeida') });
  // El frente del cajón asoma 3 cm por delante del atril (cara en z = 13,05) para que se vea y el rayo lo alcance.
  const cajonAtril = cajon(J.escena, { x: 2.2, y: 0.75, z: 12.86, ancho: 0.45, alto: 0.16, fondo: 0.44, sale: 0.3 });
  const llave = new THREE.Group();
  { const a = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.008, 6, 12), M.hierro); llave.add(a); const v = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.012, 0.012), M.hierro); v.position.x = 0.08; llave.add(v); const d = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.03, 0.012), M.hierro); d.position.set(0.12, -0.015, 0); llave.add(d); llave.rotation.x = -Math.PI / 2; llave.scale.setScalar(1.4); llave.position.set(0, -0.035, 0.06); }
  cajonAtril.g.add(llave);
  const defLlave = recogible(llave, { id: 'llaveSalon', bandera: 'tieneLlaveSalon', texto: 'Tomar la llave de hierro', visibleSi: () => true });
  cajonAtril.g.add(llave); // recogible la añadió a la escena; vuelve al cajón
  // El cajón y la llave son blancos pequeños: todo el atril (cuerpo y cajón) abre el cajón y,
  // ya abierto, toma la llave, para no exigir apuntar al milímetro.
  const atrilCajon = {
    texto: () => (!cajonAtril.abierto ? 'Abrir el cajón del atril' : llave.visible ? 'Tomar la llave de hierro' : null),
    usar: () => { if (!cajonAtril.abierto) cajonAtril.abrir(); else if (llave.visible) defLlave.usar(); }
  };
  reg(cuerpoAtril, { ...atrilCajon });
  reg(cajonAtril.g, { ...atrilCajon });
  sinc(() => { if (tiene('tieneLlaveSalon')) cajonAtril.abrir(true); });

  // Puerta del salón.
  const puertaSalon = puerta({ x: 0, z: 10, eje: 'x', ancho: 1.8, alto: 2.4 });
  reg(puertaSalon.hoja, {
    texto: () => (puertaSalon.abierta ? null : inv.tiene('llaveSalon') ? 'Abrir con la llave de hierro' : 'Puerta del salón'),
    usar: () => {
      if (!inv.tiene('llaveSalon')) { J.audio.chasquidoGrave(0.4); msg(MENSAJES.puertaCerrada); return; }
      inv.quitar('llaveSalon'); puertaSalon.abrir(); poner('puertaSalonAbierta'); msg(MENSAJES.puertaSalonAbierta);
    }
  });
  sinc(() => { if (tiene('puertaSalonAbierta')) puertaSalon.abrir(true); });
  J.zonas.push({ min: [-1.6, 10.6], max: [1.6, 12.2], mensaje: MENSAJES.agacharse, si: () => tiene('puertaSalonAbierta'), clave: 'agacharse' });
  J.zonas.push({ min: [-4, 12.4], max: [-2.4, 15], mensaje: MENSAJES.saltar, si: () => !tiene('pagina_p1'), clave: 'saltar' });

  // ===================== SALÓN: ALAMBIQUE =====================
  reg(A.placa, { texto: () => 'Examinar el alambique', usar: () => J.leer('placaAlambique', 'placaLeida') });

  ranura(A.boca, {
    acepta: 'carbon', textoColocar: () => 'Echar el carbón al horno',
    colocar: (p) => { p.objeto.visible = false; p.def.activo = false; A.colocarCarbon(true); poner('carbonColocado'); J.audio.chasquidoGrave(0.5); },
    texto: () => (!tiene('carbonColocado') ? 'Boca del horno' : !tiene('hornoEncendido') ? (inv.tiene('pedernal') ? 'Encender el horno' : 'Carbón sin encender') : null),
    usar: () => {
      if (!tiene('carbonColocado')) return msg(MENSAJES.sinCarbon);
      if (!inv.tiene('pedernal')) return msg(MENSAJES.sinPedernal);
      A.encender(true); poner('hornoEncendido'); msg(MENSAJES.hornoEncendido); J.audio.chasquido?.(0.4);
      for (let i = 0; i < 6; i++) setTimeout(() => J.audio.chasquido(0.3), i * 90);
    }
  });
  sinc(() => { A.colocarCarbon(tiene('carbonColocado')); A.encender(tiene('hornoEncendido')); });

  reg(A.zonaVolante1, {
    texto: () => {
      if (tiene('volanteMontado')) return J.manipulando === 1 ? null : 'Girar la válvula de entrada (v₁)';
      if (inv.tiene('volanteMontable')) return 'Montar el volante';
      return 'Eje de la válvula de entrada';
    },
    usar: () => {
      if (tiene('volanteMontado')) return J.manipular(1);
      if (inv.tiene('volanteMontable')) { inv.quitar('volanteMontable'); A.montarVolante(1, true); poner('volanteMontado'); J.audio.trinquete(); J.audio.chasquidoGrave(0.4); msg('El volante encaja en el eje. Gíralo para abrir la entrada de mosto.'); return; }
      msg(inv.tiene('volante') ? MENSAJES.volanteSinPasador : MENSAJES.sinVolante);
    }
  });
  sinc(() => A.montarVolante(1, tiene('volanteMontado')));

  reg(A.zonaVolante2, {
    texto: () => {
      if (tiene('volante2Montado')) return J.manipulando === 2 ? null : 'Girar la válvula de salida (v₂)';
      if (inv.tiene('volanteSalida')) return 'Montar el volante de salida';
      return tiene('cartaFinalLeida') ? 'Eje de la válvula de salida' : null;
    },
    usar: () => {
      if (tiene('volante2Montado')) return J.manipular(2);
      if (inv.tiene('volanteSalida')) { inv.quitar('volanteSalida'); A.montarVolante(2, true); A.conectarCascada(true); poner('volante2Montado'); J.audio.trinquete(); msg('El segundo vaso queda conectado en cascada. Ahora la salida del primero lo alimenta.'); return; }
      msg('Al eje le falta un volante.');
    }
  });
  sinc(() => { A.montarVolante(2, tiene('volante2Montado')); A.conectarCascada(tiene('volante2Montado')); });

  const listoEnsayo = () => {
    if (!tiene('ensayo1')) return tiene('hornoEncendido') && tiene('volanteMontado') ? 1 : 0;
    if (!tiene('ensayo2')) return tiene('sifonAbierto') ? 2 : 0;
    if (!tiene('ensayo3')) return tiene('volante2Montado') && tiene('fugaReparada') ? 3 : 0;
    return 0;
  };
  const NOMBRES_ENSAYO = { 1: 'Ensayo I: El Primer Destilado', 2: 'Ensayo II: La Demanda del Caldero Real', 3: 'Ensayo III: El Elixir Doble' };
  reg(A.palanca, {
    texto: () => (J.ensayoActivo ? 'Abortar el ensayo' : listoEnsayo() ? `Tirar de la palanca — ${NOMBRES_ENSAYO[listoEnsayo()]}` : 'Palanca de ensayo'),
    usar: () => {
      if (J.ensayoActivo) { J.abortarEnsayo(); return; }
      const n = listoEnsayo();
      if (!n) {
        if (!tiene('hornoEncendido') || !tiene('volanteMontado')) return msg(MENSAJES.alambiqueNoListo);
        if (tiene('ensayo1') && !tiene('ensayo2')) return msg('El sifón de la bodega sigue cerrado. La Corona exige el ensayo con él abierto.');
        if (tiene('ensayo2') && !tiene('ensayo3')) return msg(!tiene('fugaReparada') ? 'Con la tubería de alivio rota no hay presión para un ensayo.' : 'El segundo vaso no tiene volante de salida.');
        return msg('El alambique ya dio todo lo que tenía que dar.');
      }
      J.audio.chasquidoGrave(0.5);
      A.palanca.rotation.x = 0.5; tween(A.palanca.rotation, 'x', -0.5, 0.25);
      J.iniciarEnsayo(n);
    }
  });

  // Saco de carbón (taller) y frascos que produce cada ensayo.
  const saco = new THREE.Group();
  { const s = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), M.saco); s.scale.set(1, 1.25, 0.8); s.position.y = 0.28; saco.add(s); const n = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.09, 0.1, 8), M.saco); n.position.y = 0.6; saco.add(n); const c = new THREE.Mesh(new THREE.DodecahedronGeometry(0.07), M.carbon); c.position.set(0.05, 0.6, 0); saco.add(c); }
  const pCarbon = portable('carbon', 'el saco de carbón', saco, new THREE.Vector3(-14.4, 0, 6.4));
  sinc(() => pCarbon.reiniciar(!tiene('carbonColocado')));

  const pFrasco1 = portable('frasco1', 'el frasco de esencia', frasco(0xf0a430), A.posCano.clone(), { alTomar: () => poner('frasco1Tomado') });
  sinc(() => pFrasco1.reiniciar(tiene('ensayo1') && !tiene('bibliotecaAbierta')));
  const pFrasco2 = portable('frasco2', 'la segunda esencia', frasco(0xe07a3a), A.posCano.clone());
  sinc(() => pFrasco2.reiniciar(tiene('ensayo2') && !tiene('esencia2Entregada')));
  const pElixir = portable('elixir', 'el elixir doble', frasco(0x7fe0c8, true), A.posCano.clone(), { alTomar: () => poner('elixirTomado') });
  sinc(() => pElixir.reiniciar(tiene('ensayo3') && !tiene('final')));
  J.alTerminarEnsayo = (n) => { ({ 1: pFrasco1, 2: pFrasco2, 3: pElixir })[n].reiniciar(true); };

  // Tubo neumático: trae el decreto y se lleva la segunda esencia.
  C.cilindro(8.6, 0.8, 7.2, 0.14, 2.2, M.laton, { colision: false, segmentos: 14 });
  const bocaTubo = C.malla(new THREE.CylinderGeometry(0.2, 0.2, 0.3, 16), M.laton, [8.45, 1.3, 7.2], { rot: [0, 0, Math.PI / 2] });
  const capsula = C.malla(new THREE.CylinderGeometry(0.07, 0.07, 0.3, 10), M.cobre, [8.25, 1.3, 7.2], { rot: [0, 0, Math.PI / 2], ocluye: false });
  ranura(bocaTubo, {
    acepta: 'frasco2', textoColocar: () => 'Enviar la esencia al Caldero Real',
    colocar: (p) => { p.objeto.visible = false; p.def.activo = false; poner('esencia2', 'corona'); poner('esencia2Entregada'); J.audio.silbido(0.8); msg(MENSAJES.tuboEnviado); },
    texto: () => (tiene('ensayo1') && !tiene('decretoLeido') ? 'Sacar la cápsula del tubo neumático' : 'Tubo neumático al palacio'),
    usar: () => { if (tiene('ensayo1') && !tiene('decretoLeido')) { capsula.visible = false; J.leer('decretoReal', 'decretoLeido'); } else msg('El tubo neumático sube hasta el palacio.'); }
  });
  sinc(() => { capsula.visible = tiene('ensayo1') && !tiene('decretoLeido'); });

  // Reloj de pie: misión secundaria del péndulo (avisa de los cambios en los ensayos).
  const pendulo = new THREE.Group();
  { const v = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.9, 6), M.laton); v.position.y = -0.45; pendulo.add(v); const d = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.02, 16), M.laton); d.rotation.z = Math.PI / 2; d.position.y = -0.9; pendulo.add(d); }
  pendulo.position.set(-8.18, 1.65, 7.6); J.escena.add(pendulo);
  const caraReloj = C.malla(new THREE.BoxGeometry(0.05, 2.2, 0.45), new THREE.MeshBasicMaterial({ visible: false }), [-8.17, 1.15, 7.6], { ocluye: false, sombra: false });
  reg(caraReloj, {
    texto: () => (tiene('penduloColgado') ? null : inv.tiene('pendulo') ? 'Colgar el péndulo' : 'Examinar el reloj de pie'),
    usar: () => { if (inv.tiene('pendulo')) { inv.quitar('pendulo'); poner('penduloColgado'); pendulo.visible = true; J.audio.campana(0.25); msg(MENSAJES.pendulo); } else J.leer('placaPendulo'); }
  });
  sinc(() => { pendulo.visible = tiene('penduloColgado'); });
  J.animar((dt) => { if (pendulo.visible) { pendulo.userData.t = (pendulo.userData.t || 0) + dt; pendulo.rotation.x = Math.sin(pendulo.userData.t * Math.PI) * 0.18; } return false; });

  // Válvulas de alivio (acto III): tubería reventada + tres manómetros.
  const alivio = new ValvulasAlivio([2.1, 3.4, 1.2]);
  const zs = [-6, -4.5, -3];
  const fuga = new Emisor(J.escena, { max: 160, color: 0xeeeeee, tamano: 1.1, opacidad: 0.22, origen: [-8.5, 2.6, -4.5], dispersion: [0.05, 0.05, 0.1], velocidad: [2.5, 0.4, 0], azar: [0.6, 0.5, 0.6], vida: 2.5, tasa: 0 });
  J.emisores.push({ e: fuga, i: () => (tiene('ensayo2') && !tiene('fugaReparada') ? 1 : 0), tasa: 40 });
  const agujas = [], volantesAlivio = [];
  zs.forEach((z, i) => {
    C.caja(-8.75, 1.0, z, 0.2, 0.6, 0.2, M.hierro, { colision: false });
    const v = crearVolante(0.13, new THREE.MeshStandardMaterial({ color: 0x8a1e14, metalness: 0.6, roughness: 0.4 }), 4);
    v.position.set(-8.55, 1.3, z); v.rotation.y = Math.PI / 2; J.escena.add(v); volantesAlivio.push(v);
    const esfera = C.malla(new THREE.CylinderGeometry(0.11, 0.11, 0.04, 20), new THREE.MeshStandardMaterial({ map: texturaRotulo(`${['I', 'II', 'III'][i]}`, 128, 128, '#efe2c0', '#2a1a10'), roughness: 0.6 }), [-8.62, 1.9, z], { rot: [0, 0, Math.PI / 2], ocluye: false });
    const ag = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.09, 0.008), new THREE.MeshBasicMaterial({ color: 0xb5302b }));
    ag.geometry.translate(0, 0.04, 0); ag.position.set(-8.59, 1.9, z); ag.rotation.y = Math.PI / 2; J.escena.add(ag); agujas.push(ag);
    reg(v, {
      texto: () => (tiene('ensayo2') && !tiene('fugaReparada') ? `Cerrar la válvula ${['I', 'II', 'III'][i]} (manómetro: ${alivio.lectura(i).toFixed(1)} bar)` : tiene('fugaReparada') && i === alivio.orden.at(-1) && !tiene('notaValvulaLeida') ? 'Tomar la nota enrollada' : null),
      usar: () => {
        if (tiene('fugaReparada')) { J.leer('notaValvula', 'notaValvulaLeida'); return; }
        const r = alivio.cerrar(i);
        J.audio.trinquete();
        if (r === 'error') { J.audio.silbido(1.4); msg(MENSAJES.valvulaMal); volantesAlivio.forEach((w) => tween(w.rotation, 'x', 0, 0.3)); return; }
        tween(v.rotation, 'x', Math.PI * 2, 0.6);
        if (r === 'resuelto') { poner('fugaReparada'); J.audio.campana(0.2); msg(MENSAJES.valvulasBien); }
      }
    });
    void esfera;
  });
  J.animar(() => { agujas.forEach((a, i) => { const p = tiene('fugaReparada') || !tiene('ensayo2') ? 0 : alivio.lectura(i); a.rotation.x = 2.2 - p / 4 * 4.4 + Math.sin(performance.now() / 90 + i) * 0.03 * p; }); return false; });
  sinc(() => { if (tiene('fugaReparada')) { alivio.resuelto = true; alivio.cerradas = [true, true, true]; } });

  // ===================== TALLER =====================
  const volante = crearVolante(0.2); volante.rotation.x = -Math.PI / 2; volante.position.set(-12, 1.1, 0.8); // encima del soporte (antes quedaba hundido en él y tapaba el centro)
  C.caja(-12, 0.95, 0.8, 0.2, 0.12, 0.25, M.hierro, { colision: false });
  recogible(volante, { id: 'volante', bandera: 'tieneVolante', texto: 'Tomar el volante de bronce' });
  nota(new THREE.Vector3(-13.6, 0.96, 0.9));
  reg(J.escena.children.at(-1), { texto: () => 'Leer la nota del banco', usar: () => J.leer('notaTaller', 'notaTallerLeida') });
  const cajonI = cajon(J.escena, { x: -14.6, y: 0.78, z: 0.85, ancho: 0.6, alto: 0.16, fondo: 0.8, sale: 0.45 });
  const cajonD = cajon(J.escena, { x: -13.6, y: 0.78, z: 0.85, ancho: 0.6, alto: 0.16, fondo: 0.8, sale: 0.45 });
  const pasador = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.02, 0.12, 8), M.laton); pasador.rotation.z = Math.PI / 2; pasador.position.set(0, -0.04, 0.1);
  reg(cajonD.g, { texto: () => (cajonD.abierto ? null : 'Abrir el cajón derecho'), usar: () => { cajonD.abrir(); setTimeout(() => msg('Solo serrín y un clavo torcido.'), 400); } });
  const defPasador = recogible(pasador, { id: 'pasador', bandera: 'tienePasador', texto: 'Tomar el pasador de latón' });
  cajonI.g.add(pasador);
  // Todo el cajón (frente, pomo, interior) abre y, ya abierto, toma el pasador.
  reg(cajonI.g, {
    texto: () => (!cajonI.abierto ? 'Abrir el cajón izquierdo' : pasador.visible ? 'Tomar el pasador de latón' : null),
    usar: () => { if (!cajonI.abierto) cajonI.abrir(); else if (pasador.visible) defPasador.usar(); }
  });
  sinc(() => { if (tiene('tienePasador')) cajonI.abrir(true); });
  // Caja de herramientas con el pedernal.
  const cuerpoHerr = C.caja(-15.1, 0.95, 0.8, 0.6, 0.25, 0.35, M.hierro, { colision: false });
  const tapa = new THREE.Group(); tapa.position.set(-15.1, 1.2, 0.625); J.escena.add(tapa);
  const tapaM = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.04, 0.37), M.madera); tapaM.position.z = 0.185; tapa.add(tapaM);
  let tapaAbierta = false;
  const abrirHerr = () => { tapaAbierta = true; J.audio.chasquidoGrave(0.3); tween(tapa.rotation, 'x', -1.9, 0.5); };
  const pedernal = new THREE.Group();
  { const p = new THREE.Mesh(new THREE.DodecahedronGeometry(0.04), new THREE.MeshStandardMaterial({ color: 0x3a3f44, roughness: 0.4 })); pedernal.add(p); const e = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.01, 6, 12, Math.PI), M.hierro); e.position.x = 0.08; pedernal.add(e); }
  pedernal.position.set(-15.1, 1.12, 0.8);
  recogible(pedernal, { id: 'pedernal', bandera: 'tienePedernal', texto: 'Tomar el pedernal y el eslabón', visibleSi: () => true });
  const defPed = J.inter.lista.at(-1); const textoPed = defPed.texto; defPed.texto = () => (tapaAbierta ? textoPed() : null);
  // El cuerpo de la caja es macizo y tapaba el pedernal aunque la tapa estuviera abierta: toda la
  // caja (cuerpo y tapa) abre la tapa y, ya abierta, toma el pedernal.
  const cajaHerr = {
    texto: () => (!tapaAbierta ? 'Abrir la caja de herramientas' : pedernal.visible ? 'Tomar el pedernal y el eslabón' : null),
    usar: () => { if (!tapaAbierta) abrirHerr(); else if (pedernal.visible) defPed.usar(); }
  };
  reg(cuerpoHerr, { ...cajaHerr }); reg(tapaM, { ...cajaHerr });
  sinc(() => { if (tiene('tienePedernal')) { tapaAbierta = true; tapa.rotation.x = -1.9; } });

  // ===================== BIBLIOTECA =====================
  const puertaBib = puerta({ x: 9, z: 4, eje: 'z', ancho: 2, alto: 2.6 });
  const cerradura = C.malla(new THREE.CylinderGeometry(0.12, 0.12, 0.08, 16), new THREE.MeshStandardMaterial({ color: 0x3a2a14, emissive: 0xf0a430, emissiveIntensity: 0.4, metalness: 0.5 }), [8.72, 1.25, 5.35], { rot: [0, 0, Math.PI / 2] });
  ranura(cerradura, {
    acepta: 'frasco1', textoColocar: () => 'Encajar el frasco en la cerradura',
    colocar: (p) => { p.objeto.visible = false; p.def.activo = false; poner('bibliotecaAbierta'); cerradura.material.emissiveIntensity = 2; puertaBib.abrir(); J.audio.campana(0.15); },
    texto: () => (tiene('bibliotecaAbierta') ? null : 'Cerradura de vidrio'),
    usar: () => msg(MENSAJES.bibliotecaSellada)
  });
  reg(puertaBib.hoja, { texto: () => (puertaBib.abierta ? null : 'Puerta de la biblioteca'), usar: () => msg(MENSAJES.bibliotecaSellada) });
  sinc(() => { if (tiene('bibliotecaAbierta')) { puertaBib.abrir(true); cerradura.material.emissiveIntensity = 2; } });
  const diario = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.05, 0.4), new THREE.MeshStandardMaterial({ color: 0x4a1e18, roughness: 0.8 }));
  diario.position.set(12.7, 0.88, 4.1); J.escena.add(diario);
  reg(diario, { texto: () => 'Leer el diario del maestro', usar: () => J.leer('diarioBiblioteca', 'diarioLeido') });
  const lienzo = C.malla(new THREE.BoxGeometry(0.05, 1.12, 1.8), new THREE.MeshBasicMaterial({ visible: false }), [9.25, 2.2, 6.6], { ocluye: false, sombra: false });
  reg(lienzo, { texto: () => 'Examinar el lienzo', usar: () => msg('«Tria Prima». Tres símbolos; bajo cada uno, un número romano que no sigue el orden en que están pintados.') });
  // Cofre del gremio (destino alternativo de la segunda esencia).
  C.caja(10.2, 0, 6.9, 0.9, 0.55, 0.6, M.madera, { etiqueta: 'cofre' });
  const tapaCofre = C.caja(10.2, 0.55, 6.9, 0.95, 0.1, 0.65, M.bronce, { colision: false });
  C.malla(new THREE.PlaneGeometry(0.5, 0.12), new THREE.MeshStandardMaterial({ map: texturaRotulo('GREMIO DEL PUERTO', 512, 96) }), [10.2, 0.35, 6.59], { rot: [0, Math.PI, 0], ocluye: false });
  ranura(tapaCofre, {
    acepta: 'frasco2', textoColocar: () => 'Guardar la esencia en el cofre del gremio',
    colocar: (p) => { p.objeto.visible = false; p.def.activo = false; poner('esencia2', 'gremio'); poner('esencia2Entregada'); J.audio.chasquidoGrave(0.4); msg(MENSAJES.cofreGremio); },
    texto: () => 'Cofre del gremio', usar: () => msg('Un cofre con el sello del gremio del puerto. Dentro, frascos vacíos y una lista de nombres del hospicio.')
  });
  // Estantería secreta con los cinco libros de los metales.
  const estanteria = puerta({ x: 16, z: 4, eje: 'z', ancho: 2, alto: 2.6, mat: M.madera, grosor: 0.35, angulo: 1.3 });
  const lomosM = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 2.4), M.lomos); lomosM.position.set(-0.18, 1.3, 1); lomosM.rotation.y = -Math.PI / 2; estanteria.piv.add(lomosM);
  const secuencia = new SecuenciaLibros(['sol', 'luna', 'marte']);
  const metales = [['sol', 0xd4a62a], ['luna', 0xc8ccd4], ['venus', 0x3f8a5a], ['marte', 0x8a2a1e], ['saturno', 0x55585c]];
  const libros = metales.map(([id, color], i) => {
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.34, 0.07), [M.madera, M.madera, M.madera, M.madera, new THREE.MeshStandardMaterial({ map: texturaSimbolo(id, `#${new THREE.Color(color).getHexString()}`, '#1a120c') }), M.madera]);
    l.position.set(-0.2, 1.55, 0.35 + i * 0.32); l.rotation.y = -Math.PI / 2; estanteria.piv.add(l);
    reg(l, {
      texto: () => (secuencia.abierta ? null : `Tirar del libro con el signo ${{ sol: 'del Sol', luna: 'de la Luna', venus: 'de Venus', marte: 'de Marte', saturno: 'de Saturno' }[id]}`),
      usar: () => {
        const r = secuencia.tirar(id); J.audio.chasquidoGrave(0.3);
        tween(l.position, 'x', -0.32, 0.2);
        if (r === 'error') { J.audio.error(); msg(MENSAJES.librosMal); setTimeout(() => libros.forEach((b) => tween(b.position, 'x', -0.2, 0.25)), 350); }
        if (r === 'abierta') { poner('camaraAbierta'); J.audio.piedra(); msg(MENSAJES.librosBien); setTimeout(() => estanteria.abrir(), 500); }
      }
    });
    return l;
  });
  sinc(() => { if (tiene('camaraAbierta')) { secuencia.abierta = true; estanteria.abrir(true); libros.forEach((l) => { l.position.x = -0.32; }); } });

  // ===================== BODEGA =====================
  const puertaBod = puerta({ x: 0, z: -8, eje: 'x', ancho: 2, alto: 2.5, mat: M.hierro });
  reg(puertaBod.hoja, { texto: () => (puertaBod.abierta ? null : 'Puerta de la bodega'), usar: () => msg(MENSAJES.bodegaRunas) });
  const runas = new CerraduraRunas(['mercurio', 'sal', 'azufre']);
  C.caja(1.7, 1.0, -7.75, 0.75, 0.9, 0.1, M.piedra, { colision: false });
  const lienzoDial = (s) => { const c = document.createElement('canvas'); c.width = c.height = 128; const ctx = c.getContext('2d'); ctx.fillStyle = '#2c2118'; ctx.fillRect(0, 0, 128, 128); dibujarSimbolo(ctx, s, 64, 60, 32, '#e8c77a', 7); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  const texDial = Object.fromEntries(SIMBOLOS.map((s) => [s, lienzoDial(s)]));
  const diales = [0, 1, 2].map((i) => {
    const d = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.06, 20), [M.piedra, new THREE.MeshStandardMaterial({ map: texDial[runas.simbolo(i)], roughness: 0.7 }), M.piedra]);
    d.rotation.x = Math.PI / 2; d.position.set(1.45 + i * 0.25, 1.45, -7.68); J.escena.add(d);
    reg(d, {
      texto: () => (runas.abierta ? null : `Girar el dial ${['I', 'II', 'III'][i]} (${NOMBRE_SIMBOLO[runas.simbolo(i)]})`),
      usar: () => {
        const ok = runas.girar(i); J.audio.chasquidoGrave(0.25);
        d.material[1].map = texDial[runas.simbolo(i)]; d.material[1].needsUpdate = true;
        if (ok) { poner('bodegaAbierta'); J.audio.piedra(); msg(MENSAJES.runasBien); puertaBod.abrir(); }
      }
    });
    return d;
  });
  sinc(() => { if (tiene('bodegaAbierta')) { runas.abierta = true; puertaBod.abrir(true); ['mercurio', 'sal', 'azufre'].forEach((s, i) => { diales[i].material[1].map = texDial[s]; diales[i].material[1].needsUpdate = true; }); } });
  // Válvula del sifón.
  const tuboSifon = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 6.6, 10), M.hierro); tuboSifon.rotation.x = Math.PI / 2; tuboSifon.position.set(0.6, 0.2, -11.4); J.escena.add(tuboSifon);
  const subida = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.2, 10), M.hierro); subida.position.set(0.6, 0.8, -14.7); J.escena.add(subida);
  const volSifon = crearVolante(0.3, new THREE.MeshStandardMaterial({ color: 0x8a1e14, metalness: 0.6, roughness: 0.4 }), 6);
  volSifon.position.set(0.6, 1.4, -14.5); J.escena.add(volSifon);
  reg(volSifon, {
    texto: () => (tiene('sifonAbierto') ? null : 'Abrir la válvula del sifón'),
    usar: () => {
      if (!tiene('ensayo1')) return msg('La válvula está agarrotada. Sin esencia en la cucúrbita no hay nada que extraer.');
      poner('sifonAbierto'); J.audio.trinquete(); tween(volSifon.rotation, 'z', Math.PI * 3, 1.6); J.audio.silbido(0.6);
      msg('El sifón queda abierto. Durante el ensayo, la Corona extraerá esencia del primer vaso.');
    }
  });
  sinc(() => { if (tiene('sifonAbierto')) volSifon.rotation.z = Math.PI * 3; });
  // Embudo del Caldero Real (final A).
  const embudo = C.malla(new THREE.CylinderGeometry(0.25, 0.08, 0.35, 16, 1, true), M.laton, [3.5, 1.15, -14.6], {});
  embudo.material = M.laton;
  ranura(embudo, {
    acepta: 'elixir', textoColocar: () => 'Verter el elixir en el tubo del Caldero Real',
    colocar: (p) => { p.objeto.visible = false; p.def.activo = false; J.terminarJuego('corona'); },
    texto: () => 'Embudo del Caldero Real', usar: () => msg('El tubo de latón sube hasta el palacio. Todo lo que entra aquí pertenece a la Corona.')
  });
  // Caja con los radios.
  const cuerpoRadios = C.caja(-3.6, 0, -9.0, 0.9, 0.6, 0.7, M.maderaClara, { etiqueta: 'caja' });
  const tapaCaja = new THREE.Group(); tapaCaja.position.set(-3.6, 0.6, -9.35); J.escena.add(tapaCaja);
  const tapaCajaM = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.05, 0.72), M.madera); tapaCajaM.position.z = 0.35; tapaCaja.add(tapaCajaM);
  let cajaAbierta = false;
  const abrirCajaRadios = () => { cajaAbierta = true; J.audio.chasquidoGrave(0.3); tween(tapaCaja.rotation, 'x', -1.8, 0.5); };
  const radios = crearVolante(0.12, M.bronce, 5); radios.children[0].visible = false; radios.rotation.x = -Math.PI / 2; radios.position.set(-3.6, 0.5, -9.0);
  recogible(radios, { id: 'radios', bandera: 'tieneRadios', texto: 'Tomar los radios de bronce' });
  const defRad = J.inter.lista.at(-1); const textoRad = defRad.texto; defRad.texto = () => (cajaAbierta ? textoRad() : null);
  // Igual que la caja de herramientas: el cuerpo macizo tapaba los radios.
  const cajaRadios = {
    texto: () => (!cajaAbierta ? 'Levantar la tapa de la caja' : radios.visible ? 'Tomar los radios de bronce' : null),
    usar: () => { if (!cajaAbierta) abrirCajaRadios(); else if (radios.visible) defRad.usar(); }
  };
  reg(cuerpoRadios, { ...cajaRadios }); reg(tapaCajaM, { ...cajaRadios });
  sinc(() => { if (tiene('tieneRadios')) { cajaAbierta = true; tapaCaja.rotation.x = -1.8; } });
  // Péndulo colgado de un gancho.
  const penduloSuelto = pendulo.clone(); penduloSuelto.position.set(4.75, 2.0, -10.6); penduloSuelto.rotation.z = 0.1;
  recogible(penduloSuelto, { id: 'pendulo', bandera: 'tienePendulo', texto: 'Descolgar el péndulo de latón' });

  // ===================== CÁMARA SECRETA =====================
  const cartaFinal = nota(new THREE.Vector3(19.4, 0.86, 4.1));
  reg(cartaFinal, { texto: () => 'Leer la última carta', usar: () => J.leer('cartaFinal', 'cartaFinalLeida') });
  const aro = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.025, 8, 28), M.bronce); aro.rotation.x = -Math.PI / 2; aro.position.set(20.0, 0.88, 3.8);
  recogible(aro, { id: 'aro', bandera: 'tieneAro', texto: 'Tomar el aro de bronce' });
  // Pozo del gremio (final B).
  C.cilindro(20.2, 0, 2.75, 0.4, 0.7, M.piedra, { segmentos: 18 });
  const rejilla = C.malla(new THREE.CylinderGeometry(0.36, 0.36, 0.04, 18), M.hierro, [20.2, 0.72, 2.75], {});
  ranura(rejilla, {
    acepta: 'elixir', textoColocar: () => 'Verter el elixir en el pozo del gremio',
    colocar: (p) => { p.objeto.visible = false; p.def.activo = false; J.terminarJuego('gremio'); },
    texto: () => 'Pozo del gremio', usar: () => msg('Se oye agua muy abajo: el viejo acueducto que baja al hospicio del puerto.')
  });

  // ===================== PÁGINAS DEL CÓDICE =====================
  const posPaginas = {
    p1: [-3.5, 2.31, 16.2, 0.2], p2: [-12.2, 0.02, 0.8, 1.2], p3: [4.4, 2.71, -7.0, 0.4],
    p4: [15.3, 0.02, 0.95, 2.0], p5: [-4.4, 0.02, -14.3, 0.6], p6: [20.5, 0.42, 5.6, 1.1]
  };
  for (const pg of PAGINAS) {
    const [x, y, z, r] = posPaginas[pg.id];
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.28), new THREE.MeshStandardMaterial({ map: M.pergamino.map, emissive: 0xf0c060, emissiveIntensity: 0.25, roughness: 0.9 }));
    m.rotation.set(-Math.PI / 2, 0, r); m.position.set(x, y, z); J.escena.add(m);
    const destello = new THREE.PointLight(0xffc860, 0.5, 1.2, 2); destello.position.set(x, y + 0.2, z); J.escena.add(destello);
    // Algunas páginas están en alto (armario, galería): un poco más de alcance para no exigir
    // la posición exacta sobre las cajas.
    reg(m, {
      distancia: 3.2,
      texto: () => (m.visible ? 'Recoger la página del Códice' : null),
      usar: () => { m.visible = false; destello.visible = false; poner(`pagina_${pg.id}`); J.audio.recoger(); J.leer(null, null, pg); J.revisarMejoras(); }
    });
    sinc(() => { m.visible = !tiene(`pagina_${pg.id}`); destello.visible = m.visible; J.inter.lista.find((d) => d.objeto === m).activo = m.visible; });
  }

  return {
    sincronizar() { sincros.forEach((f) => f()); },
    portables
  };
}
