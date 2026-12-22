# Calificación

22 de diciembre de 2026. Versión local, sin publicar.

## Nota B: gusto de André

La puso cada vez un calificador distinto, que no construyó nada y juzgó con capturas. Meta: 90. **No se alcanzó.**

| Ronda | Nota | Peores defectos | Qué se hizo |
|---|---|---|---|
| 1 | 74 | Diálogo sobre el cielo, poco cielo en el teléfono, nombres encimados, líneas perdidas de día, control de hora chico | Corregidos |
| 2 | 79 | Atardecer ilegible, cielo pobre al moverse, primera pantalla común, ficha de una figura que no se ve, mapa de México confuso | Corregidos, salvo la primera pantalla, que mejoró en parte |
| 3 | **82** | Primera pantalla sin asombro, controles sobre el horizonte en PC, nombres lejos de su figura, figura elegida cortada, nombres occidentales sin español | Los tres últimos corregidos; los dos primeros, en parte. **No se volvió a calificar** |

Queda pendiente: Vía Láctea con más textura, tarjetas de PC más ligeras, título propio en la lámina y un color distinto por cultura en la lista.

## Nota A: medible

**Sin nota final**: falta repetir Lighthouse y los recorridos después del último arreglo. Medido el 22 de diciembre, con el equipo a menos de 35 % antes de cada corrida:

| Medida | Publicada (`86e62d5`) | Local (`b050341`) | Meta |
|---|---|---|---|
| Lighthouse móvil, mediana de 3 | 98 | 98 | 95 |
| LCP móvil | 2295 ms | 2405 ms | menos de 2500 |
| TBT móvil | 63 ms | 17 ms | menos de 200 |
| Lighthouse escritorio | 100 (medida anterior) | 100 | 95 |
| Panel de culturas, CPU 4x, celular: mediana / peor | 80 / 120 ms | 56 / 168 ms | menos de 200 |
| Arrastrar el cielo, celular | 60 fps | 54 fps | 30 |
| Arrastrar el cielo, PC | 60 fps | 39 a 43 fps; **60 con el arreglo** | 55 |
| Mover la hora, PC | 57 fps | 39 a 46 fps; **más de 55 con el arreglo** | 55 |

La publicada se midió por internet y la local en esta computadora: la carga no es comparable del todo.

**Regresión corregida:** en PC, arrastrar y mover la hora habían empeorado. Se quitaron el grano y las estrellas más tenues durante el movimiento y volvieron a pasar de 55 fps. Es una sola corrida. Quedan tareas de 62 y 70 ms al cambiar de cultura y al abrir la cortina (meta: ninguna de más de 50); la publicada llegaba a 101.

Pruebas: 228 de 228; axe 0 fallas en 16 estados; nada encimado en 11 tamaños; recorridos completos con worker y sin él. Las 42 culturas abrieron sin errores antes de los últimos arreglos.
