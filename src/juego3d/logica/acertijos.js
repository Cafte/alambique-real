// Acertijos ambientales puros (sin gráficos): el mundo 3D solo los dibuja y les pasa acciones.

export const SIMBOLOS = ['sal', 'azufre', 'mercurio', 'sol'];
export const NOMBRE_SIMBOLO = { sal: 'Sal', azufre: 'Azufre', mercurio: 'Mercurio', sol: 'Sol' };

// Tres diales que giran por los símbolos; la combinación sale del lienzo de la biblioteca.
export class CerraduraRunas {
  constructor(combinacion = ['mercurio', 'sal', 'azufre'], inicial = ['sol', 'sol', 'sol']) {
    this.combinacion = combinacion;
    this.diales = inicial.map((s) => SIMBOLOS.indexOf(s));
    this.abierta = false;
  }
  simbolo(i) { return SIMBOLOS[this.diales[i]]; }
  girar(i) {
    if (this.abierta) return true;
    this.diales[i] = (this.diales[i] + 1) % SIMBOLOS.length;
    this.abierta = this.combinacion.every((s, k) => this.simbolo(k) === s);
    return this.abierta;
  }
}

// Libros que se tiran en orden; un error devuelve todos a su sitio.
export class SecuenciaLibros {
  constructor(correcta = ['sol', 'luna', 'marte']) { this.correcta = correcta; this.progreso = 0; this.abierta = false; }
  tirar(id) {
    if (this.abierta) return 'abierta';
    if (this.correcta[this.progreso] === id) {
      this.progreso++;
      if (this.progreso === this.correcta.length) { this.abierta = true; return 'abierta'; }
      return 'bien';
    }
    this.progreso = 0;
    return 'error';
  }
}

// Válvulas de alivio: hay que cerrarlas de mayor a menor presión (la más cargada primero,
// o el vapor se redistribuye y revienta la junta). Un error las reabre todas.
export class ValvulasAlivio {
  constructor(presiones = [2.1, 3.4, 1.2]) {
    this.presiones = [...presiones];
    this.orden = presiones.map((p, i) => [p, i]).sort((a, b) => b[0] - a[0]).map(([, i]) => i);
    this.cerradas = presiones.map(() => false);
    this.progreso = 0;
    this.resuelto = false;
  }
  cerrar(i) {
    if (this.resuelto) return 'resuelto';
    if (this.cerradas[i]) return 'ya';
    if (this.orden[this.progreso] === i) {
      this.cerradas[i] = true; this.progreso++;
      if (this.progreso === this.orden.length) { this.resuelto = true; return 'resuelto'; }
      return 'bien';
    }
    this.cerradas = this.cerradas.map(() => false); this.progreso = 0;
    return 'error';
  }
  // Presión que marca cada manómetro: cae a cero al cerrar su válvula.
  lectura(i) { return this.cerradas[i] ? 0 : this.presiones[i]; }
}
