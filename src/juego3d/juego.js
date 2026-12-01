// Orquestador del juego 3D: renderizado, estados (título, intro, juego, pausa, capas, final),
// ensayos del alambique sobre el modelo del proyecto, guardado y eventos del mundo.
import * as THREE from 'three';
import { MundoColision } from './logica/colisiones.js';
import { Inventario } from './logica/inventario.js';
import { Banderas, Misiones } from './logica/misiones.js';
import { Ensayo, AVISO_PREVIO } from './logica/ensayo.js';
import { Pureza } from './logica/pureza.js';
import { sugerencia, faseCucharon } from './logica/guia.js';
import { crearAlmacen, AJUSTES_INICIALES } from './logica/guardado.js';
import { OBJETOS, RECETAS } from './datos/objetos.js';
import { ETAPAS, SECUNDARIAS, PUNTOS } from './datos/misiones.js';
import { INTRO, NOTAS, MEJORAS, FINALES, MENSAJES, PAGINAS } from './datos/textos.js';
import { Constructor, crearFarolMano } from './mundo/kit.js';
import { construirEscenario, salaEn, SALAS } from './mundo/escenario.js';
import { Alambique } from './mundo/alambique.js';
import { crearHistoria } from './mundo/historia.js';
import { Jugador } from './jugador/jugador.js';
import { Interaccion } from './sistemas/interaccion.js';
import { Entrada, nombreTecla } from './motor/entrada.js';
import { PoolLuces } from './motor/luces.js';
import { Audio } from './motor/audio.js';
import { Interfaz } from './ui/interfaz.js';

const CALIDADES = {
  baja: { pixeles: 0.7, sombraMapa: 1024, antialias: false, luces: 4 },
  media: { pixeles: 1, sombraMapa: 2048, antialias: true, luces: 6 },
  alta: { pixeles: 1.5, sombraMapa: 2048, antialias: true, luces: 9 }
};
const ETIQUETA_ENSAYO = { 1: 'Ensayo I · El Primer Destilado', 2: 'Ensayo II · La Demanda del Caldero Real', 3: 'Ensayo III · El Elixir Doble' };

export class Juego {
  constructor(raiz) {
    this.raiz = raiz;
    this.almacen = crearAlmacen();
    this.ajustes = this.almacen.cargarAjustes();
    this.estado = 'carga';
    this.animaciones = [];
    this.zonas = [];
    this.emisores = [];
    this.pistas = new Set();
    this.mejores = {};
    this.fallosEnsayo = {};
    this.records = {};
    this.intentos = 0;
    this.tiempoJuego = 0;
    this.mandos = [0, 1];
    this.valvulas = [0, 1];
    this.niveles = [0.0, 0.0];
    this.manipulando = null;
    this.ensayo = null;
    this.salaActual = null;
    this.liberacionIntencional = false;
  }

  get ensayoActivo() { return Boolean(this.ensayo && this.ensayo.estado === 'corriendo'); }

