// Interfaz DOM del juego: HUD, notas, inventario, diario, pausa, ajustes, título, intro,
// resultado de ensayo y final. Solo presenta datos; las decisiones las toma src/juego3d/juego.js.
import { OBJETOS } from '../datos/objetos.js';
import { NOTAS, PAGINAS, MEJORAS } from '../datos/textos.js';
import { ACCIONES, NOMBRES_ACCION, nombreTecla } from '../motor/entrada.js';
import { modoInstalar, instalar, alCambiar } from './instalar.js';

const $ = (sel, raiz = document) => raiz.querySelector(sel);
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const num = (v, d = 2) => v.toFixed(d).replace('.', ',');
// Escrituras en el DOM solo si el valor cambió: el HUD del ensayo se actualiza en cada cuadro y
// reescribir texto o estilos iguales fuerza trabajo de maquetación innecesario.
const txt = (el, v) => { if (el.textContent !== v) el.textContent = v; };
const html = (el, v) => { if (el._html !== v) { el._html = v; el.innerHTML = v; } };
const estilo = (el, prop, v) => { const k = `_${prop}`; if (el[k] !== v) { el[k] = v; el.style[prop] = v; } };
// «Tomar la llave de hierro» → «Tomar»; si el texto no empieza por un verbo («Cofre del gremio»), «Ver».
const verboCorto = (t) => { const w = (t || '').split(/[\s—]+/)[0]; return !w ? 'Usar' : /(ar|er|ir)$/i.test(w) ? w : 'Ver'; };

