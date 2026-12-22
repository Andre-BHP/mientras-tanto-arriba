import { bootstrapApplication } from '@angular/platform-browser';
import { App } from './app/app';
import { appConfig } from './app/app.config';
import { EntradaIndice, INDICE_INICIAL } from './app/datos';

/** El índice de culturas ya viene en camino (index.html lo precarga). Si tarda, la página arranca sin él y lo pide después. */
const indice = Promise.race([
  fetch('datos/culturas/indice.json').then((r): Promise<EntradaIndice[]> | null => (r.ok ? r.json() : null)).catch(() => null),
  new Promise<null>((ok) => setTimeout(() => ok(null), 1000)),
]);

/**
 * Primero se ve la primera pantalla, que ya viene en el HTML; el trabajo pesado empieza cuando el navegador avisa que ya la mostró.
 * Con la pestaña oculta, o si el navegador no da ese aviso, no hay nada que esperar.
 */
const vista = new Promise<void>((ok) => {
  if (document.hidden || !PerformanceObserver.supportedEntryTypes?.includes('paint')) return ok();
  new PerformanceObserver((l, o) => {
    if (!l.getEntriesByName('first-contentful-paint').length) return;
    o.disconnect();
    ok();
  }).observe({ type: 'paint', buffered: true });
  setTimeout(ok, 1000);
});

Promise.all([indice, vista])
  .then(([i]) => bootstrapApplication(App, { ...appConfig, providers: [...appConfig.providers, { provide: INDICE_INICIAL, useValue: i }] }))
  .catch((err) => console.error(err));
