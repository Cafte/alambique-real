# PROGRESS — Alambique Real en primera persona

Seguimiento de la transformación del simulador 2D (Phaser) en un juego 3D en primera persona.
Sirve para retomar el trabajo si se interrumpe la sesión.

## Estado general (30-11-2026)

| Fase | Estado | Notas |
|---|---|---|
| 1. Auditoría y diagnóstico | Hecha | Ver «Diagnóstico» |
| 2. Diseño: lore, narrativa, mecánicas | Hecha | `src/juego3d/datos/` |
| 3. Controlador en primera persona | Hecha | `src/juego3d/jugador/jugador.js`, `logica/colisiones.js` |
| 4. Entorno 3D | Hecha | `mundo/escenario.js`, `mundo/alambique.js` |
| 5. Interacción física e inventario | Hecha | `sistemas/interaccion.js`, `logica/inventario.js` |
| 6. Mecánicas del alambique | Hecha | `logica/ensayo.js` usa `src/modelo/` sin cambios |
| 7. Misiones, acertijos y progresión | Hecha | `logica/misiones.js`, `logica/acertijos.js`, `mundo/historia.js` |
| 8. Interfaz, arte y sonido | Hecha | `ui/`, `motor/audio.js`, `motor/texturas.js` |
| 9. Integración, guardado y optimización | Hecha | `juego.js`, `logica/guardado.js` |
| 10. Pruebas y documentación | Hecha | `test/juego3d.test.js` + recorrido en navegador |