const ICONOS = {
  llave: '<circle cx="18" cy="24" r="8"/><path d="M26 24h20M40 24v8M46 24v6"/>',
  volante: '<circle cx="32" cy="32" r="20"/><circle cx="32" cy="32" r="4"/><path d="M32 12v16M32 36v16M12 32h16M36 32h16"/>',
  pasador: '<path d="M14 32h30l8-4v8l-8-4"/><path d="M14 28v8"/>',
  pedernal: '<path d="M14 40l10-18 14 4 6 14-14 6z"/><path d="M40 18c8 2 12 8 10 14"/>',
  pendulo: '<path d="M32 8v34"/><circle cx="32" cy="48" r="8"/>',
  radios: '<circle cx="32" cy="32" r="4"/><path d="M32 12v16M32 36v16M14 22l14 8M36 34l14 8M14 42l14-8M36 30l14-8"/>',
  aro: '<circle cx="32" cy="32" r="20"/><circle cx="32" cy="32" r="16" opacity=".4"/>'
};
// Íconos de los botones táctiles (trazo de latón, 24×24).
const ICONOS_TACTIL = {
  inventario: '<path d="M5 9h14l-1.2 10.5H6.2z"/><path d="M9 9V7a3 3 0 0 1 6 0v2"/>',
  diario: '<path d="M5 4.5h10.5A2.5 2.5 0 0 1 18 7v12.5H7.5A2.5 2.5 0 0 1 5 17z"/><path d="M5 17a2.5 2.5 0 0 1 2.5-2.5H18M9 8.5h5"/>',
  farol: '<path d="M9 6h6l1.5 3v8.5a1.5 1.5 0 0 1-1.5 1.5H9a1.5 1.5 0 0 1-1.5-1.5V9z"/><path d="M10 3.5h4M12 11c-1.2 1.4-1.2 3 0 4 1.2-1 1.2-2.6 0-4z"/>',
  pausa: '<path d="M9 6v12M15 6v12"/>',
  saltar: '<path d="M12 19V6M6.5 11.5 12 6l5.5 5.5"/>',
  correr: '<path d="M6.5 13 12 7.5l5.5 5.5M6.5 18.5 12 13l5.5 5.5"/>',
  agacharse: '<path d="M12 5v13M6.5 12.5 12 18l5.5-5.5"/>',
  interactuar: '<path d="M8.5 12.5V6.8a1.5 1.5 0 0 1 3 0v4.7-6.2a1.5 1.5 0 0 1 3 0v6.2-4a1.5 1.5 0 0 1 3 0v6.5c0 3.3-2.2 6-5.5 6h-.6a5.5 5.5 0 0 1-4.3-2.1L4.8 13.6a1.5 1.5 0 0 1 2.3-1.9z"/>'
};
const iconoTactil = (id) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONOS_TACTIL[id]}</svg>`;
const botonTactil = (accion, etiqueta) => `<button data-accion="${accion}" aria-label="${etiqueta}">${iconoTactil(accion)}<span class="et">${etiqueta}</span></button>`;

const icono = (id) => `<svg viewBox="0 0 64 64" fill="none" stroke="#d6aa60" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${ICONOS[OBJETOS[id]?.icono] || ICONOS.aro}</svg>`;

export class Interfaz {
  constructor(raiz, juego) {
    this.raiz = raiz;
    this.J = juego;
    this.capaAbierta = null;
    this.temporizadores = {};
    this.seleccion = [];
    this.notasLeidas = new Set();
    this.construir();
  }

  construir() {
    this.raiz.insertAdjacentHTML('beforeend', `
      <div id="hud" class="oculto">
        <div class="mira"></div>
        <div class="ayuda-accion"><kbd>E</kbd><span></span></div>
        <div class="objetivo"><small></small><p></p></div>
        <div class="avisos"></div>
        <div class="atajos"></div>
        <div class="sala"></div>
        <div class="subtitulo"></div>
        <div class="ensayo"><div class="fila"><h3></h3><span class="reloj"></span></div>
          <div class="lectura"></div>
          <div class="banda" aria-hidden="true"><span class="zona"></span><span class="centro"></span><span class="eq"></span><span class="aguja"></span></div>
          <div class="pureza"><span class="puntos">0</span><span class="mult">×1</span><span class="record"></span></div>
          <div class="barra"><i></i><span class="umbral"></span></div>
          <div class="fila"><span class="criterio"></span></div><div class="estado"></div>
          <div class="cucharon"><span class="fase"></span><span class="ciclo"><i></i></span></div>
          <div class="consejo"><b class="flecha"></b><span></span></div></div>
        <div class="emergentes"></div>
        <button class="incidencia" data-accion="atender"><span class="anillo"><svg viewBox="0 0 44 44"><circle cx="22" cy="22" r="19"/></svg><b></b></span><span class="txt"><strong></strong><em></em></span></button>
        <div class="manipular"><div class="medidor"><span>Mando</span><div><i class="mando"></i><span class="marca-guia"></span></div><b class="tmando"></b></div>
          <div class="medidor"><span>Vástago (real)</span><div><i class="real"></i></div><b class="treal"></b></div>
          <div class="teclas">Ratón ↔, rueda o <kbd>A</kbd>/<kbd>D</kbd> para girar<br><kbd>E</kbd> soltar el volante</div>
          <div class="deslizador" data-tactil-propio><button class="paso" data-paso="-1" aria-label="Cerrar un poco">−</button>
            <div class="riel"><i class="real"></i><i class="mando"></i><span class="marca-guia"></span><span class="pomo"></span><span class="marcas"></span></div>
            <button class="paso" data-paso="1" aria-label="Abrir un poco">+</button></div>
          <div class="guia-volante"><span class="texto-guia"></span><button class="cambiar" data-tactil-propio></button></div></div>
        <div class="tactil"><div class="palanca"><div class="palanca-pomo"></div><span class="palanca-et">Correr</span></div>
          <div class="arriba">${botonTactil('inventario', 'Alforja')}${botonTactil('diario', 'Diario')}${botonTactil('farol', 'Farol')}${botonTactil('pausa', 'Pausa')}</div>
          <div class="botones">${botonTactil('correr', 'Correr')}${botonTactil('agacharse', 'Agachar')}${botonTactil('saltar', 'Saltar')}${botonTactil('interactuar', 'Usar')}</div></div>
      </div>
      <div class="destello"></div>
      <div id="capa-nota" class="capa"><div class="velo"></div><div class="papel"></div></div>
      <div id="capa-inventario" class="capa"><div class="velo"></div><div class="panel inventario"></div></div>
      <div id="capa-diario" class="capa"><div class="velo"></div><div class="panel diario"></div></div>
      <div id="capa-pausa" class="capa"><div class="velo"></div><div class="panel pausa"></div></div>
      <div id="capa-ajustes" class="capa"><div class="velo"></div><div class="panel ajustes"></div></div>
      <div id="capa-resultado" class="capa"><div class="velo"></div><div class="panel resultado"></div></div>
      <div id="capa-titulo" class="capa"><div class="velo"></div><div class="titulo"></div></div>
      <div id="capa-intro" class="capa"><div class="intro"></div></div>
      <div id="capa-final" class="capa"><div class="final"></div></div>
      <div id="capa-carga"><p>Encendiendo el horno…</p></div>`);
    this.hud = $('#hud');
    this.mira = $('.mira'); this.ayudaAccion = $('.ayuda-accion');
    this.objetivoEl = $('.objetivo'); this.avisosEl = $('.avisos'); this.subtituloEl = $('.subtitulo'); this.salaEl = $('.sala');
    this.ensayoEl = $('.ensayo'); this.manipEl = $('.manipular'); this.destelloEl = $('.destello');
    this.instalarDeslizador();
    $('.guia-volante .cambiar').addEventListener('pointerdown', (e) => { e.preventDefault(); this.J.cambiarVolante?.(); });
    for (const capa of document.querySelectorAll('.capa .velo')) capa.addEventListener('click', () => { const id = capa.parentElement.id; if (['capa-inventario', 'capa-diario', 'capa-nota'].includes(id)) this.J.cerrarCapa(); });
  }

  // ---------- HUD ----------
  mostrarHud(v) { this.hud.classList.toggle('oculto', !v); if (v) this.atajos(); }
  terminarCarga() { $('#capa-carga').classList.add('oculta'); }

  ayuda(info, tecla) {
    const span = this.ayudaAccion.querySelector('span'), kbd = this.ayudaAccion.querySelector('kbd');
    const texto = info?.texto || '';
    if (span.textContent !== texto) span.textContent = texto;
    kbd.textContent = this.J.entrada?.esTactil ? 'Usar' : nombreTecla(tecla);
    this.ayudaAccion.classList.toggle('visible', Boolean(texto));
    this.mira.classList.toggle('activa', Boolean(info) && info.tipo !== 'soltar');
    this.mira.classList.toggle('llevando', info?.tipo === 'soltar');
    // En táctil el botón «Usar» dice qué va a hacer y se ilumina cuando hay algo al alcance.
    const usar = this.usarTactil ||= $('.tactil [data-accion="interactuar"]');
    if (usar) {
      const verbo = this.J.manipulando ? 'Soltar' : verboCorto(texto);
      const et = usar.querySelector('.et');
      if (et.textContent !== verbo) et.textContent = verbo;
      usar.classList.toggle('disponible', Boolean(texto) || Boolean(this.J.manipulando));
    }
  }

  // Deslizador táctil del volante: arrastrar fija el mando; − y + lo mueven poco a poco (mantener repite).
  instalarDeslizador() {
    const riel = $('.deslizador .riel');
    let id = null;
    const fijar = (x) => { const r = riel.getBoundingClientRect(); this.J.fijarMandoTactil?.((x - r.left) / r.width); };
    riel.addEventListener('pointerdown', (e) => { id = e.pointerId; riel.setPointerCapture(id); fijar(e.clientX); });
    riel.addEventListener('pointermove', (e) => { if (e.pointerId === id) fijar(e.clientX); });
    const fin = (e) => { if (e.pointerId === id) id = null; };
    riel.addEventListener('pointerup', fin); riel.addEventListener('pointercancel', fin);
    for (const b of document.querySelectorAll('.deslizador .paso')) {
      let rep = null;
      const paso = () => this.J.pasoMandoTactil?.(Number(b.dataset.paso) * 0.02);
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); paso(); b.classList.add('pulsado'); clearInterval(rep); rep = setInterval(paso, 110); });
      const parar = () => { clearInterval(rep); b.classList.remove('pulsado'); };
      b.addEventListener('pointerup', parar); b.addEventListener('pointercancel', parar); b.addEventListener('pointerleave', parar);
    }
  }

  objetivo(etapa, objetivo, nuevo = false) {
    const small = this.objetivoEl.querySelector('small'), p = this.objetivoEl.querySelector('p');
    small.textContent = etapa ? `${etapa.acto} · ${etapa.titulo}` : '';
    p.textContent = objetivo?.texto || (etapa ? '' : '');
    this.objetivoEl.style.opacity = objetivo ? 1 : 0;
    if (nuevo) { this.objetivoEl.classList.remove('nuevo'); void this.objetivoEl.offsetWidth; this.objetivoEl.classList.add('nuevo'); }
  }

  aviso(titulo, texto, id) {
    const el = document.createElement('div');
    el.className = 'aviso entrando';
    el.innerHTML = `${id ? `<span class="icono">${icono(id)}</span>` : ''}<div><b>${esc(titulo)}</b>${esc(texto)}</div>`;
    this.avisosEl.prepend(el);
    requestAnimationFrame(() => requestAnimationFrame(() => el.classList.remove('entrando')));
    setTimeout(() => { el.classList.add('saliendo'); setTimeout(() => el.remove(), 320); }, 4200);
    while (this.avisosEl.children.length > 4) this.avisosEl.lastChild.remove();
  }
  notificarObjeto(id) { this.aviso('Obtenido', OBJETOS[id].nombre, id); this.J.pistaInventario?.(); }

  // Recordatorio fijo de las teclas principales (abajo a la izquierda).
  atajos() {
    const t = this.J.ajustes.teclas;
    const k = (code) => `<kbd>${esc(nombreTecla(code))}</kbd>`;
    $('.atajos').innerHTML = `<span>${k(t.inventario)} Inventario</span><span>${k(t.diario)} Diario</span><span>${k(t.farol)} Farol</span><span><kbd>Esc</kbd> Pausa</span>`;
  }

  mensaje(texto, duracion = 4200) {
    this.subtituloEl.textContent = texto;
    this.subtituloEl.classList.add('visible');
    clearTimeout(this.temporizadores.sub);
    this.temporizadores.sub = setTimeout(() => this.subtituloEl.classList.remove('visible'), duracion);
  }

  sala(nombre) {
    this.salaEl.textContent = nombre;
    this.salaEl.classList.add('visible');
    clearTimeout(this.temporizadores.sala);
    this.temporizadores.sala = setTimeout(() => this.salaEl.classList.remove('visible'), 2400);
  }

  destello(tipo = 'blanco', fuerza = 0.5, duracion = 600) {
    const el = this.destelloEl;
    el.classList.toggle('rojo', tipo === 'rojo');
    el.animate([{ opacity: fuerza }, { opacity: 0 }], { duration: duracion, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' });
  }

  ensayo(d) {
    this.hud.classList.toggle('en-ensayo', Boolean(d));
    if (!d) { this.ensayoEl.classList.remove('visible'); return; }
    const el = this.ensayoEl;
    el.classList.add('visible');
    const q = this.refsEnsayo ||= { h3: $('h3', el), reloj: $('.reloj', el), lectura: $('.lectura', el), barra: $('.barra i', el), umbral: $('.umbral', el), criterio: $('.criterio', el), estado: $('.estado', el), puntos: $('.puntos', el) };
    txt(q.h3, d.titulo);
    txt(q.reloj, `${Math.max(0, Math.ceil(d.restante))} s`);
    html(q.lectura, `${d.etiqueta} ${num(d.y)} m<em>objetivo ${num(d.ref)} ± ${num(d.tol)} m${d.extra ? ` · ${esc(d.extra)}` : ''}</em>`);
    q.lectura.classList.toggle('dentro', d.dentro);
    estilo(q.barra, 'width', `${Math.min(100, d.progreso * 100).toFixed(1)}%`);
    estilo(q.umbral, 'left', `${d.umbral * 100}%`);
    estilo(q.umbral, 'display', d.umbral < 1 ? 'block' : 'none');
    txt(q.criterio, d.criterio);
    txt(q.estado, d.estado || '');
    const claseEstado = `estado ${d.claseEstado || ''}`;
    if (q.estado.className !== claseEstado) q.estado.className = claseEstado;
    const cons = this.refsConsejo ||= { caja: $('.consejo', el), flecha: $('.consejo .flecha', el), texto: $('.consejo span', el), cuch: $('.cucharon', el), fase: $('.cucharon .fase', el), ciclo: $('.cucharon .ciclo i', el) };
    cons.caja.classList.toggle('visible', Boolean(d.consejo));
    if (d.consejo) {
      const c = d.consejo, nombre = c.valvula === 1 ? 'v₁' : 'v₂';
      txt(cons.flecha, c.cascada ? nombre : '→');
      txt(cons.texto, `${c.texto} · lleva ${c.cascada ? nombre : 'v₁'} a ${num(c.valor)}`);
      const clase = `consejo visible ${c.tendencia > 0 ? 'sube' : c.tendencia < 0 ? 'baja' : 'quieto'}`;
      if (cons.caja.className !== clase) cons.caja.className = clase;
    }
    cons.cuch.classList.toggle('visible', Boolean(d.cucharon));
    if (d.cucharon) {
      txt(cons.fase, `${d.cucharon.saca ? 'El cucharón SACA esencia ↓' : 'El cucharón METE esencia ↑'} · cambia en ${Math.ceil(d.cucharon.restante)} s`);
      cons.cuch.classList.toggle('saca', d.cucharon.saca);
      estilo(cons.ciclo, 'width', `${(100 * d.cucharon.restante / 20).toFixed(0)}%`);
    }
    if (d.pureza) {
      txt(q.puntos, Math.round(d.pureza.puntos).toLocaleString('es-CO'));
      const mult = $('.mult', el);
      if (mult.textContent !== `×${d.pureza.mult}`) { mult.textContent = `×${d.pureza.mult}`; mult.dataset.n = d.pureza.mult; mult.classList.remove('sube'); void mult.offsetWidth; mult.classList.add('sube'); }
      $('.record', el).textContent = d.pureza.record ? `récord ${d.pureza.record.toLocaleString('es-CO')}` : '';
    }
    if (d.medidor) {
      // Escala de ref ± 4·tol: la zona dorada es la banda; la clara del centro, la zona «perfecta» (racha).
      const m = d.medidor, rango = 4 * m.tol, pos = (v) => Math.max(0, Math.min(100, 50 + (v - m.ref) / rango * 50));
      const banda = $('.banda', el);
      const b = this.refsBanda ||= { zona: $('.zona', banda), centro: $('.centro', banda), aguja: $('.aguja', banda), eq: $('.eq', banda) };
      estilo(b.zona, 'left', `${pos(m.ref - m.tol).toFixed(1)}%`); estilo(b.zona, 'right', `${(100 - pos(m.ref + m.tol)).toFixed(1)}%`);
      estilo(b.centro, 'left', `${pos(m.ref - m.tol * 0.4).toFixed(1)}%`); estilo(b.centro, 'right', `${(100 - pos(m.ref + m.tol * 0.4)).toFixed(1)}%`);
      estilo(b.aguja, 'left', `${pos(m.y).toFixed(1)}%`);
      estilo(b.eq, 'display', m.eq == null ? 'none' : 'block'); if (m.eq != null) estilo(b.eq, 'left', `${pos(m.eq).toFixed(1)}%`);
      banda.classList.toggle('fuera-abajo', m.y < m.ref - rango); banda.classList.toggle('fuera-arriba', m.y > m.ref + rango);
      banda.classList.toggle('perfecto', Math.abs(m.y - m.ref) <= m.tol * 0.4);
    }
  }

  // Imprevisto durante el ensayo: aviso con un anillo que se vacía; se atiende con Espacio o tocándolo.
  incidencia(inc, tactil = false) {
    const el = $('.incidencia');
    if (!inc) { el.classList.remove('visible'); el.dataset.tipo = ''; return; }
    if (el.dataset.tipo !== inc.tipo || !el.classList.contains('visible')) {
      el.dataset.tipo = inc.tipo;
      $('strong', el).textContent = inc.titulo;
      $('em', el).textContent = inc.texto + (inc.tipo === 'volante' ? ` (v${inc.valvula === 1 ? '₁' : '₂'})` : '');
      $('b', el).textContent = tactil ? '¡Toca!' : 'Espacio';
      el.classList.add('visible');
    }
    const f = Math.max(0, inc.restante / inc.ventana);
    $('circle', el).style.strokeDashoffset = `${(1 - f) * 119.4}`;
    el.classList.toggle('urgente', f < 0.35);
  }

  // Texto que sube y se desvanece (bonos, racha, avisos breves).
  emergente(texto, tipo = 'bono') {
    const cont = $('.emergentes');
    const el = document.createElement('div');
    el.className = `emergente ${tipo}`;
    el.textContent = texto;
    cont.append(el);
    setTimeout(() => el.remove(), 1700);
    while (cont.children.length > 3) cont.firstChild.remove();
  }

  manipular(d) {
    this.hud.classList.toggle('manipulando', Boolean(d));
    if (!d) { this.manipEl.classList.remove('visible'); return; }
    this.manipEl.classList.add('visible');
    const z = this.refsDesl ||= { mando: $('.deslizador .mando', this.manipEl), real: $('.deslizador .real', this.manipEl), pomo: $('.deslizador .pomo', this.manipEl) };
    estilo(z.mando, 'width', `${(d.mando * 100).toFixed(1)}%`);
    estilo(z.real, 'width', `${(d.real * 100).toFixed(1)}%`);
    estilo(z.pomo, 'left', `${(d.mando * 100).toFixed(1)}%`);
    const m = this.refsManip ||= { mando: $('.mando', this.manipEl), real: $('.real', this.manipEl), tmando: $('.tmando', this.manipEl), treal: $('.treal', this.manipEl), nombre: $('.medidor span', this.manipEl) };
    estilo(m.mando, 'width', `${(d.mando * 100).toFixed(1)}%`);
    estilo(m.real, 'width', `${(d.real * 100).toFixed(1)}%`);
    txt(m.tmando, num(d.mando)); txt(m.treal, num(d.real)); txt(m.nombre, d.nombre);
    const gv = this.refsGuia ||= { marcas: [...this.manipEl.querySelectorAll('.marca-guia')], caja: $('.guia-volante', this.manipEl), texto: $('.texto-guia', this.manipEl), boton: $('.guia-volante .cambiar', this.manipEl) };
    const hayGuia = d.guia != null;
    for (const mg of gv.marcas) { mg.classList.toggle('visible', hayGuia); if (hayGuia) estilo(mg, 'left', `${(d.guia * 100).toFixed(1)}%`); }
    const cerca = hayGuia && Math.abs(d.guia - d.mando) <= 0.03;
    this.manipEl.classList.toggle('en-guia', cerca);
    gv.caja.classList.toggle('visible', hayGuia || Boolean(d.otra));
    const corto = d.nombre.split(' ').at(-1);
    const msg = !hayGuia ? '' : d.pedirOtra ? (cerca ? '✓ Listo: ahora cambia al otro volante' : 'La guía pide el otro volante') : cerca ? '✓ En la marca' : `${d.guia > d.mando ? 'Abre' : 'Cierra'} hasta la marca (${num(d.guia)})`;
    txt(gv.texto, d.tactil ? `${corto}${msg ? ` · ${msg}` : ''}${d.motivo && !cerca && !d.pedirOtra ? ` — ${d.motivo}` : ''}` : msg);
    gv.boton.style.display = d.otra ? '' : 'none';
    txt(gv.boton, d.otra ? `Cambiar a v${d.otra === 1 ? '₁' : '₂'}${d.tactil ? '' : ' · Q'}` : '');
    gv.boton.classList.toggle('pide', Boolean(d.pedirOtra));
  }

  // ---------- Capas ----------
  abrir(id) {
    document.querySelectorAll('.capa.visible').forEach((c) => { if (!['capa-titulo'].includes(c.id) || id !== 'capa-ajustes') c.classList.remove('visible'); });
    $(`#${id}`).classList.add('visible');
    this.capaAbierta = id;
  }
  cerrar(id = this.capaAbierta) { if (id) $(`#${id}`)?.classList.remove('visible'); if (this.capaAbierta === id) this.capaAbierta = null; }

  leerNota(id) {
    const n = NOTAS[id];
    this.notasLeidas.add(id);
    $('#capa-nota .papel').className = 'papel';
    $('#capa-nota .papel').innerHTML = `<h3>${esc(n.titulo)}</h3>${n.texto.map((t) => `<p>${esc(t)}</p>`).join('')}<div class="pie"><kbd>E</kbd> o <kbd>Esc</kbd> para guardar la nota</div>`;
    this.abrir('capa-nota');
  }

  mostrarPagina(pg) {
    $('#capa-nota .papel').className = 'papel pagina';
    $('#capa-nota .papel').innerHTML = `<span class="sello">Códice · ${PAGINAS.indexOf(pg) + 1} de ${PAGINAS.length}</span><h3>${esc(pg.titulo)}</h3><p>${esc(pg.texto)}</p><div class="pie"><kbd>E</kbd> o <kbd>Esc</kbd> para continuar</div>`;
    this.abrir('capa-nota');
  }

  inventario() {
    const J = this.J, inv = J.inv.objetos, panel = $('.panel.inventario');
    this.seleccion = this.seleccion.filter((id) => inv.includes(id));
    const ranuras = [...inv, ...Array(Math.max(0, 8 - inv.length)).fill(null)];
    const sel = this.seleccion.at(-1);
    panel.innerHTML = `<span class="kicker">Alforja</span><h2>Inventario</h2><button class="cerrar">Cerrar · ${nombreTecla(J.ajustes.teclas.inventario)}</button>
      <div class="rejilla">${ranuras.map((id) => (id ? `<button class="ranura ${this.seleccion.includes(id) ? 'sel' : ''}" data-id="${id}">${icono(id)}<span>${esc(OBJETOS[id].nombre)}</span></button>` : '<div class="ranura vacia"></div>')).join('')}</div>
      <div class="detalle"><p>${sel ? `<b>${esc(OBJETOS[sel].nombre)}</b>${esc(OBJETOS[sel].descripcion)}` : inv.length ? 'Selecciona un objeto para examinarlo. Selecciona dos para intentar unirlos.' : 'La alforja está vacía.'}</p>
      <button class="boton combinar" ${this.seleccion.length === 2 ? '' : 'disabled'}>Combinar</button></div>
      <p class="ayuda-inv">Los objetos se usan solos al interactuar con el lugar adecuado del mundo.</p>`;
    panel.querySelector('.cerrar').onclick = () => J.cerrarCapa();
    panel.querySelectorAll('.ranura[data-id]').forEach((b) => b.onclick = () => {
      const id = b.dataset.id;
      this.seleccion = this.seleccion.includes(id) ? this.seleccion.filter((x) => x !== id) : [...this.seleccion, id].slice(-2);
      J.audio.efecto('sfx_interfaz_clic', 0.5);
      this.inventario();
    });
    panel.querySelector('.combinar').onclick = () => { const [a, b] = this.seleccion; this.seleccion = []; J.combinar(a, b); this.inventario(); };
    this.abrir('capa-inventario');
  }

  diario() {
    const J = this.J, m = J.misiones, panel = $('.panel.diario');
    const etapa = m.actual;
    const objetivos = m.objetivos();
    const sec = m.progresoSecundarias();
    const paginas = PAGINAS.filter((p) => J.banderas.tiene(`pagina_${p.id}`));
    const notas = Object.keys(NOTAS).filter((id) => this.notasLeidas.has(id));
    const nPag = paginas.length;
    panel.innerHTML = `<button class="cerrar">Cerrar · ${nombreTecla(J.ajustes.teclas.diario)}</button>
      <section><span class="kicker">Diario del aprendiz</span>
        ${etapa ? `<p class="etapa">${esc(etapa.acto)} — ${esc(etapa.titulo)}</p><ul>${objetivos.map((o) => `<li class="${o.hecho ? 'hecho' : ''}">${esc(o.texto)}</li>`).join('')}</ul>` : '<p class="etapa">La historia ha terminado.</p>'}
        <h4>Encargos secundarios</h4><ul>${sec.map((s) => `<li class="${s.completa ? 'hecho' : ''}">${esc(s.titulo)} <span class="progreso">${s.hecho}/${s.total}</span><br><small class="progreso">${esc(s.descripcion)}</small></li>`).join('')}</ul>
        <h4>Ensayos</h4><ul>${[1, 2, 3].map((n) => `<li class="${J.banderas.tiene(`ensayo${n}`) ? 'hecho' : ''}">${['El Primer Destilado', 'La Demanda del Caldero Real', 'El Elixir Doble en Cascada'][n - 1]}${J.mejores[n] ? ` <span class="progreso">· ${esc(J.mejores[n])}</span>` : ''}</li>`).join('')}</ul>
      </section>
      <section><h4>Códice del Arte del Nivel · ${nPag}/${PAGINAS.length}</h4>
        <div class="lista-notas">${paginas.map((p) => `<button data-pagina="${p.id}">${esc(p.titulo)}</button>`).join('') || '<p class="progreso">Aún no has encontrado páginas.</p>'}</div>
        ${MEJORAS.map((mj) => `<p class="mejora ${nPag >= mj.paginas ? '' : 'bloqueada'}">${nPag >= mj.paginas ? '◆' : '◇'} ${esc(mj.titulo)} (${mj.paginas} páginas): ${esc(mj.texto)}</p>`).join('')}
        <h4>Notas</h4><div class="lista-notas">${notas.map((id) => `<button data-nota="${id}">${esc(NOTAS[id].titulo)}</button>`).join('') || '<p class="progreso">Ninguna todavía.</p>'}</div>
      </section>`;
    panel.querySelector('.cerrar').onclick = () => J.cerrarCapa();
    panel.querySelectorAll('[data-pagina]').forEach((b) => b.onclick = () => { this.volverA = 'diario'; this.mostrarPagina(PAGINAS.find((p) => p.id === b.dataset.pagina)); });
    panel.querySelectorAll('[data-nota]').forEach((b) => b.onclick = () => { this.volverA = 'diario'; this.leerNota(b.dataset.nota); });
    this.abrir('capa-diario');
  }

  pausa(acciones) {
    const panel = $('.panel.pausa');
    panel.innerHTML = `<span class="kicker">Pausa</span><h2>La torre espera</h2><ul class="menu">
      <li><button data-a="seguir">Reanudar</button></li><li><button data-a="diario">Diario</button></li>
      <li><button data-a="guardar">Guardar partida</button></li><li><button data-a="ajustes">Ajustes</button></li>
      <li><button data-a="menu">Volver al menú principal<small>Se guarda el último punto de control</small></button></li></ul>`;
    panel.querySelectorAll('[data-a]').forEach((b) => b.onclick = () => { this.J.audio.efecto('sfx_interfaz_clic', 0.6); acciones[b.dataset.a](); });
    this.abrir('capa-pausa');
    panel.querySelector('button').focus({ preventScroll: true });
  }

  titulo({ hayPartida, fecha }, acciones) {
    const t = $('.titulo');
    const cuando = fecha ? new Date(fecha).toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' }) : '';
    t.innerHTML = `<span class="kicker">Torre Ámbar · Valdeseda</span><h1>Alambique Real<span>La última destilación</span></h1>
      <ul class="menu">
        ${hayPartida ? `<li><button data-a="continuar">Continuar<small>Guardado el ${esc(cuando)}</small></button></li>` : ''}
        <li><button data-a="nueva">Nueva partida</button></li>
        <li><button data-a="ajustes">Ajustes</button></li>
        <li><button data-a="clasico">Versión clásica 2D<small>El simulador original del laboratorio SimJam</small></button></li>
        ${modoInstalar() ? `<li><button data-instalar>Instalar en el dispositivo<small>${modoInstalar() === 'ios' ? 'Añádelo a la pantalla de inicio' : 'Como app, a pantalla completa y sin conexión'}</small></button></li>` : ''}
      </ul>
      <p class="pie">SimJam · Modelado y Simulación de Sistemas Continuos · Grupo 1<br>Ratón y teclado, mando o pantalla táctil. Se recomiendan auriculares.</p>`;
    t.querySelectorAll('[data-a]').forEach((b) => b.onclick = () => { this.J.audio.iniciar(); this.J.audio.efecto('sfx_interfaz_aceptar', 0.6); acciones[b.dataset.a](); });
    const bInst = t.querySelector('[data-instalar]');
    if (bInst) bInst.onclick = async () => {
      this.J.audio.efecto('sfx_interfaz_aceptar', 0.6);
      if (modoInstalar() === 'ios') bInst.querySelector('small').textContent = 'En Safari: botón Compartir (□↑) → «Añadir a pantalla de inicio»';
      else await instalar();
    };
    // Si el navegador ofrece instalar después de dibujar el menú, se vuelve a dibujar una vez
    // (un solo oyente para toda la vida de la interfaz; antes se añadía uno por cada dibujo).
    this.ultimoTitulo = [{ hayPartida, fecha }, acciones];
    this._oyenteInstalar ||= alCambiar(() => { if (this.J.estado === 'titulo' && this.ultimoTitulo && document.querySelector('#capa-titulo.visible')) this.titulo(...this.ultimoTitulo); });
    this.abrir('capa-titulo');
    t.querySelector('button').focus({ preventScroll: true });
  }

  intro(lineas, alTerminar) {
    const el = $('.intro');
    el.innerHTML = `${lineas.map((l) => `<p>${esc(l)}</p>`).join('')}<div class="seguir">Haz clic para entrar en la torre</div>`;
    this.abrir('capa-intro');
    const ps = [...el.querySelectorAll('p')];
    const tiempos = ps.map((p, i) => setTimeout(() => p.classList.add('visible'), 400 + i * 2200));
    const fin = setTimeout(() => el.querySelector('.seguir').classList.add('visible'), 400 + ps.length * 2200);
    const capa = $('#capa-intro');
    const seguir = () => {
      if (!el.querySelector('.seguir.visible')) { tiempos.forEach(clearTimeout); clearTimeout(fin); ps.forEach((p) => p.classList.add('visible')); el.querySelector('.seguir').classList.add('visible'); return; }
      capa.removeEventListener('click', seguir); removeEventListener('keydown', teclado);
      this.cerrar('capa-intro'); alTerminar();
    };
    const teclado = (e) => { if (['Space', 'Enter', 'KeyE'].includes(e.code)) seguir(); };
    capa.addEventListener('click', seguir); addEventListener('keydown', teclado);
  }

  resultado(r, acciones) {
    const panel = $('.panel.resultado');
    const consejos = {
      desborde: 'La columna pasó de 3 m. La válvula tarda en cerrarse: empieza a cerrar antes de llegar a la runa ámbar.',
      alarmaHH: 'La esencia tocó la runa roja (2,8 m): la Corona lo considera envenenada. Mantente lejos de las runas aunque vuelvas a la banda.',
      criterio: 'El nivel pasó demasiado tiempo fuera de la banda dorada. Busca la apertura de equilibrio (h = 4·v²) y haz correcciones pequeñas.'
    };
    const e = r.estrellas || { total: 0 };
    const estrellas = r.superado ? `<div class="estrellas">${[['Superado', true], ['Reflejos', e.reflejos], ['Maestría ×5', e.maestria]].map(([t, si], i) => `<span class="${si ? 'si' : ''}" style="--i:${i}">★<small>${t}</small></span>`).join('')}</div>
      <p class="puntuacion">Pureza <b>${(r.puntos || 0).toLocaleString('es-CO')}</b>${r.nuevoRecord ? ' · <em>¡nuevo récord!</em>' : r.record ? ` · récord ${r.record.toLocaleString('es-CO')}` : ''}</p>` : '';
    panel.innerHTML = r.superado
      ? `<span class="kicker">Ensayo superado</span><h2 class="bien">${esc(r.titulo)}</h2>${estrellas}<p>${esc(r.texto)}.</p><p>${esc(r.mensaje || '')}</p><div class="acciones"><button class="boton" data-a="seguir">Continuar</button></div>`
      : `<span class="kicker">Ensayo fallido</span><h2 class="mal">${esc(r.titulo)}</h2><p>${esc(r.texto)}.</p><p class="consejo">${esc(consejos[r.motivo] || '')}</p><div class="acciones"><button class="boton" data-a="reintentar">Reintentar ahora</button><button class="boton" data-a="seguir">Volver a la sala</button></div>`;
    panel.querySelectorAll('[data-a]').forEach((b) => b.onclick = () => acciones[b.dataset.a]());
    this.abrir('capa-resultado');
    panel.querySelector('button').focus({ preventScroll: true });
  }

  final(d, alVolver) {
    const el = $('.final');
    el.innerHTML = `<span class="kicker">Desenlace</span><h1>${esc(d.titulo)}</h1>${d.texto.map((t) => `<p>${esc(t)}</p>`).join('')}
      ${d.matiz ? `<p class="matiz">${esc(d.matiz)}</p>` : ''}${d.epilogo ? `<p class="epilogo">${esc(d.epilogo)}</p>` : ''}
      <div class="estadisticas"><span><b>${esc(d.tiempo)}</b>en la torre</span><span><b>${d.paginas}/6</b>páginas del Códice</span><span><b>${d.intentos}</b>ensayos intentados</span></div>
      <button class="boton">Volver al menú principal</button>
      <p class="creditos">Alambique Real · SimJam, Universidad de Pamplona · Grupo 1: Juan David Bohórquez Prieto, Daniel Andrés Galvis Marín y Andrés Felipe Flórez Mora.<br>Modelo: A·dh/dt = 0,4·v − 0,2·√h − q_d, integrado con RK4 a 1/120 s.</p>`;
    el.querySelector('button').onclick = alVolver;
    this.abrir('capa-final');
  }

  ajustesPanel(ajustes, alCambiar, alCerrar) {
    const panel = $('.panel.ajustes');
    let pestana = this.pestanaAjustes || 'juego';
    const render = () => {
      this.pestanaAjustes = pestana;
      const rango = (k, t, min, max, paso, fmt = (v) => v) => `<label class="opcion"><span>${t}<small data-v="${k}">${fmt(ajustes[k])}</small></span><input type="range" min="${min}" max="${max}" step="${paso}" value="${ajustes[k]}" data-k="${k}"></label>`;
      const inter = (k, t, d = '') => `<label class="opcion"><span>${t}${d ? `<small>${d}</small>` : ''}</span><input type="checkbox" class="interruptor" data-k="${k}" ${ajustes[k] ? 'checked' : ''}></label>`;
      const pct = (v) => `${Math.round(v * 100)} %`;
      const cuerpos = {
        juego: rango('sensibilidad', 'Sensibilidad del ratón', 0.2, 3, 0.05, (v) => Number(v).toFixed(2)) + inter('invertirY', 'Invertir eje vertical') + rango('fov', 'Campo de visión', 55, 100, 1, (v) => `${v}°`) + inter('balanceo', 'Balanceo de la cámara al caminar') + inter('reducirMovimiento', 'Reducir movimiento', 'Quita balanceo, sacudidas y destellos'),
        graficos: `<label class="opcion"><span>Calidad<small>Resolución interna, partículas y sombras</small></span><select data-k="calidad"><option value="baja">Baja</option><option value="media">Media</option><option value="alta">Alta</option></select></label>` + inter('sombras', 'Sombras', 'Se aplica al volver a cargar la página'),
        sonido: rango('musica', 'Música', 0, 1, 0.05, pct) + rango('efectos', 'Efectos', 0, 1, 0.05, pct) + rango('ambiente', 'Ambiente', 0, 1, 0.05, pct),
        controles: ACCIONES.map((a) => `<div class="opcion"><span>${NOMBRES_ACCION[a]}</span><button class="boton tecla" data-tecla="${a}">${nombreTecla(ajustes.teclas[a])}</button></div>`).join('') + '<p class="ayuda-inv">Pulsa un botón y luego la tecla nueva. También: flechas para moverse, <kbd>I</kbd> inventario, clic izquierdo para interactuar, <kbd>Esc</kbd> pausa. Mando: sticks, A saltar, B agacharse, X usar, Y inventario, cruceta arriba farol, Start pausa.</p><button class="boton" data-reset>Restaurar teclas</button>'
      };
      panel.innerHTML = `<span class="kicker">Configuración</span><h2>Ajustes</h2><button class="cerrar">Volver · Esc</button>
        <div class="pestanas">${[['juego', 'Juego'], ['graficos', 'Gráficos'], ['sonido', 'Sonido'], ['controles', 'Controles']].map(([k, t]) => `<button data-p="${k}" class="${k === pestana ? 'activa' : ''}">${t}</button>`).join('')}</div>${cuerpos[pestana]}`;
      const sel = panel.querySelector('select'); if (sel) sel.value = ajustes.calidad;
      panel.querySelector('.cerrar').onclick = alCerrar;
      panel.querySelectorAll('[data-p]').forEach((b) => b.onclick = () => { pestana = b.dataset.p; render(); });
      panel.querySelectorAll('[data-k]').forEach((input) => {
        const k = input.dataset.k;
        input.oninput = input.onchange = () => {
          ajustes[k] = input.type === 'checkbox' ? input.checked : input.tagName === 'SELECT' ? input.value : Number(input.value);
          const small = panel.querySelector(`small[data-v="${k}"]`);
          if (small) small.textContent = k === 'sensibilidad' ? ajustes[k].toFixed(2) : k === 'fov' ? `${ajustes[k]}°` : `${Math.round(ajustes[k] * 100)} %`;
          alCambiar(k);
        };
      });
      panel.querySelectorAll('[data-tecla]').forEach((b) => b.onclick = () => {
        b.classList.add('esperando'); b.textContent = 'Pulsa una tecla…';
        this.J.entrada.esperandoTecla = (code) => {
          if (code !== 'Escape') {
            const otra = Object.entries(ajustes.teclas).find(([a, c]) => c === code && a !== b.dataset.tecla);
            if (otra) ajustes.teclas[otra[0]] = ajustes.teclas[b.dataset.tecla];
            ajustes.teclas[b.dataset.tecla] = code;
          }
          alCambiar('teclas'); render();
        };
      });
      panel.querySelector('[data-reset]')?.addEventListener('click', () => { alCambiar('restaurarTeclas'); render(); });
    };
    render();
    this.abrir('capa-ajustes');
  }
}
