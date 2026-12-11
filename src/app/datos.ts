import { Injectable } from '@angular/core';
import { SeriesPlanetas } from '../motor/astros';
import { ConstelacionCruda, Cultura, FichaCultura, leerCultura } from '../motor/cultura';
import { ViaLactea } from '../motor/dibujo/base';
import { anillosGeojson, DatosMapa } from '../motor/dibujo/mapa';
import { Catalogo, crearCatalogo } from '../motor/firmamento';
import { leerLugares, Lugares } from '../motor/lugares';

export interface EntradaIndice {
  id: string;
  nombre: string;
  lugar: string;
  continente: string;
  mexico: boolean;
  autores: string;
  fuente: string;
  licencia: { nombre: string; url?: string | null; modificable: boolean };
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
  private lugaresCargados?: Promise<Lugares>;
  private mapaCargado?: Promise<DatosMapa>;

  base(): Promise<Base> {
    return (this.baseCargada ??= this.cargarBase());
  }

  cultura(id: string): Promise<Cultura> {
    let c = this.culturas.get(id);
    if (!c) {
      this.culturas.set(id, (c = this.cargarCultura(id)));
      c.catch(() => this.culturas.delete(id));
    }
    return c;
  }

  /** 162 mil ciudades: solo se traen cuando hacen falta. */
  lugares(): Promise<Lugares> {
    const l = (this.lugaresCargados ??= fetch('datos/ciudades.txt').then((r) => {
      if (!r.ok) throw new Error(`No se pudo abrir ciudades.txt (${r.status})`);
      return r.text().then(leerLugares);
    }));
    l.catch(() => (this.lugaresCargados = undefined));
    return l;
  }

  /** Costas, fronteras y territorios. Los de las culturas CC BY-ND se leen de su archivo intacto. */
  mapa(): Promise<DatosMapa> {
    const m = (this.mapaCargado ??= this.cargarMapa());
    m.catch(() => (this.mapaCargado = undefined));
    return m;
  }

  private async cargarMapa(): Promise<DatosMapa> {
    const datos: DatosMapa = await this.abrir('mapa.json');
    await Promise.all(
      Object.values(datos.culturas).map(async (c) => {
        if (c.original && !c.territorio) {
          const r = await fetch(`datos/culturas/${c.original}/territory.geojson`);
          if (r.ok) c.territorio = anillosGeojson(await r.json());
        }
      }),
    );
    return datos;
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
    if (ficha.constelaciones) return leerCultura(ficha, ficha.constelaciones, (await this.base()).catalogo);
    // CC BY-ND: el index.json y el description.md de Stellarium, tal cual.
    const [original, descripcion] = await Promise.all([
      this.abrir(`culturas/${ficha.original}/index.json`),
      fetch(`datos/culturas/${ficha.original}/description.md`).then((r) => (r.ok ? r.text() : '')),
    ]);
    return leerCultura(ficha, original.constellations as ConstelacionCruda[], (await this.base()).catalogo, descripcion);
  }

  private async abrir(ruta: string) {
    const r = await fetch(`datos/${ruta}`);
    if (!r.ok) throw new Error(`No se pudo abrir ${ruta} (${r.status})`);
    return r.json();
  }
}
