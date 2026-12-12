/** Junta todo lo que hay arriba en un momento y un lugar. */
import { Astro, Luna, luna, planeta, PLANETAS, SeriesPlanetas, sol } from './astros';
import { aVector, alturaYAcimut, Momento, RAD } from './coordenadas';

/** Archivo estrellas.json: listas paralelas, de la más brillante a la más tenue. */
export interface ArchivoEstrellas {
  hip: number[];
  ar: number[];
  dec: number[];
  mag: number[];
  bv: (number | null)[];
  /** Movimiento propio, de tres en tres: lugar en la lista, en ascensión recta (por cos dec) y en declinación, en milisegundos de arco por año. */
  mov?: number[];
}

export interface Catalogo {
  total: number;
  /** x, y, z de cada estrella en el año 2000. */
  xyz: Float32Array;
  mag: Float32Array;
  bv: Float32Array;
  /** Número Hipparcos -> lugar en las listas. */
  indice: Map<number, number>;
  /** Estrellas que se mueven: su lugar en las listas y cuánto cambia su x, y, z por año. */
  mueven: Int32Array;
  velocidad: Float32Array;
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
  // Movimiento propio: la estrella avanza sobre la esfera hacia el este (ascensión recta) y hacia el norte (declinación).
  const mov = a.mov ?? [], n = mov.length / 3, mueven = new Int32Array(n), velocidad = new Float32Array(n * 3);
  const MAS = RAD / 3_600_000; // un milisegundo de arco, en radianes
  for (let j = 0; j < n; j++) {
    const i = mov[j * 3], pa = mov[j * 3 + 1] * MAS, pd = mov[j * 3 + 2] * MAS;
    const ar = a.ar[i] * RAD, dec = a.dec[i] * RAD;
    mueven[j] = i;
    velocidad.set([
      -pa * Math.sin(ar) - pd * Math.sin(dec) * Math.cos(ar),
      pa * Math.cos(ar) - pd * Math.sin(dec) * Math.sin(ar),
      pd * Math.cos(dec),
    ], j * 3);
  }
  return {
    total,
    xyz,
    mueven,
    velocidad,
    mag: Float32Array.from(a.mag),
    bv: Float32Array.from(a.bv, (b) => b ?? 0.6),
    indice: new Map(a.hip.map((h, i) => [h, i])),
  };
}

export function calcular(catalogo: Catalogo, series: SeriesPlanetas, m: Momento): Firmamento {
  const { xyz, total, mueven, velocidad } = catalogo;
  const estrellas = new Float32Array(total * 3);
  const [a, b, c, d, e, f, g, h, k] = m.deJ2000;
  const girar = (i: number, x: number, y: number, z: number): void => {
    estrellas[i] = a * x + b * y + c * z;
    estrellas[i + 1] = d * x + e * y + f * z;
    estrellas[i + 2] = g * x + h * y + k * z;
  };
  for (let i = 0; i < total * 3; i += 3) girar(i, xyz[i], xyz[i + 1], xyz[i + 2]);
  // Las que se mueven rápido se corren antes de girar. En 200 años, avanzar en línea recta en vez de sobre la esfera se equivoca en milésimas de segundo de arco.
  const anios = m.t * 100;
  for (let j = 0; j < mueven.length; j++) {
    const i = mueven[j] * 3;
    girar(i, xyz[i] + velocidad[j * 3] * anios, xyz[i + 1] + velocidad[j * 3 + 1] * anios, xyz[i + 2] + velocidad[j * 3 + 2] * anios);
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
