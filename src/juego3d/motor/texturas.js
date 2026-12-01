// Texturas procedurales en canvas: piedra, madera, cobre, latón, ladrillo, pergamino, alfombra.
// Se generan una vez y se cachean; evitan descargar imágenes y dan carácter a la geometría.
import * as THREE from 'three';

const cache = new Map();
let semilla = 1337;
const rnd = () => { semilla = (semilla * 16807) % 2147483647; return (semilla - 1) / 2147483646; };

function lienzo(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }

function ruido(ctx, w, h, intensidad, alfa = 1) {
  const img = ctx.getImageData(0, 0, w, h), d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (rnd() - 0.5) * intensidad;
    d[i] += n; d[i + 1] += n; d[i + 2] += n; d[i + 3] = 255 * alfa;
  }
  ctx.putImageData(img, 0, 0);
}

function hacer(clave, w, h, dibujar, { repetir = [1, 1], color = true } = {}) {
  const k = `${clave}:${repetir.join('x')}`;
  if (cache.has(k)) return cache.get(k);
  const [c, ctx] = lienzo(w, h);
  dibujar(ctx, w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(...repetir);
  t.anisotropy = 4;
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  cache.set(k, t);
  return t;
}

export function texturaPiedra(repetir = [2, 1]) {
  return hacer('piedra', 512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#4a443d'; ctx.fillRect(0, 0, w, h);
    const filas = 8, alto = h / filas;
    for (let f = 0; f < filas; f++) {
      let x = f % 2 ? -40 : 0;
      while (x < w) {
        const ancho = 70 + rnd() * 70, tono = 58 + rnd() * 30;
        ctx.fillStyle = `rgb(${tono + 8},${tono + 2},${tono - 6})`;
        ctx.fillRect(x + 3, f * alto + 3, ancho - 6, alto - 6);
        ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(x + 3, f * alto + alto - 9, ancho - 6, 6);
        ctx.fillStyle = 'rgba(255,240,210,0.06)'; ctx.fillRect(x + 3, f * alto + 3, ancho - 6, 4);
        x += ancho;
      }
    }
    ruido(ctx, w, h, 28);
  }, { repetir });
}

export function texturaLadrillo(repetir = [2, 1]) {
  return hacer('ladrillo', 256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#2a1d17'; ctx.fillRect(0, 0, w, h);
    const filas = 8, alto = h / filas, ancho = 64;
    for (let f = 0; f < filas; f++) for (let x = (f % 2) * -32; x < w; x += ancho) {
      const r = 110 + rnd() * 40;
      ctx.fillStyle = `rgb(${r},${r * 0.45},${r * 0.32})`;
      ctx.fillRect(x + 2, f * alto + 2, ancho - 4, alto - 4);
    }
    ruido(ctx, w, h, 30);
  }, { repetir });
}

export function texturaMadera(repetir = [1, 1], tono = 'oscura') {
  return hacer(`madera-${tono}`, 256, 512, (ctx, w, h) => {
    const base = tono === 'oscura' ? [72, 46, 28] : [128, 88, 52];
    const tablas = 4, ancho = w / tablas;
    for (let i = 0; i < tablas; i++) {
      const v = 0.8 + rnd() * 0.35;
      ctx.fillStyle = `rgb(${base[0] * v},${base[1] * v},${base[2] * v})`;
      ctx.fillRect(i * ancho, 0, ancho, h);
      for (let l = 0; l < 40; l++) {
        ctx.strokeStyle = `rgba(20,10,4,${0.08 + rnd() * 0.15})`;
        ctx.lineWidth = 1 + rnd() * 2;
        const x = i * ancho + rnd() * ancho;
        ctx.beginPath(); ctx.moveTo(x, 0);
        ctx.bezierCurveTo(x + rnd() * 8 - 4, h * 0.3, x + rnd() * 8 - 4, h * 0.6, x + rnd() * 6 - 3, h);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(i * ancho, 0, 2, h);
      const corte = rnd() * h; ctx.fillRect(i * ancho, corte, ancho, 2);
    }
    ruido(ctx, w, h, 14);
  }, { repetir });
}

export function texturaMetal(tipo = 'cobre', repetir = [1, 1]) {
  const colores = { cobre: [184, 104, 58], laton: [181, 148, 74], hierro: [70, 70, 74], bronce: [140, 96, 52] };
  const [r, g, b] = colores[tipo] || colores.cobre;
  return hacer(`metal-${tipo}`, 256, 256, (ctx, w, h) => {
    ctx.fillStyle = `rgb(${r},${g},${b})`; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) {
      ctx.fillStyle = `rgba(${rnd() < 0.5 ? '255,220,180' : '30,15,5'},${rnd() * 0.08})`;
      ctx.fillRect(0, rnd() * h, w, 1 + rnd() * 2);
    }
    if (tipo === 'cobre' || tipo === 'bronce') {
      for (let i = 0; i < 30; i++) {
        ctx.fillStyle = `rgba(70,140,110,${rnd() * 0.25})`;
        ctx.beginPath(); ctx.arc(rnd() * w, rnd() * h, 2 + rnd() * 10, 0, Math.PI * 2); ctx.fill();
      }
    }
    ruido(ctx, w, h, 18);
  }, { repetir });
}

