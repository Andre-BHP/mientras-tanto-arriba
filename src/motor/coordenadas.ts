/** Giros y sistemas de coordenadas. Todo se hace con vectores de largo 1 y matrices de 3×3. Meeus, capítulos 13, 21 y 22. */
import { diaJuliano, deltaT, siglosJ2000, tiempoSidereo } from './tiempo';

export type Vector = readonly [number, number, number];
/** Matriz de 3×3 por renglones. */
export type Matriz = readonly number[];

export const RAD = Math.PI / 180;

export const multiplicar = (a: Matriz, b: Matriz): Matriz => {
  const r: number[] = [];
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 3; j++) r.push(a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]);
  return r;
};

export const aplicar = (m: Matriz, v: Vector): Vector => [
  m[0] * v[0] + m[1] * v[1] + m[2] * v[2],
  m[3] * v[0] + m[4] * v[1] + m[5] * v[2],
  m[6] * v[0] + m[7] * v[1] + m[8] * v[2],
];

/** Giro de los ejes alrededor de X. */
export const giroX = (a: number): Matriz => {
  const c = Math.cos(a), s = Math.sin(a);
  return [1, 0, 0, 0, c, s, 0, -s, c];
};
/** Giro de los ejes alrededor de Y. */
export const giroY = (a: number): Matriz => {
  const c = Math.cos(a), s = Math.sin(a);
  return [c, 0, -s, 0, 1, 0, s, 0, c];
};
/** Giro de los ejes alrededor de Z. */
export const giroZ = (a: number): Matriz => {
  const c = Math.cos(a), s = Math.sin(a);
  return [c, s, 0, -s, c, 0, 0, 0, 1];
};

/** Dos ángulos en grados (longitud y latitud, o ascensión recta y declinación) -> vector. */
export const aVector = (lon: number, lat: number): Vector => {
  const c = Math.cos(lat * RAD);
  return [c * Math.cos(lon * RAD), c * Math.sin(lon * RAD), Math.sin(lat * RAD)];
};

export const normalizar = (v: Vector): Vector => {
  const r = Math.hypot(v[0], v[1], v[2]);
  return [v[0] / r, v[1] / r, v[2] / r];
};

/** Precesión: el eje de la Tierra se bambolea una vuelta cada 26 mil años y corre las coordenadas del año 2000 (Meeus 21.2). */
export function precesion(t: number): Matriz {
  const zeta = (2306.2181 * t + 0.30188 * t * t + 0.017998 * t ** 3) / 3600;
  const z = (2306.2181 * t + 1.09468 * t * t + 0.018203 * t ** 3) / 3600;
  const theta = (2004.3109 * t - 0.42665 * t * t - 0.041833 * t ** 3) / 3600;
  return multiplicar(giroZ(-z * RAD), multiplicar(giroY(theta * RAD), giroZ(-zeta * RAD)));
}

/** Nutación: un cabeceo de segundos de arco que la Luna le da al eje (Meeus, cap. 22, versión corta). En grados. */
export function nutacion(t: number): { longitud: number; oblicuidad: number } {
  const nodo = (125.04452 - 1934.136261 * t) * RAD;
  const sol = (280.4665 + 36000.7698 * t) * RAD;
  const luna = (218.3165 + 481267.8813 * t) * RAD;
  return {
    longitud: (-17.2 * Math.sin(nodo) - 1.32 * Math.sin(2 * sol) - 0.23 * Math.sin(2 * luna) + 0.21 * Math.sin(2 * nodo)) / 3600,
    oblicuidad: (9.2 * Math.cos(nodo) + 0.57 * Math.cos(2 * sol) + 0.1 * Math.cos(2 * luna) - 0.09 * Math.cos(2 * nodo)) / 3600,
  };
}

/** Inclinación media del eje de la Tierra, en grados: unos 23.44, y baja despacio (Meeus 22.2). */
export const oblicuidadMedia = (t: number): number => 23.4392911 - (46.815 * t + 0.00059 * t * t - 0.001813 * t ** 3) / 3600;

/** Un instante y un lugar, con las matrices que llevan cada cosa al horizonte de quien mira. */
export interface Momento {
  dj: number;
  /** Siglos desde 2000 en tiempo uniforme: con este se calculan las órbitas. */
  t: number;
  latitud: number;
  longitud: number;
  /** Coordenadas del año 2000 (catálogo de estrellas) -> horizonte. */
  deJ2000: Matriz;
  /** Coordenadas eclípticas de la fecha (Sol, Luna y planetas) -> horizonte. */
  deEcliptica: Matriz;
}

/**
 * Horizonte: X apunta al este, Y al norte y Z hacia arriba. Altura y acimut salen de ahí (equivale a Meeus 13.5 y 13.6).
 * `utc` en milisegundos; latitud norte y longitud este son positivas.
 */
export function momento(utc: number, latitud: number, longitud: number): Momento {
  const dj = diaJuliano(utc);
  const t = siglosJ2000(dj + deltaT(dj) / 86400);
  const nut = nutacion(t);
  const eps0 = oblicuidadMedia(t);
  const eps = eps0 + nut.oblicuidad;
  // Tiempo sidéreo aparente local: el medio de Greenwich, más la nutación, más la longitud del lugar.
  const local = tiempoSidereo(dj) + nut.longitud * Math.cos(eps * RAD) + longitud;
  // Se gira el mundo hasta el meridiano del lugar y luego se inclina según la latitud.
  const s = Math.sin(latitud * RAD), c = Math.cos(latitud * RAD);
  const alHorizonte = multiplicar([0, 1, 0, -s, 0, c, c, 0, s], giroZ(local * RAD));
  const deEcliptica = multiplicar(alHorizonte, multiplicar(giroX(-eps * RAD), giroZ(-nut.longitud * RAD)));
  const deJ2000 = multiplicar(deEcliptica, multiplicar(giroX(eps0 * RAD), precesion(t)));
  return { dj, t, latitud, longitud, deJ2000, deEcliptica };
}

/** Vector del horizonte -> altura sobre el horizonte y acimut desde el norte hacia el este, en grados. */
export function alturaYAcimut(v: Vector): { altura: number; acimut: number } {
  return {
    altura: Math.asin(Math.max(-1, Math.min(1, v[2]))) / RAD,
    acimut: (Math.atan2(v[0], v[1]) / RAD + 360) % 360,
  };
}

/** Ángulo entre dos direcciones, en grados. */
export const separacion = (a: Vector, b: Vector): number =>
  Math.atan2(
    Math.hypot(a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]),
    a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  ) / RAD;
