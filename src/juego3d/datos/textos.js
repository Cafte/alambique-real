// Todo el texto narrativo del juego 3D. Se mantiene aquí para no mezclar historia con sistemas.
// El jugador es "Aprendiz" (sin género gramatical marcado): las cartas se le dirigen en segunda persona.

export const INTRO = [
  'Valdeseda, invierno. La fiebre gris baja del puerto y solo la esencia de alba la detiene.',
  'Hace tres semanas, el Maestro Elías Arbós, Destilador Real, desapareció. La Corona selló su torre.',
  'Anoche llegó una carta suya, sin remitente. Decía tu nombre y una sola orden: «Ven a la torre».'
];

export const NOTAS = {
  cartaMaestro: {
    titulo: 'Carta del Maestro Arbós',
    texto: [
      'Aprendiz:',
      'Si lees esto en mi vestíbulo, yo ya no estoy. No me busques todavía.',
      'El alambique duerme. Le quité el volante para que nadie lo forzara. Despiértalo tú: carbón en el horno, la válvula en su eje y paciencia en la mano.',
      'La llave del salón está en el cajón de este atril. La viga cayó con la tormenta: agáchate, el cobre no espera a los orgullosos.',
      'Aprende la ley del nivel antes que la ley del Rey.',
      '— E. A.'
    ]
  },
  notaTaller: {
    titulo: 'Nota clavada en el banco',
    texto: [
      'El volante de alimentación está en el tornillo de banco. Le saqué el pasador: sin él gira en vacío.',
      'Los pasadores de latón los guardo en el cajón de la izquierda. El pedernal, en la caja de herramientas.',
      'Une las piezas antes de montarlas. Un volante bien montado se siente: cada vuelta, un poco más de esencia.'
    ]
  },
  placaAlambique: {
    titulo: 'Placa de cobre del alambique',
    texto: [
      'ALAMBIQUE REAL — Cucúrbita de 1 m² de sección.',
      'Visor graduado de 0 a 3 m. Runa ámbar (H): 2,4 m. Runa roja (HH): 2,8 m. A 3 m la cucúrbita revienta.',
      'La válvula de entrada no obedece al instante: su vástago avanza como mucho un cuarto de vuelta por segundo.'
    ]
  },
  decretoReal: {
    titulo: 'Decreto sellado de la Corona',
    texto: [
      'Por orden de Su Majestad, al ocupante de la Torre Ámbar:',
      'Habiéndose observado humo en la chimenea, se exige la entrega inmediata de esencia al Caldero Real.',
      'El sifón de la bodega se abrirá y la torre sostendrá el nivel de la cucúrbita en un metro justo mientras dure la extracción.',
      'Que la columna no toque la runa roja: la esencia forzada envenena. Cualquier fallo será castigado.',
      '— Cancillería de Valdeseda'
    ]
  },
  diarioBiblioteca: {
    titulo: 'Diario del Maestro (biblioteca)',
    texto: [
      'Día 12. El Canciller quiere el doble de esencia. Le expliqué que el alambique tiene su propio equilibrio: si lo fuerzas, la columna sube hasta la runa roja y la esencia se vuelve veneno.',
      'Día 14. Han ordenado instalar un sifón en la bodega. He cerrado la puerta de abajo con la Tria Prima, en el mismo orden en que la pinté en el lienzo.',
      'Día 19. Escondí el aro del segundo volante. Quien lo encuentre sabrá leer los metales.'
    ]
  },
  notaValvula: {
    titulo: 'Nota enrollada en la válvula',
    texto: [
      'Si encontraste esto, la tubería ya reventó una vez. Bien hecho por cerrarla.',
      'Mi último taller está tras los metales del estante. Tira de ellos como sale la luz:',
      'primero lo que brilla de día, luego lo que brilla de noche, al final lo que sangra en la guerra.'
    ]
  },
  cartaFinal: {
    titulo: 'Última carta del Maestro',
    texto: [
      'Llegaste. Sabía que lo harías.',
      'La Corona no quiere esencia: quiere el monopolio de la cura. Por eso me fui con el aro del segundo volante. Sin cascada no hay elixir doble, y sin elixir la fiebre no se cura del todo.',
      'Termina el elixir. Después decide: el tubo de latón lo lleva al Caldero Real; el pozo del gremio lo baja por el viejo acueducto al hospicio del puerto.',
      'No hay decisión limpia. La Corona te perseguirá o te premiará. Elige pensando en quién bebe.',
      '— Elías'
    ]
  },
  placaPendulo: {
    titulo: 'Reloj de pie del salón',
    texto: [
      'Al reloj le falta el péndulo.',
      'Una inscripción en la caja: «Doy la hora cinco segundos antes de que el cobre cambie de humor».'
    ]
  },
  puertaPrincipal: {
    titulo: 'Puerta principal',
    texto: ['Atrancada por fuera. La tormenta golpea la madera. Solo queda avanzar.']
  }
};

