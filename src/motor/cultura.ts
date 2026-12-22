/** Lee las culturas, en el formato de Stellarium, y las deja listas para dibujar. */
import { aVector, normalizar, separacion, Vector } from './coordenadas';
import { Catalogo } from './firmamento';
import { historiaEn, seccion, seccionCruda } from './historia';

/** Un punto puede ser un número Hipparcos, el nombre de un cúmulo o nebulosa, o [ascensión recta en horas, declinación]. */
export type Punto = number | string | [number, number];

export interface ConstelacionCruda {
  id: string;
  lines: Punto[][];
  common_name: { native?: string; english?: string; pronounce?: string };
  es?: string;
  zona?: number[];
  nota?: string;
  historia?: Texto;
  debate?: boolean;
  orientacion?: boolean;
}

/** Un texto y su idioma: «en» si Stellarium no trae traducción o la licencia no deja traducirlo. */
export interface Texto {
  texto: string;
  idioma: 'es' | 'en';
  /** «propia» si Stellarium no lo traía en español y lo tradujo este proyecto. */
  traduccion?: 'propia';
}

export interface FichaCultura {
  id: string;
  nombre: string;
  lugar: string;
  continente: string;
  mexico: boolean;
  autores: string;
  cuando?: string;
  aviso?: string;
  nota?: string;
  fuente: string;
  cambios?: string;
  licencia: { nombre: string; url?: string | null; modificable: boolean };
  constelaciones?: ConstelacionCruda[];
  /** Carpeta con los archivos intactos de Stellarium, si la licencia no deja publicar cambios. */
  original?: string;
  sin_lugar?: { texto: string; lista: { native: string; es: string }[] };
  introduccion?: Texto;
  referencias?: string;
  punto?: { lugar: [number, number]; fuente: string };
}

export interface Figura {
  id: string;
  nombre: string;
  traduccion: string;
  /** Trazos: cada uno es una fila de direcciones del año 2000. */
  trazos: Vector[][];
  /** Estrellas sueltas de la figura, sin línea. */
  sueltas: Vector[];
  /** Estrellas cuya región se ilumina porque la fuente no da líneas. */
  zona: Vector[];
  centro: Vector;
  debate: boolean;
  orientacion: boolean;
  pronunciacion: string;
  historia: Texto | null;
  nota: string;
}

export interface Cultura {
  ficha: FichaCultura;
  figuras: Figura[];
  /** Puntos que no se hallaron en el catálogo. Sus tramos se omiten. */
  faltantes: Punto[];
}

/** Cúmulos y nebulosas que las culturas usan como si fueran estrellas. Grados del año 2000, de d3-celestial y Messier. */
const OBJETOS: Record<string, [number, number]> = {
  M7: [268.47, -34.8], NGC6475: [268.47, -34.8],
  M31: [10.68, 41.267],
  M42: [83.82, -5.383],
  M44: [130.005, 19.667], NGC2632: [130.005, 19.667],
  M45: [56.745, 24.117],
  IC2602: [160.725, -64.4],
  NGC869: [34.75, 57.128], NGC884: [35.6, 57.15],
  NGC5139: [201.705, -47.483],
  NGC6231: [253.545, -41.817],
  NGC6530: [271.1, -24.36],
  // Eta Carinae: la cultura china la cita con su número del catálogo Gaia.
  '5350358584482202880': [161.265, -59.684],
};

function ubicar(p: Punto, c: Catalogo): Vector | null {
  if (typeof p === 'number') {
    const i = c.indice.get(p);
    return i === undefined ? null : [c.xyz[i * 3], c.xyz[i * 3 + 1], c.xyz[i * 3 + 2]];
  }
  if (typeof p === 'string') {
    const o = OBJETOS[p.replace('DSO:', '').replace(/\s/g, '')];
    return o ? aVector(...o) : null;
  }
  return aVector(p[0] * 15, p[1]);
}

const textoEn = (t: string | null): Texto | null => (t ? { texto: t, idioma: 'en' } : null);

/** Algunas historias siguen al encabezado sin repetir el nombre («is the best-known…»): se antepone. */
const completar = (h: Texto | null, nombre: string): Texto | null =>
  h && /^\p{Ll}/u.test(h.texto) && nombre ? { ...h, texto: `${nombre} ${h.texto}` } : h;

