// Catálogo de objetos de inventario y recetas de combinación.
export const OBJETOS = {
  llaveSalon: { nombre: 'Llave de hierro', descripcion: 'Pesada y fría. En la cabeza tiene grabado un alambique.', icono: 'llave' },
  volante: { nombre: 'Volante de alimentación', descripcion: 'Volante de bronce de la válvula de entrada. Gira en vacío: le falta el pasador.', icono: 'volante' },
  pasador: { nombre: 'Pasador de latón', descripcion: 'Una clavija cónica. Encaja en el cubo de un volante.', icono: 'pasador' },
  volanteMontable: { nombre: 'Volante con pasador', descripcion: 'Listo para montarlo en el eje de la válvula de entrada.', icono: 'volante' },
  pedernal: { nombre: 'Pedernal y eslabón', descripcion: 'Para encender el carbón del horno.', icono: 'pedernal' },
  pendulo: { nombre: 'Péndulo de latón', descripcion: 'El péndulo del reloj del salón. Alguien lo descolgó a propósito.', icono: 'pendulo' },
  radios: { nombre: 'Radios de bronce', descripcion: 'Cinco radios unidos a un cubo central. Sin aro no sirven.', icono: 'radios' },
  aro: { nombre: 'Aro de bronce', descripcion: 'El aro del segundo volante, pulido por años de manos.', icono: 'aro' },
  volanteSalida: { nombre: 'Volante de salida', descripcion: 'El volante de la válvula de salida del segundo vaso (v₂).', icono: 'volante' }
};

export const RECETAS = [
  { a: 'volante', b: 'pasador', resultado: 'volanteMontable', mensaje: 'Encajas el pasador en el cubo. El volante ya no gira en vacío.' },
  { a: 'aro', b: 'radios', resultado: 'volanteSalida', mensaje: 'Los radios encajan en el aro con un clic. Tienes el volante de salida.' }
];
