/** Arma cada cuadro: pasa las figuras a la pantalla, llama al estilo y acomoda los nombres. No depende de Angular. */
import { aplicar, RAD, Vector } from '../coordenadas';
import { Cultura, Figura } from '../cultura';
import { Catalogo, Firmamento } from '../firmamento';
import { Camara, proyector, Proyector } from '../proyeccion';
import { anillos, claveVista, crearLienzo, Escena, Estilo, FiguraVisible, iluminarZona, Lienzo, Pto, radioEstrella, ViaLactea, Superficie } from './base';

export interface Pedido {
  firmamento: Firmamento;
  catalogo: Catalogo;
  via: ViaLactea;
  cultura: Cultura;
  estilo: Estilo;
  camara: Camara;
  /** Color del trazo propio de la cultura. */
  color: string;
  /** Rectángulos de la interfaz, en pixeles: ahí no se escriben nombres. Las líneas pasan por debajo del vidrio. */
  ocupado: Caja[];
  /** Con la cortina, la franja de este lado: sus nombres se acomodan completos ahí. */
  franja?: { x0: number; x1: number } | null;
  /** Cuánto de cada figura se ha trazado, de 0 a 1. Cada figura avanza de estrella a estrella. */
  avance?: number;
  /** Figura elegida: se dibuja con más luz y su nombre va primero. */
  resaltada?: string | null;
  /** Mientras se arrastra la hora: cielo de fondo más burdo y sin nombres, para que cada cuadro tarde poco. */
  rapido?: boolean;
}

export interface Caja {
  x: number;
  y: number;
  w: number;
  h: number;
}

const NOMBRES_PLANETAS: Record<string, string> = { mercurio: 'Mercurio', venus: 'Venus', marte: 'Marte', jupiter: 'Júpiter', saturno: 'Saturno' };
const RUMBOS = ['norte', 'noreste', 'este', 'sureste', 'sur', 'suroeste', 'oeste', 'noroeste'];

/** Letra de cada escritura. La japonesa, la china y la coreana dibujan distinto el mismo carácter: cada una usa la suya. */
const ESCRITURA: Record<string, string> = {
  chinese: '"Noto china"',
  japanese: '"Noto japonesa"',
  korean: '"Noto coreana", "Noto china"',
  tibetan: '"Noto tibetana"',
  indian: '"Noto devanagari", "Noto latina"',
  'arabic_al-sufi': '"Noto arabe"',
  babylonian_mulapin: '"Noto cuneiforme"',
};
export const familia = (id: string): string => [`"Alegreya Sans"`, ESCRITURA[id], 'sans-serif'].filter(Boolean).join(', ');

const chocan = (a: Caja, b: Caja): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** Parte el tramo entre dos estrellas en pasos cortos, para que siga la curva de la bóveda, y lo corta en el horizonte. */
function proyectarTramo(a: Vector, b: Vector, p: Proyector): Pto[] {
  if (a[2] < 0 && b[2] < 0) return [];
  const angulo = Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])));
  const pasos = Math.max(1, Math.ceil(angulo / (3 * RAD))), salida: Pto[] = [], s = Math.sin(angulo) || 1;
  for (let i = 0; i <= pasos; i++) {
    const t = i / pasos, ka = Math.sin((1 - t) * angulo) / s, kb = Math.sin(t * angulo) / s;
    const v: Vector = angulo < 1e-6 ? a : [ka * a[0] + kb * b[0], ka * a[1] + kb * b[1], ka * a[2] + kb * b[2]];
    if (v[2] < 0) continue;
    const q = p.aPantalla(...v);
    if (q) salida.push(q);
  }
  return salida;
}

function proyectarFigura(figura: Figura, e: Pick<Escena, 'f' | 'p'>): FiguraVisible {
  const m = e.f.momento.deJ2000;
  const puntos = (vs: Vector[]): Pto[] =>
    vs.map((v) => aplicar(m, v)).filter((v) => v[2] > 0).map((v) => e.p.aPantalla(...v)).filter((q) => q !== null);
  const trazos: Pto[][] = [];
  for (const trazo of figura.trazos) {
    const vs = trazo.map((v) => aplicar(m, v));
    for (let i = 1; i < vs.length; i++) {
      const t = proyectarTramo(vs[i - 1], vs[i], e.p);
      if (t.length > 1) trazos.push(t);
    }
  }
  return { figura, trazos, sueltas: puntos(figura.sueltas), zona: puntos(figura.zona) };
}