/** Apóstrofo tipográfico, y la ʻokina hawaiana que Stellarium escribe con acento grave. */
const signos = (s: string): string => s.replace(/'/g, '’').replace(/`/g, 'ʻ');

/** Los nombres van como títulos: unas fuentes los traen en minúscula y otras no. */
const mayuscula = (s: string): string => s.replace(/^\p{Ll}/u, (x) => x.toUpperCase());
const liso = (s: string): string => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Comillas de máquina (") -> latinas en español, inglesas en inglés. */
const comillas = (s: string, idioma: 'es' | 'en'): string => s.replace(/"([^"\n]+)"/g, idioma === 'es' ? '«$1»' : '“$1”');

/**
 * `constelaciones` viene de la ficha o, si la licencia es CC BY-ND, del index.json intacto de Stellarium; en ese caso
 * `descripcion` es su description.md, también intacto, y de ahí salen las historias en su idioma original.
 */
export function leerCultura(ficha: FichaCultura, constelaciones: ConstelacionCruda[], c: Catalogo, descripcion?: string): Cultura {
  if (descripcion && !ficha.introduccion) {
    const intro = seccion(descripcion, 'Introduction');
    if (intro) ficha = { ...ficha, introduccion: { texto: intro, idioma: 'en' } };
  }
  if (descripcion && !ficha.referencias) {
    const r = seccionCruda(descripcion, 'References');
    if (r) ficha = { ...ficha, referencias: r };
  }
  // Mismo apóstrofo (’) en nombres, historias e introducción: «Ch'oom» y «Ch’oom» venían mezclados.
  // Los textos CC BY-ND se dejan como vienen.
  const tipografia = (t: Texto | null): Texto | null => (t && ficha.licencia.modificable ? { ...t, texto: comillas(signos(t.texto), t.idioma) } : t);
  if (ficha.introduccion) ficha = { ...ficha, introduccion: tipografia(ficha.introduccion)! };
  const faltantes: Punto[] = [];
  const figuras = constelaciones.map((k): Figura => {
    const trazos: Vector[][] = [], sueltas: Vector[] = [];
    for (const linea of k.lines) {
      let trazo: Vector[] = [];
      const cerrar = () => {
        if (trazo.length === 1 || (trazo.length === 2 && separacion(trazo[0], trazo[1]) < 0.02)) sueltas.push(trazo[0]);
        else if (trazo.length) trazos.push(trazo);
        trazo = [];
      };
      for (const p of linea) {
        const v = ubicar(p, c);
        if (v) trazo.push(v);
        else {
          faltantes.push(p);
          cerrar();
        }
      }
      cerrar();
    }
    const zona = (k.zona ?? []).map((h) => ubicar(h, c)).filter((v) => v !== null);
    const todos = [...trazos.flat(), ...sueltas, ...zona];
    const suma = todos.reduce<[number, number, number]>((s, v) => [s[0] + v[0], s[1] + v[1], s[2] + v[2]], [0, 0, 0]);
    // Si Stellarium puso el nombre inglés en el lugar del nativo, se muestra solo el español.
    const { native = '', english = '' } = k.common_name;
    // La occidental es la de aquí: su nombre en español va primero y el latino después, si es distinto.
    const occidental = ficha.nombre.startsWith('Occidental') && !!k.es, repetido = !occidental && k.es && k.es !== native && native === english;
    const nativo = repetido ? '' : mayuscula(signos((occidental ? k.es! : native).trim()));
    const otro = mayuscula(signos(occidental ? native : (k.es ?? english)));
    return {
      id: k.id,
      nombre: nativo || otro,
      traduccion: nativo && liso(otro) !== liso(nativo) ? otro : '',
      trazos,
      sueltas,
      zona,
      centro: todos.length ? normalizar(suma) : [0, 0, 1],
      debate: k.debate ?? false,
      orientacion: k.orientacion ?? false,
      pronunciacion: k.common_name.pronounce ?? '',
      historia: tipografia(completar(k.historia ?? (descripcion ? textoEn(historiaEn(descripcion, [english, native])) : null), nativo || otro)),
      nota: k.nota ?? '',
    };
  });
  return { ficha, figuras, faltantes };
}
