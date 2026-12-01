// Entrada unificada: teclado + ratón con bloqueo de puntero, controles táctiles y gamepad.
// Las acciones se consultan por nombre; las teclas vienen de los ajustes (reasignables).
export const ACCIONES = ['avanzar', 'retroceder', 'izquierda', 'derecha', 'saltar', 'agacharse', 'correr', 'interactuar', 'inventario', 'diario', 'farol'];
export const NOMBRES_ACCION = {
  avanzar: 'Avanzar', retroceder: 'Retroceder', izquierda: 'Izquierda', derecha: 'Derecha', saltar: 'Saltar',
  agacharse: 'Agacharse', correr: 'Correr', interactuar: 'Interactuar / girar', inventario: 'Inventario', diario: 'Diario', farol: 'Alzar / bajar el farol'
};

export function nombreTecla(code) {
  if (!code) return '—';
  const m = { Space: 'Espacio', ShiftLeft: 'Mayús', ShiftRight: 'Mayús der.', ControlLeft: 'Ctrl', ControlRight: 'Ctrl der.', Tab: 'Tab', Escape: 'Esc', Enter: 'Intro', AltLeft: 'Alt' };
  if (m[code]) return m[code];
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Arrow')) return { ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→' }[code];
  return code;
}

export class Entrada {
  constructor(canvas, ajustes) {
    this.canvas = canvas;
    this.ajustes = ajustes;
    this.abajo = new Set();
    this.pulsadas = new Set();
    this.dx = 0; this.dy = 0; this.rueda = 0;
    this.bloqueado = false;
    this.esperandoTecla = null;
    this.tactil = { x: 0, y: 0, activo: false };
    this.gamepad = { x: 0, y: 0, mx: 0, my: 0, previos: [] };
    this.alPerderBloqueo = null;
    this.alTeclaEspecial = null;
    this.esTactil = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;

    addEventListener('keydown', (e) => {
      if (this.esperandoTecla) { e.preventDefault(); const f = this.esperandoTecla; this.esperandoTecla = null; f(e.code); return; }
      if (e.code === 'Tab' || e.code === 'Space') e.preventDefault();
      if (!this.abajo.has(e.code)) this.pulsadas.add(e.code);
      this.abajo.add(e.code);
      this.alTeclaEspecial?.(e.code, e);
    });
    addEventListener('keyup', (e) => this.abajo.delete(e.code));
    addEventListener('blur', () => this.abajo.clear());
    // Ratón: con el puntero bloqueado se usa el movimiento relativo. Si el navegador no permite
    // el bloqueo (iframes, navegadores embebidos), se pasa al modo arrastre: arrastrar mira y
    // un clic sin arrastre interactúa.
    let arrastreDesde = null, recorrido = 0;
    addEventListener('mousemove', (e) => {
      if (document.pointerLockElement === this.canvas) { this.dx += e.movementX; this.dy += e.movementY; return; }
      if (this.arrastre && this.bloqueado && arrastreDesde && (e.buttons & 1)) { this.dx += e.movementX * 1.3; this.dy += e.movementY * 1.3; recorrido += Math.abs(e.movementX) + Math.abs(e.movementY); }
    });
    addEventListener('mousedown', (e) => {
      if (this.arrastre) { if (this.bloqueado && e.target === this.canvas) { arrastreDesde = [e.clientX, e.clientY]; recorrido = 0; } return; }
      if (this.bloqueado) { const c = `Mouse${e.button}`; this.pulsadas.add(c); this.abajo.add(c); }
    });
    addEventListener('mouseup', (e) => {
      if (this.arrastre && arrastreDesde && e.button === 0) { if (recorrido < 8) this.pulsadas.add('Mouse0'); arrastreDesde = null; }
      this.abajo.delete(`Mouse${e.button}`);
    });
    addEventListener('wheel', (e) => { if (this.bloqueado) this.rueda += Math.sign(e.deltaY); }, { passive: true });
    document.addEventListener('pointerlockchange', () => {
      if (this.arrastre) return;
      if (document.pointerLockElement === this.canvas) this.bloqueoExitoso = true;
      const antes = this.bloqueado;
      this.bloqueado = document.pointerLockElement === this.canvas;
      if (antes && !this.bloqueado) { this.abajo.clear(); this.alPerderBloqueo?.(); }
    });
    document.addEventListener('pointerlockerror', () => { if (!this.bloqueoExitoso) this.activarArrastre(); });
  }

  activarArrastre() {
    if (!this.arrastre) console.info('[ENTRADA] Sin bloqueo de puntero: se usa el modo arrastre para mirar.');
    this.arrastre = true; this.bloqueado = true;
    this.alModoArrastre?.();
  }

