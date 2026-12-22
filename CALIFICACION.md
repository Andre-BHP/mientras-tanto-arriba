# Calificación

22 de diciembre de 2026. Versión local, sin publicar. Código medido y probado: `67efcfc`. Lo que sigue a ese commit son solo documentos.

| Nota | Resultado | Meta |
|---|---|---|
| A: medible | **94 de 100** | 95, no se alcanzó por un punto |
| B: gusto de André | **82 de 100** | 90, no se alcanzó |

## Antes y después

A la izquierda, la publicada (`86e62d5`). A la derecha, la local.

### PC, 1440 px

![PC: publicada a la izquierda, local a la derecha](capturas/antes-y-despues-1440.png)

### Celular, 390 px

![Celular: publicada a la izquierda, local a la derecha](capturas/antes-y-despues-390.png)

### Números

Las dos versiones servidas en la misma computadora, alternadas, 5 corridas de cada una. Cada número es la mediana. En las filas de «el peor» y «tarea más larga», es la mediana del peor caso de cada corrida.

| Medida (mediana) | Publicada | Local | Cambio | Meta |
|---|---|---|---|---|
| **Celular: Moto G simulado, 4G lento** | | | | |
| Lighthouse | 93 | 100 | mejor | 95 o más |
| LCP | 3097 ms | 1653 ms | mejor | menos de 2500 |
| Primer texto a la vista | 1504 ms | 753 ms | mejor | - |
| Speed Index: qué tan pronto se ve completa | 1879 ms | 2306 ms | **peor** | - |
| TBT | 47 ms | 16 ms | mejor | menos de 200 |
| CLS | 0.005 | 0 | mejor | menos de 0.1 |
| Llega el cielo | 5886 ms | 5697 ms | mejor | - |
| El botón «Cambiar» responde | 5669 ms | 5584 ms | mejor | - |
| **Celular, CPU 4 veces más lento** | | | | |
| Arrastrar el cielo | 60 fps | 60 fps | igual | 30 |
| Arrastrar el cielo, toque (INP) | 16 ms | 24 ms | **peor** | menos de 200 |
| Mover la hora | 57 fps | 59 fps | mejor | 30 |
| Mover la hora, toque (INP) | 48 ms | 80 ms | **peor** | menos de 200 |
| Arrastrar con cortina, toque (INP) | 16 ms | 32 ms | **peor** | menos de 200 |
| Cambiar de cultura, tarea más larga | 132 ms | 0 ms | mejor | 50 |
| Abrir la cortina, cuadro lento (p95) | 17 ms | 33 ms | **peor** | - |
| Abrir la cortina, tarea más larga | 108 ms | 0 ms | mejor | 50 |
| Panel de culturas, toque: mediana | 112 ms | 64 ms | mejor | menos de 200 |
| Panel de culturas, toque: el peor | 168 ms | 136 ms | mejor | menos de 200 |
| Panel de comparar, toque: el peor | 160 ms | 120 ms | mejor | menos de 200 |
| Panel de culturas, tarea más larga | 129 ms | 61 ms | mejor | 50 |
| Panel de comparar, tarea más larga | 116 ms | 68 ms | mejor | 50 |
| **PC, 1440 × 900** | | | | |
| Lighthouse | 100 | 100 | igual | 95 o más |
| LCP | 670 ms | 403 ms | mejor | menos de 2500 |
| Speed Index | 636 ms | 726 ms | **peor** | - |
| Arrastrar el cielo* | 60 fps | 60 fps | igual | 55 |
| Arrastrar el cielo, toque (INP)* | 16 ms | 40 ms | **peor** | menos de 200 |
| Mover la hora* | 57 fps | 58 fps | igual | 55 |
| Mover la hora, toque (INP)* | 96 ms | 48 ms | mejor | menos de 200 |
| Arrastrar con cortina, toque (INP)* | 16 ms | 40 ms | **peor** | menos de 200 |
| Cambiar de cultura, tarea más larga* | 124 ms | 0 ms | mejor | 50 |
| Cambiar de cultura, cuadro lento (p95)* | 18 ms | 33 ms | **peor** | - |
| Abrir la cortina, cuadro lento (p95)* | 17 ms | 33 ms | **peor** | - |
| Abrir la cortina, tarea más larga* | 67 ms | 0 ms | mejor | 50 |
| Panel de culturas, toque: el peor* | 160 ms | 88 ms | mejor | menos de 200 |
| Panel de culturas, tarea más larga* | 122 ms | 0 ms | mejor | 50 |
| Panel de comparar, tarea más larga* | 151 ms | 54 ms | mejor | 50 |