Respaldo íntegro del proyecto anterior: `C:\simjam-alambique-real-main\respaldo_2d_2026-11-30\` (copia hecha antes de cualquier cambio; la carpeta no es un repositorio git).

## Diagnóstico (fase 1)

- **Propósito original:** simulador educativo «Operador de tanques» (SimJam, Universidad de Pamplona): controlar el nivel de uno o dos tanques (alambiques) no lineales, A·dh/dt = 0,4·v − 0,2·√h − q_d, con RK4 a 1/120 s, alarmas H/HH, perturbaciones (sifón escalón, cucharón senoidal) y tres niveles con criterios de aprobación.
- **Tecnología:** Phaser 3.87 por CDN, Vite 8, MediaPipe para gestos con la cámara, 65 pruebas con `node --test`.
- **Reutilizable sin cambios:** todo `src/modelo/` (integrador, sistema, tanques, actuador, niveles, criterios). Es la física del juego nuevo. También la música y los efectos de `public/assets/audio/`.
- **Limitaciones que impedían la experiencia pedida:** juego 2D de pantalla fija (HMI con barras y botones), sin exploración, narrativa ni progresión más allá de tres niveles; Phaser no es un motor 3D. Por eso el juego 3D se construyó aparte en `src/juego3d/` y la versión 2D se conserva intacta y jugable en `clasico.html`.

## Decisiones técnicas

- **Three.js 0.187 (npm, empaquetado por Vite)** en vez de un motor completo (Babylon, PlayCanvas): el proyecto ya era web + Vite, Three es ligero, sin editor, y permite construir la torre por código. Se descartó Phaser 3D/plugins por inmaduros. Es la única dependencia nueva.
- **Colisiones propias por cajas (AABB)** con subpasos, subida de escalones y techo al agacharse (`logica/colisiones.js`), sin motor de física: el mundo es arquitectónico y así se puede probar en Node.
- **Lógica separada de Three.js** (`logica/`, `datos/`): colisiones, inventario, misiones, acertijos, ensayo y guardado se prueban con `node --test`.
- **El modelo no se toca** (regla de `CLAUDE.md`): `logica/ensayo.js` reproduce el bucle de `src/juego/Simulacion.js` (actuador 0,25/s, perturbación por subpaso, alarmas con histéresis 2,4/2,3 y 2,8/2,7, desborde a 3 m, criterios de `evaluarNivel`).
- **Estado del mundo derivado de banderas:** cada objeto interactivo se sincroniza desde las banderas; el guardado solo almacena banderas, inventario, punto de control, notas leídas, mejores marcas, intentos y tiempo.
- **Texturas procedurales en canvas** (piedra, ladrillo, madera, cobre, latón, pergamino, lomos de libros, escala del visor, símbolos alquímicos dibujados con trazos): no hay que descargar imágenes y la estética es coherente.
- **Audio:** se reutilizan las 5 músicas y 16 efectos del proyecto; lluvia, viento, fuego, burbujeo, vapor, sifón, pasos según superficie, campana, trinquete y truenos se sintetizan con Web Audio.
- **Entrada:** bloqueo de puntero; si el navegador lo rechaza (iframes, navegadores embebidos) se pasa a «modo arrastre». Táctil (palanca virtual + botones) y mando (sticks, A/B/X/Y, Start).
- **Dos páginas en Vite:** `index.html` (3D) y `clasico.html` (2D, Phaser por CDN). `base: './'` se mantiene.

## Diseño (fase 2)

- **Historia:** Valdeseda, invierno. La fiebre gris avanza; solo la esencia de alba la cura. El Maestro Elías Arbós, Destilador Real, desapareció y la Corona selló la Torre Ámbar. El Aprendiz (el jugador) recibe una carta suya. Descubre que el Maestro saboteó el alambique y huyó porque la Corona quería forzarlo (la esencia que toca la runa roja envenena) y monopolizar la cura.
- **Actos:** Prólogo (entrar), Acto I (despertar el alambique + Ensayo I), Acto II (decreto real, cerradura de esencia, Tria Prima, sifón + Ensayo II), Acto III (fuga de vapor, estantería de los metales, cámara secreta, volante de salida + Ensayo III), Desenlace (decidir quién recibe el elixir).
- **Decisiones con consecuencias:** destino de la segunda esencia (tubo neumático a la Corona o cofre del gremio) y del elixir final (Caldero Real o pozo del gremio). Dos finales, con un matiz según la segunda esencia y un epílogo secreto si se reúnen las 6 páginas.
- **Secundarias con utilidad:** páginas del Códice (contenido educativo exacto del modelo; mejoras a 2, 4 y 6 páginas: lectura de válvulas, anillo de equilibrio h = 4·v², epílogo) y el péndulo del reloj (avisa 5 s antes de que se abra o cierre el sifón y del cambio de referencia).
- **Acertijos:** combinación de inventario (volante + pasador; aro + radios), transporte físico (saco de carbón, frascos, elixir), diales con la Tria Prima (pista en el lienzo y el diario), válvulas de alivio por orden de presión (manómetros), libros de los metales (pista en la nota de la válvula), agacharse bajo la viga y la estantería caída, saltar por las cajas (páginas).

## Problemas encontrados y soluciones

- La misma pulsación de E que soltaba un volante lo volvía a agarrar en el mismo cuadro → se marca la pulsación como consumida.
- Cerrar notas/inventario/diario con su tecla las reabría → `cerrarCapa()` consume las pulsaciones del cuadro.
- El guardado no restauraba notas, mejores marcas ni intentos → `crearAlmacen().cargar()` los devuelve.
- Promesas de `requestPointerLock` rechazadas sin capturar en navegadores embebidos → modo arrastre de respaldo.
- Escena demasiado oscura → farol del jugador, hemisférica y velas más intensas; exposición 1,35.
- Banco del taller macizo ocultaba la página II → tablero con patas y colisión aparte.
- La estantería caída de la bodega no dejaba pasar agachado → se subió a 1,1 m.
- Panel del ensayo tapado por el objetivo y los avisos en pantallas estrechas → se ocultan/desplazan durante el ensayo; en táctil el HUD baja bajo los botones.
- El Ensayo III es exigente (igual que el nivel 3 original): con control PI razonable se logra 74–80 % (mínimo 70 %). Se añadió la pista «deja v₂ cerca de 0,7» en la página VI y en el mensaje de inicio.

- (01-12-2026) Interactivos que no se podían apuntar: el cajón del atril (llave), la caja de herramientas (pedernal) y la caja de la bodega (radios) quedaban tapados por cuerpos macizos; ahora todo el mueble abre y toma el objeto. El rayo de interacción chocaba con objetos ocultos (el elixir invisible en el caño tapaba la segunda esencia); ahora los ignora. Auditoría automática: para cada interactivo y cada etapa de la historia se comprueba que se pueda apuntar desde algún sitio libre.
- (01-12-2026) Notas abiertas sin estado de capa (puerta principal, placa del péndulo, páginas del Códice): E volvía a interactuar y Esc abría la pausa. Todas pasan por `J.leer()`, que suelta el ratón. Ctrl ya no agacha (Ctrl+W cerraba la pestaña).
- (01-12-2026) Rendimiento (Intel HD 620): grupo fijo de luces puntuales (`motor/luces.js`, 4/6/9 según calidad, antes ~24 por píxel), sombras recalculadas solo cuando algo se mueve, arquitectura y decoración fusionadas por sala y material (llamadas de dibujo ~730 → ~355 en el vestíbulo y ~655 → ~265 en el salón), materiales de muros compartidos y resolución dinámica (baja hasta 60 % si el juego cae de 45 FPS). PCFSoftShadowMap (retirado en Three) → PCFShadowMap; THREE.Clock → THREE.Timer.

- (01-12-2026) Recorrido completo con interacciones reales (apuntar + E, cargar objetos, inventario, ensayos con un control tipo jugador): prólogo, actos I–III, los tres ensayos (Ensayo III superado con 89,6 % anticipando el cambio de receta y dejando v₂ cerca de 0,7), las 6 páginas, el péndulo, los dos finales con matiz y epílogo, y caminando entre todas las salas. Errores corregidos: el volante de bronce del taller quedaba hundido en su soporte (solo se podía tomar apuntando al aro); el final borraba la partida (ahora queda el punto de control previo a la decisión, para ver el otro final); textos «del Sol» y coma decimal en el resultado de los ensayos.
- (01-12-2026) Interfaz: el panel del ensayo pasa a la esquina superior izquierda (tapaba el tubo graduado al manipular el volante) y el del volante a la esquina inferior derecha (pisaba los mensajes).
- (01-12-2026) Farol de mano (F, cruceta arriba en el mando, botón «Farol» en táctil): farol de latón con vela en la mano izquierda; alzado alumbra 13 (alcance 16 m) con parpadeo de llama, bajado vuelve al farol tenue de antes.

- (01-12-2026) Pruebas de lo que faltaba: saltos reales por las cajas hasta las páginas del armario y de la galería (y bajar sin quedar atrapado), agacharse bajo la estantería caída de la bodega; mando simulado (`navigator.getGamepads`) y vista móvil táctil. Error grave: con mando no se podía usar ningún menú (ni empezar partida). Ahora la cruceta mueve el foco, A pulsa, B vuelve (como Esc), Y/Select cierran inventario y diario, y A/B cierran las notas; los deslizadores y listas de ajustes se cambian con izquierda/derecha. En táctil: la ayuda de la mira dice «Usar», el farol se acerca al centro en pantallas verticales y los mensajes hablan de botones, no de teclas.
- (01-12-2026) Guía del inventario: al guardar el primer objeto se explica cómo abrirlo (teclado, mando o táctil) y para qué sirve; recordatorio fijo de teclas abajo a la izquierda (Inventario, Diario, Farol, Pausa) que se actualiza si se reasignan.

- (01-12-2026) En un teléfono real no giraba la cámara ni andaba la palanca (los botones sí): la regla CSS «.tactil-activo #hud» nunca se aplicaba porque la clase está en el propio #hud, así que el HUD seguía con `pointer-events: none` y los toques iban al lienzo. Ahora `#hud.tactil-activo` recibe los toques (con `touch-action: none`). La prueba anterior enviaba los toques directamente al HUD y no lo detectó; la nueva usa `elementFromPoint`, como un dedo real.

