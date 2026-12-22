import { inject, Injectable, InjectionToken } from '@angular/core';
import { SeriesPlanetas } from '../motor/astros';
import { ConstelacionCruda, Cultura, FichaCultura, leerCultura } from '../motor/cultura';
import { ViaLactea } from '../motor/dibujo/base';
import { anillosGeojson, DatosMapa } from '../motor/dibujo/mapa';
import { Catalogo, crearCatalogo } from '../motor/firmamento';
import { leerLugares, Lugares } from '../motor/lugares';
import { otraTarea } from './pausa';

/** Figuras que se leen por tarea. */
const POR_PARTE = 60;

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
  cuando?: string;
  aviso?: string;
}

export interface Base {
  catalogo: Catalogo;
  series: SeriesPlanetas;
  via: ViaLactea;
  indice: EntradaIndice[];
}

/**
 * El índice de culturas, conocido desde antes de arrancar (al construir, del archivo; en el navegador lo trae main.ts), para que la
 * tarjeta de la cultura no desaparezca un instante al pasar de la primera pantalla a la página. Si no llegó, es null y se pide como siempre.
 */
export const INDICE_INICIAL = new InjectionToken<EntradaIndice[] | null>('indice inicial', { factory: () => null });

/** Trae los archivos propios del sitio. Nunca pide nada a otro servidor. */
@Injectable({ providedIn: 'root' })
export class Datos {
  private readonly culturas = new Map<string, Promise<Cultura>>();
  private baseCargada?: Promise<Base>;
  private readonly indiceInicial = inject(INDICE_INICIAL);
  private indiceCargado?: Promise<EntradaIndice[]>;
  private lugaresCargados?: Promise<Lugares>;
  private mapaCargado?: Promise<DatosMapa>;

  /** La lista de culturas llega antes que las estrellas: con ella la tarjeta de abajo se muestra de inmediato. */
  indice(): Promise<EntradaIndice[]> {
    const i = (this.indiceCargado ??= this.indiceInicial ? Promise.resolve(this.indiceInicial) : this.abrir('culturas/indice.json'));
    i.catch(() => (this.indiceCargado = undefined));
    return i;
  }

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
    const [catalogo, via, planetas, indice] = await Promise.all([
      this.catalogo(), this.abrir('via-lactea.json'), this.abrir('planetas.json'), this.indice(),
    ]);
    return {
      catalogo,
      via: { ancho: via.ancho, alto: via.alto, brillo: Uint8Array.from(atob(via.brillo), (x) => x.charCodeAt(0)) },
      series: planetas.planetas,
      indice,
    };
  }

  /** Las estrellas se preparan en un worker. Si el navegador no puede, se preparan aquí. */
  private catalogo(): Promise<Catalogo> {
    const aqui = () => this.abrir('estrellas.json').then(crearCatalogo);
    if (typeof Worker === 'undefined') return aqui();
    return new Promise<Catalogo>((ok, mal) => {
      let w: Worker;
      try {
        w = new Worker(new URL('./estrellas.worker', import.meta.url), { type: 'module' });
      } catch {
        aqui().then(ok, mal);
        return;
      }
      w.onmessage = ({ data }: MessageEvent<{ catalogo?: Omit<Catalogo, 'indice'>; hip?: Int32Array; error?: string }>) => {
        w.terminate();
        if (data.catalogo && data.hip) ok({ ...data.catalogo, indice: new Map(Array.from(data.hip, (h, i) => [h, i])) });
        else mal(new Error(data.error));
      };
      w.onerror = (e) => {
        e.preventDefault();
        w.terminate();
        aqui().then(ok, mal);
      };
      w.postMessage(new URL('datos/estrellas.json', document.baseURI).href);
    });
  }

  /** Una cultura grande (la china trae más de 300 figuras) se lee por partes, para no trabar la página. */
  private async leer(ficha: FichaCultura, crudas: ConstelacionCruda[], descripcion?: string): Promise<Cultura> {
    const { catalogo } = await this.base(), c = leerCultura(ficha, crudas.slice(0, POR_PARTE), catalogo, descripcion);
    for (let i = POR_PARTE; i < crudas.length; i += POR_PARTE) {
      await otraTarea();
      const parte = leerCultura(ficha, crudas.slice(i, i + POR_PARTE), catalogo, descripcion);
      c.figuras.push(...parte.figuras);
      c.faltantes.push(...parte.faltantes);
    }
    return c;
  }

  private async cargarCultura(id: string): Promise<Cultura> {
    const ficha: FichaCultura = await this.abrir(`culturas/${id}.json`);
    if (ficha.constelaciones) return this.leer(ficha, ficha.constelaciones);
    // CC BY-ND: el index.json y el description.md de Stellarium, tal cual.
    const [original, descripcion] = await Promise.all([
      this.abrir(`culturas/${ficha.original}/index.json`),
      fetch(`datos/culturas/${ficha.original}/description.md`).then((r) => (r.ok ? r.text() : '')),
    ]);
    return this.leer(ficha, original.constellations as ConstelacionCruda[], descripcion);
  }

  private async abrir(ruta: string) {
    const r = await fetch(`datos/${ruta}`);
    if (!r.ok) throw new Error(`No se pudo abrir ${ruta} (${r.status})`);
    return r.json();
  }
}
