/** Piezas que comparten los tres estilos. */
import { Figura } from '../cultura';
import { aplicar, Matriz, RAD, Vector } from '../coordenadas';
import { Catalogo, Firmamento } from '../firmamento';
import { Proyector } from '../proyeccion';

/** El lienzo puede ser de la página o de un worker (OffscreenCanvas): el cielo se pinta fuera del hilo de la página cuando se puede. */
export type Lienzo = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
export type Superficie = HTMLCanvasElement | OffscreenCanvas;
export type RGB = readonly [number, number, number];
export type Pto = readonly [number, number];

export interface ViaLactea {
  ancho: number;
  alto: number;
  brillo: Uint8Array;
}

/** Una figura ya pasada a la pantalla. */
export interface FiguraVisible {
  figura: Figura;
  trazos: Pto[][];
  sueltas: Pto[];
  zona: Pto[];
}

/** Todo lo que un estilo necesita para pintar un cuadro. */
export interface Escena {
  ctx: Lienzo;
  ancho: number;
  alto: number;
  f: Firmamento;
  catalogo: Catalogo;
  via: ViaLactea;
  p: Proyector;
  figuras: FiguraVisible[];
  color: string;
  /** Cuadro de paso (mientras se arrastra): el fondo se calcula con menos detalle. */
  rapido?: boolean;
}

export interface Estilo {
  id: string;
  nombre: string;
  tinta: string;
  tintaSuave: string;
  /** Tintas del pie de la lámina, si el suelo de este estilo es claro. Sin esto, las de los nombres. */
  pie?: { tinta: string; tintaSuave: string };
  /** Borde que separa el nombre de lo que tenga detrás. */
  halo: string;
  /** Si el cielo se aclara (de día), otras tintas para los nombres. Sin esto, se usan siempre las de arriba. */
  tintasSegunCielo?(e: Escena): Pick<Estilo, 'tinta' | 'tintaSuave' | 'halo' | 'haloFino'> | null;
  /** Solo el borde fino, sin el resplandor ancho: sobre el cielo claro el resplandor hace ver borrosas las letras. */
  haloFino?: boolean;
  /** Luz sobre las zonas sin líneas. Sin color, usa el de la cultura. */
  zona: { color?: string; fuerza: number };
  fondo(e: Escena): void;
  figura(e: Escena, v: FiguraVisible): void;
  /** Estrellas y planetas, con la mezcla normal: durante el trazo se guardan en una capa transparente y otra mezcla la dejaría opaca. */
  estrellas(e: Escena): void;
  /** Lo que se mezcla con el cielo que tiene debajo, como la luz del Sol. Va directo al lienzo, encima de las estrellas. */
  luces?(e: Escena): void;
  suelo(e: Escena, orilla: Path2D): void;
}

