// Estructura de la historia: actos y objetivos. Las banderas las ponen los objetos del mundo.
import { PAGINAS } from './textos.js';

export const ETAPAS = [
  {
    id: 'llegada', acto: 'Prólogo', titulo: 'La torre sellada', punto: 'vestibulo',
    objetivos: [
      { id: 'leer', texto: 'Lee la carta del atril', bandera: 'cartaLeida' },
      { id: 'llave', texto: 'Busca la llave del salón', bandera: 'tieneLlaveSalon', requiere: 'cartaLeida' },
      { id: 'puerta', texto: 'Abre la puerta del salón', bandera: 'puertaSalonAbierta', requiere: 'cartaLeida' }
    ]
  },
  {
    id: 'despertar', acto: 'Acto I', titulo: 'Despertar el alambique', punto: 'salon',
    objetivos: [
      { id: 'placa', texto: 'Examina el alambique', bandera: 'placaLeida' },
      { id: 'volante', texto: 'Encuentra el volante de la válvula en el taller', bandera: 'tieneVolante', requiere: 'placaLeida' },
      { id: 'pasador', texto: 'Encuentra un pasador y únelo al volante', bandera: 'volanteListo', requiere: 'tieneVolante' },
      { id: 'montar', texto: 'Monta el volante en la válvula de entrada', bandera: 'volanteMontado', requiere: 'placaLeida' },
      { id: 'carbon', texto: 'Lleva un saco de carbón al horno', bandera: 'carbonColocado', requiere: 'placaLeida' },
      { id: 'encender', texto: 'Enciende el horno', bandera: 'hornoEncendido', requiere: 'carbonColocado' }
    ]
  },
  {
    id: 'ensayo1', acto: 'Acto I', titulo: 'El Primer Destilado', punto: 'salon',
    objetivos: [
      { id: 'ensayo', texto: 'Tira de la palanca y sostén el nivel en 1,5 m (±0,15) durante 30 s seguidos', bandera: 'ensayo1' }
    ]
  },
  {
    id: 'biblioteca', acto: 'Acto II', titulo: 'La exigencia de la Corona', punto: 'salon',
    objetivos: [
      { id: 'frasco', texto: 'Recoge el frasco de esencia del condensador', bandera: 'frasco1Tomado' },
      { id: 'tubo', texto: 'Algo cayó en el tubo neumático. Léelo', bandera: 'decretoLeido' },
      { id: 'cerradura', texto: 'Coloca el frasco en la cerradura de la biblioteca', bandera: 'bibliotecaAbierta', requiere: 'frasco1Tomado' },
      { id: 'diario', texto: 'Lee el diario del maestro', bandera: 'diarioLeido', requiere: 'bibliotecaAbierta' },
      { id: 'runas', texto: 'Abre la bodega con la Tria Prima', bandera: 'bodegaAbierta', requiere: 'decretoLeido' }
    ]
  },
  {
    id: 'ensayo2', acto: 'Acto II', titulo: 'La Demanda del Caldero Real', punto: 'bodega',
    objetivos: [
      { id: 'sifon', texto: 'Abre la válvula del sifón en la bodega', bandera: 'sifonAbierto' },
      { id: 'ensayo', texto: 'Sostén 1,0 m (±0,05) el 80 % del tiempo sin tocar la runa roja', bandera: 'ensayo2', requiere: 'sifonAbierto' }
    ]
  },
  {
    id: 'fuga', acto: 'Acto III', titulo: 'Vapor en el salón', punto: 'salon',
    objetivos: [
      { id: 'destino', texto: 'Decide el destino de la segunda esencia: tubo neumático o cofre del gremio (biblioteca)', bandera: 'esencia2Entregada' },
      { id: 'valvulas', texto: 'Cierra las válvulas de alivio, de la más cargada a la menos', bandera: 'fugaReparada' },
      { id: 'nota', texto: 'Lee la nota de la válvula', bandera: 'notaValvulaLeida', requiere: 'fugaReparada' }
    ]
  },
  {
    id: 'camara', acto: 'Acto III', titulo: 'Tras los metales', punto: 'biblioteca',
    objetivos: [
      { id: 'libros', texto: 'Tira de los libros de la estantería del este en el orden correcto', bandera: 'camaraAbierta' },
      { id: 'carta', texto: 'Lee la última carta del maestro', bandera: 'cartaFinalLeida', requiere: 'camaraAbierta' },
      { id: 'radios', texto: 'Busca los radios del volante en la bodega', bandera: 'tieneRadios', requiere: 'cartaFinalLeida' },
      { id: 'volante2', texto: 'Arma el volante de salida y móntalo en el segundo vaso', bandera: 'volante2Montado', requiere: 'cartaFinalLeida' }
    ]
  },
  {
    id: 'ensayo3', acto: 'Acto III', titulo: 'El Elixir Doble en Cascada', punto: 'salon',
    objetivos: [
      { id: 'ensayo', texto: 'Sostén el segundo vaso en 1,2 m (baja a 0,8 m a los 75 s) el 70 % del tiempo', bandera: 'ensayo3' }
    ]
  },
  {
    id: 'decision', acto: 'Desenlace', titulo: 'Quién bebe', punto: 'salon',
    objetivos: [
      { id: 'elixir', texto: 'Toma el elixir del condensador', bandera: 'elixirTomado' },
      { id: 'decidir', texto: 'Llévalo al tubo del Caldero Real (bodega) o al pozo del gremio (cámara secreta)', bandera: 'final' }
    ]
  }
];

export const SECUNDARIAS = [
  {
    id: 'codice', titulo: 'El Arte del Nivel', descripcion: 'Reúne las seis páginas del Códice escondidas en la torre.',
    progreso: (b) => [PAGINAS.filter((p) => b.tiene(`pagina_${p.id}`)).length, PAGINAS.length]
  },
  {
    id: 'reloj', titulo: 'El reloj que avisa', descripcion: 'Devuelve el péndulo al reloj de pie del salón.',
    progreso: (b) => [b.tiene('penduloColgado') ? 1 : 0, 1]
  }
];

// Puntos de control: dónde reaparece el jugador al cargar (x, z, orientación).
export const PUNTOS = {
  vestibulo: { pos: [0, 0, 15.5], yaw: 0 },
  salon: { pos: [0, 0, 6.5], yaw: 0 },
  bodega: { pos: [0, 0, -6.5], yaw: 0 },
  biblioteca: { pos: [11, 0, 4], yaw: -Math.PI / 2 }
};