/** Orilla del horizonte: todos los rumbos a altura cero, cerrada por abajo. */
function orillaHorizonte(e: Escena): Path2D {
  const r = new Path2D(), c = e.p.camara;
  for (let d = -110, primero = true; d <= 110; d += 2) {
    const a = (c.acimut + d) * RAD, q = e.p.aPantalla(Math.sin(a), Math.cos(a), 0);
    if (!q) continue;
    if (primero) r.moveTo(q[0], q[1]);
    else r.lineTo(q[0], q[1]);
    primero = false;
  }
  r.lineTo(e.ancho + 4000, e.alto + 4000);
  r.lineTo(-4000, e.alto + 4000);
  r.closePath();
  return r;
}

/** Corta cada figura en `avance`: sus tramos se dibujan uno tras otro, como si se fueran uniendo las estrellas. */
function parcial(v: FiguraVisible, avance: number): FiguraVisible {
  const n = v.trazos.length, hechos = avance * n, trazos: Pto[][] = [];
  for (let k = 0; k < n && k < hechos; k++) {
    const t = v.trazos[k], parte = Math.min(1, hechos - k);
    if (parte >= 1) {
      trazos.push(t);
      continue;
    }
    const largos = t.map((q, i) => (i ? Math.hypot(q[0] - t[i - 1][0], q[1] - t[i - 1][1]) : 0));
    let falta = largos.reduce((a, b) => a + b, 0) * parte;
    const r: Pto[] = [t[0]];
    for (let i = 1; i < t.length && falta > 0; i++) {
      const f = Math.min(1, falta / (largos[i] || 1));
      r.push([t[i - 1][0] + (t[i][0] - t[i - 1][0]) * f, t[i - 1][1] + (t[i][1] - t[i - 1][1]) * f]);
      falta -= largos[i];
    }
    if (r.length > 1) trazos.push(r);
  }
  return { ...v, trazos, sueltas: avance >= 0.999 ? v.sueltas : [], zona: v.zona };
}

let tenue: Lienzo | null = null;

/** Las figuras del centro de la pantalla se trazan primero y las de afuera después: el cambio sale en onda. */
function enOnda(figuras: FiguraVisible[], avance: number, c: Camara): FiguraVisible[] {
  const ESPERA = 0.45, radio = Math.hypot(c.ancho, c.alto) / 2;
  return figuras.map((v) => {
    const q = v.trazos[0]?.[0] ?? v.sueltas[0] ?? v.zona[0];
    const lejos = Math.min(1, Math.hypot(q[0] - c.ancho / 2, q[1] - c.alto / 2) / radio);
    return parcial(v, Math.max(0, Math.min(1, (avance - lejos * ESPERA) / (1 - ESPERA))));
  });
}

export function pintar(ctx: Lienzo, pedido: Pedido): FiguraVisible[] {
  const { camara, estilo, cultura } = pedido, p = proyector(camara), avance = pedido.avance ?? 1;
  const e: Escena = {
    ctx, p, ancho: camara.ancho, alto: camara.alto, f: pedido.firmamento, catalogo: pedido.catalogo, via: pedido.via, figuras: [], color: pedido.color,
    rapido: pedido.rapido ?? false,
  };
  const completas = cultura.figuras.map((f) => proyectarFigura(f, e)).filter((v) => v.trazos.length || v.sueltas.length || v.zona.length);
  e.figuras = avance >= 1 ? completas : enOnda(completas, avance, camara);
  estilo.fondo(e);
  const elegida = e.figuras.find((v) => v.figura.id === pedido.resaltada);
  for (const v of e.figuras) iluminarZona(e, v.zona, estilo.zona.color ?? e.color, estilo.zona.fuerza * Math.min(1, avance) * (v === elegida ? 2.2 : 1));
  // Primero las dudosas, para que las firmes queden encima.
  const pintarFiguras = (en: Escena) => {
    for (const v of [...e.figuras].sort((a, b) => Number(b.figura.debate) - Number(a.figura.debate))) if (v !== elegida) estilo.figura(en, v);
  };
  if (elegida) {
    // Con una figura elegida las demás se atenúan: se pintan en una capa aparte y se copian tenues.
    const { width, height } = ctx.canvas, t = tenue?.canvas.width === width && tenue.canvas.height === height ? tenue : (tenue = crearLienzo(width, height));
    t.setTransform(1, 0, 0, 1, 0, 0);
    t.clearRect(0, 0, width, height);
    t.setTransform(ctx.getTransform());
    pintarFiguras({ ...e, ctx: t });
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 0.38;
    ctx.drawImage(t.canvas, 0, 0);
    ctx.restore();
  } else {
    tenue = null;
    pintarFiguras(e);
  }
  if (elegida) {
    // La elegida lleva un halo de su color debajo del trazo de siempre.
    ctx.strokeStyle = e.color;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.globalAlpha = 0.3;
    ctx.lineWidth = 8;
    for (const t of elegida.trazos) {
      ctx.beginPath();
      t.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])));
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    estilo.figura(e, elegida);
  }
  if (avance < 1) estrellasGuardadas(e, estilo);
  else {
    capas.delete(ctx.canvas);
    estilo.estrellas(e);
  }
  estilo.luces?.(e);
  estilo.suelo(e, orillaHorizonte(e));
  if (avance >= 1 && !e.rapido) escribirNombres(e, estilo, familia(cultura.ficha.id), pedido.ocupado, pedido.resaltada ?? null, pedido.franja ?? { x0: 0, x1: camara.ancho });
  return completas;
}

