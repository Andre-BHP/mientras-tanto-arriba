import { bootstrapApplication } from '@angular/platform-browser';
import { App } from './app/app';
import { appConfig } from './app/app.config';
import { EntradaIndice, INDICE_INICIAL } from './app/datos';

/** Arranca la página. Va en un archivo aparte que main.ts pide cuando la primera pantalla ya se ve. */
export async function arrancar(indice: Promise<EntradaIndice[] | null>): Promise<void> {
  await bootstrapApplication(App, { ...appConfig, providers: [...appConfig.providers, { provide: INDICE_INICIAL, useValue: await indice }] });
}
