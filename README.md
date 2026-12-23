# Mientras tanto, arriba

Pones un momento y un lugar, y sale el cielo exacto de entonces, contado por 42 culturas. Las mismas estrellas, otra historia.

**Ábrela aquí:** https://andre-bhp.github.io/mientras-tanto-arriba/

Son 42, no todas: faltan, entre otras, la purépecha, la wixárika, la zapoteca y la inca, porque no se hallaron fuentes con estrellas identificadas. De la mixteca solo se halló una figura: las Pléyades. Dónde se buscó, en «Culturas que no entraron», abajo.

**Estado:** etapa 2 de 2. Sirve en computadora y en teléfono.

## Qué hace

- **Desde cualquier lugar.** La primera vez, una franja junto al título invita a poner un lugar; el cielo se ve desde el principio. Hay tres formas:
  - Ubicación aproximada: la ciudad más cercana.
  - Ubicación exacta: tus coordenadas.
  - Buscar entre 162 mil ciudades, en español, o escribir coordenadas como `20.67, -103.35` o `20°40' N 103°21' O`.

  La ubicación no sale del navegador. Si el punto queda a más de 300 km de cualquier ciudad, por ejemplo en altamar, usa la hora solar de esa longitud y lo avisa.
- **Fecha y hora** de 1900 a 2100, con el horario de verano de cada lugar. La pista de la hora se pinta con el color del cielo de ese día: se ve dónde amanece y dónde anochece.
- **Dejar correr la noche.** El cielo avanza solo, 45 minutos por segundo, y se detiene al amanecer. De día empieza al anochecer. Con «reducir movimiento» salta de media hora en media hora. «Ahora» regresa al momento actual.
- **Girar** con las flechas, arrastrando o con el teclado. Mientras se arrastra, las tarjetas se desvanecen. Si hacia donde se mira hay pocas figuras, un aviso dice hacia dónde se ven más.
- **Ir a la figura.** Al elegir una figura, el cielo gira en 0.65 s hasta centrarla completa y atenúa las demás; al cerrar su ficha regresa. Con «reducir movimiento» llega sin girar.
- **En el teléfono**, los controles van en una sola hoja: cerrada deja libre el 78 % de la pantalla (medido a 390×844) y «Más» la despliega.
- **La Luna** muestra su fase y sus mares, inclinados como se ven desde el lugar. Los mares son un croquis de círculos, no una foto.
- **42 culturas** en un mapa (Natural Earth) y en una lista por región. Al cambiar de cultura, las líneas de la anterior se borran en 0.35 s y las nuevas se trazan en 1.25 s; con «reducir movimiento» aparecen de golpe.
- **Comparar dos culturas** con una cortina: «Comparar con otra» pone una segunda cultura a la derecha, sobre el mismo cielo. La línea se arrastra con el asa o se mueve con el control «Cortina entre…» y las flechas del teclado. Mover la cortina no vuelve a pintar el cielo: el segundo lienzo se recorta con `clip-path`. La segunda cultura también va en el enlace (`otra=`).
- **Nombres y líneas legibles a toda hora.** En Noche real, los nombres y las líneas pasan juntos a tinta oscura solo cuando esa tinta se lee bien hasta en la parte más oscura del cielo (contraste WCAG). En el crepúsculo siguen claros, con sombra. Si un nombre queda lejos de su figura, una línea guía los une.
- **Carga ligera.** Las 41 mil estrellas se leen y se preparan en un web worker, fuera del hilo de la página. La tarjeta de la cultura sale de la lista de culturas (4 kB) sin esperar a las estrellas. Las letras usan `font-display: swap`; el lienzo igual espera a sus letras antes de escribir.
- **Cielo pintado fuera de la página.** Donde el navegador lo permite (`OffscreenCanvas` y letras dentro de un worker: Chrome, Edge y Firefox recientes), los lienzos se le entregan a un worker que calcula el firmamento y pinta; la página solo mide la interfaz y manda pedidos. Arrastrar, mover la hora o cambiar de cultura ya no traba los botones ni la lectura de pantalla. Donde no se puede, la página pinta sola, igual que antes; el cuadro sale idéntico, pixel por pixel.
- **Cuadros más baratos.** Durante el trazo de un cambio de cultura las estrellas se pintan una vez en una capa y cada cuadro la copia. Los nombres se acomodan con una rejilla en vez de revisar cada punto de cada trazo. El mapa de culturas se proyecta una sola vez, en tandas cortas, y al pasar el puntero solo cambian los colores.
- **Primera pantalla en el HTML.** Al construir el sitio, Angular escribe las tarjetas en `index.html` con la misma plantilla (`src/main.server.ts`, prerender de una sola ruta). Un script corto en `src/index.html` les pone el lugar, la fecha, la hora y el estilo del enlace o de lo guardado, y `src/main.ts` baja y arranca el programa (`src/arranque.ts`) cuando el navegador ya mostró ese primer cuadro, para que no compita con él por la red. `pruebas/primera-pantalla.spec.ts` revisa que el script diga lo mismo que la página.
- **Lista de culturas por tandas.** El panel aparece con el toque y las 42 culturas entran de 5 en 5, un cuadro cada vez. Abrir el panel, armar lo de adentro, preparar el mapa y leer una cultura grande van en tareas cortas y separadas, para no trabar los toques.
- **Sin trabajo de más.** El cielo solo se pinta cuando algo cambia. Con la pestaña oculta, el trazo de un cambio de cultura salta al final; si se activa «reducir movimiento» a medio trazo, se corta.
- **Cada figura** abre su historia con su fuente. Cada cultura trae sus autores, licencia y referencias numeradas.
- **Tres estilos** a la vista, en la píldora de arriba: Noche real, Cianotipia y Papel perforado. El estilo elegido va en el enlace.
- **Lámina PNG** de 2400×3000 con el lugar, la fecha y los créditos al pie.
- **Copiar enlace:** todo queda después del `#` (cultura, fecha, hora, lugar, rumbo, estilo y cultura comparada), así que el servidor nunca lo ve.
- **Créditos** dentro de la página.
- **Para compartir:** Open Graph y tarjeta grande con `compartir.png` (1200×630, un cielo maya sobre Guadalajara), íconos PNG y adaptable, y `manifest.webmanifest` para instalarla en el teléfono.