/** Estrellas ya pintadas por lienzo, mientras dura el trazo de un cambio de cultura. */
const capas = new WeakMap<Superficie, { clave: string; capa: Lienzo }>();

/**
 * Mientras se trazan las figuras el cielo no se mueve: las estrellas se pintan una vez en una capa aparte y cada cuadro solo la copia.
 * Se pintan encima de las figuras con la mezcla normal, así que la copia da el mismo cuadro que pintarlas de nuevo.
 */
function estrellasGuardadas(e: Escena, estilo: Estilo): void {
  const { ctx } = e, lienzo = ctx.canvas, clave = `${claveVista(e)}|${estilo.id}|${lienzo.width}x${lienzo.height}|${ctx.getTransform().a}`;
  let g = capas.get(lienzo);
  if (g?.clave !== clave) {
    const capa = g && g.capa.canvas.width === lienzo.width && g.capa.canvas.height === lienzo.height ? g.capa : crearLienzo(lienzo.width, lienzo.height);
    capa.setTransform(1, 0, 0, 1, 0, 0);
    capa.clearRect(0, 0, lienzo.width, lienzo.height);
    capa.setTransform(ctx.getTransform());
    estilo.estrellas({ ...e, ctx: capa });
    g = { clave, capa };
    capas.set(lienzo, g);
  }
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.drawImage(g.capa.canvas, 0, 0);
  ctx.restore();
}

/** Distancia de un punto a un tramo recto. */
function aTramo(x: number, y: number, a: Pto, b: Pto): number {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy;
  const t = l ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / l)) : 0;
  return Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy);
}

/** La figura más cercana al punto tocado, si está a menos de `radio` pixeles de un trazo, una estrella suelta o su zona. */
export function tocarFigura(figuras: FiguraVisible[], x: number, y: number, radio = 18): Figura | null {
  let mejor: Figura | null = null, menor = radio;
  for (const v of figuras) {
    if (v.figura.orientacion) continue;
    let d = Infinity;
    for (const t of v.trazos) for (let i = 1; i < t.length; i++) d = Math.min(d, aTramo(x, y, t[i - 1], t[i]));
    for (const q of v.sueltas) d = Math.min(d, Math.hypot(x - q[0], y - q[1]) - 6);
    for (const q of v.zona) d = Math.min(d, Math.hypot(x - q[0], y - q[1]) - 14);
    if (d < menor) {
      menor = d;
      mejor = v.figura;
    }
  }
  return mejor;
}

interface Letrero {
  lineas: { texto: string; letra: string; alto: number; color: string }[];
  /** Puntos de la figura: el nombre se pone cerca de ellos sin taparlos. */
  puntos: Pto[];
  alfa: number;
  /** Separación entre el nombre y la figura. */
  m?: number;
}

