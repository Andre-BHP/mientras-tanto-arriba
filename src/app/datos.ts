import { Injectable } from '@angular/core';
import { SeriesPlanetas } from '../motor/astros';
import { ConstelacionCruda, Cultura, FichaCultura, leerCultura } from '../motor/cultura';
import { ViaLactea } from '../motor/dibujo/base';
import { Catalogo, crearCatalogo } from '../motor/firmamento';

export interface EntradaIndice {
  id: string;
  nombre: string;
  lugar: string;
  continente: string;
  mexico: boolean;
  constelaciones: number;
}

export interface Base {
  catalogo: Catalogo;
  series: SeriesPlanetas;
  via: ViaLactea;
  indice: EntradaIndice[];
}

/** Trae los archivos propios del sitio. Nunca pide nada a otro servidor. */
@Injectable({ providedIn: 'root' })
export class Datos {
  private readonly culturas = new Map<string, Promise<Cultura>>();
  private baseCargada?: Promise<Base>;

  base(): Promise<Base> {
    return (this.baseCargada ??= this.cargarBase());
  }

  cultura(id: string): Promise<Cultura> {
    let c = this.culturas.get(id);
    if (!c) this.culturas.set(id, (c = this.cargarCultura(id)));
    return c;
  }

  private async cargarBase(): Promise<Base> {
    const [estrellas, via, planetas, indice] = await Promise.all([
      this.abrir('estrellas.json'), this.abrir('via-lactea.json'), this.abrir('planetas.json'), this.abrir('culturas/indice.json'),
    ]);
    return {
      catalogo: crearCatalogo(estrellas),
      via: { ancho: via.ancho, alto: via.alto, brillo: Uint8Array.from(atob(via.brillo), (x) => x.charCodeAt(0)) },
      series: planetas.planetas,
      indice,
    };
  }

  private async cargarCultura(id: string): Promise<Cultura> {
    const ficha: FichaCultura = await this.abrir(`culturas/${id}.json`);
    const crudas: ConstelacionCruda[] = ficha.constelaciones ?? (await this.abrir(`culturas/${ficha.original}/index.json`)).constellations;
    return leerCultura(ficha, crudas, (await this.base()).catalogo);
  }

  private async abrir(ruta: string) {
    const r = await fetch(`datos/${ruta}`);
    if (!r.ok) throw new Error(`No se pudo abrir ${ruta} (${r.status})`);
    return r.json();
  }
}
