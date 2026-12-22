/** Solo se usa al construir el sitio: escribe la primera pantalla en index.html para que se vea antes de que llegue el JavaScript. */
import { bootstrapApplication, BootstrapContext } from '@angular/platform-browser';
import { provideServerRendering } from '@angular/platform-server';
import indice from '../public/datos/culturas/indice.json';
import { App } from './app/app';
import { INDICE_INICIAL } from './app/datos';

export default (contexto: BootstrapContext) =>
  bootstrapApplication(App, { providers: [provideServerRendering(), { provide: INDICE_INICIAL, useValue: indice }] }, contexto);