\* Con la CPU 4 veces más lenta, también en PC.

**Las tres medidas que habían empeorado ya igualan o mejoran a la publicada:** LCP en celular, peor toque del panel y arrastre en celular. Los 2295 ms y 120 ms de antes se midieron por internet y en otra tanda: no son comparables con esta tabla.

**Lo que sigue peor que la publicada: 10 filas.**

- El toque tarda de 8 a 32 ms más al arrastrar, en celular y en PC, y al mover la hora en celular. Sigue muy por debajo de 200 ms.
- El Speed Index sube en celular y en PC: el texto llega antes, pero la página tarda más en verse completa según Lighthouse. El cielo llega casi igual en las dos.
- Al cambiar de cultura en PC y al abrir la cortina, los cuadros más lentos pasan de 17 a 33 ms. A cambio ya no hay una pausa larga.

La regla de la noche pide que ninguna medida empeore. **No se cumple del todo**; André decide si lo acepta.

## Nota A: medible

| Parte | Puntos | Por qué |
|---|---|---|
| Carga | 20 de 20 | Cumple las cuatro metas |
| Fluidez | 17 de 20 | Cumple fps y toque. Quedan tareas de más de 50 ms al abrir los paneles: 61 y 68 en celular, 54 en PC. En corridas sueltas hubo más largas |
| Funciona todo | 18 de 20 | Recorridos completos, 42 de 42 culturas y sin worker, sin errores. Todo en Chromium: no se probó en un teléfono real, Safari ni Firefox |
| Accesible | 14 de 15 | axe con 0 fallas en 16 estados, teclado, movimiento reducido y zoom de 200 %. No se probó con lector de pantalla |
| Se adapta | 15 de 15 | Nada encimado ni fuera en 11 tamaños, de 320 a 1920 px |
| Orden | 10 de 10 | 228 de 228 pruebas, créditos en el README, sin secretos ni emojis |
| **Total** | **94 de 100** | La puso quien construyó, con las metas de la noche. Meta: 95. No es de un calificador aparte |

## Nota B: gusto de André

La puso cada vez un calificador distinto, que no construyó nada y juzgó con capturas. Meta: 90. **No se alcanzó.**

| Ronda | Nota | Peores defectos | Qué se hizo |
|---|---|---|---|
| 1 | 74 | Diálogo sobre el cielo, poco cielo en el teléfono, nombres encimados, líneas perdidas de día, control de hora chico | Corregidos |
| 2 | 79 | Atardecer ilegible, cielo pobre al moverse, primera pantalla común, ficha de una figura que no se ve, mapa de México confuso | Corregidos, salvo la primera pantalla, que mejoró en parte |
| 3 | **82** | Primera pantalla sin asombro, controles sobre el horizonte en PC, nombres lejos de su figura, figura elegida cortada, nombres occidentales sin español | Los tres últimos corregidos; los dos primeros, en parte. **No se volvió a calificar** |

Queda pendiente: Vía Láctea con más textura, tarjetas de PC más ligeras, título propio en la lámina y un color distinto por cultura en la lista.

Los arreglos de rendimiento posteriores no cambian esta nota: ya se usaron las 3 rondas.