// Páginas del Códice: el contenido educativo (modelo real del proyecto, sin simplificaciones falsas).
export const PAGINAS = [
  { id: 'p1', titulo: 'I. Lo que entra y lo que sale', texto: 'A·dh/dt = entrada − salida. El nivel solo sube cuando entra más de lo que sale. Con A = 1 m², cada m³/s de diferencia mueve la columna un metro por segundo.' },
  { id: 'p2', titulo: 'II. La ley de Torricelli', texto: 'La salida por el fondo vale 0,2·√h. Una columna más alta empuja con más fuerza, así que el alambique busca solo su equilibrio: no hace falta perseguirlo.' },
  { id: 'p3', titulo: 'III. El punto de equilibrio', texto: 'Con la válvula de entrada en v, entra 0,4·v. El nivel se asienta donde 0,4·v = 0,2·√h, es decir h = 4·v². Para 1,5 m, v ≈ 0,61; para 1 m, v = 0,5.' },
  { id: 'p4', titulo: 'IV. La paciencia del bronce', texto: 'Tu mano gira el volante al instante, pero el vástago solo avanza 0,25 de apertura por segundo. Gira antes de que el nivel te lo pida.' },
  { id: 'p5', titulo: 'V. La constante de tiempo', texto: 'Cerca de h₀ el alambique responde con τ = 2·A·√h₀ / c. A 1,5 m, τ ≈ 12 s; a 1 m, τ = 10 s. Cuanto más alta la columna, más lenta la respuesta.' },
  { id: 'p6', titulo: 'VI. Dos vasos en cascada', texto: 'El segundo vaso solo recibe lo que suelta el primero: los cambios de v₁ llegan tarde. La válvula de salida v₂ actúa directo sobre el segundo vaso: déjala cerca de 0,7 para tener margen en ambos sentidos y corrige rápido con ella.' }
];

export const MEJORAS = [
  { paginas: 2, id: 'escala', titulo: 'Escala graduada', texto: 'El panel del ensayo muestra la apertura real de las válvulas (v₁, v₂).' },
  { paginas: 4, id: 'anillo', titulo: 'Anillo de equilibrio', texto: 'Un anillo fantasma marca dónde se asentará el nivel con la válvula actual (h = 4·v²).' },
  { paginas: 6, id: 'codice', titulo: 'Códice completo', texto: 'Has reunido el Arte del Nivel. El epílogo cambiará.' }
];

export const MENSAJES = {
  agacharse: 'La viga bloquea el paso. Agáchate para pasar por debajo.',
  saltar: 'Las cajas forman una escalera. Salta para subir.',
  puertaCerrada: 'Cerrada con llave.',
  puertaSalonAbierta: 'La cerradura cede con un chasquido.',
  bibliotecaSellada: 'Una cerradura de vidrio con un hueco del tamaño de un frasco. Brilla débilmente ámbar.',
  bodegaRunas: 'Tres diales de piedra con símbolos alquímicos.',
  sinCarbon: 'El horno está vacío. Hace falta carbón.',
  sinPedernal: 'Necesitas algo para encender el carbón.',
  hornoEncendido: 'El carbón prende. El cobre empieza a crujir con el calor.',
  sinVolante: 'Al eje de la válvula de entrada le falta el volante.',
  volanteSinPasador: 'El volante gira en vacío. Le falta el pasador.',
  alambiqueNoListo: 'El alambique aún no puede trabajar.',
  ensayoSuperado: 'La esencia gotea en el frasco. El alambique respira.',
  desborde: '¡La cucúrbita se desborda! El vapor llena la sala.',
  fuga: 'Un estallido. Una tubería de alivio revienta y escupe vapor.',
  valvulaMal: 'La presión retrocede con un silbido. El orden no era ese.',
  valvulasBien: 'El vapor se apaga. Algo está enrollado en la última válvula.',
  librosMal: 'El estante devuelve los libros a su sitio con un golpe seco.',
  librosBien: 'Un mecanismo gruñe. La estantería se desliza.',
  runasBien: 'Las runas se alinean. La puerta de la bodega se abre.',
  pendulo: 'El reloj vuelve a latir. Durante los ensayos dará un aviso antes de cada cambio.',
  sinRadios: 'El aro de bronce está vacío. Le faltan los radios.',
  tuboEnviado: 'La cápsula sale disparada hacia el palacio.',
  cofreGremio: 'Guardas la esencia en el cofre del gremio. Alguien del puerto vendrá por ella.'
};

export const FINALES = {
  corona: {
    titulo: 'El Destilador del Rey',
    texto: [
      'El elixir baja por el tubo de latón hasta el Caldero Real. Al amanecer, los guardias abren la torre y te ofrecen el sello de Destilador.',
      'La fiebre retrocede en los barrios altos. En el puerto, la esencia se vende a precio de oro.',
      'Aprendiste la ley del nivel. Ahora sirves a la ley del Rey.'
    ]
  },
  gremio: {
    titulo: 'La Ley del Nivel',
    texto: [
      'El elixir baja por el viejo acueducto hasta el hospicio del puerto. Esa noche, por primera vez en semanas, nadie muere de fiebre.',
      'Al amanecer, los guardias encuentran la torre vacía y el alambique todavía tibio.',
      'Te llevas el Códice. El nivel, como el conocimiento, solo se sostiene si entra tanto como sale.'
    ]
  },
  matizCorona: 'La Corona recuerda que enviaste la segunda esencia sin rechistar.',
  matizGremio: 'En el puerto ya hablan de la esencia que llegó en un cofre del gremio.',
  epilogo: 'Epílogo — Días después, una carta sin sello: «Leíste las seis páginas. Te espero en el valle, donde el agua no tiene dueño. — E.»'
};