function escribirNombres(e: Escena, base: Estilo, letra: string, ocupado: Caja[], resaltada: string | null, franja: { x0: number; x1: number }): void {
  const estilo: Estilo = { ...base, ...base.tintasSegunCielo?.(e) };
  const { ctx } = e, chico = e.ancho < 600, k = chico ? 0.9 : 1;
  const puestos: Caja[] = [...ocupado];
  const tinta = rejilla(e.figuras.flatMap((v) => [...v.trazos.flatMap((t) => conIntermedios(t)), ...v.sueltas, ...v.zona]));

  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'center';
  ctx.lineJoin = 'round';

  // Los anillos de las estrellas sueltas y los discos de los planetas se apartan primero: ningún nombre cae encima, ni el del vecino.
  for (const v of e.figuras) for (const { x, y, r } of anillos(v)) puestos.push({ x: x - r, y: y - r, w: 2 * r, h: 2 * r });
  const astros = [...e.f.planetas, e.f.luna].flatMap((a) => {
    const q = a.v[2] > 0.02 && e.p.aPantalla(...a.v);
    if (!q || a.magnitud > 3 || q[0] < franja.x0 + 8 || q[0] > franja.x1 - 8 || q[1] < 8) return [];
    const r = a === e.f.luna ? 12 : radioEstrella(a.magnitud, e.p.camara.escala) + 4;
    puestos.push({ x: q[0] - r, y: q[1] - r, w: 2 * r, h: 2 * r });
    return [{ a, q, r }];
  });

  // Rumbos, sobre la orilla del horizonte: van antes que las figuras para que sus nombres no se les junten.
  RUMBOS.forEach((rumbo, i) => {
    const a = i * 45 * RAD, q = e.p.aPantalla(Math.sin(a), Math.cos(a), 0);
    if (!q || q[0] < franja.x0 + 34 || q[0] > franja.x1 - 34 || q[1] > e.alto) return;
    const l: Letrero['lineas'][0] = { texto: rumbo, letra: `${15 * k}px ${letra}`, alto: 16, color: estilo.tintaSuave };
    ctx.font = l.letra;
    // La orilla se curva: se sube el letrero hasta que quepa entero sobre el horizonte.
    const w = ctx.measureText(rumbo).width, b: Caja = { x: q[0] - w / 2, y: q[1] - 22, w, h: 16 };
    while (bajoElHorizonte(e, b) && b.y > 0) b.y -= 3;
    if (puestos.some((o) => chocan(o, b))) return;
    puestos.push({ x: b.x - 10, y: b.y - 6, w: b.w + 20, h: b.h + 8 });
    escribir(ctx, estilo, l, q[0], b.y + 12, 1);
  });

  // Planetas y Luna, pegados a su punto. Los nombres de las figuras los esquivan.
  for (const { a, q, r } of astros) {
    const l: Letrero = { lineas: [{ texto: NOMBRES_PLANETAS[a.nombre] ?? a.nombre, letra: `${14 * k}px ${letra}`, alto: 16 * k, color: estilo.tintaSuave }], puntos: [[q[0] - r, q[1] - r], [q[0] + r, q[1] + r]], alfa: 1, m: 4 };
    colocar(e, estilo, l, puestos, tinta, franja);
  }

  // Figuras: primero las firmes y las más grandes.
  const extension = (v: FiguraVisible) => {
    const c = caja([...v.trazos.flat(), ...v.sueltas, ...v.zona]);
    return c.w + c.h;
  };
  const orden = e.figuras
    .filter((v) => v.figura.nombre && !v.figura.orientacion)
    .sort((a, b) => Number(b.figura.id === resaltada) - Number(a.figura.id === resaltada) || Number(a.figura.debate) - Number(b.figura.debate) || extension(b) - extension(a));
  // En pantallas chicas, menos nombres: uno por cada pedazo de cielo libre. Los demás salen al tocar su figura.
  let quedan = chico ? 11 : Infinity;
  for (const v of orden) {
    if (quedan <= 0) break;
    const dentro = [...v.trazos.flatMap((t) => conIntermedios(t)), ...v.sueltas, ...v.zona].filter((q) => q[0] > franja.x0 && q[0] < franja.x1 && q[1] > 0 && q[1] < e.alto);
    // Si casi toda la figura quedó fuera de la pantalla, su nombre confundiría.
    const total = v.trazos.reduce((s, t) => s + conIntermedios(t).length, 0) + v.sueltas.length + v.zona.length;
    if (dentro.length < total * 0.4) continue;
    const d = v.figura.debate;
    const lineas = [{ texto: v.figura.nombre, letra: `500 ${(d ? 16 : 20) * k}px ${letra}`, alto: (d ? 18 : 22) * k, color: estilo.tinta }];
    if (v.figura.traduccion) lineas.push({ texto: v.figura.traduccion, letra: `${(d ? 14 : 15.5) * k}px ${letra}`, alto: (d ? 16 : 18) * k, color: estilo.tintaSuave });
    if (d) lineas.push({ texto: 'ubicación en debate', letra: `italic ${13 * k}px ${letra}`, alto: 15 * k, color: estilo.tintaSuave });
    if (colocar(e, estilo, { lineas, puntos: dentro, alfa: resaltada && v.figura.id !== resaltada ? 0.5 : d && !estilo.haloFino ? 0.88 : 1 }, puestos, tinta, franja)) quedan--;
  }
}

