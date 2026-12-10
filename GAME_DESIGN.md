# GAME_DESIGN.md — El Bosque de Lola (diseño definitivo)

Juego educativo original para chicos de 4 a 6 años, en español rioplatense (voseo). Es de diseño propio: personajes, arte, textos y voces son nuestros. De la auditoría del material de 1998 (documento interno, no publicado) solo tomamos ideas de **estructura y pedagogía**: el mapa de 4 zonas, los juegos con niveles y el refuerzo amable ante el error.

Este documento **reemplaza la propuesta inicial de la auditoría**, que tenía 5 actividades por zona y la caja de pícnic.

---

## 1. Estructura

- **4 zonas** en el mapa del bosque. Cada una tiene **exactamente 2 actividades**:
  - **Juego principal** (con premio): 3 niveles de dificultad, de **4 rondas** cada uno. Cada nivel superado da **1 insignia** que se pega en el **álbum central**. En total hay 4 × 3 = **12 insignias**.
  - **Juego secundario** (creativo o reflexivo): juego libre, **sin premios, sin puntaje, sin barra de progreso**.
- El mapa es el centro. Desde ahí se entra **directo** a cualquiera de las 8 actividades; no hay pantalla intermedia de zona.
- La guía es **Lola** (lechuza): da las consignas por voz, festeja y ayuda.

| Zona | Lugar | Color | Juego principal (con insignias) | Juego secundario (libre) |
|---|---|---|---|---|
| 1 | El muelle | `#2f9be0` | **Memotest de figuras** (`z1_memotest`) | **Mañana, tarde y noche** (`z1_momentos`) |
| 2 | La cocina | `#e0582f` | **Ordenar la alacena** (`z2_alacena`) | **¿Cómo termina la historia?** (`z2_historia`) |
| 3 | El río | `#21b5a6` | **Contar en el claro** (`z3_conteo`) | **Escenarios de las estaciones** (`z3_estaciones`) |
| 4 | La cueva | `#8a6fd1` | **El objeto escondido** (`z4_cuadricula`) | **Libro para pintar** (`z4_pintura`) |

Estado de implementación: **las 4 zonas, el álbum y el festejo final están completos**. Para compilar la versión web offline y el ejecutable de Windows, ver [`README.md`](README.md).

---

## 2. Reglas comunes

### 2.1 Pantalla y accesibilidad (640×480 lógicos, escalado nítido con letterbox)

- **Salir**: siempre abajo a la izquierda (camino `0,400,200,80`; botón naranja con flecha). Vuelve al mapa.
- **Repetir consigna**: siempre al lado de salir (botón violeta con parlante, `210,410,64,64`). Tocar a Lola también repite.
- Objetivos táctiles de **64×64 como mínimo**, con separación generosa.
- **Feedback en menos de 100 ms**: hundimiento visual al tocar y un sonido corto.
- Toda consigna se da por voz; ningún texto en pantalla es imprescindible para jugar.
- **Todo texto en pantalla va en IMPRENTA MAYÚSCULA**, la letra con la que empiezan a leer en Sala de 5 y 1.º grado. La conversión es central: `text()` en `src/ui/draw.ts` pasa cada cadena por `toLocaleUpperCase('es')` (Ñ y tildes incluidas), así que los datos y el guion de voces se escriben en minúscula normal. Tipografía de palo seco en negrita, sin cursiva; si una palabra no entra en su botón, tarjeta o globo, `text()` achica la letra hasta el ancho máximo que le pasa cada escena.
- Funciona con mouse o táctil. Teclado opcional: `Esc` sale y `F` pasa a pantalla completa.

### 2.2 Juegos principales: niveles, andamiaje y premio

- **3 niveles**. Al entrar se arranca en el primer nivel sin insignia; si ya ganó las 3, en el nivel 1.
- Arriba a la izquierda hay 3 botones de nivel (64×64) que muestran la insignia ganada. Tocándolos se cambia de nivel libremente: no hay niveles bloqueados.
- **Andamiaje de 2 pasos ante errores.** El contador se reinicia con cada acierto:
  1. **Primer error → pista verbal o "casi"**: Lola explica *qué* estuvo cerca ("tienen la misma forma, pero el color es distinto").
  2. **Segundo error y siguientes → ayuda visual**: se ilumina la respuesta, o parte de ella, y Lola dice "Te ayudo: mirá lo que brilla".
  - **Excepción: El objeto escondido (Zona 4)** usa *deducción progresiva*: nunca se ilumina la respuesta. Cada error trae una sola pista nueva que acota la búsqueda (§6.1).