  bloquear() {
    if (this.esTactil || this.arrastre) { this.bloqueado = true; return; }
    try {
      const p = this.canvas.requestPointerLock?.();
      p?.catch?.((e) => { if (e?.name === 'WrongDocumentError' || e?.name === 'NotSupportedError') this.activarArrastre(); });
    } catch { this.activarArrastre(); }
  }
  liberar() { if (this.esTactil || this.arrastre) { this.bloqueado = false; return; } if (document.pointerLockElement) document.exitPointerLock(); }

  tecla(accion) { return this.ajustes.teclas[accion]; }
  presionada(accion) {
    if (this.abajo.has(this.tecla(accion))) return true;
    if (accion === 'interactuar' && this.abajo.has('Mouse0')) return true;
    // Ctrl ya no agacha: Ctrl+W (avanzar) cerraba la pestaña del navegador. Agacharse es C.
    if (accion === 'agacharse' && this.tactilAgachado) return true;
    if (accion === 'correr' && (this.tactilCorre || this.correrFijo)) return true;
    if (accion === 'avanzar' && this.abajo.has('ArrowUp')) return true;
    if (accion === 'retroceder' && this.abajo.has('ArrowDown')) return true;
    if (accion === 'izquierda' && this.abajo.has('ArrowLeft')) return true;
    if (accion === 'derecha' && this.abajo.has('ArrowRight')) return true;
    if (this.gamepadAbajo(accion)) return true;
    return false;
  }
  pulsada(accion) {
    if (this.pulsadas.has(this.tecla(accion))) return true;
    if (accion === 'interactuar' && this.pulsadas.has('Mouse0')) return true;
    if (accion === 'inventario' && this.pulsadas.has('KeyI')) return true;
    if (this.pulsadas.has(`virtual:${accion}`)) return true;
    return false;
  }
  pulsadaCodigo(code) { return this.pulsadas.has(code); }
  virtual(accion) { this.pulsadas.add(`virtual:${accion}`); }

  // Vector de movimiento normalizado (x derecha, y adelante).
  movimiento() {
    let x = 0, y = 0;
    if (this.presionada('avanzar')) y += 1;
    if (this.presionada('retroceder')) y -= 1;
    if (this.presionada('derecha')) x += 1;
    if (this.presionada('izquierda')) x -= 1;
    x += this.tactil.x + this.gamepad.x; y += this.tactil.y + this.gamepad.y;
    const l = Math.hypot(x, y);
    return l > 1 ? [x / l, y / l] : [x, y];
  }

  tomarRaton() {
    const r = [this.dx + this.gamepad.mx, this.dy + this.gamepad.my];
    this.dx = 0; this.dy = 0;
    return r;
  }
  tomarRueda() { const r = this.rueda; this.rueda = 0; return r; }

  finCuadro() { this.pulsadas.clear(); }

  // ---------- Gamepad ----------
  gamepadAbajo(accion) {
    const b = this.gamepad.botones;
    if (!b) return false;
    const mapa = { saltar: 0, agacharse: 1, interactuar: 2, correr: 10, inventario: 3 };
    return mapa[accion] !== undefined && b[mapa[accion]];
  }
  sondearGamepad(dt) {
    const pad = [...(navigator.getGamepads?.() || [])].find(Boolean);
    if (!pad) { this.gamepad.botones = null; this.gamepad.x = this.gamepad.y = this.gamepad.mx = this.gamepad.my = 0; return; }
    const zona = (v) => (Math.abs(v) < 0.15 ? 0 : v);
    this.gamepad.x = zona(pad.axes[0]); this.gamepad.y = -zona(pad.axes[1]);
    this.gamepad.mx = zona(pad.axes[2] ?? 0) * 900 * dt; this.gamepad.my = zona(pad.axes[3] ?? 0) * 700 * dt;
    const botones = pad.buttons.map((b) => b.pressed);
    const previos = this.gamepad.previos;
    const flanco = (i) => botones[i] && !previos[i];
    if (flanco(2)) this.virtual('interactuar');
    if (flanco(0)) this.pulsadas.add(this.tecla('saltar'));
    if (flanco(3)) this.virtual('inventario');
    if (flanco(8)) this.virtual('diario');
    if (flanco(9)) this.virtual('pausa');
    if (flanco(12)) this.virtual('farol');
    // Menús: cruceta para moverse, A acepta, B vuelve atrás.
    if (flanco(12)) this.virtual('menuArriba');
    if (flanco(13)) this.virtual('menuAbajo');
    if (flanco(14)) this.virtual('menuIzquierda');
    if (flanco(15)) this.virtual('menuDerecha');
    if (flanco(0)) this.virtual('menuAceptar');
    if (flanco(1)) this.virtual('menuAtras');
    if (botones[4]) this.rueda -= 8 * dt; if (botones[5]) this.rueda += 8 * dt;
    this.gamepad.botones = botones; this.gamepad.previos = botones;
  }

