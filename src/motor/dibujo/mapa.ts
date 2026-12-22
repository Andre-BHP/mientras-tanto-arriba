/** Mapa del mundo para elegir cultura: costas y fronteras de Natural Earth, territorios de Stellarium. Sin librería de mapas. */

import { crearLienzo } from './base';

export interface DatosMapa {
  fuente: string;
  /** Anillos en centésimas de grado: [lon, lat, lon, lat, ...]. */
  tierra: number[][];
  fronteras: number[][];
  culturas: Record<string, { territorio?: number[][]; punto?: { lugar: [number, number]; fuente: string }; original?: string }>;
}

export interface Vista {
  /** Caja en grados: oeste, sur, este, norte. */
  caja: [number, number, number, number];
}

export const MUNDO: Vista = { caja: [-180, -58, 180, 84] };
export const MEXICO: Vista = { caja: [-118, 13.8, -86.5, 33] };
const GRADOS = Math.PI / 180;
/** Meridiano del centro. 150° E deja el corte en medio del Atlántico (30° O): así Oceanía no se parte en dos. */
const CENTRO = 150;

/**
 * Proyección Equal Earth (Šavrič, Patterson y Jenny, 2018): conserva las áreas y se ve como una Tierra redonda.
 * Devuelve x, y en unidades del mapa (y hacia arriba). `lon` ya viene restada del centro y entre -180 y 180.
 */
function equalEarth(lon: number, lat: number): [number, number] {
  const A1 = 1.340264, A2 = -0.081106, A3 = 0.000893, A4 = 0.003796, M = Math.sqrt(3) / 2;
  const r = Math.PI / 180, t = Math.asin(M * Math.sin(lat * r)), t2 = t * t, t6 = t2 * t2 * t2;
  const x = (2 * Math.sqrt(3) * lon * r * Math.cos(t)) / (3 * (9 * A4 * t6 * t2 + 7 * A3 * t6 + 3 * A2 * t2 + A1));
  const y = t * (A1 + A2 * t2 + t6 * (A3 + A4 * t2));
  return [x, y];
}

const relativa = (lon: number): number => ((((lon - CENTRO) % 360) + 540) % 360) - 180;

export interface Proyeccion {
  ancho: number;
  alto: number;
  /** Escala y desplazamiento: pantalla = d + k · (x, −y) en unidades del mapa. */
  k: number;
  dx: number;
  dy: number;
  aPantalla(lon: number, lat: number): [number, number];
  /** Anillo -> camino, con las longitudes seguidas (sin saltar de un borde al otro). */
  camino(anillo: number[], cerrado: boolean): Path2D;
}