- **Inactividad**: a los 15 s, pista verbal; a los 30 s, ayuda visual. En la Zona 4 la ayuda visual se reemplaza por un repaso hablado de todas las pistas.
- **Nunca** hay pantallas de "perdiste", vidas ni tiempo límite.
- **Regla de 4 rondas por insignia** (`ROUNDS_TO_BADGE` en `MainGameScene`, igual para los 4 juegos principales):
  - Cada nivel son **4 rondas seguidas**. Cada ronda trae un tablero o desafío nuevo, generado al azar, y nunca repite exactamente el anterior.
  - **Marcador**: debajo de los botones de nivel hay una franja con **4 estrellas grandes**. Al terminar cada ronda se enciende una, con un giro y destellos, para que el chico vea cuánto le falta (1 de 4, 2 de 4, 3 de 4).
  - **Rondas 1 a 3**: festejo breve (destellos, confeti chico y Lola contenta). Después de la frase de acierto del juego, Lola alienta y arranca enseguida la ronda siguiente:
    - `ronda_1`: "¡Genial! Ya completaste una ronda. ¡Vamos por la siguiente!"
    - `ronda_2`: "¡Muy bien! Ya tenés dos estrellas. ¡Seguimos!"
    - `ronda_3`: "¡Falta poquito para tu insignia! Una ronda más."
  - **Ronda 4**: se enciende la última estrella y recién ahí llega el festejo grande del nivel con la insignia (ver Premio).
  - **El contador vuelve a 0** si el chico sale del juego o cambia de nivel con los botones, y también al empezar el nivel siguiente. Las insignias ya ganadas quedan guardadas en `localStorage`.
  - El andamiaje de errores se reinicia en cada ronda nueva.
- **Premio**: al completar las 4 rondas de un nivel, la insignia vuela hacia el marcador de insignias (abajo a la derecha), se guarda en el álbum y arranca solo el nivel siguiente. Al terminar el nivel 3 aparece la pantalla de festejo con las 3 insignias del juego.

### 2.3 Juegos secundarios

- Sin premios, puntaje, insignias ni indicadores de progreso.
- Las respuestas "raras" no se castigan: Lola **reflexiona en voz alta** y el chico vuelve a intentar.
- Siempre hay un botón para **empezar de nuevo**.

### 2.4 Álbum central

- Se abre desde el mapa (libro arriba a la derecha). Muestra 4 filas, una por zona, con 3 lugares para insignias.
- Las insignias ganadas se ven a color y las faltantes como silueta.
- Al tocar una insignia, Lola dice de qué juego y nivel es.
- **Álbum completo (12/12)**: festejo especial (`FinaleScene`, escena `festejo`).
  - Se muestra **una vez**, justo después de ganar la insignia número 12, sea del nivel que sea; reemplaza a la pantalla de festejo del juego.
  - Si el jugador ya tenía las 12 sin haberlo visto, se muestra al abrir el álbum.
  - Contenido: rayos de luz, fuegos de confeti, el avatar del jugador con corona, Lola festejando, las 12 insignias apareciendo de a una (con un contador "n / 12" para los grandes) y un trofeo.
  - Voces: `fin_1`, `fin_2`. El botón ✓ vuelve al álbum.
  - Desde entonces, el álbum muestra un **trofeo** arriba a la derecha (64 px) que repite el festejo, y Lola dice `album_full`.
  - Queda registrado en `done.album_completo` del jugador.

### 2.5 Mapa

- Cada zona muestra **dos puntos de entrada distintos**:
  - **Juego principal**: medallón grande del color de la zona, con el ícono del juego y debajo una **tira de 3 medallitas** que indica las insignias ganadas.
  - **Juego secundario**: círculo más chico, blanco con borde punteado y un **destello creativo** (✦). Sin tira de medallas ni progreso.
- Arriba a la izquierda está el jugador actual (tocarlo vuelve a la selección de jugador). Arriba a la derecha, el álbum.

| Zona | Principal (centro, r=44) | Secundario (centro, r=34) | Cartel |
|---|---|---|---|
| 1 | 100, 382 | 206, 420 | arriba (110, 316) |
| 2 | 120, 178 | 226, 126 | abajo (120, 252) |
| 3 | 520, 178 | 414, 126 | abajo (520, 252) |
| 4 | 530, 382 | 424, 420 | arriba (520, 316) |

---

## 3. Zona 1 — El muelle

### 3.1 Memotest de figuras (principal, `z1_memotest`)

**Objetivo pedagógico**: memoria visual de trabajo, discriminar forma y color, atender a dos atributos y a la posición.

