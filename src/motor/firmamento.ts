/** Junta todo lo que hay arriba en un momento y un lugar. */
import { Astro, Luna, luna, planeta, PLANETAS, SeriesPlanetas, sol } from './astros';
import { aVector, alturaYAcimut, Momento } from './coordenadas';

/** Archivo estrellas.json: listas paralelas, de la más brillante a la más tenue. */
export interface ArchivoEstrellas {
  hip: number[];
  ar: number[];
  dec: number[];
  mag: number[];
  bv: (number | null)[];
}

export interface Catalogo {
  total: number;
  /** x, y, z de cada estrella en el año 2000. */
  xyz: Float32Array;
  mag: Float32Array;
  bv: Float32Array;
  /** Número Hipparcos -> lugar en las listas. */
  indice: Map<number, number>;
}

export interface Firmamento {
  momento: Momento;
  /** x, y, z de cada estrella en el horizonte: este, norte, arriba. */
  estrellas: Float32Array;
  sol: Astro;
  luna: Luna;
  planetas: Astro[];
  /** Altura del Sol en grados: de ella sale si es de día, crepúsculo o noche. */
  alturaSol: number;
}

export function crearCatalogo(a: ArchivoEstrellas): Catalogo {
  const total = a.hip.length;
  const xyz = new Float32Array(total * 3);
  for (let i = 0; i < total; i++) xyz.set(aVector(a.ar[i], a.dec[i]), i * 3);
  return {
    total,
    xyz,
    mag: Float32Array.from(a.mag),
    bv: Float32Array.from(a.bv, (b) => b ?? 0.6),
    indice: new Map(a.hip.map((h, i) => [h, i])),
  };
}

export function calcular(catalogo: Catalogo, series: SeriesPlanetas, m: Momento): Firmamento {
  const { xyz, total } = catalogo;
  const estrellas = new Float32Array(total * 3);
  const [a, b, c, d, e, f, g, h, k] = m.deJ2000;
  for (let i = 0; i < total * 3; i += 3) {
    const x = xyz[i], y = xyz[i + 1], z = xyz[i + 2];
    estrellas[i] = a * x + b * y + c * z;
    estrellas[i + 1] = d * x + e * y + f * z;
    estrellas[i + 2] = g * x + h * y + k * z;
  }
  const elSol = sol(series, m);
  return {
    momento: m,
    estrellas,
    sol: elSol,
    luna: luna(m, elSol.v),
    planetas: PLANETAS.map((p) => planeta(series, p, m)),
    alturaSol: alturaYAcimut(elSol.v).altura,
  };
}