/** Números que parecen al azar pero siempre salen iguales. Solo para la textura del papel, nunca para estrellas. */
export function sorteo(semilla: number): () => number {
  let s = semilla;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function crearLienzo(ancho: number, alto: number): Lienzo {
  if (typeof document === 'undefined') return new OffscreenCanvas(ancho, alto).getContext('2d')!;
  const c = document.createElement('canvas');
  c.width = ancho;
  c.height = alto;
  return c.getContext('2d')!;
}

/** Guarda el último resultado mientras la clave no cambie. */
export function recordar<T>(): (clave: string, hacer: () => T) => T {
  let ultima: string | null = null, valor: T;
  return (clave, hacer) => {
    if (clave !== ultima) {
      valor = hacer();
      ultima = clave;
    }
    return valor;
  };
}

/** Clave que cambia con la cámara y con el instante. */
export const claveVista = (e: Escena): string => {
  const c = e.p.camara;
  return [c.acimut, c.altura, c.escala, c.ancho, c.alto, e.f.momento.dj, e.f.momento.latitud, e.f.momento.longitud, e.rapido].join();
};

/**
 * Pinta una imagen chica preguntando el color de cada dirección y la estira a toda la pantalla.
 * `hacia` recibe la dirección en el horizonte y el brillo de la Vía Láctea ahí (0 a 1).
 */
/** Paso del fondo en un cuadro de arrastre: los estilos lo usan para estirar la imagen. */
export const pasoRapido = (e: Pick<Escena, 'ancho' | 'alto'>): number => Math.max(12, Math.round(Math.sqrt((e.ancho * e.alto) / 3500)));

export function pintarBoveda(e: Escena, pasoNormal: number, hacia: (v: Vector, via: () => number, salida: Uint8ClampedArray, i: number) => void): Superficie {
  // Mientras se arrastra, unas 3,500 muestras sin importar el tamaño de la pantalla.
  const paso = e.rapido ? pasoRapido(e) : pasoNormal;
  const w = Math.ceil(e.ancho / paso) + 1, h = Math.ceil(e.alto / paso) + 1;
  const ctx = crearLienzo(w, h), img = ctx.createImageData(w, h);
  const m = e.f.momento.deJ2000;
  // La inversa de un giro es la misma matriz volteada: del horizonte de vuelta al año 2000.
  const vuelta: Matriz = [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];
  for (let y = 0, i = 0; y < h; y++)
    for (let x = 0; x < w; x++, i += 4) {
      const v = e.p.aDireccion(x * paso, y * paso);
      // Muy por debajo del horizonte lo tapa el suelo: no se calcula. El margen evita una orilla oscura al estirar la imagen.
      if (v[2] < -0.1) {
        img.data[i + 3] = 255;
        continue;
      }
      hacia(v, () => brilloVia(e.via, aplicar(vuelta, v)), img.data, i);
    }
  ctx.putImageData(img, 0, 0);
  return ctx.canvas;
}

function brilloVia(via: ViaLactea, v: Vector): number {
  const x = ((Math.atan2(v[1], v[0]) / RAD + 540) % 360) / 360 * via.ancho - 0.5;
  const y = Math.max(0, Math.min(via.alto - 1.001, (90 - Math.asin(Math.max(-1, Math.min(1, v[2]))) / RAD) / 180 * via.alto - 0.5));
  const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
  const en = (a: number, b: number) => via.brillo[b * via.ancho + ((a + via.ancho) % via.ancho)];
  return ((en(x0, y0) * (1 - fx) + en(x0 + 1, y0) * fx) * (1 - fy) + (en(x0, y0 + 1) * (1 - fx) + en(x0 + 1, y0 + 1) * fx) * fy) / 255;
}

export const mezclar = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const rgb = (c: RGB, alfa = 1): string => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${alfa})`;

/**
 * Índice de color B-V -> temperatura (fórmula de Ballesteros, 2012) -> color de un cuerpo a esa temperatura.
 * Azul si la estrella es más caliente que el Sol, naranja si es más fría.
 */
export function colorEstrella(bv: number): RGB {
  const b = Math.max(-0.4, Math.min(2, bv));
  const t = 4600 * (1 / (0.92 * b + 1.7) + 1 / (0.92 * b + 0.62)) / 100;
  const lim = (x: number) => Math.max(0, Math.min(255, x));
  return [
    t <= 66 ? 255 : lim(329.7 * (t - 60) ** -0.1332),
    t <= 66 ? lim(99.47 * Math.log(t) - 161.12) : lim(288.12 * (t - 60) ** -0.0755),
    t >= 66 ? 255 : t <= 19 ? 0 : lim(138.52 * Math.log(t - 10) - 305.04),
  ];
}

/** Radio en pixeles según la magnitud. Cada magnitud menos brilla 2.5 veces más; el radio crece más despacio. */
export const radioEstrella = (mag: number, escala: number): number => Math.max(0.42, 4.1 * 10 ** (-0.125 * (mag + 1.46))) * Math.min(1.5, Math.sqrt(escala / 480));

/** Recorre las estrellas que se ven: sobre el horizonte, dentro de la pantalla y más brillantes que `limite`. */
export function cadaEstrella(e: Escena, limite: number, hacer: (x: number, y: number, mag: number, bv: number) => void): void {
  const { estrellas } = e.f, { mag, bv, total } = e.catalogo;
  for (let i = 0; i < total && mag[i] <= limite; i++) {
    const z = estrellas[i * 3 + 2];
    if (z < 0) continue;
    const q = e.p.aPantalla(estrellas[i * 3], estrellas[i * 3 + 1], z);
    if (q && q[0] > -20 && q[0] < e.ancho + 20 && q[1] > -20 && q[1] < e.alto + 20) hacer(q[0], q[1], mag[i], bv[i]);
  }
}

/** Acorta un trazo en sus dos puntas para que no toque la estrella. */
export function recortarTrazo(t: Pto[], hueco: number): Pto[] {
  if (t.length < 2) return [];
  const largo = t.reduce((s, q, i) => (i ? s + Math.hypot(q[0] - t[i - 1][0], q[1] - t[i - 1][1]) : 0), 0);
  const g = Math.min(hueco, largo * 0.28), r = t.slice();
  for (const desde of [0, 1]) {
    if (desde) r.reverse();
    let falta = g;
    while (r.length > 1) {
      const d = Math.hypot(r[1][0] - r[0][0], r[1][1] - r[0][1]);
      if (d > falta) {
        r[0] = [r[0][0] + ((r[1][0] - r[0][0]) * falta) / d, r[0][1] + ((r[1][1] - r[0][1]) * falta) / d];
        break;
      }
      falta -= d;
      r.shift();
    }
  }
  return r.reverse();
}

export function seguir(ctx: Lienzo, t: readonly Pto[]): void {
  ctx.beginPath();
  t.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])));
}

/** Estrellas sin línea: un solo anillo para las que van juntas, como las Pléyades; uno chico si acompaña a una figura con trazos. */
export function anillos(v: FiguraVisible): { x: number; y: number; r: number }[] {
  const grupos: Pto[][] = [];
  for (const q of v.sueltas) {
    const g = grupos.find((x) => x.some((o) => Math.hypot(o[0] - q[0], o[1] - q[1]) < 26));
    if (g) g.push(q);
    else grupos.push([q]);
  }
  return grupos.map((g) => {
    const x = g.reduce((s, q) => s + q[0], 0) / g.length, y = g.reduce((s, q) => s + q[1], 0) / g.length;
    const lejos = Math.max(...g.map((q) => Math.hypot(q[0] - x, q[1] - y)));
    return { x, y, r: lejos + (v.trazos.length ? 4.5 : 8.5) };
  });
}

export function rodearSueltas(ctx: Lienzo, v: FiguraVisible): void {
  for (const { x, y, r } of anillos(v)) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 2 * Math.PI);
    ctx.stroke();
  }
}

/** Luz pareja y de orilla suave sobre una zona sin líneas: se pinta en chico y se estira, así los círculos se funden en una sola mancha. */
export function iluminarZona(e: Escena, zona: Pto[], color: string, fuerza: number): void {
  if (!zona.length) return;
  const n = 14, c = crearLienzo(Math.ceil(e.ancho / n) + 2, Math.ceil(e.alto / n) + 2), radio = Math.min(40, e.p.camara.escala * 0.11);
  c.fillStyle = color;
  for (const [x, y] of zona) {
    c.beginPath();
    c.arc(x / n + 1, y / n + 1, radio / n, 0, 2 * Math.PI);
    c.fill();
  }
  e.ctx.save();
  e.ctx.globalAlpha = fuerza;
  e.ctx.imageSmoothingQuality = 'high';
  e.ctx.drawImage(c.canvas, -n, -n, c.canvas.width * n, c.canvas.height * n);
  e.ctx.restore();
}

/**
 * Mares de la Luna: longitud este, latitud norte y diámetro en km, de la tabla «List of maria on the Moon» de Wikipedia
 * (https://en.wikipedia.org/wiki/List_of_maria_on_the_Moon). Se dibujan como círculos vistos en perspectiva: es un croquis, no una foto.
 * El océano de las Tormentas (56.68° O, 20.67° N, 2592 km) no es redondo: aquí va aproximado con tres manchas.
 */
export const MARES: [number, number, number][] = [
  [-14.91, 34.72, 1146], [18.36, 27.29, 674], [30.83, 8.35, 876], [59.1, 16.18, 556], [53.67, -7.83, 840], [34.6, -15.19, 339], [-17.29, -20.59, 715],
  [-38.57, -24.48, 420], [4.09, 13.2, 242], [-22.31, -10.53, 350], [-50, 28, 700], [-56, 12, 800], [-48, -3, 560],
];
const DIAMETRO_LUNA = 3474.8;

/** Luna con su fase real. La parte encendida mira al Sol y los mares se inclinan como se ven desde el lugar (sin la libración, de unos 7°). */
export function dibujarLuna(e: Escena, radio: number, clara: string, oscura: string, mar: string): void {
  const { luna, sol } = e.f;
  if (luna.v[2] < -0.005) return;
  const q = e.p.aPantalla(...luna.v);
  if (!q) return;
  // Hacia dónde queda el Sol: se da un paso corto desde la Luna en su dirección.
  const paso = e.p.aPantalla(...(luna.v.map((x, i) => x + (sol.v[i] - x) * 0.02) as unknown as [number, number, number])) ?? [q[0] + 1, q[1]];
  const { ctx } = e;
  ctx.save();
  ctx.translate(q[0], q[1]);
  ctx.save();
  ctx.rotate(Math.atan2(paso[1] - q[1], paso[0] - q[0]));
  ctx.fillStyle = oscura;
  ctx.beginPath();
  ctx.arc(0, 0, radio, 0, 2 * Math.PI);
  ctx.fill();
  ctx.fillStyle = clara;
  ctx.beginPath();
  ctx.arc(0, 0, radio, -Math.PI / 2, Math.PI / 2);
  const k = 1 - 2 * luna.iluminada; // 1 nueva, 0 media, -1 llena
  ctx.ellipse(0, 0, Math.abs(k) * radio, radio, 0, Math.PI / 2, -Math.PI / 2, k > 0);
  ctx.fill();
  ctx.clip();
  // Arriba en la Luna es hacia el polo norte celeste.
  const m = e.f.momento.deJ2000, polo: Vector = [m[2], m[5], m[8]], v = luna.v;
  const n = e.p.aPantalla(...(v.map((x, i) => x + (polo[i] - x) * 0.02) as unknown as [number, number, number])) ?? [q[0], q[1] - 1];
  ctx.rotate(-Math.atan2(paso[1] - q[1], paso[0] - q[0]) + Math.atan2(n[1] - q[1], n[0] - q[0]) + Math.PI / 2);
  ctx.fillStyle = mar;
  ctx.beginPath();
  for (const [lon, lat, km] of MARES) {
    const l = lon * RAD, b = lat * RAD, r = (km / DIAMETRO_LUNA) * radio * 0.92;
    // El este de la Luna queda hacia el oeste del cielo: a la derecha con el norte arriba. Hacia la orilla el círculo se ve angosto.
    const x = Math.sin(l) * Math.cos(b), y = -Math.sin(b), z = Math.sqrt(Math.max(0, 1 - x * x - y * y)), giro = Math.atan2(y, x);
    ctx.moveTo(x * radio + r * z * Math.cos(giro), y * radio + r * z * Math.sin(giro));
    ctx.ellipse(x * radio, y * radio, r * z, r, giro, 0, 2 * Math.PI);
  }
  ctx.fill();
  ctx.restore();
  ctx.restore();
}

/**
 * Luminancia relativa y contraste de las WCAG 2.
 * La regla de elegir la tinta según el fondo viene de iroFactory, de RemiH06 (MIT), carta iro-004; el código es de aquí.
 */
export function luminancia(c: RGB): number {
  const [r, g, b] = c.map((v) => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contraste(a: RGB, b: RGB): number {
  const [x, y] = [luminancia(a), luminancia(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}
