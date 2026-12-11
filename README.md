# Mientras tanto, arriba

Pones un momento y un lugar, y sale el cielo exacto de entonces, contado por 41 culturas. Las mismas estrellas, otra historia.

Son 41, no todas: faltan, entre otras, la purépecha, la wixárika, la zapoteca, la mixteca y la inca, porque no se hallaron datos con estrellas identificadas.

**Estado:** etapa 1 de 2. Están el motor, los datos y tres estilos visuales. Falta elegir uno para seguir con la ciudad, la fecha, el mapa, el giro y la lámina.

## Abrirla

```powershell
npm install
npm start
```

Se abre en `http://localhost:4200`. Para ir directo a una vista: `#estilo=noche&cultura=maya&hora=21:00`. Los estilos son `noche`, `cianotipia` y `papel`; las culturas, los nombres de archivo de `public/datos/culturas/`.

Con la página abierta no se llama a ningún otro servidor: estrellas, culturas y letras van incluidas.

## Cómo está hecha

| Carpeta | Qué hay |
|---|---|
| `src/motor/` | Cálculos y dibujo, sin Angular. Cada fórmula dice en una línea qué hace y de qué capítulo de Meeus sale. |
| `src/motor/dibujo/` | El pintor común y los tres estilos. |
| `src/app/` | La página, en Angular. |
| `public/datos/` | Estrellas, Vía Láctea, planetas y un archivo por cultura, cada uno con sus autores, fuente y licencia adentro. |
| `datos/propias/` | Las cuatro culturas hechas para este proyecto: huave, kumiai, rarámuri y tepehuana. |
| `herramientas/` | Los programas de Python que prepararon los datos, las letras y la referencia de Skyfield. |
| `capturas/` | Las 9 vistas de los tres estilos. En `rondas/`, el antes y después de las dos rondas de corrección. |

## Comprobación

```powershell
npm test
```

Compara 10 estrellas, el Sol, la Luna y los cinco planetas contra Skyfield (efemérides DE421 del JPL) en cinco momentos: Guadalajara 2026, Ciudad de México 2015 con horario de verano, Sídney 2000, Quito 1999 y Ciudad de México 1950.

| Astro | Diferencia permitida | Diferencia mayor |
|---|---|---|
| Estrellas | 0.1° | 0.055° |
| Sol y planetas | 0.2° | 0.014° |
| Luna | 0.5° | 0.013° |

Skyfield solo sirve para comprobar; no forma parte de la página.

**Límites conocidos**
- Las estrellas no llevan movimiento propio. La diferencia mayor es de Alfa Centauri en 1950.
- Las alturas van sin refracción del aire.
- Dos figuras de Stellarium vienen sin estrellas y no se dibujan: 天田(牛宿), de la japonesa, y «Doce estados», de la coreana.
- Las descripciones largas de las culturas siguen en inglés.

## Herramientas y créditos

### Culturas

Cada archivo conserva su licencia original, no la del proyecto. A las de Stellarium con licencia modificable se les quitaron las ilustraciones y se les agregaron los nombres en español, con la traducción de Stellarium revisada.

- **CC BY-ND** (babilónica, árabe, zulú, xhosa, khoi y san): sus archivos están intactos en `public/datos/culturas/nd/` y se dibujan al vuelo. Su texto queda en su idioma.
- **CC BY-NC-SA** (maya): uso no comercial. Esta página no puede vender ni llevar anuncios.
- **Maya:** los especialistas no se ponen de acuerdo sobre dónde iban varias de estas figuras. Esta es la propuesta de Rodas-Quito y Mejuto.
- **Potawatomi:** saber tradicional del pueblo potawatomi, con etiquetas TK: de temporada, no comercial, creativa y voz de la comunidad. No se usan sus dibujos.

| Cultura | Autores | Fuente | Licencia |
|---|---|---|---|
| Mexica | Enrique Gómez Candelario | [Stellarium, `aztec`](https://github.com/Stellarium/stellarium/tree/0cdd458e6bfdef492f856aa3bc01346ccc8c253f/skycultures/aztec) | [GNU GPL v2.0](https://www.gnu.org/licenses/old-licenses/gpl-2.0.html) |
| Maya | Eduardo Rodas-Quito y Javier Mejuto, Universidad Nacional Autónoma de Honduras | [Stellarium, `maya`](https://github.com/Stellarium/stellarium/tree/0cdd458e6bfdef492f856aa3bc01346ccc8c253f/skycultures/maya) | [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) |
| Seri (comca'ac) | Raúl Pérez-Enríquez | [Stellarium, `seri`](https://github.com/Stellarium/stellarium/tree/0cdd458e6bfdef492f856aa3bc01346ccc8c253f/skycultures/seri) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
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

### Datos del cielo

- [d3-celestial](https://github.com/ofrohn/d3-celestial), de Olaf Frohn: estrellas y Vía Láctea. BSD-3, texto en `public/datos/LICENCIA-d3-celestial.txt`.
- Catálogo Hipparcos (ESA, 1997; VizieR I/239): 42 estrellas que faltaban.
- VSOP87, de P. Bretagnon y G. Francou (Bureau des Longitudes, hoy IMCCE): órbitas de los planetas.
- Jean Meeus, *Astronomical Algorithms*, 2.ª ed.: fórmulas.
- Fred Espenak y Jean Meeus: diferencia entre la hora civil y la de los astros.
- [Skyfield](https://rhodesmill.org/skyfield/), de Brandon Rhodes, con DE421 del JPL: comprobación.

### Letras

[Alegreya Sans](https://github.com/huertatipografica/Alegreya-Sans), de Juan Pablo del Peral (Huerta Tipográfica), y Noto Sans, Noto Serif Tibetan y Noto Naskh Arabic, de Google. Recortadas a los signos que se usan. Todas con licencia OFL, incluida en `public/fuentes/`.

### Ideas y herramientas

- [Angular](https://angular.dev), para la página.
- La baraja de ideas de Uatu y Gambit, de André: cartas dis-019, dis-023, dis-110 y dis-126.
- [RemLam (@RemiH06)](https://github.com/RemiH06), de Bakery y Doll.
- Claude, de Anthropic, en el código.