/** Puntos repartidos en casillas, para contar rápido cuántos caen dentro de una caja. */
interface Rejilla {
  /** Cuántos puntos caen dentro de la caja (sin contar la orilla), hasta pasar de `tope`. */
  dentro(b: Caja, tope: number): number;
}

const CASILLA = 32;

function rejilla(puntos: Pto[]): Rejilla {
  const casillas = new Map<number, Pto[]>();
  const llave = (i: number, j: number) => i * 65536 + j;
  for (const q of puntos) {
    const k = llave(Math.floor(q[0] / CASILLA), Math.floor(q[1] / CASILLA));
    const c = casillas.get(k);
    if (c) c.push(q);
    else casillas.set(k, [q]);
  }
  return {
    dentro(b, tope) {
      let n = 0;
      const i1 = Math.floor((b.x + b.w) / CASILLA), j1 = Math.floor((b.y + b.h) / CASILLA);
      for (let i = Math.floor(b.x / CASILLA); i <= i1; i++)
        for (let j = Math.floor(b.y / CASILLA); j <= j1; j++) {
          const c = casillas.get(llave(i, j));
          if (!c) continue;
          for (const [tx, ty] of c) if (tx > b.x && tx < b.x + b.w && ty > b.y && ty < b.y + b.h && ++n > tope) return n;
        }
      return n;
    },
  };
}

/** Puntos cada 12 pixeles a lo largo del trazo. */
function conIntermedios(t: Pto[]): Pto[] {
  const r: Pto[] = [];
  for (let i = 1; i < t.length; i++) {
    const n = Math.max(1, Math.min(60, Math.ceil(Math.hypot(t[i][0] - t[i - 1][0], t[i][1] - t[i - 1][1]) / 12)));
    for (let j = 0; j <= n; j++) r.push([t[i - 1][0] + ((t[i][0] - t[i - 1][0]) * j) / n, t[i - 1][1] + ((t[i][1] - t[i - 1][1]) * j) / n]);
  }
  return r;
}

function caja(q: Pto[]): Caja {
  const x = q.map((a) => a[0]), y = q.map((a) => a[1]);
  const x0 = Math.min(...x), y0 = Math.min(...y);
  return { x: x0, y: y0, w: Math.max(...x) - x0, h: Math.max(...y) - y0 };
}