## Verificación realizada

- `npm test`: **77/77** (65 originales + 12 nuevas en `test/juego3d.test.js`: colisiones, escalones, viga, inventario, acertijos, misiones, historia completa por banderas, ensayos I y II con el modelo, desborde, guardado).
- `npm run build`: sin errores; la build de producción (`vite preview`) carga el juego 3D, los 16 efectos de audio y la versión clásica.
- **En el navegador integrado (Chromium del entorno):**
  - Menú principal → intro → vestíbulo con clics reales; mirar arrastrando; leer la carta apuntando y haciendo clic.
  - Movimiento con teclas: la viga detiene al jugador de pie y deja pasar agachado; la puerta cerrada bloquea; correr; el alambique tiene colisión; saltar por la escalera de cajas hasta 1,4 m.
  - Recorrido completo de la historia con un guion que usa los mismos interactivos del juego: los tres ensayos superados con el modelo, los tres acertijos (con un error de orden en válvulas y libros que reinicia como debe), guardar y cargar en el desenlace y pantalla final.
  - Volante con teclado real: E agarra, D gira el mando, el vástago (actuador) llega con retraso, E suelta.
  - Inventario (combinar con clic real), diario, pausa, ajustes (reasignar tecla, restaurar, persistencia), vista móvil con controles táctiles, avisos del péndulo durante el Ensayo II, anillo de equilibrio.