**Pantalla**:
- Lola a la izquierda.
- El tablero ocupa el área `248,12 – 632,392`, con cartas de 88×118 y separación de 10 px en horizontal y 12 px en vertical.
- Dorso de las cartas: azul, con olas.

| Nivel | Cartas | Contenido | Qué se ejercita |
|---|---|---|---|
| 1 | 6 (3×2), 3 pares | Una figura por carta, **todas del mismo color**; solo cambia la forma | Formas básicas |
| 2 | 8 (4×2), 4 pares | Una figura; se combinan 2 formas × 2 colores, así cada carta tiene "parecidas" por forma y por color | Forma + color |
| 3 | 12 (4×3), 6 pares | **Dos figuras por carta** (arriba/abajo). Incluye pares espejados (A/B y B/A) y cartas que comparten una sola figura | Más pares, atributos combinados y posición |

**Flujo**:
1. **Consigna del nivel.** Si el chico toca una carta mientras Lola habla, la consigna se corta y el juego responde enseguida.
2. **Primera carta.** Se da vuelta (280 ms) y Lola nombra lo que muestra ("triángulo", "círculo rojo", "cuadrado azul y rombo verde").
3. **Segunda carta.** Se da vuelta y Lola la nombra.
   - **Si coinciden**: las cartas quedan boca arriba con brillo, sale confeti y Lola festeja ("¡Iguales!", "¡Muy bien, son iguales!", "¡Encontraste un par!").
   - **Si no coinciden**: las cartas tiemblan y se aplica el andamiaje (§2.2). Las cartas se cierran después de la explicación, nunca antes.
     - **Primer error**, según el caso:
       - misma forma y otro color → `mem_casi_forma`
       - mismo color y otra forma → `mem_casi_color`
       - mismas figuras en otro lugar → `mem_casi_lugar`
       - una figura igual y la otra distinta → `mem_casi_una`
       - nada en común → `mem_nomatch`
     - **Segundo error y siguientes**: ayuda visual, **solo con cartas ya vistas**. Cada tablero lleva un registro de las cartas que el chico dio vuelta al menos una vez (`cartasVistas`).
       - Si las dos cartas del par de la primera carta elegida (o, si no, de la segunda) ya fueron vistas, ese par late en amarillo hasta el próximo acierto y Lola dice `ayuda_visual`.
       - Si no, no se ilumina ninguna carta virgen: Lola anima a seguir explorando (`mem_seguir`: "¡Seguí dando vuelta cartas para descubrir dónde está su pareja!").
       - La misma regla vale para la ayuda visual por inactividad (§2.2).
4. **Todos los pares** termina la ronda. Cada nivel son **4 tableros** (§2.2):
   - **Tableros 1 a 3**: se enciende una estrella, Lola alienta (`ronda_n`) y se reparte un tablero nuevo, con otras cartas y otra mezcla, sin repetir la consigna del nivel.
   - **Tablero 4**:
     1. Lola dice "¡Encontraste todos los pares!".
     2. La insignia del nivel vuela al marcador y se guarda.
     3. Lola anuncia la insignia.
     4. Las cartas se mezclan y arranca el nivel siguiente.
     5. Después del nivel 3 se pasa a la pantalla de festejo.

### 3.2 Mañana, tarde y noche (secundario, `z1_momentos`)

**Objetivo pedagógico**: secuencia temporal del día, rutinas propias y vocabulario. El juego es reflexivo: varias actividades admiten más de un momento.

**Pantalla**:
- A la izquierda, tres paneles altos de 164×390 en `6,6`, `176,6` y `346,6`:
  - **Mañana**: amanecer rosado y sol saliendo.
  - **Tarde**: cielo celeste y sol alto.
  - **Noche**: azul oscuro, luna y estrellas.
- Cada panel ubica las tarjetas en una **grilla de 2 columnas × 4 filas**, a 66×77 px (por encima del mínimo de 64). Ningún momento puede recibir más de 7 tarjetas en un día, así que siempre hay lugar.
- A la derecha, una bandeja vertical con **3 tarjetas grandes de 100×116**, que se pueden arrastrar o tocar y luego tocar un panel.
- Abajo: salir, repetir, "otro día" y Lola chiquita.

**Tandas**: cada día se arma con **9 de los 12 dibujos**, al azar, en **3 tandas de 3**. Cuando las 3 tarjetas de la bandeja quedan ubicadas, Lola dice "¡Muy bien! Ahí vienen tres dibujos más." (`mtn_tanda`) y llega la tanda siguiente. Las tarjetas ya ubicadas quedan en sus paneles.