  iniciar() {
    const calidad = { ...CALIDADES[this.ajustes.calidad] || CALIDADES.media, sombras: this.ajustes.sombras };
    this.canvas = document.getElementById('lienzo3d');
    try {
      this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: calidad.antialias, powerPreference: 'high-performance' });
    } catch (e) {
      this.raiz.innerHTML = '<p style="padding:40px;font-family:serif;color:#eadfca">Tu navegador no pudo iniciar WebGL. Prueba con otro navegador o activa la aceleración por hardware.</p>';
      throw e;
    }
    const r = this.renderer;
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.35;
    r.shadowMap.enabled = calidad.sombras; r.shadowMap.type = THREE.PCFShadowMap;
    this.aplicarResolucion();

    this.escena = new THREE.Scene();
    this.escena.background = new THREE.Color(0x07060a);
    this.escena.fog = new THREE.FogExp2(0x0b0908, 0.028);
    this.camara = new THREE.PerspectiveCamera(this.ajustes.fov, innerWidth / innerHeight, 0.05, 80);
    this.escena.add(this.camara);
    // Farol del aprendiz: luz cálida que acompaña a la cámara.
    this.farol = new THREE.PointLight(0xffb070, 7, 11, 1.6);
    this.farol.position.set(0.25, -0.2, 0.1);
    this.camara.add(this.farol);
    // Farol de mano (F): visible abajo a la izquierda; alzado alumbra el doble y más lejos.
    const fm = crearFarolMano();
    this.farolMano = fm.g; this.llamaFarol = fm.llama;
    this.farolMano.scale.setScalar(0.42);
    this.farolMano.position.set(-0.16, -0.16, -0.3);
    this.farolMano.rotation.set(0.1, 0.25, 0.05);
    this.camara.add(this.farolMano);
    this.ponerFarol(true, false);

    this.mundo = new MundoColision();
    this.C = new Constructor(this.escena, this.mundo);
    this.audio = new Audio(this.ajustes);
    this.entrada = new Entrada(this.canvas, this.ajustes);
    this.ui = new Interfaz(this.raiz, this);
    this.entrada.instalarTactil(document.getElementById('hud'));

    this.banderas = new Banderas();
    this.inv = new Inventario(OBJETOS, RECETAS);
    this.misiones = new Misiones(ETAPAS, SECUNDARIAS, this.banderas);

    this.escenario = construirEscenario(this.escena, this.C, calidad);
    this.alambique = new Alambique(this.escena, this.C);
    this.inter = new Interaccion(this.camara, this.mundo, this.C.ocluyen);
    this.jugador = new Jugador(this.camara, this.mundo, this.ajustes);
    this.historia = crearHistoria(this);
    this.jugador.superficie = (p) => { const s = salaEn(p[0], p[2]); return SALAS[s].suelo === 'madera' ? 'madera' : 'piedra'; };
    this.jugador.alPaso = (sup, f) => this.audio.paso(sup, f);
    this.jugador.alAterrizar = (f) => this.audio.paso('piedra', 0.6 + f);
    this.audio.alTrueno = () => this.relampago();

    // Solo las luces más cercanas se calculan (ver motor/luces.js); el farol va siempre aparte.
    this.luces = new PoolLuces(this.escena, calidad.luces);
    this.luces.registrar(this.escena, [this.farol]);
    // La torre es casi estática: el mapa de sombras se recalcula solo cuando algo se mueve.
    r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = true;
    this.cuadrosSombra = 0;

    this.instalarEventos();
    this.historia.sincronizar();
    addEventListener('resize', () => this.redimensionar());
    this.redimensionar();
    this.reloj = new THREE.Timer(); this.reloj.connect?.(document);
    this.renderer.setAnimationLoop(() => this.cuadro());
    // Compila sombreadores antes de mostrar el título para evitar tirones.
    this.renderer.compile(this.escena, this.camara);
    setTimeout(() => { this.ui.terminarCarga(); this.mostrarTitulo(); }, 300);
  }

  aplicarResolucion() {
    const c = CALIDADES[this.ajustes.calidad] || CALIDADES.media;
    this.escalaRes ??= 1;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, c.pixeles) * this.escalaRes);
  }

  // Resolución dinámica: si el cuadro tarda más de lo debido (GPU integrada, pantalla grande), se baja
  // la resolución interna poco a poco hasta un 60 %; cuando sobra margen, se recupera.
  ajustarResolucion(dt) {
    if (this.estado !== 'jugando' || document.hidden) { this.tiempoRes = 0; this.cuadrosRes = 0; return; }
    this.tiempoRes = (this.tiempoRes || 0) + dt; this.cuadrosRes = (this.cuadrosRes || 0) + 1;
    if (this.tiempoRes < 1.5) return;
    const fps = this.cuadrosRes / this.tiempoRes;
    this.tiempoRes = 0; this.cuadrosRes = 0;
    const antes = this.escalaRes;
    if (fps < 45 && this.escalaRes > 0.6) this.escalaRes = Math.max(0.6, this.escalaRes - 0.1);
    else if (fps > 57 && this.escalaRes < 1) this.escalaRes = Math.min(1, this.escalaRes + 0.05);
    if (this.escalaRes !== antes) { this.aplicarResolucion(); this.redimensionar(); }
  }

  redimensionar() {
    this.renderer.setSize(innerWidth, innerHeight, false);
    this.camara.aspect = innerWidth / innerHeight;
    this.camara.updateProjectionMatrix();
    // El farol se acerca al centro en pantallas estrechas (móvil en vertical) para no salirse del encuadre.
    const medioAncho = 0.3 * Math.tan(THREE.MathUtils.degToRad(this.camara.fov / 2)) * this.camara.aspect;
    this.farolMano?.position.setX(-Math.min(0.16, medioAncho * 0.62));
  }

  // ---------- Estados ----------
  mostrarTitulo() {
    this.estado = 'titulo';
    this.ui.mostrarHud(false);
    this.audio.reproducirMusica('musica_menu');
    const guardada = this.almacen.cargar();
    this.ui.titulo({ hayPartida: Boolean(guardada), fecha: guardada?.fecha }, {
      continuar: () => this.cargarPartida(),
      nueva: () => this.nuevaPartida(),
      ajustes: () => this.abrirAjustes(() => this.mostrarTitulo()),
      clasico: () => { location.href = './clasico.html'; }
    });
  }

  reiniciarEstado(datos) {
    this.banderas.valores = { ...(datos?.banderas || {}) };
    this.inv.restaurar(datos?.inventario || []);
    this.ui.notasLeidas = new Set(datos?.notas || []);
    this.mejores = datos?.mejores || {};
    this.records = datos?.records || {};
    this.intentos = datos?.intentos || 0;
    this.tiempoJuego = datos?.tiempo || 0;
    this.pistas = new Set();
    this.ensayo = null; this.pureza = null; this.manipulando = null; this.ui.incidencia(null);
    this.misiones.sincronizar();
    this.historia.sincronizar();
    const b = this.banderas;
    this.niveles = b.tiene('ensayo3') ? [1.2, 0.8] : b.tiene('ensayo2') ? [1.0, 0] : b.tiene('ensayo1') ? [1.5, 0] : [0, 0];
    this.mandos = [b.tiene('ensayo1') ? Math.sqrt(this.niveles[0]) / 2 : 0, 1];
    this.valvulas = [...this.mandos];
    this.ultimaEtapa = this.misiones.actual?.id;
  }

  nuevaPartida() {
    this.almacen.borrar();
    this.reiniciarEstado(null);
    this.ui.cerrar('capa-titulo');
    this.estado = 'intro';
    this.audio.reproducirMusica(null);
    this.ui.intro(INTRO, () => {
      this.colocarEnPunto('vestibulo');
      this.empezarJuego();
      this.ui.sala(SALAS.vestibulo.nombre);
      setTimeout(() => this.ui.mensaje(`La carta del maestro debería estar en el atril. (${this.entrada.esTactil ? 'Botón «Farol»' : nombreTecla(this.ajustes.teclas.farol)}: alzar o bajar el farol)`), 1800);
    });
  }

  cargarPartida() {
    const d = this.almacen.cargar();
    if (!d) return this.nuevaPartida();
    this.reiniciarEstado(d);
    this.ui.cerrar('capa-titulo');
    this.colocarEnPunto(d.punto);
    this.empezarJuego();
    this.ui.mensaje('Partida cargada.', 2000);
  }

  colocarEnPunto(id) {
    const p = PUNTOS[id] || PUNTOS.vestibulo;
    this.jugador.colocar(p.pos, p.yaw);
    this.jugador.puntoSeguro = p;
    this.salaActual = null;
  }

  empezarJuego() {
    this.estado = 'jugando';
    this.ui.mostrarHud(true);
    this.audio.reproducirMusica(this.ensayoActivo ? 'musica_operacion' : 'musica_menu');
    this.actualizarObjetivo(false);
    this.bloquear();
  }

  bloquear() { this.liberacionIntencional = false; this.entrada.bloquear(); }
  liberar() { this.liberacionIntencional = true; this.entrada.liberar(); }

  // Primera vez que algo entra en la alforja: se enseña cómo abrir el inventario.
  pistaInventario() {
    if (this.pistas.has('inventario')) return;
    this.pistas.add('inventario');
    const como = this.entrada.esTactil ? 'Toca «Inventario» (arriba)' : `Pulsa ${nombreTecla(this.ajustes.teclas.inventario)} (o I; Y en el mando)`;
    setTimeout(() => this.ui.mensaje(`Lo guardas en la alforja. ${como} para abrir el inventario: ahí examinas los objetos y combinas dos para unirlos.`, 7000), 700);
  }

  // Menús con el mando: cruceta mueve el foco, A pulsa, B vuelve (como Esc); Y y Select cierran
  // el inventario y el diario; A o B cierran una nota.
  navegarMenuMando() {
    const E = this.entrada, v = (a) => E.pulsadas.has(`virtual:${a}`);
    if (this.estado === 'capa') {
      if ((this.capaTipo === 'inventario' && v('inventario')) || (this.capaTipo === 'diario' && v('diario'))) { this.cerrarCapa(); return; }
      if (this.capaTipo === 'nota' && (v('menuAceptar') || v('menuAtras'))) { this.cerrarCapa(); return; }
    }
    const usadas = ['menuArriba', 'menuAbajo', 'menuIzquierda', 'menuDerecha', 'menuAceptar', 'menuAtras'].filter(v);
    if (!usadas.length) return;
    if (!this.audio.listo) this.audio.iniciar();
    if (this.estado === 'intro') { if (v('menuAceptar')) document.getElementById('capa-intro')?.click(); return; }
    if (v('menuAtras')) { E.alTeclaEspecial?.('Escape'); return; }
    const capa = document.querySelector('#capa-ajustes.visible') || document.querySelector(`#${this.ui.capaAbierta}.visible`) || document.querySelector('.capa.visible');
    if (!capa) return;
    const items = [...capa.querySelectorAll('button:not([disabled]), input, select')].filter((el) => el.offsetParent !== null);
    if (!items.length) return;
    const act = document.activeElement;
    let i = items.indexOf(act);
    if (v('menuAceptar')) { if (i < 0) items[0].focus({ focusVisible: true }); else act.click(); return; }
    if ((v('menuIzquierda') || v('menuDerecha')) && i >= 0 && (act.type === 'range' || act.tagName === 'SELECT')) {
      const d = v('menuDerecha') ? 1 : -1;
      if (act.type === 'range') act.value = Number(act.value) + d * Number(act.step || 1);
      else act.selectedIndex = Math.max(0, Math.min(act.options.length - 1, act.selectedIndex + d));
      act.dispatchEvent(new Event('input', { bubbles: true })); act.dispatchEvent(new Event('change', { bubbles: true }));
      return;
    }
    const d = v('menuAbajo') || v('menuDerecha') ? 1 : -1;
    i = i < 0 ? 0 : (i + d + items.length) % items.length;
    items[i].focus({ focusVisible: true });
    items[i].scrollIntoView?.({ block: 'nearest' });
  }

  ponerFarol(alzado, sonido = true) {
    this.farolAlzado = alzado;
    this.farolMano.visible = alzado;
    this.farol.position.set(...(alzado ? [-0.1, -0.04, -0.45] : [0.25, -0.2, 0.1]));
    this.farol.distance = alzado ? 16 : 11;
    this.farolBase = alzado ? 13 : 7;
    this.farol.intensity = this.farolBase;
    if (sonido) this.audio.chasquidoGrave(0.2);
  }

  pausar() {
    if (this.estado !== 'jugando') return;
    this.soltarVolante();
    this.estado = 'pausa';
    this.liberar();
    this.ui.pausa({
      seguir: () => this.reanudar(),
      diario: () => { this.ui.cerrar('capa-pausa'); this.abrirCapa('diario', true); },
      guardar: () => { const ok = this.guardar(this.puntoActual()); this.ui.mensaje(ok ? 'Partida guardada.' : 'No se pudo guardar.', 2000); },
      ajustes: () => this.abrirAjustes(() => { this.estado = 'jugando'; this.pausar(); this.estado = 'pausa'; }),
      menu: () => { this.ui.cerrar('capa-pausa'); this.ensayo = null; this.pureza = null; this.ui.incidencia(null); this.mostrarTitulo(); }
    });
  }

  reanudar() {
    this.ui.cerrar();
    this.estado = 'jugando';
    this.bloquear();
  }

  abrirAjustes(alCerrar) {
    const anterior = this.estado;
    this.estado = 'ajustes';
    this.ui.ajustesPanel(this.ajustes, (k) => {
      if (k === 'restaurarTeclas') this.ajustes.teclas = { ...AJUSTES_INICIALES.teclas };
      if (k === 'teclas' || k === 'restaurarTeclas') this.ui.atajos();
      if (k === 'fov') { this.camara.fov = this.ajustes.fov; this.redimensionar(); }
      if (['musica', 'efectos', 'ambiente'].includes(k)) this.audio.aplicarVolumenes();
      if (k === 'calidad') { this.aplicarResolucion(); this.redimensionar(); }
      if (k === 'sombras') this.renderer.shadowMap.enabled = this.ajustes.sombras;
      this.almacen.guardarAjustes(this.ajustes);
    }, () => { this.ui.cerrar('capa-ajustes'); this.estado = anterior; alCerrar(); });
  }

  // Capas que pausan la acción: nota, inventario, diario.
  abrirCapa(tipo, desdePausa = false) {
    this.soltarVolante();
    this.desdePausa = desdePausa;
    this.estado = 'capa';
    this.capaTipo = tipo;
    if (tipo === 'inventario') { this.liberar(); this.ui.inventario(); }
    if (tipo === 'diario') { this.liberar(); this.ui.diario(); }
  }

  cerrarCapa() {
    // La tecla que cierra la capa no debe volver a usarse en este mismo cuadro.
    this.entrada.pulsadas.clear();
    if (this.ui.volverA === 'diario' && this.capaTipo === 'nota') { this.ui.volverA = null; this.capaTipo = 'diario'; this.ui.diario(); return; }
    this.ui.volverA = null;
    this.ui.cerrar();
    if (this.desdePausa) { this.desdePausa = false; this.estado = 'jugando'; this.pausar(); return; }
    this.estado = 'jugando';
    this.alCerrarNota?.(); this.alCerrarNota = null;
    if (!this.entrada.bloqueado) this.bloquear();
  }

  // Abre una nota (o una página del Códice) como capa: el juego se detiene y se suelta el ratón
  // a propósito, para que Esc cierre la nota en vez de soltar el bloqueo y abrir la pausa.
  leer(id, bandera, pagina) {
    if (this.estado !== 'jugando' && this.estado !== 'capa') return;
    this.soltarVolante();
    if (pagina) this.ui.mostrarPagina(pagina); else this.ui.leerNota(id);
    this.estado = 'capa'; this.capaTipo = 'nota'; this.desdePausa = false;
    this.liberar();
    this.audio.chasquidoGrave(0.15);
    if (bandera) this.banderas.poner(bandera);
  }

  combinar(a, b) {
    const r = this.inv.combinar(a, b);
    if (r.ok) {
      this.audio.recoger();
      if (r.resultado === 'volanteMontable') this.banderas.poner('volanteListo');
      if (r.resultado === 'volanteSalida') this.banderas.poner('volanteSalidaListo');
      this.ui.aviso('Combinado', r.mensaje, r.resultado);
    } else { this.audio.error(); this.ui.aviso('Sin efecto', r.mensaje); }
  }

  instalarEventos() {
    this.entrada.alPerderBloqueo = () => {
      if (this.liberacionIntencional) return;
      if (this.estado === 'jugando') this.pausar();
    };
    document.addEventListener('pointerlockchange', () => {
      if (document.pointerLockElement) this.liberacionIntencional = false;
    });
    this.entrada.alModoArrastre = () => this.ui.mensaje('Tu navegador no permite capturar el ratón: arrastra para mirar y haz clic para interactuar. Esc abre la pausa.', 6500);
    this.canvas.addEventListener('click', () => { if (this.estado === 'jugando' && !this.entrada.bloqueado) this.bloquear(); });
    this.entrada.alTeclaEspecial = (code) => {
      this.audio.listo || (this.estado !== 'carga' && this.audio.iniciar());
      if (code === 'Escape') {
        if (this.estado === 'capa') this.cerrarCapa();
        else if (this.estado === 'pausa') this.reanudar();
        else if (this.estado === 'ajustes') document.querySelector('.panel.ajustes .cerrar')?.click();
        else if (this.estado === 'resultado') document.querySelector('.panel.resultado [data-a="seguir"]')?.click();
        else if (this.estado === 'jugando' && this.manipulando) this.soltarVolante();
        else if (this.estado === 'jugando' && (this.entrada.esTactil || this.entrada.arrastre)) this.pausar();
        return;
      }
      if (this.estado === 'capa') {
        const t = this.ajustes.teclas;
        if ((this.capaTipo === 'nota' && (code === t.interactuar || code === 'Space' || code === 'Enter')) ||
            (this.capaTipo === 'inventario' && (code === t.inventario || code === 'KeyI')) ||
            (this.capaTipo === 'diario' && code === t.diario)) this.cerrarCapa();
      }
    };
    // Esc no cuenta como gesto del usuario: si al cerrar una nota con Esc el navegador no deja
    // volver a capturar el ratón, se avisa de que basta un clic.
    document.addEventListener('pointerlockerror', () => { if (this.estado === 'jugando' && !this.entrada.arrastre) this.ui.mensaje('Haz clic para volver a mirar con el ratón.', 2500); });
    // Un clic sobre la nota también la cierra (y vuelve a capturar el ratón).
    document.querySelector('#capa-nota')?.addEventListener('click', () => { if (this.estado === 'capa' && this.capaTipo === 'nota') this.cerrarCapa(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.estado === 'jugando') this.pausar(); });
    // Atajos del navegador: Ctrl+W, Ctrl+T, etc. no se pueden anular desde la página, así que en
    // partida se pide confirmación antes de cerrar la pestaña; los demás atajos con Ctrl se bloquean.
    addEventListener('beforeunload', (e) => { if (this.estado !== 'titulo' && this.estado !== 'carga') { e.preventDefault(); e.returnValue = ''; } });
    addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey || e.altKey) && this.estado !== 'titulo' && this.estado !== 'carga' && !e.target.closest?.('input, textarea, select')) e.preventDefault(); });
  }

  // ---------- Volantes ----------
  manipular(i) {
    if (this.manipulando === i) return this.soltarVolante();
    this.manipulando = i;
    this.jugador.bloqueado = true;
    this.audio.trinquete();
    if (!this.pistas.has('volante')) { this.pistas.add('volante'); this.ui.mensaje('La mano gira el volante al instante; el vástago lo sigue despacio (aguja roja).'); }
  }
  // Vibración breve solo en pantallas táctiles y después de un toque (si no, el navegador la bloquea).
  vibrar(patron) { if (this.entrada.esTactil && navigator.userActivation?.hasBeenActive !== false) { try { navigator.vibrate?.(patron); } catch { /* sin vibración */ } } }

  // Deslizador táctil del volante (ui/interfaz.js): fija el mando o lo mueve un paso.
  fijarMandoTactil(v) {
    if (!this.manipulando) return;
    const i = this.manipulando - 1, antes = this.mandos[i];
    this.mandos[i] = Math.max(0, Math.min(1, v));
    if (Math.floor(antes * 40) !== Math.floor(this.mandos[i] * 40)) { this.audio.trinquete(); this.vibrar(4); }
  }
  pasoMandoTactil(d) { if (this.manipulando) this.fijarMandoTactil(this.mandos[this.manipulando - 1] + d); }

  soltarVolante() {
    if (!this.manipulando) return;
    this.manipulando = null;
    this.jugador.bloqueado = false;
    this.ui.manipular(null);
  }

  actualizarVolante(dt) {
    const i = this.manipulando - 1;
    const [dx] = this.entrada.tomarRaton();
    let delta = dx * 0.0011 * this.ajustes.sensibilidad - this.entrada.tomarRueda() * 0.03;
    if (this.entrada.presionada('derecha')) delta += 0.3 * dt;
    if (this.entrada.presionada('izquierda')) delta -= 0.3 * dt;
    const antes = this.mandos[i];
    this.mandos[i] = Math.max(0, Math.min(1, this.mandos[i] + delta));
    if (Math.floor(antes * 40) !== Math.floor(this.mandos[i] * 40)) this.audio.trinquete();
    if (delta !== 0 && (this.mandos[i] === 0 || this.mandos[i] === 1) && antes !== this.mandos[i]) this.audio.efecto('sfx_actuador_tope', 0.6);
    const real = this.ensayoActivo ? (i === 0 ? this.ensayo.v1 : this.ensayo.v2) : this.valvulas[i];
    const g = this.guia;
    this.ui.manipular({ mando: this.mandos[i], real, nombre: i === 0 ? 'Mando de entrada v₁' : 'Mando de salida v₂',
      guia: g ? (i === 0 ? g.v1 : g.v2) : null, otra: this.puedeCambiarVolante() ? (i === 0 ? 2 : 1) : null,
      pedirOtra: Boolean(g && g.valvula !== i + 1), tactil: this.entrada.esTactil, motivo: g?.motivo });
    // Alejarse suelta el volante (en la cascada basta con estar cerca de cualquiera de los dos).
    const centros = [new THREE.Vector3(-0.55, 1.3, 1.62), new THREE.Vector3(4.55, 0.95, 3.32)];
    const cerca = (this.puedeCambiarVolante() ? centros : [centros[i]]).some((c) => this.camara.position.distanceTo(c) <= 3.2);
    if (!cerca) this.soltarVolante();
  }

  // En el Ensayo III se pasa de un volante al otro sin caminar (Q, botón en el móvil o → en el mando).
  puedeCambiarVolante() { return Boolean(this.ensayoActivo && this.ensayo.nivel.tanques === 2 && this.banderas.tiene('volanteMontado') && this.banderas.tiene('volante2Montado')); }
  cambiarVolante() {
    if (!this.manipulando || !this.puedeCambiarVolante()) return;
    this.manipulando = this.manipulando === 1 ? 2 : 1;
    this.audio.trinquete(); this.audio.efecto('sfx_interfaz_clic', 0.5); this.vibrar(15);
    this.ui.emergente(this.manipulando === 1 ? 'Ahora: entrada v₁' : 'Ahora: salida v₂', 'racha');
  }

  // ---------- Ensayos ----------
  iniciarEnsayo(n) {
    this.ensayo = new Ensayo(n);
    this.ensayoN = n;
    this.pureza = new Pureza({ duracion: this.ensayo.nivel.duracion, eventos: this.ensayo.eventosProgramados().map((e) => e.t), cascada: this.ensayo.nivel.tanques === 2 });
    this.ui.incidencia(null);
    this.intentos++;
    this.mandos = [this.ensayo.mando1, 1];
    this.valvulas = [...this.mandos];
    this.ultimoDentro = false;
    this.audio.reproducirMusica('musica_operacion');
    this.audio.efecto('sfx_interfaz_aceptar', 0.6);
    const textos = {
      1: 'Sube la cucúrbita de 0,5 a 1,5 m y sostenla. Gira el volante de entrada (v₁).',
      2: 'Sostén 1,0 m. El sifón de la Corona extraerá esencia a mitad del ensayo.',
      3: 'Manda el segundo vaso. Sigue la marca dorada del volante: primero baja v₁, luego corrige con v₂ al ritmo del cucharón. Cambia de volante con Q sin moverte.'
    };
    const t = this.entrada.esTactil ? textos[n].replace('con Q', 'con el botón «Cambiar»') : textos[n];
    const ayuda = n !== 3 && this.guiaActiva() ? ' La marca dorada del volante te indica la apertura.' : '';
    this.ui.mensaje(`${t}${ayuda} Atiende los imprevistos (${this.entrada.esTactil ? 'toca el aviso' : 'Espacio'}).`, 8000);
  }

  abortarEnsayo() {
    this.ensayo = null;
    this.pureza = null;
    this.soltarVolante();
    this.ui.ensayo(null);
    this.ui.incidencia(null);
    this.audio.reproducirMusica('musica_menu');
    this.ui.mensaje('Ensayo detenido. La palanca vuelve a su sitio.');
  }

  actualizarEnsayo(dt) {
    const e = this.ensayo;
    e.fijarMandos(this.mandos[0], this.mandos[1]);
    const eventos = e.avanzar(dt);
    for (const ev of eventos) this.eventoEnsayo(ev);
    const h = e.alturas;
    this.niveles = [h[0], e.nivel.tanques === 2 ? h[1] : this.niveles[1]];
    this.valvulas = [e.v1, e.v2];
    if (e.dentro !== this.ultimoDentro && e.estado === 'corriendo') {
      this.audio.efecto(e.dentro ? 'sfx_modelo_en_banda' : 'sfx_modelo_fuera_banda', 0.35);
      this.ultimoDentro = e.dentro;
    }
    if (!this.ensayo) return;
    this.actualizarPureza(dt, e);
    this.actualizarGuia(e);
    const c = e.nivel.criterio, mejora = (id) => this.banderas.tiene(`pagina_${id}`);
    const alarma = e.estadoAlarma.some((a) => a.HH) ? 'hh' : e.estadoAlarma.some((a) => a.H) ? 'h' : '';
    const nPag = PAGINAS.filter((p) => mejora(p.id)).length;
    this.ui.ensayo({
      titulo: ETIQUETA_ENSAYO[this.ensayoN],
      restante: e.nivel.duracion - e.t,
      etiqueta: e.nivel.tanques === 2 ? 'h₂' : 'h₁',
      y: e.y, ref: e.referencia, tol: e.tolerancia, dentro: e.dentro,
      extra: nPag >= 2 ? `v₁ ${e.v1.toFixed(2).replace('.', ',')}${e.nivel.tanques === 2 ? ` · v₂ ${e.v2.toFixed(2).replace('.', ',')}` : ''}` : '',
      progreso: e.progreso(),
      umbral: c.tipo === 'consecutivo' ? 1 : c.porcentaje / 100,
      criterio: c.tipo === 'consecutivo' ? `${e.enBandaSeguido.toFixed(1).replace('.', ',')} s seguidos en banda · se necesitan ${c.segundos} s` : `${(e.progreso() * 100).toFixed(0)} % del tiempo en banda · se necesita ${c.porcentaje} %${e.nivel.falloAlarmaHH ? ' sin runa roja' : ''}`,
      estado: alarma === 'hh' ? 'Runa roja (HH): ¡la esencia se envenena!' : alarma === 'h' ? 'Runa ámbar (H): nivel alto' : e.perturbacionActiva ? 'El sifón está extrayendo esencia' : '',
      claseEstado: alarma,
      consejo: this.guia ? { texto: this.guia.motivo, valvula: this.guia.valvula, valor: this.guia.valvula === 1 ? this.guia.v1 : this.guia.v2, tendencia: this.guia.tendencia, cascada: e.nivel.tanques === 2 } : null,
      cucharon: faseCucharon(e),
      pureza: { puntos: this.pureza.puntos, mult: this.pureza.mult, record: this.records[this.ensayoN] || 0 },
      medidor: { y: e.y, ref: e.referencia, tol: e.tolerancia, eq: nPag >= 4 ? (e.nivel.tanques === 1 ? e.equilibrio : null) : null }
    });
  }

  // ---------- Guía del maestro (logica/guia.js) ----------
  // Siempre en el Ensayo III (la cascada); en I y II aparece tras el primer intento fallido.
  guiaActiva() { return this.ensayoN === 3 || (this.fallosEnsayo[this.ensayoN] || 0) > 0; }
  actualizarGuia(e) {
    const antes = this.guia?.valvula;
    this.guia = this.guiaActiva() ? sugerencia(e) : null;
    // Si la guía pide el otro volante mientras se maneja uno, se avisa una vez.
    if (this.guia && this.manipulando && antes && antes !== this.guia.valvula && this.guia.valvula !== this.manipulando) {
      this.ui.emergente(`Cambia a ${this.guia.valvula === 1 ? 'v₁' : 'v₂'} (${this.entrada.esTactil ? 'botón Cambiar' : 'Q'})`, 'racha');
      this.audio.campana(0.15);
    }
  }

  // ---------- Pureza, racha e imprevistos (logica/pureza.js) ----------
  actualizarPureza(dt, e) {
    const p = this.pureza;
    for (const ev of p.avanzar(dt, { t: e.t, y: e.y, ref: e.referencia, tol: e.tolerancia, dentro: e.dentro })) {
      if (ev.tipo === 'multiplicador') {
        [0, 90].forEach((d, k) => setTimeout(() => this.audio.tono(523 * (1 + (ev.mult - 1) * 0.12) * (k ? 1.5 : 1), 0.16, 0.11, 'triangle'), d));
        this.ui.emergente(`Racha ×${ev.mult}`, 'racha');
      } else if (ev.tipo === 'racha-rota') {
        this.audio.tono(220, 0.25, 0.1, 'triangle');
        this.ui.emergente('Racha perdida', 'perdida');
      } else if (ev.tipo === 'incidencia') {
        this.audio.efecto('sfx_perturbacion_aviso', 0.7);
        if (ev.incidencia.tipo === 'vapor') this.audio.silbido(1.4);
        this.vibrar([60, 40, 60]);
        this.ui.incidencia(ev.incidencia, this.entrada.esTactil);
      } else if (ev.tipo === 'incidencia-fallida') this.fallarIncidencia(ev);
    }
    if (p.incidencia) this.ui.incidencia(p.incidencia, this.entrada.esTactil);
  }

  atenderIncidencia() {
    const r = this.pureza?.atender();
    if (!r) return false;
    this.audio.recoger();
    this.vibrar(25);
    if (r.tipo === 'vapor') this.alambique.vapor.emitir(25);
    this.ui.incidencia(null);
    this.ui.emergente(`+${r.bono} ${r.tipo === 'gota' ? '¡Gota dorada!' : '¡Buenos reflejos!'}`, 'bono');
    return true;
  }

  fallarIncidencia(ev) {
    this.audio.error();
    this.ui.incidencia(null);
    const inc = ev.incidencia;
    if (inc.tipo === 'vapor') { this.alambique.vapor.emitir(50); this.ui.emergente('El vapor se escapa: racha perdida', 'perdida'); }
    else if (inc.tipo === 'gota') this.ui.emergente('La gota se perdió', 'perdida');
    else if (ev.desliz) {
      const i = inc.valvula - 1;
      this.mandos[i] = Math.max(0, Math.min(1, this.mandos[i] + ev.desliz));
      this.audio.trinquete(); setTimeout(() => this.audio.trinquete(), 50); setTimeout(() => this.audio.trinquete(), 100);
      if (!this.ajustes.reducirMovimiento) this.jugador.sacudida = 0.03;
      this.ui.emergente(`¡El volante v${inc.valvula === 1 ? '₁' : '₂'} resbaló ${ev.desliz > 0 ? 'y se abrió' : 'y se cerró'}! Corrígelo`, 'perdida');
    }
  }

  eventoEnsayo(ev) {
    const reloj = this.banderas.tiene('penduloColgado');
    switch (ev.tipo) {
      case 'aviso':
        if (reloj) { this.audio.campana(0.35); this.ui.mensaje(ev.id === 'cambioReferencia' ? `El reloj da la hora: en ${AVISO_PREVIO} s cambiará la receta.` : ev.id === 'sifonInicio' ? `El reloj da la hora: en ${AVISO_PREVIO} s se abrirá el sifón.` : `El reloj da la hora: en ${AVISO_PREVIO} s se cerrará el sifón.`); }
        break;
      case 'sifonInicio': this.audio.efecto('sfx_perturbacion_inicio', 0.8); this.audio.reproducirMusica('musica_perturbacion'); this.ui.mensaje('El sifón empieza a extraer 0,08 m³/s. Abre más la entrada o el nivel caerá.'); break;
      case 'sifonFin': this.audio.efecto('sfx_perturbacion_fin', 0.8); this.audio.reproducirMusica('musica_operacion'); this.ui.mensaje('El sifón se cierra. Ahora sobra esencia: vuelve a cerrar la entrada.'); break;
      case 'cambioReferencia': this.audio.efecto('sfx_modelo_cambio_referencia', 0.8); this.ui.mensaje('La receta cambia: baja el segundo vaso a 0,8 m.'); break;
      case 'alarma':
        this.audio.efecto(ev.nivel === 'HH' ? 'sfx_alarma_hh' : 'sfx_alarma_h', 0.8);
        if (ev.nivel === 'HH' && !this.ajustes.reducirMovimiento) { this.ui.destello('rojo', 0.6, 900); this.jugador.sacudida = 0.06; }
        break;
      case 'fin': this.terminarEnsayo(ev.resultado); break;
    }
  }

  terminarEnsayo(res) {
    const n = this.ensayoN;
    this.soltarVolante();
    this.ui.ensayo(null);
    this.ui.incidencia(null);
    const puntos = Math.round(this.pureza?.puntos || 0), estrellas = this.pureza?.estrellas(res.superado) || { total: 0 };
    const recordAnterior = this.records[n] || 0, nuevoRecord = res.superado && puntos > recordAnterior;
    if (nuevoRecord) this.records[n] = puntos;
    this.pureza = null;
    const titulo = ETIQUETA_ENSAYO[n].split(' · ')[1];
    if (res.desborde) {
      this.alambique.estallarDesborde();
      this.audio.efecto('sfx_modelo_desborde', 1);
      this.ui.destello('rojo', 0.8, 1400);
      this.ui.mensaje(MENSAJES.desborde);
    }
    this.audio.efecto(res.superado ? 'sfx_resultado_superado' : 'sfx_resultado_fallido', 0.9);
    this.audio.reproducirMusica(res.superado ? 'musica_superado' : 'musica_fallido');
    this.mejores[n] = res.superado ? res.texto : this.mejores[n];
    if (!res.superado) this.fallosEnsayo[n] = (this.fallosEnsayo[n] || 0) + 1;
    this.guia = null;
    if (res.superado) {
      this.banderas.poner(`ensayo${n}`);
      this.alTerminarEnsayo?.(n);
    }
    this.ensayo = null;
    const mensajes = { 1: 'Del caño del serpentín cae el primer frasco de esencia. Su brillo ámbar recuerda a la cerradura de la biblioteca.', 2: 'La Corona recibe su parte por el sifón. En el caño queda una segunda esencia que nadie ha reclamado.', 3: 'El elixir doble gotea, verde y claro. Ahora tienes que decidir quién lo bebe.' };
    setTimeout(() => {
      this.estado = 'resultado';
      this.liberar();
      this.ui.resultado({ ...res, titulo, mensaje: mensajes[n], puntos, estrellas, record: this.records[n] || 0, nuevoRecord }, {
        seguir: () => { this.ui.cerrar('capa-resultado'); this.estado = 'jugando'; this.audio.reproducirMusica('musica_menu'); this.bloquear(); this.revisarMisiones(); if (n === 2 && res.superado) this.iniciarFuga(); },
        reintentar: () => { this.ui.cerrar('capa-resultado'); this.estado = 'jugando'; this.bloquear(); this.iniciarEnsayo(n); }
      });
    }, res.desborde ? 1600 : 700);
  }

  iniciarFuga() {
    this.audio.chasquidoGrave(1); this.audio.silbido(3);
    this.jugador.sacudida = this.ajustes.reducirMovimiento ? 0 : 0.1;
    setTimeout(() => this.ui.mensaje(MENSAJES.fuga), 400);
  }

  // ---------- Progreso ----------
  revisarMisiones() {
    const antes = this.misiones.actual?.id;
    this.misiones.actualizar();
    const ahora = this.misiones.actual;
    if (ahora?.id !== antes) {
      this.audio.efecto('sfx_interfaz_aceptar', 0.5);
      if (ahora) { this.ui.aviso(ahora.acto, ahora.titulo); this.guardar(ahora.punto); }
    }
    this.actualizarObjetivo(ahora?.id !== this.ultimaEtapa);
    this.ultimaEtapa = ahora?.id;
  }

  actualizarObjetivo(nuevo) {
    const sig = this.misiones.siguiente();
    const clave = `${this.misiones.actual?.id}:${sig?.id}`;
    if (clave === this.claveObjetivo && !nuevo) return;
    const cambio = clave !== this.claveObjetivo;
    this.claveObjetivo = clave;
    this.ui.objetivo(this.misiones.actual, sig, cambio);
  }

  revisarMejoras() {
    const n = PAGINAS.filter((p) => this.banderas.tiene(`pagina_${p.id}`)).length;
    const m = MEJORAS.find((x) => x.paginas === n);
    if (m) setTimeout(() => this.ui.aviso(`Mejora: ${m.titulo}`, m.texto), 600);
  }

  puntoActual() {
    const s = salaEn(this.jugador.posicion[0], this.jugador.posicion[2]);
    return { vestibulo: 'vestibulo', bodega: 'bodega', biblioteca: 'biblioteca', camara: 'biblioteca' }[s] || 'salon';
  }

  guardar(punto) {
    if (this.banderas.tiene('final')) return false;
    return this.almacen.guardar({ banderas: this.banderas.serializar(), inventario: this.inv.serializar(), punto, tiempo: this.tiempoJuego, notas: [...this.ui.notasLeidas], mejores: this.mejores, records: this.records, intentos: this.intentos });
  }

  terminarJuego(eleccion) {
    this.banderas.poner('final', eleccion);
    this.audio.campana(0.4);
    this.audio.reproducirMusica('musica_superado');
    const f = FINALES[eleccion];
    const nPag = PAGINAS.filter((p) => this.banderas.tiene(`pagina_${p.id}`)).length;
    const e2 = this.banderas.get('esencia2');
    const min = Math.floor(this.tiempoJuego / 60);
    setTimeout(() => {
      this.estado = 'final';
      this.liberar();
      this.ui.mostrarHud(false);
      // No se borra la partida: queda el último punto de control (antes de decidir), para que
      // «Continuar» permita ver el otro final sin rejugar la historia.
      this.ui.final({ titulo: f.titulo, texto: f.texto, matiz: e2 === 'corona' ? FINALES.matizCorona : e2 === 'gremio' ? FINALES.matizGremio : '', epilogo: nPag === 6 ? FINALES.epilogo : '', tiempo: `${min} min`, paginas: nPag, intentos: this.intentos }, () => { this.ui.cerrar('capa-final'); this.mostrarTitulo(); });
    }, 1500);
  }

  relampago() {
    if (this.ajustes.reducirMovimiento) return;
    const l = this.escenario.luces;
    l.luna.intensity = 6;
    l.destellos.forEach((d) => d.material.color.setHex(0xc8dcff));
    setTimeout(() => { l.luna.intensity = 1.1; l.destellos.forEach((d) => d.material.color.setHex(0x2b4a73)); }, 140);
    if (this.estado === 'jugando') this.ui.destello('blanco', 0.08, 400);
  }

  animar(f) { this.animaciones.push(f); }

  // ---------- Bucle ----------
  cuadro() {
    this.reloj.update(); const dtReal = this.reloj.getDelta();
    const dt = Math.min(0.05, dtReal);
    this.ajustarResolucion(Math.min(dtReal, 0.5));
    const t = this.reloj.getElapsed();
    this.entrada.sondearGamepad(dt);
    if (this.entrada.pulsada('pausa') || this.entrada.pulsadas.has('virtual:pausa')) {
      if (this.estado === 'jugando') this.pausar(); else if (this.estado === 'pausa') this.reanudar();
    }

    if (this.estado !== 'jugando' && this.estado !== 'carga') this.navegarMenuMando();

    if (this.estado === 'jugando') this.actualizarJuego(dt);
    else if (this.estado === 'titulo' || this.estado === 'intro' || this.estado === 'carga') {
      // Cámara de título: recorre despacio el salón alrededor del alambique.
      const a = t * 0.05;
      this.camara.position.set(Math.sin(a) * 6.5, 2.4 + Math.sin(t * 0.13) * 0.3, 2 + Math.cos(a) * 6.5);
      this.camara.lookAt(0, 2, 0);
      this.alambique.encender(true);
    } else if (this.estado === 'capa' && this.capaTipo === 'nota' && this.entrada.pulsada('interactuar')) {
      // El clic izquierdo también cierra la nota.
      this.cerrarCapa();
    }
    if (this.estado !== 'titulo' && this.estado !== 'intro' && this.estado !== 'carga') this.alambique.encender(this.banderas.tiene('hornoEncendido'));
    if (this.estado === 'jugando' && this.ensayo && this.ensayo.estado !== 'corriendo') this.ensayo = null;

    // Animaciones del mundo (siempre, para que las puertas terminen de abrirse).
    this.animaciones = this.animaciones.filter((f) => !f(dt));
    // Llama del farol de mano.
    if (this.farolAlzado) {
      const k = 0.9 + 0.1 * Math.sin(t * 11) * Math.sin(t * 6.7 + 1);
      this.farol.intensity = this.farolBase * k;
      this.llamaFarol.scale.y = 1.7 + 0.4 * k;
    }
    // Velas con parpadeo.
    for (const v of this.escenario.luces.velas) {
      const k = 0.85 + 0.15 * Math.sin(t * 9 + v.base * 3) * Math.sin(t * 5.3 + v.base);
      if (v.luz) v.luz.intensity = v.base * k;
      v.llama.scale.y = 1.6 + 0.4 * k;
    }
    for (const e of this.escenario.emisores) e.actualizar(dt, 1);
    for (const { e, i, tasa } of this.emisores) { e.tasa = tasa; e.actualizar(dt, i()); }
    this.alambique.actualizar(dt, {
      h1: this.niveles[0], h2: this.niveles[1], mando1: this.mandos[0], v1: this.valvulas[0], mando2: this.mandos[1], v2: this.valvulas[1],
      ensayo: this.ensayoActivo ? { tanque: this.ensayo.nivel.tanques, ref: this.ensayo.referencia, tol: this.ensayo.tolerancia, eq: this.ensayo.equilibrio, anillo: PAGINAS.filter((p) => this.banderas.tiene(`pagina_${p.id}`)).length >= 4 } : null,
      destilando: this.ensayoActivo, goteo: this.ensayoActivo && this.ensayo.dentro,
      sifon: this.ensayoActivo && this.ensayo.perturbacionActiva,
      cucharon: this.ensayoActivo && this.ensayo.nivel.tanques === 2 ? this.ensayo.perturbacion : 0
    });
    const fuego = this.banderas.tiene('hornoEncendido') || this.estado === 'titulo' ? 1 : 0;
    const p = this.camara.position;
    const dist = Math.hypot(p.x, p.z - 1);
    this.audio.actualizar({
      fuego: fuego * Math.max(0, 1 - dist / 12),
      burbujeo: this.ensayoActivo ? Math.min(1, 0.3 + this.valvulas[0]) * Math.max(0, 1 - dist / 10) : fuego * 0.15 * Math.max(0, 1 - dist / 10),
      vapor: this.banderas.tiene('ensayo2') && !this.banderas.tiene('fugaReparada') ? Math.max(0, 1 - Math.hypot(p.x + 8.5, p.z + 4.5) / 9) : 0,
      sifon: this.ensayoActivo && this.ensayo.perturbacionActiva ? 1 : 0
    });
    this.luces.actualizar(this.camara.getWorldPosition(this.posCamara ||= new THREE.Vector3()));
    // Sombras: cada cuadro mientras haya animaciones (puertas, cajones) u objetos en la mano; si no, cada 30.
    // En el título solo se mueve la cámara (la escena está quieta): basta con renovarlas cada 6 cuadros.
    const moviendo = this.animaciones.length > 0 || this.inter.llevando;
    if (moviendo || ++this.cuadrosSombra >= (this.estado === 'titulo' ? 6 : 30)) { this.renderer.shadowMap.needsUpdate = true; this.cuadrosSombra = 0; }
    this.renderer.render(this.escena, this.camara);
    this.entrada.finCuadro();
  }

  actualizarJuego(dt) {
    this.tiempoJuego += dt;
    if (this.entrada.pulsada('inventario')) { this.abrirCapa('inventario'); return; }
    if (this.entrada.pulsada('diario')) { this.abrirCapa('diario'); return; }
    if (this.entrada.pulsada('farol')) this.ponerFarol(!this.farolAlzado);

    if (this.pureza?.incidencia && (this.entrada.pulsada('saltar') || this.entrada.pulsada('atender'))) {
      if (this.atenderIncidencia()) { this.entrada.pulsadas.delete(this.ajustes.teclas.saltar); this.entrada.abajo.delete(this.ajustes.teclas.saltar); }
    }
    let consumida = false;
    if (this.manipulando) {
      if (this.entrada.pulsadaCodigo('KeyQ') || this.entrada.pulsada('cambiarVolante') || this.entrada.pulsadas.has('virtual:menuDerecha')) this.cambiarVolante();
      this.actualizarVolante(dt);
      if (this.entrada.pulsada('interactuar')) { this.soltarVolante(); consumida = true; }
    } else {
      const [dx, dy] = this.entrada.tomarRaton();
      this.jugador.mirar(dx, dy);
      this.entrada.tomarRueda();
    }
    this.jugador.actualizar(dt, this.entrada);

    // Válvulas fuera de ensayo: el vástago sigue al mando a 0,25/s (solo visual).
    if (!this.ensayoActivo) for (let i = 0; i < 2; i++) { const d = this.mandos[i] - this.valvulas[i]; this.valvulas[i] += Math.sign(d) * Math.min(Math.abs(d), 0.25 * dt); }
    if (this.ensayoActivo) this.actualizarEnsayo(dt);

    // Interacción.
    if (!this.manipulando) {
      const info = this.inter.actualizar();
      this.ui.ayuda(info, this.ajustes.teclas.interactuar);
      if (!consumida && this.entrada.pulsada('interactuar') && this.estado === 'jugando') {
        const r = this.inter.usar();
        if (r === 'soltado') this.audio.chasquidoGrave(0.3);
      }
    } else this.ui.ayuda(null, this.ajustes.teclas.interactuar);

    // Sala actual y pistas contextuales.
    const pos = this.jugador.posicion;
    const sala = salaEn(pos[0], pos[2]);
    if (sala !== this.salaActual) { if (this.salaActual) this.ui.sala(SALAS[sala].nombre); this.salaActual = sala; }
    for (const z of this.zonas) {
      if (this.pistas.has(z.clave) || !z.si()) continue;
      if (pos[0] > z.min[0] && pos[0] < z.max[0] && pos[2] > z.min[1] && pos[2] < z.max[1]) {
        this.pistas.add(z.clave);
        this.ui.mensaje(`${z.mensaje} (${z.clave === 'agacharse' ? `mantén ${nombreTecla(this.ajustes.teclas.agacharse)}` : 'Espacio'})`);
      }
    }
    if (pos[1] > -1 && this.jugador.cuerpo.enSuelo) this.jugador.puntoSeguro = { pos: [...pos], yaw: this.jugador.yaw };
    this.revisarMisiones();
  }
}
