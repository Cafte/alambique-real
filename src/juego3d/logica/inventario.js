// Inventario: lista ordenada de identificadores con combinación por recetas.
export class Inventario {
  constructor(catalogo, recetas = []) {
    this.catalogo = catalogo;
    this.recetas = recetas;
    this.objetos = [];
    this.alCambiar = null;
  }

  tiene(id) { return this.objetos.includes(id); }

  agregar(id) {
    if (!this.catalogo[id]) throw new Error(`Objeto desconocido: ${id}`);
    if (this.tiene(id)) return false;
    this.objetos.push(id);
    this.alCambiar?.(this.objetos);
    return true;
  }

  quitar(id) {
    const i = this.objetos.indexOf(id);
    if (i < 0) return false;
    this.objetos.splice(i, 1);
    this.alCambiar?.(this.objetos);
    return true;
  }

  receta(a, b) {
    return this.recetas.find((r) => (r.a === a && r.b === b) || (r.a === b && r.b === a)) || null;
  }

  // Devuelve { ok, resultado, mensaje } sin lanzar errores por combinaciones inválidas.
  combinar(a, b) {
    if (a === b || !this.tiene(a) || !this.tiene(b)) return { ok: false, mensaje: 'Elige dos objetos distintos.' };
    const r = this.receta(a, b);
    if (!r) return { ok: false, mensaje: 'Esas piezas no encajan entre sí.' };
    this.objetos = this.objetos.filter((id) => id !== a && id !== b);
    this.objetos.push(r.resultado);
    this.alCambiar?.(this.objetos);
    return { ok: true, resultado: r.resultado, mensaje: r.mensaje };
  }

  serializar() { return [...this.objetos]; }
  restaurar(lista = []) { this.objetos = lista.filter((id) => this.catalogo[id]); this.alCambiar?.(this.objetos); }
}