| Dibujo | Momentos que encajan | Reflexión si no encaja |
|---|---|---|
| Despertarse | mañana | "Nos despertamos cuando empieza el día. ¿Cuándo será?" |
| Desayunar | mañana | "Mmm… el desayuno es lo primero que comemos al despertarnos." |
| Ir al colegio | mañana, tarde | "A la noche el colegio está cerrado: es hora de descansar." |
| Jugar en la plaza | mañana, tarde | "A la noche la plaza está oscura. Jugamos de día." |
| Ir a la pileta | mañana, tarde | "A la noche la pileta está cerrada y hace fresco." |
| Merendar | tarde | "La merienda es a la tarde, entre el almuerzo y la cena." |
| Bañarse | mañana, tarde, noche | — (siempre encaja) |
| Cenar | noche | "La cena es la comida de la noche, antes de ir a dormir." |
| Ponerse el pijama | noche | "El pijama es para ir a dormir. ¿Cuándo nos lo ponemos?" |
| Mirar las estrellas | noche | "Cuando hay sol no se ven las estrellas. ¿Cuándo aparecen?" |
| Dormir | tarde (siesta), noche | "A la mañana nos despertamos. ¿Cuándo nos vamos a dormir?" |
| Lavarse los dientes | mañana, tarde, noche | — (siempre encaja) |

El vocabulario apunta a chicos de 1er grado: se dice "ir al colegio" (no "al jardín").

**Flujo**:
- Tocar un dibujo lo levanta y Lola lo nombra. Tocar un panel nombra el momento del día; si hay un dibujo levantado, lo deja ahí.
- **Si encaja**: el dibujo se acomoda en el panel con un brillo y Lola lo dice en una frase ("¡Sí! A la tarde, a veces dormimos la siesta.").
- **Si no encaja**: el dibujo vuelve flotando a la bandeja y Lola reflexiona. No hay sonido de error ni contador.
- **Con las 9 tarjetas del día ubicadas** (después de la tercera tanda): Lola cierra ("¡Armaste todo el día!") y el botón "otro día" late para empezar de nuevo.

---

## 4. Zona 2 — La cocina

### 4.1 Ordenar la alacena (principal, `z2_alacena`)

**Objetivo pedagógico**: clasificación y seriación (tamaño, altura, ancho, cantidad).

**Pantalla** (`bg_cocina`):
- Lola, a la izquierda, frente a la ventana; HUD común (§2).
- A la derecha, la **alacena de madera** (`252,8`, 376×290). Debajo, la **mesada** (y 306) con los objetos del turno.
- Cada objeto ocupa un área de toque de **72×88**, aunque se dibuje más chico.
- Igual que en Mañana, tarde y noche, cada objeto se puede **arrastrar**, o **tocar y después tocar su lugar**. Tocar afuera lo devuelve a la mesada.
- Al levantar un objeto, Lola nombra su color o su tamaño, o cuenta lo que tiene ("Tres caramelos.").

**Rondas**: cada nivel tiene **4 rondas** (§2.2): los dos criterios del nivel, cada uno **dos veces**, con objetos, colores y orden nuevos. Al ordenar todo, Lola dice "¡Qué ordenado quedó!". La insignia se gana al terminar la cuarta.

| Nivel | Ronda | Modo | Objetos | Consigna |
|---|---|---|---|---|
| 1 | Color | clasificar en 2 estantes | 4 (frascos, cajas y frutas de 2 colores) | "Poné cada cosa en el estante de su mismo color." El color de cada estante se ve en una etiqueta. |
| 1 | Tamaño | clasificar en 2 estantes | 4 (2 chicos, 2 grandes) | "Las cosas chicas van arriba y las grandes, abajo." Las etiquetas muestran un frasco chico y uno grande. |
| 2 | Altura | seriar en 1 estante | 4 frascos | "Del más bajo al más alto." |
| 2 | Ancho | seriar en 1 estante | 5 cajas | "De la más angosta a la más ancha." |
| 3 | Cantidad | seriar | 4 frascos transparentes con 1 a 4 caramelos | "De menos a más caramelos." |
| 3 | Cantidad contra tamaño | seriar | 5 canastos con 1 a 5 manzanas | "De menos a más manzanas." **Cuantas más manzanas, más chico es el canasto**: hay que contar, no fiarse del tamaño. |

