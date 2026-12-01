// Audio: reutiliza la música y los efectos del proyecto (public/assets/audio) y sintetiza con
// Web Audio los sonidos continuos del mundo (lluvia, fuego, burbujeo, vapor, pasos, campana).
const RUTA = './assets/audio/';
const EFECTOS = ['sfx_actuador_mover', 'sfx_actuador_tope', 'sfx_alarma_h', 'sfx_alarma_hh', 'sfx_interfaz_aceptar',
  'sfx_interfaz_cancelar', 'sfx_interfaz_clic', 'sfx_modelo_cambio_referencia', 'sfx_modelo_desborde', 'sfx_modelo_en_banda',
  'sfx_modelo_fuera_banda', 'sfx_perturbacion_aviso', 'sfx_perturbacion_inicio', 'sfx_perturbacion_fin',
  'sfx_resultado_fallido', 'sfx_resultado_superado'];

export class Audio {
  constructor(ajustes) {
    this.ajustes = ajustes;
    this.ctx = null;
    this.buffers = new Map();
    this.musica = null;
    this.pistaDeseada = null;
    this.bucles = {};
    this.listo = false;
  }

  // Debe llamarse tras un gesto del usuario (política de autoplay).
  async iniciar() {
    if (this.ctx) { if (this.ctx.state === 'suspended') await this.ctx.resume().catch(() => {}); return; }
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch (e) { console.warn('[AUDIO] Web Audio no disponible.', e); return; }
    const c = this.ctx;
    this.maestro = c.createGain(); this.maestro.connect(c.destination);
    this.busEfectos = c.createGain(); this.busEfectos.connect(this.maestro);
    this.busAmbiente = c.createGain(); this.busAmbiente.connect(this.maestro);
    this.aplicarVolumenes();
    const n = c.sampleRate * 2;
    this.ruido = c.createBuffer(1, n, c.sampleRate);
    const d = this.ruido.getChannelData(0);
    let marron = 0;
    for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; d[i] = w; }
    this.ruidoMarron = c.createBuffer(1, n, c.sampleRate);
    const m = this.ruidoMarron.getChannelData(0);
    for (let i = 0; i < n; i++) { marron = (marron + 0.02 * (Math.random() * 2 - 1)) / 1.02; m[i] = marron * 3.5; }
    this.crearBucles();
    this.listo = true;
    await Promise.all(EFECTOS.map((id) => this.cargar(id)));
    if (this.pistaDeseada) this.reproducirMusica(this.pistaDeseada, true);
  }

  async cargar(id) {
    try {
      const r = await fetch(`${RUTA}${id}.mp3`);
      if (!r.ok) throw new Error(r.status);
      this.buffers.set(id, await this.ctx.decodeAudioData(await r.arrayBuffer()));
    } catch (e) { console.warn(`[AUDIO] No se pudo cargar ${id}.`, e); }
  }

  aplicarVolumenes() {
    if (!this.ctx) { if (this.musica) this.musica.volume = this.volMusica(); return; }
    const t = this.ctx.currentTime;
    this.busEfectos.gain.setTargetAtTime(this.ajustes.efectos, t, 0.05);
    this.busAmbiente.gain.setTargetAtTime(this.ajustes.ambiente, t, 0.05);
    if (this.musica) this.musica.volume = this.volMusica();
  }

  volMusica() { return Math.max(0, Math.min(1, this.ajustes.musica * 0.6)); }

  efecto(id, volumen = 1, velocidad = 1) {
    const b = this.buffers.get(id);
    if (!b || !this.ctx) return;
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain();
    s.buffer = b; s.playbackRate.value = velocidad; g.gain.value = volumen;
    s.connect(g).connect(this.busEfectos); s.start();
  }

  reproducirMusica(pista, forzar = false) {
    if (this.pistaDeseada === pista && !forzar && this.musica) return;
    this.pistaDeseada = pista;
    if (!this.ctx) return;
    const anterior = this.musica;
    if (anterior) this.desvanecer(anterior);
    if (!pista) { this.musica = null; return; }
    const a = new window.Audio(`${RUTA}${pista}.mp3`);
    a.loop = !pista.includes('superado') && !pista.includes('fallido');
    a.volume = 0;
    a.play().catch(() => {});
    this.musica = a;
    const objetivo = this.volMusica();
    let v = 0;
    const subir = setInterval(() => { v = Math.min(objetivo, v + objetivo / 20); if (this.musica === a) a.volume = v; if (v >= objetivo || this.musica !== a) clearInterval(subir); }, 60);
  }

  desvanecer(a) {
    const bajar = setInterval(() => { a.volume = Math.max(0, a.volume - 0.04); if (a.volume <= 0) { a.pause(); clearInterval(bajar); } }, 50);
  }

  // ---------- Sonidos sintetizados ----------
  fuenteRuido(marron = false) {
    const s = this.ctx.createBufferSource(); s.buffer = marron ? this.ruidoMarron : this.ruido; s.loop = true; return s;
  }

  crearBucles() {
    const c = this.ctx;
    const bucle = (nombre, { marron = false, tipo = 'lowpass', frecuencia = 800, q = 0.7, ganancia = 0 }) => {
      const s = this.fuenteRuido(marron), f = c.createBiquadFilter(), g = c.createGain();
      f.type = tipo; f.frequency.value = frecuencia; f.Q.value = q; g.gain.value = ganancia;
      s.connect(f).connect(g).connect(this.busAmbiente); s.start();
      this.bucles[nombre] = { g, f };
    };
    bucle('viento', { marron: true, frecuencia: 380, ganancia: 0.25 });
    bucle('lluvia', { tipo: 'highpass', frecuencia: 2400, ganancia: 0.035 });
    bucle('fuego', { tipo: 'bandpass', frecuencia: 900, q: 0.6, ganancia: 0 });
    bucle('vapor', { tipo: 'highpass', frecuencia: 3200, ganancia: 0 });
    bucle('sifon', { marron: true, tipo: 'bandpass', frecuencia: 220, q: 2, ganancia: 0 });
    this.proximoChasquido = 0; this.proximaBurbuja = 0; this.proximoTrueno = c.currentTime + 20;
  }

  // Llamado cada cuadro con el estado del mundo para modular los bucles.
  actualizar({ fuego = 0, burbujeo = 0, vapor = 0, sifon = 0, interior = 1 }) {
    if (!this.listo) return;
    const c = this.ctx, t = c.currentTime, b = this.bucles;
    b.fuego.g.gain.setTargetAtTime(0.22 * fuego, t, 0.3);
    b.vapor.g.gain.setTargetAtTime(0.12 * vapor, t, 0.2);
    b.sifon.g.gain.setTargetAtTime(0.5 * sifon, t, 0.4);
    b.viento.g.gain.setTargetAtTime(0.18 + 0.1 * Math.sin(t * 0.21) * interior, t, 1);
    if (fuego > 0.05 && t > this.proximoChasquido) { this.chasquido(0.15 * fuego); this.proximoChasquido = t + 0.05 + Math.random() * 0.4; }
    if (burbujeo > 0.02 && t > this.proximaBurbuja) { this.burbuja(burbujeo); this.proximaBurbuja = t + 0.04 + Math.random() * (0.5 - 0.4 * burbujeo); }
    if (t > this.proximoTrueno) { this.trueno(); this.proximoTrueno = t + 25 + Math.random() * 40; }
  }

  envolvente(g, t, ataque, caida, pico) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(pico, t + ataque);
    g.gain.exponentialRampToValueAtTime(0.0001, t + ataque + caida);
  }

  chasquido(v) {
    if (!this.listo) return;
    const c = this.ctx, t = c.currentTime, s = this.fuenteRuido(), f = c.createBiquadFilter(), g = c.createGain();
    f.type = 'highpass'; f.frequency.value = 1500 + Math.random() * 2500;
    this.envolvente(g, t, 0.002, 0.03 + Math.random() * 0.05, v);
    s.connect(f).connect(g).connect(this.busAmbiente); s.start(t, Math.random()); s.stop(t + 0.12);
  }

  burbuja(v) {
    const c = this.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain();
    const f0 = 180 + Math.random() * 380;
    o.type = 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f0 * 2.2, t + 0.07);
    this.envolvente(g, t, 0.005, 0.08, 0.06 * v);
    o.connect(g).connect(this.busAmbiente); o.start(t); o.stop(t + 0.1);
  }

  trueno() {
    const c = this.ctx, t = c.currentTime, s = this.fuenteRuido(true), f = c.createBiquadFilter(), g = c.createGain();
    f.type = 'lowpass'; f.frequency.value = 160;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.9, t + 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t + 4.5);
    s.connect(f).connect(g).connect(this.busAmbiente); s.start(t); s.stop(t + 5);
    this.alTrueno?.();
  }

  paso(superficie = 'piedra', fuerza = 1) {
    if (!this.listo) return;
    const c = this.ctx, t = c.currentTime, s = this.fuenteRuido(), f = c.createBiquadFilter(), g = c.createGain();
    f.type = 'bandpass'; f.Q.value = 1.2;
    f.frequency.value = (superficie === 'madera' ? 420 : superficie === 'alfombra' ? 260 : 700) * (0.85 + Math.random() * 0.3);
    this.envolvente(g, t, 0.004, superficie === 'alfombra' ? 0.06 : 0.11, 0.35 * fuerza);
    s.connect(f).connect(g).connect(this.busEfectos); s.start(t, Math.random()); s.stop(t + 0.2);
    if (superficie === 'madera') this.tono(110 + Math.random() * 20, 0.08, 0.06 * fuerza, 'triangle');
  }

  tono(frecuencia, duracion = 0.2, volumen = 0.2, tipo = 'sine', destino = this.busEfectos) {
    if (!this.listo) return;
    const c = this.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain();
    o.type = tipo; o.frequency.value = frecuencia;
    this.envolvente(g, t, 0.005, duracion, volumen);
    o.connect(g).connect(destino); o.start(t); o.stop(t + duracion + 0.05);
  }

  campana(volumen = 0.3) { [1, 2.76, 5.4, 8.93].forEach((m, i) => this.tono(392 * m, 2.6 / (i + 1), volumen / (i + 1.5))); }
  trinquete() { this.tono(1800 + Math.random() * 300, 0.025, 0.08, 'square'); }
  golpe(volumen = 0.5) { this.tono(70, 0.35, volumen, 'sine'); this.chasquidoGrave(volumen); }
  chasquidoGrave(v) {
    if (!this.listo) return;
    const c = this.ctx, t = c.currentTime, s = this.fuenteRuido(true), f = c.createBiquadFilter(), g = c.createGain();
    f.type = 'lowpass'; f.frequency.value = 500; this.envolvente(g, t, 0.003, 0.25, v);
    s.connect(f).connect(g).connect(this.busEfectos); s.start(t); s.stop(t + 0.3);
  }
  recoger() { this.tono(660, 0.12, 0.12, 'triangle'); setTimeout(() => this.tono(990, 0.18, 0.1, 'triangle'), 70); }
  error() { this.tono(140, 0.25, 0.2, 'sawtooth'); }
  silbido(duracion = 1.2) {
    if (!this.listo) return;
    const c = this.ctx, t = c.currentTime, s = this.fuenteRuido(), f = c.createBiquadFilter(), g = c.createGain();
    f.type = 'highpass'; f.frequency.value = 2500;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.35, t + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + duracion);
    s.connect(f).connect(g).connect(this.busEfectos); s.start(t); s.stop(t + duracion + 0.1);
  }
  piedra() { this.chasquidoGrave(0.6); this.tono(55, 0.9, 0.3, 'sawtooth'); }
}