- **No verificado:** juego con ratón capturado (el navegador del entorno no permite bloqueo de puntero; se probó el modo arrastre), mando físico, pantalla táctil real, rendimiento en equipos modestos (en este entorno: ~470 llamadas de dibujo y ~45 000 triángulos por cuadro en el salón; la calidad «Baja» reduce resolución y sombras).

## Ensayo con pureza, racha e imprevistos

- `src/juego3d/logica/pureza.js` (probado en `test/pureza.test.js`): puntos por cercanía al objetivo, racha ×1–×5, imprevistos (vapor, volante que cede, gota dorada) atendidos con Espacio / A / tocar el aviso, estrellas (superado, reflejos, maestría) y récord por ensayo (`records` en el guardado). No cambia el modelo ni el criterio para superar el ensayo; el único efecto sobre la planta es que el volante resbala 0,06 si se ignora ese imprevisto.
- Controles táctiles rehechos: íconos, vibración, palanca visible que corre a fondo, «Usar» con verbo, deslizador del volante con − y +.

## App instalable (PWA)

- `public/manifest.webmanifest`, `public/sw.js`, íconos en `public/iconos/` (`npm run iconos`), lógica en `src/juego3d/ui/instalar.js` y botón «Instalar en el dispositivo» en el menú principal. Si se cambian archivos de `public/` sin hash y se quiere forzar su renovación, subir la versión `CACHE` de `sw.js`.

## Pendiente / ideas

- Probar la instalación en un Android y un iPhone reales.

- Probar en una pantalla táctil y con un mando reales.
- Agrupar mallas estáticas pequeñas (frascos, postes) para bajar llamadas de dibujo si hiciera falta.
- Publicado en GitHub Pages: https://cafte.github.io/alambique-real/ (repositorio https://github.com/Cafte/alambique-real, workflow `.github/workflows/pages.yml`).
- Desplegar también en Netlify si el grupo lo decide (`npm run build` y `npx netlify-cli deploy --prod --dir=dist --no-build`): el enlace actual apunta a la versión 2D.

## Mapa de archivos del juego 3D

```
index.html                 Juego 3D (clasico.html = versión 2D original)
src/juego3d/main.js        Arranque
src/juego3d/juego.js       Orquestador: estados, bucle, ensayos, guardado, eventos
src/juego3d/datos/         textos.js (historia, notas, Códice, finales), objetos.js, misiones.js
src/juego3d/logica/        colisiones, inventario, misiones, acertijos, ensayo (modelo), pureza (racha e imprevistos), guardado
src/juego3d/motor/         texturas, audio, entrada, particulas
src/juego3d/mundo/         kit (construcción), escenario (salas), alambique (máquina), historia (interactivos)
src/juego3d/jugador/       controlador en primera persona
src/juego3d/sistemas/      interacción (rayo, ranuras, transporte)
src/juego3d/ui/            interfaz.js + estilo.css
test/juego3d.test.js       Pruebas de la lógica 3D
```