- En la seriación, los huecos tienen borde punteado. Debajo, una **cuña-flecha** que crece de izquierda a derecha marca el sentido "de menos a más". La mesada nunca empieza ya ordenada.
- **Acierto**: el objeto se acomoda con brillo, Lola festeja ("¡Muy bien!", "¡Eso es!", "¡Perfecto!") y se reinicia el andamiaje.
- **Error**: el objeto vuelve a la mesada temblando.
  - 1er error: pista del criterio de la ronda (`ala_casi_*`):
    - "¡Casi! Mirá bien cuál es más alto."
    - "Contá cuántos caramelos tiene cada frasco."
    - "El canasto más grande no siempre tiene más manzanas."
  - 2do error seguido: **el objeto y su lugar correcto laten en amarillo** hasta el próximo acierto, y Lola dice `ayuda_visual`.
  - Soltar un objeto en un hueco que ya está ocupado no cuenta como error: el objeto vuelve sin más.
- **Inactividad** (§2.2):
  - Primero, una pista hablada (`ala_hint`).
  - Después, ayuda visual: en la seriación, el hueco que falta más a la izquierda y su objeto; en la clasificación, el primer objeto que queda en la mesada.
- **Premio**: 1 insignia por nivel (`ala_badge_1..3`). Después del nivel 3 se pasa a la pantalla de festejo.

### 4.2 ¿Cómo termina la historia? (secundario, `z2_historia`)

**Objetivo**: habilidades socioemocionales (compartir, esperar el turno, incluir) para chicos de 5 a 6 años.

**Pantalla**:
- El escenario es un marco de madera de 600×286 en `20,10`.
- Las viñetas son estáticas y se componen en código: fondo, utilería y personajes animalitos propios con cara según el ánimo (feliz, triste, enojado, neutral).
- Abajo: salir, repetir, **"otra historia"** (botón naranja con un libro, en `330,442`) y Lola chiquita.

**Flujo**:
1. **Planteo**: dos viñetas narradas por Lola, que pasan solas. Tocar la viñeta repite la narración. La primera vez se agrega `his_intro`.
2. **Elección**: aparecen **3 tarjetas grandes** (190×240), cada una con su final ilustrado y 1, 2 o 3 estrellas como número. Lola lee las tres opciones mientras cada tarjeta brilla; "repetir" vuelve a leerlas.
3. **Final**: la escena final ocupa el escenario. Lola dice la opción elegida y reflexiona sobre cómo se sienten los personajes.
   - No hay sonido de error ni puntaje: los finales negativos se cuentan desde los sentimientos, con una pregunta abierta.
4. Debajo quedan las 3 miniaturas de los finales: tocarlas muestra los otros finales, y las ya vistas llevan una tilde. Con los tres vistos, Lola lo celebra y el libro late.

| Historia | Planteo | Final 1 | Final 2 | Final 3 |
|---|---|---|---|---|
| `bloques`: compartir en el aula | Oso tiene todos los bloques; llega Gata | Oso comparte: arman una torre más alta, los dos felices | Oso no presta: Gata triste y sola, Oso jugando solito | Gata los saca sin pedir: la torre se cae, los dos enojados |
| `hamaca`: esperar el turno | Rana se hamaca; Zorro quiere | Zorro espera contando hasta diez y después se hamaca | Zorro empuja: Rana se cae y llora, Zorro se siente mal | Zorro pide con amabilidad: Rana lo ayuda a hamacarse |
| `nuevo`: incluir a un compañero nuevo | Gata, Oso y Rana juegan a la pelota; Pingüino, nuevo, mira solo | Lo invitan: un amigo más | Lo ignoran: Pingüino solo y triste ("¿cómo te sentirías vos?") | Rana le pregunta su nombre: Pingüino sonríe |

- "Otra historia" pasa a la siguiente en ciclo. El contenido vive en `src/data/historias.ts`, y las voces son `his_<historia>_1|2`, `his_<historia>_op_<a|b|c>` y `his_<historia>_fin_<a|b|c>`.

---

## 5. Zona 3 — El río

### 5.1 Contar en el claro (principal, `z3_conteo`)

**Objetivo**: conteo, correspondencia cantidad–número, comparación y sumas visuales.

**Pantalla** (`bg_claro`: un claro del bosque cruzado por el río):
- Lola a la izquierda; HUD común (§2).
- A la derecha, el **mantel** de juego (`256,12`, 368×282) con elementos grandes: manzanas, bellotas, flores y vaquitas de San Antonio, dibujadas en código (`src/ui/things.ts`).
- Debajo, **3 botones numéricos** de 72 px (`NUM`, y 346).
- **Todo objeto se puede tocar para contarlo**: Lola dice el número y el objeto queda con una etiqueta (1, 2, 3…). Cada objeto ocupa una celda de toque de al menos 70×70.