Las tarjetas son de vidrio esmerilado (`backdrop-filter`). De día el vidrio se vuelve más opaco para que el texto se siga leyendo. En pantallas de menos de 900 px los controles pasan a una hoja plegable.

## Abrirla

```powershell
npm install
npm start
```

Se abre en `http://localhost:4200`. Para ir directo a una vista:

`#cultura=maya&fecha=2026-02-14&hora=21:00&lugar=Guadalajara&lat=20.677&lon=-103.347&zona=America/Mexico_City&mira=180&estilo=papel`

Los estilos son `noche`, `cianotipia` y `papel`. Las culturas son los nombres de archivo de `public/datos/culturas/`. `mira` es el rumbo en grados: 0 es el norte y 180 el sur.

Para publicarla en una subcarpeta, como GitHub Pages, se compila con `npx ng build --base-href /mientras-tanto-arriba/`. El flujo `.github/workflows/pages.yml` lo hace solo en cada push a `main`. Todas las rutas a datos y letras son relativas, así que funcionan en cualquier subcarpeta.

Con la página abierta no se llama a ningún otro servidor: estrellas, culturas y letras van incluidas.

## Cómo está hecha

| Carpeta | Qué hay |
|---|---|
| `src/motor/` | Cálculos y dibujo, sin Angular. Cada fórmula dice en una línea qué hace y de qué capítulo de Meeus sale. |
| `src/motor/dibujo/` | El pintor común y los tres estilos. |
| `src/app/` | La página, en Angular. |
| `public/datos/` | Estrellas, Vía Láctea, planetas y un archivo por cultura, cada uno con sus autores, fuente y licencia adentro. |
| `datos/propias/` | Las cinco culturas hechas para este proyecto: huave, kumiai, rarámuri, tepehuana y mixteca. |
| `herramientas/` | Los programas de Python que prepararon los datos, las letras y la referencia de Skyfield. |
| `capturas/` | Los tres estilos en computadora y teléfono, los paneles, una vista de día y una lámina. `antes-y-despues-1440.png` y `antes-y-despues-390.png` comparan la publicada con la local. En `rondas/`, el antes y después de cada ronda de corrección: `e1-*` de la etapa 1 y `e2-*` de la etapa 2. |

