# Encargo: Mientras tanto, arriba

Se un cavernícola. Sin preámbulos. Sin despedidas. Sin frases de relleno. Nunca narres lo que vas a hacer. Acción primero; explícame solo si te pregunto.

Arthemis · 10 de diciembre de 2026.

## Lo que pidió André
- «Que esté bien bonito», con constelaciones de culturas de todo el mundo.
- Más culturas mexicanas. **La maya va sí o sí.**
- Sin APIs externas: «quiero que hagamos nosotros las cosas».
- Que no se llame «cielo». El nombre es **Mientras tanto, arriba**; corto, **Arriba**.

## Qué es
Naciste, te casaste, perdiste el camión. ¿Y mientras tanto, arriba? Pones fecha, hora y ciudad y sale el cielo exacto de ese momento. Cambias de cultura y las mismas estrellas cuentan otra historia. Te llevas la lámina en PNG.

No hay registro, servidor ni base de datos.

## Qué significa «nosotros»
- **Cero llamadas a otros servidores** con la página abierta. Todo va incluido: datos, fuentes y mapa. Ya cargada, funciona sin internet.
- **Cálculos propios en TypeScript, sin librería de astronomía ni de fechas:** día juliano, tiempo sidéreo, precesión, altura y acimut, y Sol, Luna y planetas con las fórmulas de Meeus, *Astronomical Algorithms*. Explicar cada fórmula en una línea: André debe poder defenderla.
- **Dibujo propio en canvas.** Sin librería de mapas ni de gráficas.
- **Horarios:** las reglas de zona horaria ya vienen en el navegador (`Intl`). México quitó el horario de verano en 2022.
- **Ciudades:** archivo propio sacado de `cities15000.zip` de GeoNames (CC BY 4.0), solo con nombre, país, coordenadas y zona.
- Angular sí se usa: es el stack de André.
- Skyfield, en Python, solo para comprobar los cálculos. No forma parte de la página.
- Las posiciones de las estrellas vienen de un catálogo. Eso no se puede inventar.

## Culturas: 41
### 37 de Stellarium, 1,617 constelaciones
Repo `https://github.com/Stellarium/stellarium`, carpeta `skycultures/`, commit `0cdd458e6bfdef492f856aa3bc01346ccc8c253f`. Usar `git clone --filter=blob:none --sparse`: el repo es grande. Cada carpeta trae `index.json` (líneas por número Hipparcos), `description.md` (historia, fuentes y licencia) y casi siempre `territory.geojson` (zona en el mapa).

- **América (10):** `aztec`, `maya`, `seri`, `tikuna`, `tukano`, `tupi`, `northern_andes`, `navajo`, `potawatomi`, `inuit`
- **Asia (9):** `chinese`, `japanese`, `korean`, `mongolian`, `tibetan`, `indian`, `russian_siberian`, `babylonian_mulapin`, `arabic_al-sufi`
- **Europa (7):** `modern`, `norse_edda`, `sami`, `belarusian`, `romanian`, `macedonian`, `sardinian`
- **Oceanía (8):** `maori`, `boorong`, `hawaiian_starlines`, `samoan`, `tongan`, `ruanui_sky_tahiti_and_society_islands`, `anutan`, `vanuatu_netwar`
- **África (3):** `zulu`, `xhosa`, `khoi-san`

Los nombres en español están en `po/stellarium-skycultures/es.po` del mismo repo. Revisarlos: «Hole-backed Caiman» salió como «Caimán con orificio».

**Licencias que cambian lo que se puede hacer**
- **CC BY-ND** (`babylonian_mulapin`, `arabic_al-sufi`, `zulu`, `xhosa`, `khoi-san`): no se puede publicar una versión modificada. Dejar `index.json` intacto y dibujarlo al vuelo. No traducir ni recortar su texto: mostrarlo en su idioma original.
- **CC BY-NC-SA** (`maya` y los dibujos de `potawatomi`): solo uso no comercial. La página no puede vender ni llevar anuncios. `potawatomi` pide además respetar sus etiquetas de conocimiento tradicional: leerlas antes de usarla.
- **Fuera:** `egyptian` (los propios encargados de Stellarium dicen que está mayormente mal), `kamilaroi`, `lokono`, `arabic_indigenous` y `arabic_arabian_peninsula` (BY-NC-ND), y las variantes repetidas de la china y la occidental.

### 4 hechas por nosotros, todas de México
Mismo formato que Stellarium, en `datos\propias\`. Cada una con su fuente en el archivo.

**Huave (ikoots), San Mateo del Mar, Oaxaca.** Fuente: Alessandro Lupo, «Conoscenze astronomiche e concezioni cosmologiche dei Huave di San Mateo del Mar», p. 280, y las líneas de su figura 3 (`https://rosa.uniroma1.it/rosa03/uomo/article/download/15958/15356/30935`, PDF p. 14 a 16). Trabajo de campo de 1979 y 1980. Transcribí la lista viendo la página:

| Nombre | Significado | Estrellas |
|---|---|---|
| šikip | Pléyades | Pléyades |
| mahcoy | pelícano | α γ δ ε θ Tauri |
| roob | instrumento sagrado o candelabro | δ ε ζ η θ Orionis y M42 |
| miwïil roob | cola de roob | α Canis Majoris |
| mankwerna | yunta de bueyes | α β Geminorum |
| kïnč | cangrejo | δ ε ζ η ρ σ Hydrae |
| pilaw | cangrejo | γ δ Cancri y M44 (dudosa en la fuente) |
| nepep | tirador, cazador | α γ ε ζ η μ Leonis |
| markesand | marquesina, adorno sagrado | β γ δ ε Corvi |
| napïp | escorpión | α β δ ε ζ η θ ι κ λ μ ν π ρ σ τ Scorpii |
| šikwïw | venado | δ ε ζ λ φ Sagittarii |
| krus okas | cruz de estrellas | α β γ δ Crucis |
| krus nimeeč | cruz del diablo | β ε ι Carinae y δ Velorum |
| eskalera | escalera | α β Centauri |
| ndïik | serpiente | α β γ δ η Cassiopeiae y otra serie (α γ δ ε ζ η ν ξ) sin constelación escrita en la fuente: comprobar en la figura 3 |
| krus okas am kalïy | cruz de estrellas del norte | α β γ η Ursae Minoris |
| pilmïik | caballito de mar | θ ι κ ο υ 23 Ursae Majoris, α 38 Lyncis y 21 Leonis Minoris |

Otras 9 (garza, araña, jaguar, muñeca, cabeza de toro, pato, zorra, tarántula y tres estrellas) tienen nombre pero no lugar conocido. Contarlo en su ficha: son las que se olvidaron. No ubicarlas.

**Kumiai, Baja California y California.** Fuente: Michael Connolly, *Maay Uuyow: Kumeyaay Cosmology*, 2016, p. 43, citado en Wikipedia («Kumeyaay astronomy»). Son 19, pero la fuente solo dice a qué constelación occidental equivalen. **No inventar líneas:** iluminar la zona y poner el nombre. Sí tienen estrellas claras Emuu (borrego cimarrón, cinturón de Orión), Hachaa (seis niñas que ríen, Pléyades) y Shallymat (brazo, Osa Mayor). Revisar la lista completa en el artículo.

**Rarámuri, Chihuahua.** Fuente: Carl Lumholtz, *Unknown Mexico*, vol. 1, 1902 (dominio público, Gutenberg 16426). Tres mujeres que huían al cielo quedaron clavadas por las flechas de un hombre: son las tres estrellas del cinturón de Orión. Él se volvió coyote.

**Tepehuana, Durango y Chihuahua.** Misma fuente, capítulo XXIII. Las Pléyades son mujeres que subieron al cielo; las tres del cinturón de Orión son venados.

Estas cuatro, más `aztec`, `maya` y `seri`, dan **7 culturas presentes en México**. Son de épocas y fuentes distintas: cada ficha dice de cuándo y de quién viene el dato.

### La maya: aviso obligatorio
La versión de Stellarium (Eduardo Rodas-Quito y Javier Mejuto, Universidad Nacional Autónoma de Honduras) **está en disputa**. Stellarium la ocultó de sus descargas porque otros especialistas no aceptan dónde coloca varias constelaciones; los autores la defienden (issue 4197 del repo). Se usa así:
- Nota visible en la ficha: «Los especialistas no se ponen de acuerdo sobre dónde iban varias de estas figuras. Esta es la propuesta de Rodas-Quito y Mejuto.»
- En primer plano, las cuatro que sus fuentes ubican por estrellas concretas: Tortuga (cinturón de Orión), Fuego primordial (Alnitak, Saiph y Rigel), Pecaríes (Cástor y Pólux) y Escorpión (con el aguijón cerca de Antares).
- Las demás, del Códice de París, con línea punteada y la marca «ubicación en debate».

También la mexica: su ficha dice que la interpretación de algunas sigue en discusión.

## Estrellas
`data/stars.8.json` y `data/mw.json` (Vía Láctea) de `ofrohn/d3-celestial` (BSD-3), solo como datos. 41,411 estrellas con HIP en `id`, magnitud, color `bv` y ascensión recta de -180 a 180 grados.

Faltan 27 que usan las culturas: navajo 15, northern_andes 5, boorong 2, indian 2, chinese 1, macedonian 1 y romanian 1. Tomarlas del catálogo Hipparcos (VizieR I/239). Si una no aparece, omitir ese tramo y anotarlo.

Las líneas pueden traer textos de estilo mezclados con los números: no son estrellas.

