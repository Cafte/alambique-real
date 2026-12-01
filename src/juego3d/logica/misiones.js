// Motor de misiones dirigido por banderas. Cada etapa tiene objetivos ligados a banderas;
// la etapa termina cuando se cumplen todos los obligatorios. Las secundarias calculan su
// progreso a partir de las mismas banderas, así el guardado solo necesita las banderas.

export class Banderas {
  constructor(inicial = {}) { this.valores = { ...inicial }; this.alCambiar = null; }
  get(id) { return this.valores[id]; }
  tiene(id) { return Boolean(this.valores[id]); }
  poner(id, valor = true) {
    if (this.valores[id] === valor) return false;
    this.valores[id] = valor;
    this.alCambiar?.(id, valor);
    return true;
  }
  serializar() { return { ...this.valores }; }
}

export class Misiones {
  constructor(etapas, secundarias, banderas) {
    this.etapas = etapas;
    this.secundarias = secundarias;
    this.banderas = banderas;
    this.indice = 0;
    this.alAvanzar = null;
  }

  get actual() { return this.etapas[this.indice] || null; }
  get terminado() { return this.indice >= this.etapas.length; }

  objetivoCumplido(o) { return this.banderas.tiene(o.bandera); }

  // Objetivos visibles: los cumplidos, y los pendientes cuyo requisito (si tiene) ya se cumplió.
  objetivos() {
    const e = this.actual;
    if (!e) return [];
    return e.objetivos
      .filter((o) => !o.requiere || this.banderas.tiene(o.requiere))
      .map((o) => ({ ...o, hecho: this.objetivoCumplido(o) }));
  }

  // Primer objetivo pendiente visible: lo que se muestra en el HUD.
  siguiente() { return this.objetivos().find((o) => !o.hecho && !o.opcional) || null; }

  actualizar() {
    let avanzo = false;
    while (this.actual && this.actual.objetivos.filter((o) => !o.opcional).every((o) => this.objetivoCumplido(o))) {
      const terminada = this.actual;
      this.indice++;
      avanzo = true;
      this.alAvanzar?.(terminada, this.actual);
    }
    return avanzo;
  }

  progresoSecundarias() {
    return this.secundarias.map((s) => {
      const [hecho, total] = s.progreso(this.banderas);
      return { id: s.id, titulo: s.titulo, descripcion: s.descripcion, hecho, total, completa: hecho >= total };
    });
  }

  // Al cargar: reconstruye el índice desde las banderas sin disparar eventos.
  sincronizar() {
    this.indice = 0;
    while (this.actual && this.actual.objetivos.filter((o) => !o.opcional).every((o) => this.objetivoCumplido(o))) this.indice++;
  }
}