export function texturaPergamino() {
  return hacer('pergamino', 256, 256, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 20, w / 2, h / 2, w * 0.7);
    g.addColorStop(0, '#e9d9b0'); g.addColorStop(1, '#a98a57');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(60,40,20,0.55)';
    for (let y = 40; y < h - 30; y += 14) ctx.fillRect(30, y, w - 60 - rnd() * 60, 2);
    ruido(ctx, w, h, 16);
  });
}

export function texturaAlfombra() {
  return hacer('alfombra', 256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#4b1a1c'; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#b88a3e'; ctx.lineWidth = 6; ctx.strokeRect(14, 14, w - 28, h - 28);
    ctx.strokeStyle = '#1f3b3a'; ctx.lineWidth = 10; ctx.strokeRect(30, 30, w - 60, h - 60);
    ctx.fillStyle = '#b88a3e';
    ctx.beginPath(); ctx.moveTo(w / 2, 60); ctx.lineTo(w - 60, h / 2); ctx.lineTo(w / 2, h - 60); ctx.lineTo(60, h / 2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#4b1a1c'; ctx.beginPath(); ctx.arc(w / 2, h / 2, 36, 0, Math.PI * 2); ctx.fill();
    ruido(ctx, w, h, 22);
  });
}

export function texturaLomos() {
  return hacer('lomos', 512, 256, (ctx, w, h) => {
    ctx.fillStyle = '#1a120c'; ctx.fillRect(0, 0, w, h);
    const tonos = ['#5a1f1b', '#23402f', '#2b2f4f', '#6b4a22', '#3c2a1e', '#4d1f3a', '#6e5b3a'];
    for (const fila of [0, 1]) {
      let x = 4;
      while (x < w - 10) {
        const a = 10 + rnd() * 16, alto = h / 2 - 14 - rnd() * 22;
        ctx.fillStyle = tonos[Math.floor(rnd() * tonos.length)];
        ctx.fillRect(x, fila * h / 2 + (h / 2 - alto) - 4, a, alto);
        ctx.fillStyle = 'rgba(214,170,90,0.6)';
        ctx.fillRect(x + 2, fila * h / 2 + (h / 2 - alto) + 8, a - 4, 2);
        ctx.fillRect(x + 2, fila * h / 2 + h / 2 - 20, a - 4, 2);
        x += a + 1;
      }
    }
    ruido(ctx, w, h, 12);
  });
}

