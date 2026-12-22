# Estado

Al 22 de diciembre de 2026.

**Publicado:** `86e62d5`, en https://andre-bhp.github.io/mientras-tanto-arriba/

**Hecho, con commit local y sin publicar:** lo que sigue a `86e62d5` en `git log origin/main..HEAD`.
- Carga: primera pantalla escrita en el HTML.
- Panel de culturas por tandas y mapa en capas.
- Tres rondas de calificación de diseño, con sus correcciones. Ver `CALIFICACION.md`.
- Lo que se decidió sin preguntar está en `DECISIONES.md`.

**Siguiente paso:** medir a solas `node fluidez.mjs escritorio` en `.pruebas` (arrastrar bajó de 60 a unos 41 fps; ver `CALIFICACION.md`). Si sigue abajo de 55, buscar la causa en lo que cambió desde `79cd72e`. Repetir `barrido`, `a11y` y los recorridos. Luego, el sí de André para subir a `main`. Después: push normal, esperar el despliegue de Pages, medir la publicada y llenar la columna «Publicada nueva» de `CALIFICACION.md`.
