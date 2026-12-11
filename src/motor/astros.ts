/** Sol, Luna y los cinco planetas que se ven sin telescopio. Meeus, capítulos 25, 32, 33, 40, 41, 47 y 48. */
import { aplicar, aVector, Momento, normalizar, RAD, Vector } from './coordenadas';

/** Una serie por potencia del tiempo; cada término es [amplitud, fase, frecuencia]. */
type Serie = number[][][];
export type SeriesPlanetas = Record<string, { L: Serie; B: Serie; R: Serie }>;

export const PLANETAS = ['mercurio', 'venus', 'marte', 'jupiter', 'saturno'] as const;
export type Planeta = (typeof PLANETAS)[number];

export interface Astro {
  nombre: string;
  /** Dirección en el horizonte de quien mira. */
  v: Vector;
  magnitud: number;
}
export interface Luna extends Astro {
  /** Parte iluminada, de 0 a 1. */
  iluminada: number;
}

/** Suma de cosenos de VSOP87 (Meeus, cap. 32): cada término es un vaivén de la órbita. `tau` va en miles de años. */
const sumar = (serie: Serie, tau: number): number => {
  let total = 0;
  for (let i = serie.length - 1; i >= 0; i--) {
    let s = 0;
    for (const [a, b, c] of serie[i]) s += a * Math.cos(b + c * tau);
    total = total * tau + s;
  }
  return total;
};

/** Lugar del planeta visto desde el Sol, en unidades de la distancia Tierra-Sol. */
function heliocentrica(series: SeriesPlanetas, cuerpo: string, t: number): Vector {
  const s = series[cuerpo], tau = t / 10;
  const L = sumar(s.L, tau), B = sumar(s.B, tau), R = sumar(s.R, tau);
  return [R * Math.cos(B) * Math.cos(L), R * Math.cos(B) * Math.sin(L), R * Math.sin(B)];
}

/** Sol: está justo en la dirección contraria a la que ocupa la Tierra vista desde el Sol (Meeus, cap. 25). */
export function sol(series: SeriesPlanetas, m: Momento): Astro {
  // La luz tarda 8.3 minutos en llegar: se usa la Tierra de hace 8.3 minutos.
  const [x, y, z] = heliocentrica(series, 'tierra', m.t - 0.0057755 / 36525);
  return { nombre: 'Sol', v: aplicar(m.deEcliptica, normalizar([-x, -y, -z])), magnitud: -26.7 };
}

/** Planeta: su lugar menos el de la Tierra, corregido por lo que tarda la luz en llegar (Meeus 33.1 y 33.3). */
export function planeta(series: SeriesPlanetas, nombre: Planeta, m: Momento): Astro {
  const tierra = heliocentrica(series, 'tierra', m.t);
  let d: Vector = [0, 0, 0], p: Vector = d, dist = 0;
  for (let i = 0; i < 2; i++) {
    p = heliocentrica(series, nombre, m.t - (0.0057755183 * dist) / 36525);
    d = [p[0] - tierra[0], p[1] - tierra[1], p[2] - tierra[2]];
    dist = Math.hypot(...d);
  }
  const r = Math.hypot(...p), R = Math.hypot(...tierra);
  // Ángulo Sol-planeta-Tierra: dice qué tanto de su cara iluminada nos toca ver (Meeus 41.2).
  const fase = Math.acos(Math.max(-1, Math.min(1, (r * r + dist * dist - R * R) / (2 * r * dist)))) / RAD;
  return { nombre, v: aplicar(m.deEcliptica, normalizar(d)), magnitud: brillo(nombre, r, dist, fase) };
}

/** Magnitud del planeta según sus distancias y su fase (Meeus, cap. 41, fórmulas de Müller). Saturno va sin el brillo de los anillos. */
function brillo(p: Planeta, r: number, d: number, i: number): number {
  const base = 5 * Math.log10(r * d);
  switch (p) {
    case 'mercurio': return 1.16 + base + 0.02838 * (i - 50) + 0.0001023 * (i - 50) ** 2;
    case 'venus': return -4 + base + 0.01322 * i + 0.0000004247 * i ** 3;
    case 'marte': return -1.3 + base + 0.01486 * i;
    case 'jupiter': return -8.93 + base;
    case 'saturno': return -8.68 + base;
  }
}