## Cómo se ve
### Reglas
- El cielo manda: ocupa toda la pantalla. Los controles se apartan.
- **Un solo momento animado:** al cambiar de cultura, las estrellas no se mueven, las líneas se borran y las nuevas se trazan de estrella a estrella en 1.2 a 1.8 s. Esa es la idea del proyecto; lo demás, quieto.
- Tamaño por brillo y color real según `bv`. Nada de estrellas al azar.
- Si era de día, decirlo: «Era de día. Estas estrellas estaban detrás de la luz.»
- La cultura se elige en un mapa del mundo (Natural Earth, dominio público) con su territorio marcado, y también en una lista. México se puede acercar: ahí hay 7 muy juntas. La que no traiga territorio lleva un punto, con su fuente.
- Al tocar una constelación: nombre original, traducción, historia corta y de dónde sale.
- Nombres con su escritura. Fuentes autoalojadas, de licencia abierta, que cubran chino, japonés, coreano, tibetano, árabe y los signos š, č, ï.

### Qué evitar
- Fondo negro con un acento neón, degradados morados y tarjetas de vidrio.
- Serif sobre crema, etiquetas en mayúsculas espaciadas y letra monoespaciada en los datos.
- Disfraces: grecas, plumas, pinceladas «orientales». Cada cultura se distingue por su nombre, su trazo y su color.
- Emojis.

### Tres estilos para que André elija
Mismo motor y misma composición:
- **A. Noche real:** el color sale de la altura del Sol: atardecer, crepúsculo o noche cerrada. Vía Láctea suave.
- **B. Cianotipia:** azul de Prusia, trazo blanco y grano de papel, como fotografía revelada con sol.
- **C. Papel perforado:** cada estrella es un agujero en papel con luz cálida detrás. Las líneas son el hilo que las cose.

Cartas: `python C:/Users/andre/OneDrive/Documentos/Baraja/Uatu/motor/uatu.py baraja --ver dis-019 dis-023 dis-110 dis-126`.

## Etapas
### 1. Motor y tres estilos. Parar aquí.
1. Proyecto en `C:\dev\Arriba`: Angular standalone, signals, CSS propio, git local. El motor del cielo en un módulo sin Angular: lo reutilizará la Galaxia de poemas, que viene después. No empezarla.
2. Script que prepara los datos: un archivo por cultura, con autores, fuente y licencia adentro.
3. Cálculos y pruebas.
4. Los tres estilos, con un botón temporal para cambiar.
5. Capturas en `capturas\`, todas con la misma fecha, Guadalajara, 21:00: cada estilo en 1440×900 y 390×844 con la maya; y cada estilo en 1440×900 con la huave. Son 9. Elegir una fecha en que Orión se vea alto.
6. Aviso de 4 líneas a Arthemis (`local_639e4801-497d-49ad-a9ee-64d0a8617441`). **Esperar a que André elija.**

### 2. Producto, con el estilo elegido
1. Fecha, hora y ciudad, con mensaje claro si la ciudad no está en la lista: se pueden escribir coordenadas.
2. Mapa de culturas, lista e historias.
3. Cambio de cultura animado.
4. Control para mover la hora y ver girar el cielo.
5. Lámina PNG de 2400×3000 con lugar, fecha, cultura y crédito.
6. Enlace para compartir con los datos después de `#`, nunca en `?`.
7. Página de créditos.

## Terminado cuando
- 10 estrellas brillantes en 5 fechas y lugares difieren menos de 0.1 grados de Skyfield, sin refracción; Sol y planetas, menos de 0.2; Luna, menos de 0.5. Incluir hemisferio sur, ecuador, México antes y después de 2022 y una fecha de 1950.
- En la pestaña de red del navegador, ninguna petición sale a otro dominio.
- Las 41 culturas abren sin errores de consola y sin cuadros vacíos en los nombres.
- 390 px sin scroll horizontal, uso con teclado y contraste AA.
- Con «reducir movimiento», cambia sin animación.
- Girar el cielo toma menos de 33 ms por cuadro con la CPU reducida 4 veces en Chrome.
- Dos rondas de dis-110, con antes y después.

## Créditos
README y página, en «Herramientas y créditos»: cada cultura con autores, fuente y licencia; Stellarium, d3-celestial, Hipparcos, GeoNames, Natural Earth, Lupo, Connolly, Lumholtz, fuentes, baraja de Uatu y Gambit, y RemiH06. Cada archivo de datos conserva su licencia original, no la del proyecto.

## Qué no hacer
- No publicar, crear repo en GitHub ni hacer push: lo decide André.
- No inventar nombres, historias, líneas ni ubicaciones. Sin fuente, no va.
- No decir «todas las culturas»: son 41. Faltan, entre otras, purépecha, wixárika, zapoteca, mixteca e inca: no se hallaron datos con estrellas identificadas.
- No subir el PDF de Lupo al repo: tiene derechos. Solo el enlace y los datos con su cita.
- No tocar otros proyectos.