export function proyeccion(ancho: number, alto: number, vista: Vista, margen = 12): Proyeccion {
  const [o, s, e, n] = vista.caja;
  const mundo = o <= -180 && e >= 180;
  // Caja en unidades del mapa: para el mundo, el borde de la elipse; para una región, sus cuatro esquinas y el centro de cada lado.
  const muestras: [number, number][] = mundo
    ? [equalEarth(-180, 0), equalEarth(180, 0), equalEarth(0, n), equalEarth(0, s)]
    : [[o, s], [o, n], [e, s], [e, n], [(o + e) / 2, n], [(o + e) / 2, s]].map(([a, b]) => equalEarth(relativa(a), b));
  const xs = muestras.map((m) => m[0]), ys = muestras.map((m) => m[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const k = Math.min((ancho - 2 * margen) / (x1 - x0), (alto - 2 * margen) / (y1 - y0));
  const dx = (ancho - (x1 - x0) * k) / 2 - x0 * k, dy = (alto - (y1 - y0) * k) / 2 + y1 * k;
  const aPantalla = (lon: number, lat: number): [number, number] => {
    const [x, y] = equalEarth(lon, lat);
    return [dx + x * k, dy - y * k];
  };
  return {
    ancho,
    alto,
    k,
    dx,
    dy,
    aPantalla: (lon, lat) => aPantalla(relativa(lon), lat),
    camino(anillo, cerrado) {
      const r = new Path2D();
      // Las longitudes se siguen sin brincar: si un anillo cruza el corte, se dibuja también del otro lado.
      const lons: number[] = [];
      let previa = 0;
      for (let i = 0; i < anillo.length; i += 2) {
        let l = relativa(anillo[i] / 100);
        if (i) while (l - previa > 180) l -= 360;
        if (i) while (previa - l > 180) l += 360;
        lons.push((previa = l));
      }
      const min = Math.min(...lons), max = Math.max(...lons);
      for (const c of [0, max > 180 ? -360 : 0, min < -180 ? 360 : 0].filter((v, i) => i === 0 || v !== 0)) {
        for (let j = 0; j < lons.length; j++) {
          const lon = Math.max(-180, Math.min(180, lons[j] + c));
          const [x, y] = aPantalla(lon, anillo[j * 2 + 1] / 100);
          if (j) r.lineTo(x, y);
          else r.moveTo(x, y);
        }
        if (cerrado) r.closePath();
      }
      return r;
    },
  };
}

export interface Marca {
  id: string;
  color: string;
  /** Territorio ya pasado a la pantalla, o nada si la cultura solo tiene un punto. */
  zona: Path2D | null;
  punto: [number, number] | null;
  /** Tamaño aproximado del territorio, para que al tocar gane el más chico. */
  area: number;
  /** Centro de la caja del territorio, o el punto. */
  centro: [number, number] | null;
}

export interface Paleta {
  mar: string;
  tierra: string;
  frontera: string;
  orilla: string;
  halo: string;
  texto: string;
}

/**
 * Costas, fronteras y territorios ya proyectados, en unidades del mapa (x a la derecha, y hacia abajo).
 * Proyectar los 38 mil puntos tarda; se hace una vez, en tandas cortas para no trabar la página, y cada tamaño
 * de mapa solo los escala (addPath con una matriz), y al pasar el puntero solo cambian los colores.
 */
interface Unidad {
  datos: DatosMapa;
  tierra: Path2D[];
  fronteras: Path2D[];
  territorios: Map<string, { zona: Path2D; caja: [number, number, number, number] }>;
}
let unidad: Unidad | null = null;
let preparando: { datos: DatosMapa; listo: Promise<void> } | null = null;

/** Anillo -> camino en unidades del mapa, con las longitudes seguidas (sin saltar de un borde al otro). */
function caminoUnidad(anillo: number[], cerrado: boolean): Path2D {
  const r = new Path2D();
  const lons: number[] = [];
  let previa = 0;
  for (let i = 0; i < anillo.length; i += 2) {
    let l = relativa(anillo[i] / 100);
    if (i) while (l - previa > 180) l -= 360;
    if (i) while (previa - l > 180) l += 360;
    lons.push((previa = l));
  }
  const min = Math.min(...lons), max = Math.max(...lons);
  // Si un anillo cruza el corte, se dibuja también del otro lado.
  for (const c of [0, max > 180 ? -360 : 0, min < -180 ? 360 : 0].filter((v, i) => i === 0 || v !== 0)) {
    for (let j = 0; j < lons.length; j++) {
      const [x, y] = equalEarth(Math.max(-180, Math.min(180, lons[j] + c)), anillo[j * 2 + 1] / 100);
      if (j) r.lineTo(x, -y);
      else r.moveTo(x, -y);
    }
    if (cerrado) r.closePath();
  }
  return r;
}

/** Proyecta el mapa una sola vez, en tandas de pocos milisegundos. */
export function prepararMapa(datos: DatosMapa): Promise<void> {
  if (unidad?.datos === datos) return Promise.resolve();
  if (preparando?.datos === datos) return preparando.listo;
  const listo = (async () => {
    const u: Unidad = { datos, tierra: [], fronteras: [], territorios: new Map() };
    const tareas: (() => void)[] = [
      ...datos.tierra.map((a) => () => void u.tierra.push(caminoUnidad(a, true))),
      ...datos.fronteras.map((a) => () => void u.fronteras.push(caminoUnidad(a, false))),
      ...Object.entries(datos.culturas).map(([id, c]) => () => {
        if (!c.territorio?.length) return;
        const zona = new Path2D();
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        for (const a of c.territorio) {
          zona.addPath(caminoUnidad(a, true));
          for (let i = 0; i < a.length; i += 2) {
            const [x, y] = equalEarth(relativa(a[i] / 100), a[i + 1] / 100);
            x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, -y); y1 = Math.max(y1, -y);
          }
        }
        u.territorios.set(id, { zona, caja: [x0, y0, x1, y1] });
      }),
    ];
    let inicio = performance.now();
    for (const t of tareas) {
      t();
      if (performance.now() - inicio > 8) {
        await new Promise((r) => setTimeout(r));
        inicio = performance.now();
      }
    }
    unidad = u;
  })();
  preparando = { datos, listo };
  return listo;
}

/** Formas del tamaño de este mapa. */
interface Formas {
  clave: string;
  datos: DatosMapa;
  p: Proyeccion;
  borde: Path2D;
  tierra: Path2D[];
  fronteras: Path2D[];
  marcas: Omit<Marca, 'color'>[];
  /** Mar, tierra y fronteras ya pintados: al pasar el puntero solo se repintan los territorios. */
  fondo: { clave: string; lienzo: CanvasImageSource } | null;
}
let formas: Formas | null = null;

function proyectarFormas(datos: DatosMapa, vista: Vista, ancho: number, alto: number): Formas {
  const clave = `${ancho}x${alto}|${vista.caja.join()}`;
  if (formas?.clave === clave && formas.datos === datos) return formas;
  if (unidad?.datos !== datos) throw new Error('Falta preparar el mapa.');
  const u = unidad, p = proyeccion(ancho, alto, vista), { k, dx, dy } = p;
  const m = new DOMMatrix([k, 0, 0, k, dx, dy]);
  const escalar = (c: Path2D) => {
    const r = new Path2D();
    r.addPath(c, m);
    return r;
  };
  // El contorno de la Tierra.
  const borde = new Path2D();
  for (let lat = -90; lat <= 90; lat += 3) borde.lineTo(...p.aPantalla(CENTRO - 179.999, lat));
  for (let lat = 90; lat >= -90; lat -= 3) borde.lineTo(...p.aPantalla(CENTRO + 179.999, lat));
  borde.closePath();
  const marcas = Object.entries(datos.culturas).map(([id, c]) => {
    const t = u.territorios.get(id);
    const zona = t ? escalar(t.zona) : null;
    const area = t ? (t.caja[2] - t.caja[0]) * (t.caja[3] - t.caja[1]) * k * k : Infinity;
    const centro: [number, number] | null = t ? [dx + ((t.caja[0] + t.caja[2]) / 2) * k, dy + ((t.caja[1] + t.caja[3]) / 2) * k] : null;
    const punto = c.punto ? p.aPantalla(...c.punto.lugar) : null;
    return { id, zona, punto, area, centro: punto ?? centro };
  });
  formas = { clave, datos, p, borde, tierra: u.tierra.map(escalar), fronteras: u.fronteras.map(escalar), marcas, fondo: null };
  return formas;
}

/** Pinta aparte mar, tierra y fronteras. Devuelve true si hizo falta: entonces conviene dejar los territorios para el cuadro siguiente. */
export function pintarFondo(ctx: CanvasRenderingContext2D, datos: DatosMapa, vista: Vista, paleta: Paleta): boolean {
  const { width, height } = ctx.canvas, d = ctx.getTransform().a || 1, f = proyectarFormas(datos, vista, width / d, height / d);
  const clave = `${width}x${height}|${paleta.mar}|${paleta.tierra}|${paleta.frontera}`;
  const nuevo = f.fondo?.clave !== clave;
  if (nuevo) {
    const c = crearLienzo(width, height);
    c.setTransform(d, 0, 0, d, 0, 0);
    c.fillStyle = paleta.mar;
    c.fill(f.borde);
    c.clip(f.borde);
    c.fillStyle = paleta.tierra;
    for (const a of f.tierra) c.fill(a);
    c.strokeStyle = paleta.frontera;
    c.lineWidth = vista === MUNDO ? 0.5 : 0.8;
    for (const a of f.fronteras) c.stroke(a);
    f.fondo = { clave, lienzo: c.canvas };
  }
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, width, height);
  ctx.drawImage(f.fondo!.lienzo, 0, 0);
  ctx.restore();
  return nuevo;
}