/** Términos mayores de las tablas 47.A y 47.B de Meeus: D, M, M', F, seno de la longitud (1e-6 grados), coseno de la distancia (m). */
const LONGITUD_LUNA = [
  [0, 0, 1, 0, 6288774, -20905355], [2, 0, -1, 0, 1274027, -3699111], [2, 0, 0, 0, 658314, -2955968],
  [0, 0, 2, 0, 213618, -569925], [0, 1, 0, 0, -185116, 48888], [0, 0, 0, 2, -114332, -3149],
  [2, 0, -2, 0, 58793, 246158], [2, -1, -1, 0, 57066, -152138], [2, 0, 1, 0, 53322, -170733],
  [2, -1, 0, 0, 45758, -204586], [0, 1, -1, 0, -40923, -129620], [1, 0, 0, 0, -34720, 108743],
  [0, 1, 1, 0, -30383, 104755], [2, 0, 0, -2, 15327, 10321], [0, 0, 1, 2, -12528, 0],
  [0, 0, 1, -2, 10980, 79661], [4, 0, -1, 0, 10675, -34782], [0, 0, 3, 0, 10034, -23210],
  [4, 0, -2, 0, 8548, -21636], [2, 1, -1, 0, -7888, 24208], [2, 1, 0, 0, -6766, 30824],
  [1, 0, -1, 0, -5163, -8379], [1, 1, 0, 0, 4987, -16675], [2, -1, 1, 0, 4036, -12831],
];
const LATITUD_LUNA = [
  [0, 0, 0, 1, 5128122], [0, 0, 1, 1, 280602], [0, 0, 1, -1, 277693], [2, 0, 0, -1, 173237],
  [2, 0, -1, 1, 55413], [2, 0, -1, -1, 46271], [2, 0, 0, 1, 32573], [0, 0, 2, 1, 17198],
  [2, 0, 1, -1, 9266], [0, 0, 2, -1, 8822], [2, -1, 0, -1, 8216], [2, 0, -2, -1, 4324], [2, 0, 1, 1, 4200],
];

/** Luna (Meeus, cap. 47): una órbita media más los tirones del Sol, y luego el corrimiento por mirar desde la superficie. */
export function luna(m: Momento, vSol: Vector): Luna {
  const { t } = m;
  const Lp = 218.3164477 + 481267.88123421 * t - 0.0015786 * t * t; // longitud media de la Luna
  const D = (297.8501921 + 445267.1114034 * t - 0.0018819 * t * t) * RAD; // separación media del Sol
  const M = (357.5291092 + 35999.0502909 * t - 0.0001536 * t * t) * RAD; // anomalía media del Sol
  const Mp = (134.9633964 + 477198.8675055 * t + 0.0087414 * t * t) * RAD; // anomalía media de la Luna
  const F = (93.272095 + 483202.0175233 * t - 0.0036539 * t * t) * RAD; // distancia al cruce con la eclíptica
  const E = 1 - 0.002516 * t - 0.0000074 * t * t; // la órbita de la Tierra se hace más redonda
  let lon = 0, lat = 0, dist = 385000560;
  for (const [d, s, l, f, sen, cos] of LONGITUD_LUNA) {
    const a = d * D + s * M + l * Mp + f * F, e = s ? E : 1;
    lon += e * sen * Math.sin(a);
    dist += e * cos * Math.cos(a);
  }
  for (const [d, s, l, f, sen] of LATITUD_LUNA) lat += (s ? E : 1) * sen * Math.sin(d * D + s * M + l * Mp + f * F);
  const g = aplicar(m.deEcliptica, aVector(Lp + lon / 1e6, lat / 1e6));
  // Paralaje (Meeus, cap. 40): quien mira está a un radio terrestre del centro, hacia arriba. Corre la Luna hasta un grado.
  const radios = dist / 6378140;
  const v = normalizar([g[0] * radios, g[1] * radios, g[2] * radios - 1]);
  // Parte iluminada (Meeus 48.1): depende del ángulo entre el Sol y la Luna.
  const coseno = v[0] * vSol[0] + v[1] * vSol[1] + v[2] * vSol[2];
  return { nombre: 'Luna', v, magnitud: -12, iluminada: (1 - coseno) / 2 };
}