**Rondas**: 4 por nivel (§2.2). La insignia se gana al terminar la cuarta. Contenido en `src/data/conteo.ts`.

| Nivel | Rondas | Consigna |
|---|---|---|
| 1 | contar (2–5) · juntar (2–5) · contar (1–5, otro objeto) · juntar (2–5, otra cantidad) | "¿Cuántas flores hay? Contalas y tocá el número." / "Poné cuatro manzanas en la canasta." |
| 2 | contar (6–10) · comparar · juntar (6–10) · contar (6–10, otro objeto) | "¿En qué canasta hay más bellotas?" / "Juntá ocho bellotas en la canasta." |
| 3 | 4 sumas distintas (una de manzanas, una de flores, una de vaquitas y una más), en orden al azar | "Hay tres manzanas rojas y dos manzanas verdes. ¿Cuántas manzanas hay en total?" |

- **Juntar**: tocar un objeto de la pila lo pone en la canasta (5×2 lugares) y Lola cuenta en voz alta. Tocar la canasta saca el último. El botón verde (✓) confirma.
- **Comparar**: dos canastas, una arriba de la otra, con 3 a 9 objetos (diferencia mínima de 2). Se toca la canasta. Los objetos de una canasta se dibujan más chicos al azar, para que el tamaño no delate la respuesta.
- **Sumar**: dos grupos (dos colores, o vaquitas que "llegan volando") con un signo **+** grande entre ellos; el segundo grupo aparece un momento después. Hay 9 sumas fijas con locución propia (`con_s_<tipo>_<a>_<b>`), de total 4 a 8.
- **Acierto**: Lola dice el número y festeja (`con_bien_1..3`). Se enciende una estrella y pasa a la ronda siguiente (§2.2).
- **Error** (sonido suave, el botón o la canasta tiembla):
  - 1er error, "contar despacio":
    - Contar y sumar: se borran las etiquetas, los objetos se mecen invitando a tocarlos de a uno y Lola dice `con_casi_contar`.
    - Comparar: Lola cuenta cada canasta en voz alta, señalando cada objeto con un brillo.
    - Juntar: Lola cuenta lo que hay en la canasta y dice si faltan o sobran.
  - 2do error seguido: **se ilumina lo correcto**:
    - Contar y sumar: el botón numérico correcto late y Lola cuenta todos los objetos, que se iluminan uno por uno.
    - Comparar: la canasta correcta late.
    - Juntar: en la canasta se marcan con brillo los lugares que hay que llenar.
- **Inactividad** (§2.2): primero una pista hablada según la ronda (`con_hint*`), después la misma ayuda visual del 2do error.
- **Premio**: 1 insignia por nivel (`con_badge_1..3`: "contar hasta cinco", "contar hasta diez", "las sumas").

### 5.2 Escenarios de las estaciones (secundario, `z3_estaciones`)

**Objetivo**: vocabulario de estaciones y juego simbólico.

**Pantalla**:
- El **paisaje** (`10,10`, 496×386, marco de madera) es el mismo rincón del río en las 4 estaciones, dibujado en código:
  - verano: árboles con frutos;
  - otoño: árboles anaranjados y hojas en el suelo;
  - invierno: nieve, árboles pelados y el río congelado;
  - primavera: árboles en flor y florcitas.
- A la derecha, la **bandeja** muestra los stickers de a **3 por página**, en celdas de 102×100. El botón ▶ pasa de página; los puntitos indican cuál es.
- Abajo: salir, repetir, los **4 botones de estación** (sol, hoja, copo, flor) y el botón **limpiar** (escoba).

| Estación | Stickers |
|---|---|
| Verano | sol, sombrilla, pelota de playa, helado, barquito, rana |
| Otoño | hoja seca, hongo, bellota, paraguas, nube con lluvia, ardilla |
| Invierno | muñeco de nieve, copo de nieve, bufanda, gorro de lana, chocolate caliente, conejo blanco |
| Primavera | flor, mariposa, abeja, arcoíris, caracol, pajarito |

**Interacción** (sin objetivos ni puntaje):
- Cada vez que se toma un sticker (de la bandeja o del paisaje), **Lola dice su nombre** (`est_s_<sticker>`).
- **Colocar**: arrastrarlo al paisaje, o tocarlo y después tocar el lugar. Los stickers colocados (76×76) se pueden volver a tomar y mover; el que se toma pasa adelante.
- **Quitar uno**: arrastrarlo a la bandeja, o tomarlo y tocar la bandeja.
- **Limpiar**: borra todos los stickers del paisaje actual (`est_limpiar`).
- Cada estación conserva su composición mientras dura la visita (hasta 24 stickers; con más, se va el más viejo).
- Al elegir una estación, Lola la describe (`est_verano`, `est_otono`, `est_invierno`, `est_primavera`).
- Si después de 20 s el paisaje sigue vacío, Lola da una pista (`est_hint`).
- No hay botón de "foto": la composición no se guarda.