/** Pinta el mapa y devuelve las marcas de cada cultura, para saber qué se tocó. */
export function pintarMapa(
  ctx: CanvasRenderingContext2D,
  datos: DatosMapa,
  vista: Vista,
  colores: Record<string, string>,
  paleta: Paleta,
  elegida: string | null,
  encima: string | null,
  /** Nombres para escribir junto a cada marca. Solo en vistas acercadas: en el mundo no caben. */
  nombres: Record<string, string> = {},
  letra = 'sans-serif',
): { p: Proyeccion; marcas: Marca[] } {
  const { width, height } = ctx.canvas, d = ctx.getTransform().a || 1, ancho = width / d, alto = height / d;
  const f = proyectarFormas(datos, vista, ancho, alto), { p, borde } = f;
  pintarFondo(ctx, datos, vista, paleta);
  ctx.save();
  ctx.clip(borde);

  const marcas: Marca[] = f.marcas.map((m) => ({ ...m, color: colores[m.id] ?? '#ccc' }));

  // Las grandes primero, para que las chicas queden encima.
  const orden = [...marcas].sort((a, b) => Number(a.id === elegida || a.id === encima) - Number(b.id === elegida || b.id === encima) || b.area - a.area);
  for (const m of orden) {
    if (!m.zona) continue;
    const fuerte = m.id === elegida || m.id === encima;
    // Solo se rellena la elegida o la señalada: en Asia y Europa se enciman muchas y con todas rellenas no se distinguía ninguna.
    ctx.fillStyle = m.color;
    if (fuerte) {
      ctx.globalAlpha = 0.55;
      ctx.fill(m.zona, 'evenodd');
    }
    ctx.globalAlpha = fuerte ? 1 : 0.38;
    ctx.strokeStyle = m.color;
    ctx.lineWidth = fuerte ? 2 : 1;
    ctx.stroke(m.zona);
  }
  ctx.restore();
  for (const m of orden) {
    if (!m.punto) continue;
    const fuerte = m.id === elegida || m.id === encima;
    ctx.beginPath();
    ctx.arc(m.punto[0], m.punto[1], fuerte ? 7 : 5, 0, 2 * Math.PI);
    ctx.fillStyle = m.color;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = paleta.halo;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  if (vista !== MUNDO) {
    ctx.font = `500 14px ${letra}`;
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    const puntos = marcas.flatMap((m) => (m.punto ? [m.punto] : [])), puestos: [number, number, number, number][] = [];
    const visibles = marcas.filter((m) => nombres[m.id] && m.centro && m.centro[0] >= 0 && m.centro[0] <= ancho && m.centro[1] >= 0 && m.centro[1] <= alto && (m.area <= ancho * alto * 0.5 || m.punto));
    // Primero los territorios, que llevan el nombre encima; luego los puntos, de arriba abajo.
    visibles.sort((a, b) => Number(!!a.punto) - Number(!!b.punto) || a.centro![1] - b.centro![1]);
    const ajena = (id: string, x: number, y: number) => marcas.some((o) => o.id !== id && o.zona && o.area < ancho * alto * 0.5 && ctx.isPointInPath(o.zona, x * d, y * d, 'evenodd'));
    for (const m of visibles) {
      const nombre = nombres[m.id], w = ctx.measureText(nombre).width, [cx, cy] = m.centro!;
      // Junto a su marca si cabe. Si ahí choca con otro nombre, otro punto o el territorio de otra cultura, más lejos y con una línea guía.
      const opciones: [number, number, number][] = m.punto
        ? [[cx + 11, cy, 0], [cx - w - 11, cy, 0], [cx - w / 2, cy + 18, 0], [cx - w / 2, cy - 18, 0]]
        : [[cx - w / 2, cy, 0], [cx - w / 2, cy + 17, 0], [cx - w / 2, cy - 17, 0]];
      for (const r of [30, 46, 64, 84]) for (const g of [90, 135, 45, 180, 0, 225, 315, 270]) {
        const a = g * GRADOS, x = cx + r * Math.cos(a), y = cy + r * Math.sin(a);
        opciones.push([Math.cos(a) > 0.3 ? x : Math.cos(a) < -0.3 ? x - w : x - w / 2, y, r]);
      }
      let mejor: [number, number, number] | null = null, menor = Infinity;
      for (const [x, y, r] of opciones) {
        if (x < 6 || x + w > ancho - 6 || y < 10 || y > alto - 10) continue;
        if (puestos.some(([a, b, c, e]) => x - 4 < a + c && a < x + w + 4 && y - 10 < b + e && b < y + 10)) continue;
        if (puntos.some(([a, b]) => a > x - 8 && a < x + w + 8 && b > y - 15 && b < y + 15)) continue;
        const costo = r + 60 * [x, x + w / 2, x + w].filter((q) => ajena(m.id, q, y)).length;
        if (costo < menor) {
          menor = costo;
          mejor = [x, y, r];
        }
      }
      if (!mejor) continue;
      const [x, y, r] = mejor;
      puestos.push([x, y - 8, w, 16]);
      if (r) {
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(Math.min(x + w, Math.max(x, cx)), y + (Math.abs(y - cy) < 9 ? 0 : y > cy ? -8 : 8));
        ctx.strokeStyle = m.color;
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      ctx.strokeStyle = paleta.halo;
      ctx.lineWidth = 4;
      ctx.strokeText(nombre, x, y);
      ctx.fillStyle = paleta.texto;
      ctx.fillText(nombre, x, y);
    }
  }
  ctx.strokeStyle = paleta.orilla;
  ctx.lineWidth = 1;
  ctx.stroke(borde);
  return { p, marcas };
}

/** Qué cultura hay bajo el punto: primero los puntos (a 12 px), luego el territorio más chico que lo contenga. */
export function tocar(ctx: CanvasRenderingContext2D, marcas: Marca[], x: number, y: number): string | null {
  let mejor: Marca | null = null, menor = 12;
  for (const m of marcas) {
    if (!m.punto) continue;
    const d = Math.hypot(m.punto[0] - x, m.punto[1] - y);
    if (d < menor) {
      menor = d;
      mejor = m;
    }
  }
  if (mejor) return mejor.id;
  // El camino se mide con la escala del lienzo; el punto va en pixeles del lienzo.
  const d = ctx.getTransform().a || 1;
  const dentro = marcas.filter((m) => m.zona && ctx.isPointInPath(m.zona, x * d, y * d, 'evenodd'));
  dentro.sort((a, b) => a.area - b.area);
  return dentro[0]?.id ?? null;
}

/** GeoJSON intacto (culturas CC BY-ND) -> anillos en centésimas de grado, solo para dibujarlos. */
export function anillosGeojson(g: { features: { geometry: { type: string; coordinates: unknown } }[] }): number[][] {
  const salida: number[][] = [];
  for (const f of g.features) {
    const c = f.geometry.coordinates as number[][][] | number[][][][];
    const poligonos = (f.geometry.type === 'Polygon' ? [c] : f.geometry.type === 'MultiPolygon' ? c : []) as number[][][][];
    for (const pol of poligonos) for (const anillo of pol) salida.push(anillo.flatMap((q) => [Math.round(q[0] * 100), Math.round(q[1] * 100)]));
  }
  return salida;
}
