# Decisiones

Tomadas sin André entre el 20 y el 22 de diciembre de 2026. Cada una dice por qué y cómo deshacerla. Los commits están en `git log`.

| Decisión | Por qué | Cómo se deshace |
|---|---|---|
| La primera pantalla va escrita en el HTML (prerender de una ruta) y la página arranca después de mostrarla | En la publicada, el texto tardaba 2.7 s en Lighthouse móvil; la meta es menos de 2.5 s | `git revert 2a83630` |
| La lista de culturas entra de 5 en 5 | El panel tardaba más de lo que se nota al tocar | `POR_TANDA` en `panel-culturas.ts` |
| El programa se baja después de mostrar la primera pantalla | Competía por la red con ella: el texto principal tardaba casi el doble en Lighthouse móvil | `git revert 23ccde9` |
| Lo de adentro del panel aparece dos cuadros después de abrirlo, y el mapa se prepara en trozos | Todo junto trababa el toque más de 50 ms en un celular lento y en PC | `git revert 67efcfc 23ccde9` |
| El mapa guarda mar, tierra y fronteras en una capa | Al pasar el puntero se repintaba todo | `git revert 79cd72e` |
| Franja de bienvenida en vez de diálogo | El diálogo tapaba el cielo, y el encargo dice «el cielo manda» | Sale de `5413840`: bloque `.bienvenida` en `app.html` y `recibe` en `app.ts` |
| En el teléfono, los controles en una hoja plegable | Ocupaban más de la mitad de la pantalla | `.pie` y `abierta` en `app.html`, `app.css` y `app.ts` |
| «Dejar correr la noche» y «Ahora» | Mostrar que el cielo se mueve sin tener que arrastrar. El encargo pide un solo momento animado, el cambio de cultura: esto solo se mueve si se pide, y se detiene al amanecer | Quitar `correr()` y su botón |
| Las líneas se trazan una vez al entrar | Se entiende la idea sin tocar nada. No corre sin worker ni con «reducir movimiento» | `elegirCultura()` en `app.ts`, donde dice «La primera vez no hay nada que borrar» |
| El cielo gira hacia la figura elegida (0.65 s) | Se leía la historia de una figura que no se veía | `camaraFigura()` y `viaje` en `app.ts` |
| Rumbo inicial: hacia donde hay más figuras, si el enlace no trae uno | Mirando al sur, algunas culturas abrían casi vacías | `mejorRumbo()` en `app.ts` |
| El mapa rellena solo la cultura elegida y abre en México si la cultura es mexicana | Los territorios encimados eran una maraña | `mapa.ts` y `panel-culturas.ts` |
| En pantallas de 1280 px o más, la barra de abajo va en un renglón y el horizonte sube | Las tarjetas tapaban el horizonte y los rumbos | Regla `min-width: 1280px` en `app.css` y `sueloPc` en `app.ts` |
| Nombres occidentales en español de uso corriente, latín debajo | La fuente traía «Gran Oso» o «Serpiente marina», que nadie usa | `modern` en `herramientas/correcciones_es.json` |
| Introducción maya reescrita y nota del Códice Maya de México | La traducción era torpe y el dato del códice Grolier estaba viejo | `INTRODUCCIONES` y `NOTAS` en `preparar_culturas.py` |
| Mares de la Luna como croquis | La Luna era un disco plano. Una foto pesaría más y pediría otra licencia | `MARES` en `dibujo/base.ts` |

## Lo que espera a André

- **Publicar.** Los commits posteriores a `86e62d5` están solo en esta computadora. Falta su sí para subirlos.