---

## 6. Zona 4 — La cueva

### 6.1 El objeto escondido (principal, `z4_cuadricula`)

**Objetivo**: orientación espacial y coordenadas (filas con letras, columnas con números), comprensión de pistas y descarte.

**Pantalla** (`bg_jardin`: el jardín en la entrada de la cueva):
- Lola a la izquierda; HUD común (§2).
- A la derecha, un **cantero cuadriculado** con celdas de **78×78**:
  - **letras grandes** de fila (A, B, C, D) a la izquierda;
  - **números grandes** de columna (1, 2, 3, 4) arriba.
- Tocar una letra o un número dice "Fila B." / "Columna dos." e ilumina esa fila o columna un momento. Esas zonas de toque miden 64×78.
- En cada celda hay algo que tapa:
  - cosas comunes: arbusto, piedra, caja;
  - **cosas únicas** que sirven de referencia: maceta azul, maceta roja, maceta amarilla, tronco, hongo.
- Detrás de una de ellas está lo que se busca: la **pelota**, la **llave** o la **linterna**.

**Rondas**: 4 por nivel (§2.2): una por objeto (pelota, llave y linterna, en orden al azar) y una cuarta con uno de ellos otra vez, nunca dos veces seguidas. Cada ronda tiene un jardín y un escondite nuevos. La insignia se gana al terminar la cuarta. Contenido en `src/data/cuadricula.ts`.

**Regla de deducción progresiva**: Lola da **una sola pista por vez** y **nunca marca la respuesta**: no hay resaltado de celdas, ni siquiera tras varios errores. Cada error trae **una pista nueva** que acota la búsqueda, hasta que el chico deduce dónde está y lo encuentra por sus propios medios.

| Nivel | Grilla | Pista al empezar | Pistas nuevas, una por error, en este orden de preferencia |
|---|---|---|---|
| 1 | 3×3 (A–C, 1–3) | fila: "Está en la fila B." | columna |
| 2 | 3×4 (A–C, 1–4) | cercanía: "Está cerca de la maceta azul." (cualquiera de las 8 vecinas) | fila o columna |
| 3 | 4×4 (A–D, 1–4) | descarte amplio: "No está en la columna uno." / "No está en la fila B." / "Está en una esquina." | 1) relación con una referencia: "cerca de…", "justo al lado de…", "justo debajo de…", "justo arriba de…"; 2) otro descarte (fila o columna) o "esquina"; 3) fila o columna |

- **Cómo se elige la pista** (`nextClue` en `src/data/cuadricula.ts`). Una celda sigue siendo *posible* si no fue abierta y cumple todas las pistas dadas. La pista nueva:
  - es verdadera y no se había dado;
  - descarta al menos una celda posible;
  - sale del primer grupo de preferencia que tenga una así;
  - dentro del grupo, es **la más suave** que todavía descarta 2 celdas o más, así la búsqueda se acota de a poco.
  - Si ya solo queda la respuesta posible, Lola dice fila y columna juntas.
- En el nivel 3, las referencias se ubican a propósito: una cosa única en la misma fila y en una columna vecina ("al lado") y otra en la misma columna y en una fila vecina ("debajo" o "arriba"). Además hay una que distrae. En los niveles 1 y 2 también hay 1 o 2 cosas únicas que distraen.
- **Mecánica**: al tocar una celda, lo que tapa **se corre hacia un costado**.
  - Si estaba el objeto: brillo, Lola festeja (`cua_bien_*` + `cua_hallado_<objeto>`) y pasa a la ronda siguiente.
  - Si no estaba: queda a la vista la tierra vacía y Lola dice "Acá no está. Te doy otra pista." más **una pista nueva**.
- Lo único que se ilumina es la fila o la columna cuya letra o número toca el chico, y solo un momento: es una ayuda que pide él, no una marca de la respuesta.
- **Repetir** dice otra vez qué se busca y todas las pistas dadas hasta ahora.
- **Inactividad** (§2.2): `cua_hint`. Si sigue sin tocar nada, Lola repasa: "Pensemos juntos. Escuchá otra vez todas las pistas." (`cua_repaso`), seguido de lo que se busca y cada pista dada.
- En una simulación de 4.500 rondas, toda pista resultó verdadera y ninguna descartó el escondite. Un chico que toca siempre celdas todavía posibles lo encuentra con 1 a 3 errores (promedio: 1 en el nivel 1, 1,8 en los niveles 2 y 3).
- **Premio**: 1 insignia por nivel (`cua_badge_1..3`: "filas y columnas", "las pistas", "gran buscador").