export function texturaManchaLuz() {
  return hacer('mancha', 64, 64, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.4, 'rgba(255,255,255,0.35)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  });
}

// Escala grabada del visor: marcas cada 0,1 m y números cada 0,5 m (0 abajo, 3 arriba).
export function texturaEscala() {
  return hacer('escala', 128, 512, (ctx, w, h) => {
    ctx.fillStyle = '#20150d'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#d8b46a'; ctx.font = 'bold 26px Georgia, serif'; ctx.textAlign = 'right';
    for (let i = 0; i <= 30; i++) {
      const y = h - 8 - (h - 16) * i / 30;
      const larga = i % 5 === 0;
      ctx.fillRect(larga ? 70 : 92, y - 1.5, larga ? 56 : 34, 3);
      if (larga) ctx.fillText((i / 10).toFixed(1).replace('.', ','), 64, y + 9);
    }
    ctx.fillStyle = '#b5302b'; ctx.fillRect(0, h - 8 - (h - 16) * 28 / 30 - 2, w, 4);
    ctx.fillStyle = '#d68a1e'; ctx.fillRect(0, h - 8 - (h - 16) * 24 / 30 - 2, w, 4);
  }, { color: true });
}

// Símbolos alquímicos dibujados con trazos (no dependen de fuentes del sistema).
export function dibujarSimbolo(ctx, simbolo, cx, cy, r, color = '#e8c77a', grosor = 6) {
  ctx.save(); ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = grosor; ctx.lineCap = 'round';
  const circ = (x, y, rr) => { ctx.beginPath(); ctx.arc(x, y, rr, 0, Math.PI * 2); ctx.stroke(); };
  const linea = (a, b, c, d) => { ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c, d); ctx.stroke(); };
  if (simbolo === 'sal') { circ(cx, cy, r); linea(cx - r, cy, cx + r, cy); }
  else if (simbolo === 'azufre') {
    ctx.beginPath(); ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r * 0.8, cy + r * 0.2); ctx.lineTo(cx - r * 0.8, cy + r * 0.2); ctx.closePath(); ctx.stroke();
    linea(cx, cy + r * 0.2, cx, cy + r * 1.1); linea(cx - r * 0.45, cy + r * 0.7, cx + r * 0.45, cy + r * 0.7);
  } else if (simbolo === 'mercurio') {
    circ(cx, cy - r * 0.1, r * 0.45);
    ctx.beginPath(); ctx.arc(cx, cy - r * 0.85, r * 0.4, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    linea(cx, cy + r * 0.35, cx, cy + r * 1.05); linea(cx - r * 0.35, cy + r * 0.72, cx + r * 0.35, cy + r * 0.72);
  } else if (simbolo === 'sol') { circ(cx, cy, r); ctx.beginPath(); ctx.arc(cx, cy, r * 0.15, 0, Math.PI * 2); ctx.fill(); }
  else if (simbolo === 'luna') { ctx.beginPath(); ctx.arc(cx, cy, r, 0.35 * Math.PI, 1.65 * Math.PI); ctx.arc(cx + r * 0.45, cy, r * 0.8, 1.6 * Math.PI, 0.4 * Math.PI, true); ctx.stroke(); }
  else if (simbolo === 'marte') { circ(cx - r * 0.2, cy + r * 0.2, r * 0.6); linea(cx + r * 0.2, cy - r * 0.2, cx + r * 0.9, cy - r * 0.9); linea(cx + r * 0.9, cy - r * 0.9, cx + r * 0.35, cy - r * 0.9); linea(cx + r * 0.9, cy - r * 0.9, cx + r * 0.9, cy - r * 0.35); }
  else if (simbolo === 'venus') { circ(cx, cy - r * 0.3, r * 0.55); linea(cx, cy + r * 0.25, cx, cy + r * 1.1); linea(cx - r * 0.4, cy + r * 0.7, cx + r * 0.4, cy + r * 0.7); }
  else if (simbolo === 'saturno') { linea(cx - r * 0.2, cy - r, cx - r * 0.2, cy + r * 0.3); linea(cx - r * 0.6, cy - r * 0.6, cx + r * 0.2, cy - r * 0.6); ctx.beginPath(); ctx.arc(cx + r * 0.2, cy + r * 0.3, r * 0.4, Math.PI, 0.3 * Math.PI, true); ctx.stroke(); }
  ctx.restore();
}

export function texturaSimbolo(simbolo, fondo = '#2c2118', color = '#e8c77a') {
  return hacer(`simbolo-${simbolo}-${fondo}-${color}`, 128, 128, (ctx, w, h) => {
    ctx.fillStyle = fondo; ctx.fillRect(0, 0, w, h);
    ruido(ctx, w, h, 14);
    dibujarSimbolo(ctx, simbolo, w / 2, h / 2, 34, color, 7);
  });
}

// Lienzo de la biblioteca: la Tria Prima con su orden en números romanos (pista de la bodega).
export function texturaLienzo() {
  return hacer('lienzo', 512, 320, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#2c3a3a'); g.addColorStop(1, '#151b1d');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(232,199,122,0.15)'; ctx.beginPath(); ctx.arc(w / 2, h * 0.9, 180, Math.PI, 0); ctx.fill();
    const orden = [['azufre', 'III'], ['mercurio', 'I'], ['sal', 'II']];
    orden.forEach(([s, n], i) => {
      const x = 100 + i * 156;
      dibujarSimbolo(ctx, s, x, 130, 42, '#e8c77a', 7);
      ctx.fillStyle = '#c9a25a'; ctx.font = 'italic bold 34px Georgia, serif'; ctx.textAlign = 'center'; ctx.fillText(n, x, 240);
    });
    ctx.fillStyle = '#c9a25a'; ctx.font = 'italic 22px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText('Tria Prima — E. A.', w / 2, 296);
    ruido(ctx, w, h, 20);
  });
}

export function texturaRotulo(texto, ancho = 512, alto = 96, fondo = '#2a1c12', color = '#e0bd76') {
  return hacer(`rotulo-${texto}`, ancho, alto, (ctx, w, h) => {
    ctx.fillStyle = fondo; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = color; ctx.lineWidth = 4; ctx.strokeRect(6, 6, w - 12, h - 12);
    ctx.fillStyle = color; ctx.font = `600 ${Math.floor(h * 0.42)}px "Palatino Linotype", Palatino, Georgia, serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(texto, w / 2, h / 2 + 2);
    ruido(ctx, w, h, 12);
  });
}