## Comprobación

```powershell
npm test
```

Compara 12 estrellas, el Sol, la Luna y los cinco planetas contra Skyfield (efemérides DE440s del JPL) en siete momentos:

- Guadalajara 2026.
- Ciudad de México 2015, con horario de verano.
- Sídney 2000.
- Quito 1999.
- Ciudad de México 1950.
- Ciudad de México 1900, con la hora local de entonces (UTC−6:36:36).
- Santiago de Chile 2100.

Entre las 12 están las tres que más se mueven de las que se ven a simple vista: Alfa Centauri, 61 Cygni y Épsilon Indi.

| Astro | Diferencia permitida | Diferencia mayor |
|---|---|---|
| Estrellas | 0.1° | 0.008° |
| Sol y planetas | 0.2° | 0.014° |
| Luna | 0.5° | 0.031° |

La Luna se aleja más en 2100 porque nadie sabe todavía cuánto se va a frenar la Tierra; la página y Skyfield usan fórmulas distintas para adivinarlo.

Skyfield solo sirve para comprobar; no forma parte de la página.

Las pruebas de la etapa 2 (`pruebas/etapa2.spec.ts`) revisan:
- Ciudades y zonas horarias.
- La búsqueda en español.
- Las coordenadas escritas: 8 formas válidas y 5 inválidas.
- Que el enlace vaya y vuelva sin perder datos.
- El horario de verano en México y Tijuana.
- Que los textos no tengan restos de marcas ni huecos de citas.
- Que más del 90 % de las 596 historias estén en español.

`pruebas/culturas.spec.ts` revisa los archivos de las culturas, y `pruebas/primera-pantalla.spec.ts`, que el HTML inicial diga lo mismo que la página.

En total son 228 pruebas.

Además se comprobó en Edge, con la página abierta:
- **Las 42 culturas** abren sin errores.
- **Ninguna petición** sale a otro dominio.
- **Sin scroll horizontal** a 390 px.
- **Sin textos encimados** en 10 tamaños de pantalla, de 320×568 a 1920×1080.
- **Contraste AA** en los tres estilos, de noche, de día y al atardecer.
- **Rapidez:** con el procesador 4 veces más lento, mover la hora o girar tarda de 11 a 18 ms por cuadro (mediana) en los tres estilos; la meta era menos de 33 ms.

**Límites conocidos**
- Las estrellas llevan movimiento propio (Hipparcos) solo si se mueven 100 milisegundos de arco por año o más: son 4,895. Las demás se correrían menos de 10" entre 1900 y 2100, mucho menos que un pixel. Sin el movimiento propio, Alfa Centauri quedaba 0.10° fuera en 2100; con él, a 0.004°.
- En 2100 se supone que el reloj sigue al tiempo universal: nadie sabe cuántos segundos intercalares habrá.
- Las alturas van sin refracción del aire.
- Dos figuras de Stellarium vienen sin estrellas y no se dibujan: 天田(牛宿), de la japonesa, y «Doce estados», de la coreana.
- Las historias y descripciones de las culturas CC BY-ND siguen en inglés: su licencia no permite traducirlas. La página lo dice junto a cada texto.
- Mientras se arrastra, Cianotipia y Papel perforado se dibujan sin textura ni sombras para no trabarse. Al soltar vuelven completos.

## Licencia

Es un proyecto **sin fines de lucro**. La cultura maya (CC BY-NC-SA 4.0) y la potawatomi (etiquetas TK no comerciales) no permiten uso comercial, así que la página no se puede vender ni llevar anuncios.