### 6.2 Libro para pintar (secundario, `z4_pintura`)

**Objetivo**: expresión libre, coordinación ojo–mano y nombres de colores.

- **5 láminas originales** en blanco y negro, de contorno negro grueso (6 px) y zonas cerradas: Lola, la casita del bosque, Zorro, el muelle con el barquito y el árbol de manzanas. Están en `src/data/laminas.ts`.
- **Herramienta única: balde de relleno**.
  - Cada lámina es una lista de **regiones vectoriales cerradas** (`Path2D`). Tocar pinta la región de más arriba bajo el dedo (`isPointInPath`).
  - El relleno queda nítido a cualquier escala y nunca se escapa, porque no hay flood-fill de píxeles.
  - El color nuevo se expande desde el punto tocado durante 0,45 s.
  - Las regiones hechas de varias formas (nubes, copas, flores) muestran solo el contorno exterior.
- **Paleta**: 10 botones redondos de **68 px** a la derecha (rojo, naranja, amarillo, verde, celeste, azul, violeta, rosa, marrón, blanco). Al elegir uno, **Lola dice el color** y el botón muestra un baldecito.
- Abajo: salir, repetir, **flechas grandes ◀ ▶** para cambiar de lámina (Lola dice su nombre), puntitos de página y **borrar dibujo** (goma, `pin_borrar`).
- Cada lámina conserva su pintura mientras dura la visita. No se guarda, no hay puntaje.

---
## 7. Voces (`assets/audio/guion_voces.json`)

- Catálogo único de locuciones, **agrupado por actividad**:
  - `sistema`, `mapa`, `album`, `festejo` y `comun` (nombres de formas y colores, y "y");
  - una sección por cada una de las 8 actividades.
- Cada entrada es `clave → texto`. Las claves son únicas en todo el archivo.
- El juego carga `audio/es/<clave>.ogg`, o `.mp3` si el navegador no soporta OGG. **Para reemplazar el TTS por una voz humana** basta con grabar el texto y guardar el archivo con el mismo nombre de clave, en OGG (mono, 24–48 kHz).
- Si falta un archivo, el juego dice el texto con la síntesis de voz del navegador (Web Speech API).
- Regenerar el TTS local con Kokoro-82M (skill global `kokoro-tts`, voz `ef_dora`, `es-419`, velocidad 0.9):

```powershell
powershell -ExecutionPolicy Bypass -File tools\gen_voices_kokoro.ps1
```

Solo regenera las claves nuevas o cuyo texto cambió (hashes en `build_cache/kokoro_hashes.json`) y borra los audios de claves que ya no existen. Las grabaciones humanas se marcan en `_grabaciones_humanas` y no se pisan.

---

## 8. Código

```
src/
├── engine/            Game, Scene, Tween, Assets, Audio, Storage (jugadores, insignias)
├── core/album.ts      álbum completo / festejo pendiente
├── ui/                draw (botones, formas), icons (íconos, insignias), Lola, kids (animalitos),
│                      things (manzana, bellota, flor, vaquita), stickers (estaciones)
├── data/              activities (zonas, actividades, las 12 insignias) y el contenido de cada juego:
│                      memotest, momentos, alacena, historias, conteo, estaciones, cuadricula, laminas
└── scenes/
    ├── MainGameScene.ts      base de los juegos principales: 3 niveles de 4 rondas, estrellas, andamiaje, insignia, HUD
    ├── SideGameScene.ts      base de los juegos secundarios: salir/repetir, sin premios
    ├── MapScene.ts, AlbumScene.ts, RewardScene.ts, FinaleScene.ts, Title/SignIn/Boot
    ├── zone1/MemotestScene.ts, zone1/MomentosScene.ts
    ├── zone2/AlacenaScene.ts, zone2/HistoriaScene.ts
    ├── zone3/ConteoScene.ts, zone3/EstacionesScene.ts
    └── zone4/CuadriculaScene.ts, zone4/PinturaScene.ts
src-tauri/             ejecutable de Windows (Tauri 2): ver README.md
```

- Progreso por jugador (localStorage): `badges: ["z1_memotest:1", …]` y `done: { actividad: veces }`.