  // ---------- Táctil ----------
  // Palanca a la izquierda (siempre visible en reposo; se recoloca donde se apoya el pulgar y,
  // empujada hasta el borde, corre), mirar arrastrando en el resto de la pantalla y botones con
  // respuesta visual y vibración. Los elementos con [data-tactil-propio] (el deslizador del
  // volante) manejan sus propios toques con eventos de puntero.
  instalarTactil(raiz) {
    if (!this.esTactil) return;
    raiz.classList.add('tactil-activo');
    const palanca = raiz.querySelector('.palanca'), pomo = raiz.querySelector('.palanca-pomo');
    let idPalanca = null, idMirar = null, origen = null, ultimo = null;
    const botones = new Map();
    const radio = 56;
    const vibrar = (ms) => { try { navigator.vibrate?.(ms); } catch { /* sin vibración */ } };
    const soltarPalanca = () => {
      idPalanca = null; this.tactil.x = this.tactil.y = 0; this.tactilCorre = false;
      pomo.style.transform = ''; palanca.style.transform = ''; palanca.classList.remove('visible', 'corre');
    };
    raiz.addEventListener('touchstart', (e) => {
      for (const t of e.changedTouches) {
        if (t.target.closest?.('[data-tactil-propio]')) continue;
        const boton = t.target.closest?.('[data-accion]');
        if (boton) {
          const a = boton.dataset.accion;
          boton.classList.add('pulsado');
          botones.set(t.identifier, boton);
          vibrar(a === 'atender' ? 30 : 12);
          if (a === 'agacharse') {
            this.tactilAgachado = !this.tactilAgachado; boton.classList.toggle('activo', this.tactilAgachado);
            if (this.tactilAgachado && this.correrFijo) { this.correrFijo = false; raiz.querySelector('[data-accion="correr"]')?.classList.remove('activo'); }
          } else if (a === 'correr') {
            // Correr queda activado hasta volver a tocarlo (y se apaga al agacharse).
            this.correrFijo = !this.correrFijo; boton.classList.toggle('activo', this.correrFijo);
            if (this.correrFijo && this.tactilAgachado) { this.tactilAgachado = false; raiz.querySelector('[data-accion="agacharse"]')?.classList.remove('activo'); }
          }
          else if (a === 'saltar') { this.pulsadas.add(this.tecla('saltar')); this.abajo.add(this.tecla('saltar')); setTimeout(() => this.abajo.delete(this.tecla('saltar')), 120); }
          else { this.virtual(a); if (a === 'interactuar') { this.abajo.add('Mouse0'); this.botonTactil = t.identifier; } }
          continue;
        }
        if (t.clientX < innerWidth * 0.4 && idPalanca === null && !raiz.classList.contains('manipulando')) {
          idPalanca = t.identifier; origen = [t.clientX, t.clientY];
          palanca.style.transform = `translate(${t.clientX - 70}px, ${t.clientY - 70}px)`; palanca.classList.add('visible');
        } else if (idMirar === null) { idMirar = t.identifier; ultimo = [t.clientX, t.clientY]; }
      }
      if (e.cancelable && ![...e.changedTouches].every((t) => t.target.closest?.('[data-tactil-propio]'))) e.preventDefault();
    }, { passive: false });
    raiz.addEventListener('touchmove', (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === idPalanca) {
          let dx = t.clientX - origen[0], dy = t.clientY - origen[1];
          const l = Math.hypot(dx, dy); if (l > radio) { dx *= radio / l; dy *= radio / l; }
          pomo.style.transform = `translate(${dx}px, ${dy}px)`;
          this.tactil.x = dx / radio; this.tactil.y = -dy / radio;
          // Empujar la palanca hasta el borde hacia delante = correr.
          const corre = l >= radio * 0.95 && this.tactil.y > 0.5;
          if (corre !== Boolean(this.tactilCorre)) { this.tactilCorre = corre; palanca.classList.toggle('corre', corre); if (corre) vibrar(8); }
        } else if (t.identifier === idMirar) {
          this.dx += (t.clientX - ultimo[0]) * 2.2; this.dy += (t.clientY - ultimo[1]) * 2.2; ultimo = [t.clientX, t.clientY];
        }
      }
      if (e.cancelable) e.preventDefault();
    }, { passive: false });
    const fin = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === idPalanca) soltarPalanca();
        if (t.identifier === idMirar) idMirar = null;
        if (t.identifier === this.botonTactil) { this.abajo.delete('Mouse0'); this.botonTactil = null; }
        const b = botones.get(t.identifier);
        if (b) { b.classList.remove('pulsado'); botones.delete(t.identifier); }
      }
    };
    raiz.addEventListener('touchend', fin); raiz.addEventListener('touchcancel', fin);
    this.soltarPalancaTactil = soltarPalanca;
  }
}