- **Código propio** (`src/`, `herramientas/`, `pruebas/`): licencia MIT. Ver `LICENSE`.
- **Datos de cada cultura:** conservan su licencia original, indicada dentro de cada archivo y en la tabla de abajo.
- **Culturas CC BY-ND** (babilónica, árabe, zulú, xhosa, khoi y san): sus archivos de Stellarium (`index.json` y `description.md`) van **sin modificar** en `public/datos/culturas/nd/`. La página los lee y los dibuja tal cual; su texto no se traduce ni se recorta.
- **Datos del cielo, ciudades, mapa y letras:** cada uno con su licencia, en las secciones de abajo.

## Herramientas y créditos

Las 37 culturas de Stellarium salen de [stellarium/skycultures](https://github.com/Stellarium/stellarium/tree/0cdd458e6bfdef492f856aa3bc01346ccc8c253f/skycultures), commit `0cdd458e6bfdef492f856aa3bc01346ccc8c253f`. Las otras cinco (huave, kumiai, rarámuri, tepehuana y mixteca) se armaron para este proyecto con las fuentes de Lupo, Connolly, Lumholtz y Katz que aparecen en la tabla.

### Culturas

Cada archivo conserva su licencia original, no la del proyecto. A las de Stellarium con licencia modificable se les quitaron las ilustraciones y se les agregaron los nombres en español, con la traducción de Stellarium revisada. Los pocos textos que Stellarium no traía en español (la introducción mexica y fichas potawatomi, tukano, macedonia y samoana) los tradujo este proyecto, en `herramientas/traducciones_es.json`, y la página lo indica.

- **CC BY-ND** (babilónica, árabe, zulú, xhosa, khoi y san): sus archivos están intactos en `public/datos/culturas/nd/` y se dibujan al vuelo. Su texto queda en su idioma.
- **CC BY-NC-SA** (maya): uso no comercial. Esta página no puede vender ni llevar anuncios.
- **Maya:** los especialistas no se ponen de acuerdo sobre dónde iban varias de estas figuras. Esta es la propuesta de Rodas-Quito y Mejuto.
  La introducción maya se reescribió en español más claro, con lo mismo que dice la fuente. La nota sobre el Códice Maya de México cita al [semanario Zeta](https://zetatijuana.com/2018/08/el-inah-confirma-que-el-codice-maya-de-mexico-es-el-manuscrito-mas-antiguo-de-america/) (31 de agosto de 2018), que recoge el comunicado del INAH.
- **Occidental:** los nombres en español son los de uso corriente (Géminis, Osa Mayor, Erídano), con el latino debajo cuando cambia.
- **Potawatomi:** saber tradicional del pueblo potawatomi, con etiquetas TK: de temporada, no comercial, creativa y voz de la comunidad. No se usan sus dibujos.

| Cultura | Autores | Fuente | Licencia |
|---|---|---|---|
| Mexica | Enrique Gómez Candelario | [Stellarium, `aztec`](https://github.com/Stellarium/stellarium/tree/0cdd458e6bfdef492f856aa3bc01346ccc8c253f/skycultures/aztec) | [GNU GPL v2.0](https://www.gnu.org/licenses/old-licenses/gpl-2.0.html) |
| Maya | Eduardo Rodas-Quito y Javier Mejuto, Universidad Nacional Autónoma de Honduras | [Stellarium, `maya`](https://github.com/Stellarium/stellarium/tree/0cdd458e6bfdef492f856aa3bc01346ccc8c253f/skycultures/maya) | [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) |
| Seri (comca’ac) | Raúl Pérez-Enríquez | [Stellarium, `seri`](https://github.com/Stellarium/stellarium/tree/0cdd458e6bfdef492f856aa3bc01346ccc8c253f/skycultures/seri) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| Tikuna | Priscila Faulhaber, con Fernando Vieira, Walmir Thomazi Cardoso y Youssif Ghantous Filho | [Stellarium, `tikuna`](https://github.com/Stellarium/stellarium/tree/0cdd458e6bfdef492f856aa3bc01346ccc8c253f/skycultures/tikuna) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| Tukano | Walmir Thomazi Cardoso, con Antonio Gumercindo Taques dos Santos y Youssif Ghantous Filho | [Stellarium, `tukano`](https://github.com/Stellarium/stellarium/tree/0cdd458e6bfdef492f856aa3bc01346ccc8c253f/skycultures/tukano) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| Tupí | Paulo Marcelo Pontes | [Stellarium, `tupi`](https://github.com/Stellarium/stellarium/tree/0cdd458e6bfdef492f856aa3bc01346ccc8c253f/skycultures/tupi) | [GNU GPL v2.0](https://www.gnu.org/licenses/old-licenses/gpl-2.0.html) |
| Andes del norte | Clan Quinatoa; Andrés Alejandro Ayala Quinatoa y Servio Jr. Paladines | [Stellarium, `northern_andes`](https://github.com/Stellarium/stellarium/tree/0cdd458e6bfdef492f856aa3bc01346ccc8c253f/skycultures/northern_andes) | [GNU GPL v2.0](https://www.gnu.org/licenses/old-licenses/gpl-2.0.html) |
| Navajo | Karrie Berglund, Digitalis Education Solutions | [Stellarium, `navajo`](https://github.com/Stellarium/stellarium/tree/0cdd458e6bfdef492f856aa3bc01346ccc8c253f/skycultures/navajo) | [GNU GPL v2.0](https://www.gnu.org/licenses/old-licenses/gpl-2.0.html) |
| Potawatomi | Proyecto Neshnabé Nengosêk Kenomagéwen: Blaire Morseau, Aaron Martin, Michael Zimmerman Jr., Bmejwen Kyle Malott, DeJonay Morseau y John Foerch | [Stellarium, `potawatomi`](https://github.com/Stellarium/stellarium/tree/0cdd458e6bfdef492f856aa3bc01346ccc8c253f/skycultures/potawatomi) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| Inuit | Karrie Berglund, Digitalis Education Solutions | [Stellarium, `inuit`](https://github.com/Stellarium/stellarium/tree/0cdd458e6bfdef492f856aa3bc01346ccc8c253f/skycultures/inuit) | [GNU GPL v2.0](https://www.gnu.org/licenses/old-licenses/gpl-2.0.html) |
| China | Karrie Berglund y Sun Shuwei | [Stellarium, `chinese`](https://github.com/Stellarium/stellarium/tree/0cdd458e6bfdef492f856aa3bc01346ccc8c253f/skycultures/chinese) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| Japonesa | Alexander Wolf y Lyu Haocheng | [Stellarium, `japanese`](https://github.com/Stellarium/stellarium/tree/0cdd458e6bfdef492f856aa3bc01346ccc8c253f/skycultures/japanese) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| Coreana | Jeong Tae-Min y Lyu Haocheng | [Stellarium, `korean`](https://github.com/Stellarium/stellarium/tree/0cdd458e6bfdef492f856aa3bc01346ccc8c253f/skycultures/korean) | [GNU GPL v2.0](https://www.gnu.org/licenses/old-licenses/gpl-2.0.html) |
| Mongola | Anthony Lagain y Batiste Rousseau | [Stellarium, `mongolian`](https://github.com/Stellarium/stellarium/tree/0cdd458e6bfdef492f856aa3bc01346ccc8c253f/skycultures/mongolian) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| Tibetana | Georg Zotti y Lyu Haocheng | [Stellarium, `tibetan`](https://github.com/Stellarium/stellarium/tree/0cdd458e6bfdef492f856aa3bc01346ccc8c253f/skycultures/tibetan) | CC BY-SA, sin versión indicada |
| India | Tanmoy Saha y la comunidad sanskrit-coders, en especial Vishvas Vasuki | [Stellarium, `indian`](https://github.com/Stellarium/stellarium/tree/0cdd458e6bfdef492f856aa3bc01346ccc8c253f/skycultures/indian) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| Siberiana | Alexander Wolf | [Stellarium, `russian_siberian`](https://github.com/Stellarium/stellarium/tree/0cdd458e6bfdef492f856aa3bc01346ccc8c253f/skycultures/russian_siberian) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| Babilónica (MUL.APIN) | Susanne M. Hoffmann | [Stellarium, `babylonian_mulapin`](https://github.com/Stellarium/stellarium/tree/0cdd458e6bfdef492f856aa3bc01346ccc8c253f/skycultures/babylonian_mulapin) | [CC BY-ND 4.0](https://creativecommons.org/licenses/by-nd/4.0/) |
| Árabe (al-Sufi) | Khalid Al-Ajaji | [Stellarium, `arabic_al-sufi`](https://github.com/Stellarium/stellarium/tree/0cdd458e6bfdef492f856aa3bc01346ccc8c253f/skycultures/arabic_al-sufi) | [CC BY-ND 4.0](https://creativecommons.org/licenses/by-nd/4.0/) |
| Occidental | Equipo de Stellarium | [Stellarium, `modern`](https://github.com/Stellarium/stellarium/tree/0cdd458e6bfdef492f856aa3bc01346ccc8c253f/skycultures/modern) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| Nórdica (Edda) | Jakob Eyermann, con Susanne M. Hoffmann y Sophie Marshall; varias figuras son de Jonas Persson | [Stellarium, `norse_edda`](https://github.com/Stellarium/stellarium/tree/0cdd458e6bfdef492f856aa3bc01346ccc8c253f/skycultures/norse_edda) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| Sami | Jonas Persson | [Stellarium, `sami`](https://github.com/Stellarium/stellarium/tree/0cdd458e6bfdef492f856aa3bc01346ccc8c253f/skycultures/sami) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| Bielorrusa | Alexander Wolf y Johan Meuris, a partir de Tsimafei Avilin | [Stellarium, `belarusian`](https://github.com/Stellarium/stellarium/tree/0cdd458e6bfdef492f856aa3bc01346ccc8c253f/skycultures/belarusian) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| Rumana | Mircea Lite, Radu Lodina y Ovidiu Ignat, Planetario de Baia Mare | [Stellarium, `romanian`](https://github.com/Stellarium/stellarium/tree/0cdd458e6bfdef492f856aa3bc01346ccc8c253f/skycultures/romanian) | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) |
| Macedonia | Vancho Stojkoski y Gjore Cenev | [Stellarium, `macedonian`](https://github.com/Stellarium/stellarium/tree/0cdd458e6bfdef492f856aa3bc01346ccc8c253f/skycultures/macedonian) | [GNU GPL v2.0](https://www.gnu.org/licenses/old-licenses/gpl-2.0.html) |
| Sarda | Giuseppe Putzolu, con investigación de Tonino Bussu y Marco Puddu | [Stellarium, `sardinian`](https://github.com/Stellarium/stellarium/tree/0cdd458e6bfdef492f856aa3bc01346ccc8c253f/skycultures/sardinian) | [GNU GPL v2.0](https://www.gnu.org/licenses/old-licenses/gpl-2.0.html) |
| Maorí | Dan Smale | [Stellarium, `maori`](https://github.com/Stellarium/stellarium/tree/0cdd458e6bfdef492f856aa3bc01346ccc8c253f/skycultures/maori) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| Boorong | John Morieson y Alex Cherney | [Stellarium, `boorong`](https://github.com/Stellarium/stellarium/tree/0cdd458e6bfdef492f856aa3bc01346ccc8c253f/skycultures/boorong) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| Hawaiana | Nainoa Thompson, a partir de Mau Piailug; Darren Kamalu, Christopher Blake y alumnos de Kamehameha Schools Kapalama | [Stellarium, `hawaiian_starlines`](https://github.com/Stellarium/stellarium/tree/0cdd458e6bfdef492f856aa3bc01346ccc8c253f/skycultures/hawaiian_starlines) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| Samoana | Jake Fitisemanu | [Stellarium, `samoan`](https://github.com/Stellarium/stellarium/tree/0cdd458e6bfdef492f856aa3bc01346ccc8c253f/skycultures/samoan) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| Tongana | Dan Smale | [Stellarium, `tongan`](https://github.com/Stellarium/stellarium/tree/0cdd458e6bfdef492f856aa3bc01346ccc8c253f/skycultures/tongan) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| Tahitiana (Ruanui) | Christine Briant, Libor Prokop, Regis Plichart y Thibaud Guillaud-Saumur, con Fa'afaite i te Ao Ma'ohi y Te Fare Hiroà no Vavau | [Stellarium, `ruanui_sky_tahiti_and_society_islands`](https://github.com/Stellarium/stellarium/tree/0cdd458e6bfdef492f856aa3bc01346ccc8c253f/skycultures/ruanui_sky_tahiti_and_society_islands) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| Anutana | Dan Smale | [Stellarium, `anutan`](https://github.com/Stellarium/stellarium/tree/0cdd458e6bfdef492f856aa3bc01346ccc8c253f/skycultures/anutan) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| Netwar | Dominik M. Ramík, con mayores de la isla Tanna | [Stellarium, `vanuatu_netwar`](https://github.com/Stellarium/stellarium/tree/0cdd458e6bfdef492f856aa3bc01346ccc8c253f/skycultures/vanuatu_netwar) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| Zulú | Suki Lock, para el Observatorio Astronómico Sudafricano (SAAO), con información de Auke Slotegraaf y aportes de Themba Matomela, Thembela Mantungwa y Mdumiseni Nxumalo | [Stellarium, `zulu`](https://github.com/Stellarium/stellarium/tree/0cdd458e6bfdef492f856aa3bc01346ccc8c253f/skycultures/zulu) | [CC BY-ND 4.0](https://creativecommons.org/licenses/by-nd/4.0/) |
| Xhosa | Suki Lock, para el Observatorio Astronómico Sudafricano (SAAO), con información de Auke Slotegraaf y aportes de Themba Matomela, Thembela Mantungwa y Mdumiseni Nxumalo | [Stellarium, `xhosa`](https://github.com/Stellarium/stellarium/tree/0cdd458e6bfdef492f856aa3bc01346ccc8c253f/skycultures/xhosa) | [CC BY-ND 4.0](https://creativecommons.org/licenses/by-nd/4.0/) |
| Khoi y san | Suki Lock, para el Observatorio Astronómico Sudafricano (SAAO), con información de Auke Slotegraaf y aportes de Themba Matomela, Thembela Mantungwa y Mdumiseni Nxumalo | [Stellarium, `khoi-san`](https://github.com/Stellarium/stellarium/tree/0cdd458e6bfdef492f856aa3bc01346ccc8c253f/skycultures/khoi-san) | [CC BY-ND 4.0](https://creativecommons.org/licenses/by-nd/4.0/) |
| Huave (ikoots) | Alessandro Lupo, con la gente de San Mateo del Mar | Alessandro Lupo, «Conoscenze astronomiche e concezioni cosmologiche dei Huave di San Mateo del Mar (Oaxaca, Messico)», p. 280 y figura 3, p. 282. https://rosa.uniroma1.it/rosa03/uomo/article/download/15958/15356/30935 | Datos con su cita. El artículo tiene derechos y no se incluye. |
| Kumiai | Michael Connolly | Michael Connolly, Maay Uuyow: Kumeyaay Cosmology, Shuluk, 2016, p. 43, citado en Wikipedia, «Kumeyaay astronomy». | CC BY-SA 4.0 (lista tomada de Wikipedia) |
| Rarámuri | Carl Lumholtz | Carl Lumholtz, Unknown Mexico, vol. 1, 1902. Dominio público, Proyecto Gutenberg 16426. Apartado «Star Legend». | Dominio público |
| Tepehuana | Carl Lumholtz | Carl Lumholtz, Unknown Mexico, vol. 1, 1902. Dominio público, Proyecto Gutenberg 16426. Capítulo XXIII. | Dominio público |
| Mixteca | Esther Katz, con la gente de San Pedro Yosotato | Esther Katz, «Astros, tiempo y ciclo de vida entre los mixtecos, Oaxaca, México», *Revista Anthropológicas* 28(1): 105-133, 2017, pp. 118-119. https://periodicos.ufpe.br/revistas/revistaanthropologicas/article/view/24006 | Datos con su cita. El artículo tiene derechos y no se incluye. |

### Culturas que no entraron

Se buscaron fuentes académicas con estrellas identificadas (no solo nombres) en diciembre de 2026, en la web, en Gutenberg y en las referencias de los artículos hallados. Lo que no tenga estrella identificada y cita verificable no entra.

| Cultura | Qué se halló | Resultado |
|---|---|---|
| Mixteca | Katz (2017), pp. 118-119: las Pléyades son *yukuu*, «montón de estrellas». Venus es *tiuun kà’nú*. | Entra con una figura. |
| Wixárika (huichol) | Nada en línea con estrellas identificadas. Neurath y el volumen 2 de Lumholtz (1902) tratan su ritual, pero el volumen 2 no está en Gutenberg y no se pudo revisar completo. | No entra. |
| Purépecha | Solo foros y notas de divulgación sobre el Año Nuevo y Orión, sin cita académica. | No entra. |
| Zapoteca | Alineaciones de Monte Albán y Mitla (Galindo Trejo y otros), pero ninguna figura de estrellas. | No entra. |
| Tsotsil y tseltal | Un blog da nombres para las Pléyades y el cinturón de Orión, pero sin la fuente académica a la vista (Vogt 1997, Tedlock 1992). | No entra; pendiente de revisar esas obras. |
| Otomí, mazahua, totonaca | Nada con estrellas identificadas. | No entra. |

### Datos del cielo

- Mares de la Luna: posición y diámetro, de la tabla [List of maria on the Moon](https://en.wikipedia.org/wiki/List_of_maria_on_the_Moon) de Wikipedia (CC BY-SA 4.0). El océano de las Tormentas va aproximado con tres manchas.
- [d3-celestial](https://github.com/ofrohn/d3-celestial), de Olaf Frohn: estrellas y Vía Láctea. BSD-3, texto en `public/datos/LICENCIA-d3-celestial.txt`.
- Catálogo Hipparcos (ESA, 1997; VizieR I/239): 42 estrellas que faltaban y el movimiento propio.
- VSOP87, de P. Bretagnon y G. Francou (Bureau des Longitudes, hoy IMCCE): órbitas de los planetas.
- Jean Meeus, *Astronomical Algorithms*, 2.ª ed.: fórmulas.
- Fred Espenak y Jean Meeus: diferencia entre la hora civil y la de los astros.
- [Skyfield](https://rhodesmill.org/skyfield/), de Brandon Rhodes, con DE440s del JPL: comprobación.

### Lugares y mapa

- [GeoNames](https://www.geonames.org/): 162 mil ciudades de más de mil habitantes, sus nombres en español y su zona horaria. CC BY 4.0, texto en `public/datos/LICENCIA-geonames.txt`.
- [Natural Earth](https://www.naturalearthdata.com/), escala 1:50m: costas y fronteras del mapa de culturas. Dominio público.
- Las zonas horarias y el horario de verano los calcula el navegador (`Intl`), sin otro servidor.

### Letras

[Alegreya Sans](https://github.com/huertatipografica/Alegreya-Sans), de Juan Pablo del Peral (Huerta Tipográfica), y Noto Sans, Noto Serif Tibetan y Noto Naskh Arabic, de Google. Recortadas a los signos que se usan. Todas con licencia OFL, incluida en `public/fuentes/`.

### Ideas y herramientas

- [Angular](https://angular.dev), para la página.
- La baraja de ideas de Uatu y Gambit, de André: cartas dis-019, dis-023, dis-110 y dis-126; en la etapa 2, dis-009 y dis-041 (vidrio), dis-065 (interfaz flotante), dis-077 (píldora deslizante), dis-082 (deslizador ilustrado), dis-093 (barra de vidrio) y dis-140 («Copiado»).
- [RemLam (@RemiH06)](https://github.com/RemiH06), de Bakery y Doll.
- Tres ideas de [iroFactory](https://github.com/RemiH06/iroFactory), de RemiH06 (MIT), adaptadas con código propio, sin copiar archivos: la cortina entre dos culturas (iro-020), la tinta de los nombres según el color del cielo (iro-004) y no animar con la pestaña oculta (iro-002).
- Claude, de Anthropic, en el código.