/** Prueba lugares alrededor de la figura y toma el que tape menos trazos. Si no cabe en ninguno, no se escribe. */
function colocar(e: Escena, estilo: Estilo, l: Letrero, puestos: Caja[], tinta: Rejilla, franja: { x0: number; x1: number }): boolean {
  const { ctx } = e;
  let w = 0, h = 0;
  for (const x of l.lineas) {
    preparar(ctx, x);
    w = Math.max(w, ctx.measureText(x.texto).width);
    h += x.alto;
  }
  const c = caja(l.puntos), cx = c.x + c.w / 2, cy = c.y + c.h / 2, m = l.m ?? 11;
  const lugares: [number, number][] = [
    [cx - w / 2, c.y + c.h + m], [c.x + c.w + m, cy - h / 2], [c.x - w - m, cy - h / 2], [cx - w / 2, c.y - h - m], [cx - w / 2, cy - h / 2],
  ];
  // En figuras grandes también sirve quedar junto a cualquiera de sus puntos.
  const salto = Math.max(1, Math.floor(l.puntos.length / 14));
  for (let i = 0; i < l.puntos.length; i += salto) {
    const [x, y] = l.puntos[i];
    if (l.m) break; // Un planeta: solo junto a su disco.
    lugares.push([x + m + 4, y - h / 2], [x - w - m - 4, y - h / 2], [x - w / 2, y + m], [x - w / 2, y - h - m]);
  }
  let mejor: Caja | null = null, menor = Infinity;
  lugares.forEach(([x, y], i) => {
    const b: Caja = { x, y, w, h };
    if (x < franja.x0 + 10 || x + w > franja.x1 - 10 || y < 10 || y + h > e.alto - 10) return;
    const aire = { x: x - 6, y: y - 3, w: w + 12, h: h + 6 };
    if (puestos.some((o) => chocan(o, aire)) || bajoElHorizonte(e, b)) return;
    // Cuesta alejarse de la figura y cuesta tapar trazos; lo que tape mucho no sirve.
    const tapados = tinta.dentro(aire, 5);
    if (tapados > 5) return;
    let lejos = Infinity;
    for (const [a, o] of l.puntos) lejos = Math.min(lejos, Math.hypot(Math.max(x - a, 0, a - x - w), Math.max(y - o, 0, o - y - h)));
    const costo = i * 0.12 + lejos * 0.2 + tapados * 3;
    if (costo < menor) {
      menor = costo;
      mejor = b;
    }
  });
  if (!mejor) return false;
  const b = mejor as Caja;
  // Si quedó lejos, una línea guía lo une con el punto más cercano de su figura.
  let cerca = Infinity, hasta: Pto | null = null;
  for (const q of l.puntos) {
    const n = Math.hypot(Math.max(b.x - q[0], 0, q[0] - b.x - w), Math.max(b.y - q[1], 0, q[1] - b.y - h));
    if (n < cerca) {
      cerca = n;
      hasta = q;
    }
  }
  if (hasta && cerca > 26 && !l.m) {
    const x = Math.min(b.x + w, Math.max(b.x, hasta[0])), y = Math.min(b.y + h, Math.max(b.y, hasta[1])), k = 5 / cerca;
    ctx.globalAlpha = 0.6 * l.alfa;
    ctx.strokeStyle = estilo.tintaSuave;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + (hasta[0] - x) * k, y + (hasta[1] - y) * k);
    ctx.lineTo(hasta[0] + (x - hasta[0]) * k, hasta[1] + (y - hasta[1]) * k);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  puestos.push(b);
  let y = b.y;
  for (const x of l.lineas) {
    y += x.alto;
    escribir(ctx, estilo, x, b.x + b.w / 2, y - x.alto * 0.24, l.alfa);
  }
  return true;
}

const bajoElHorizonte = (e: Escena, b: Caja): boolean =>
  [b.x, b.x + b.w].some((x) => e.p.aDireccion(x, b.y + b.h + 6)[2] < 0);

/**
 * Alegreya Sans encima el apóstrofo con la letra que sigue (Xk’ub’): con un espaciado mínimo el navegador apaga esa unión.
 * En español, además, lo cambia por uno recto entre letras: se escribe sin idioma para que todos salgan iguales.
 */
function preparar(ctx: Lienzo, l: Letrero['lineas'][0]): void {
  ctx.font = l.letra;
  ctx.fontKerning = l.texto.includes('’') ? 'none' : 'auto';
  if ('lang' in ctx) ctx.lang = 'und';
  ctx.letterSpacing = l.texto.includes('’') ? '0.8px' : '0px';
}

function escribir(ctx: Lienzo, estilo: Estilo, l: Letrero['lineas'][0], x: number, y: number, alfa: number): void {
  preparar(ctx, l);
  ctx.strokeStyle = estilo.halo;
  // Halo en dos pasos: uno ancho y tenue que se desvanece, y uno fino que recorta la letra. Un solo trazo grueso se ve como contorno pintado.
  if (!estilo.haloFino) {
    ctx.globalAlpha = alfa * 0.35;
    ctx.lineWidth = 7;
    ctx.strokeText(l.texto, x, y);
  }
  ctx.globalAlpha = alfa;
  ctx.lineWidth = estilo.haloFino ? 2 : 2.5;
  ctx.strokeText(l.texto, x, y);
  ctx.fillStyle = l.color;
  ctx.fillText(l.texto, x, y);
  ctx.globalAlpha = 1;
}
