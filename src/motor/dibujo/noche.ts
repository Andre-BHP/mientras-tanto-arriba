/** A. Noche real: el color de la bóveda sale de la altura del Sol. */
import { pasoRapido, cadaEstrella, claveVista, colorEstrella, contraste, crearLienzo, dibujarLuna, Escena, Estilo, Lienzo, mezclar, pintarBoveda, radioEstrella, recordar, recortarTrazo, rodearSueltas, rgb, RGB, seguir, sorteo, Superficie } from './base';

/** Altura del Sol y color arriba, a media altura, en el horizonte y en el horizonte del lado del Sol. */
const HORAS: [number, RGB, RGB, RGB, RGB][] = [
  [-18, [10, 17, 33], [15, 26, 44], [33, 47, 62], [36, 50, 64]],
  [-12, [13, 24, 48], [24, 41, 68], [52, 70, 92], [86, 82, 92]],
  [-6, [26, 46, 84], [58, 79, 113], [104, 111, 133], [206, 139, 98]],
  [0, [58, 92, 140], [116, 141, 172], [176, 172, 176], [240, 183, 122]],
  [8, [78, 133, 194], [129, 174, 214], [186, 206, 217], [226, 222, 206]],
  [30, [84, 143, 207], [128, 179, 222], [190, 214, 227], [206, 220, 226]],
];

function paletaSol(altura: number): [RGB, RGB, RGB, RGB] {
  let i = 0;
  while (i < HORAS.length - 2 && altura > HORAS[i + 1][0]) i++;
  const a = HORAS[i], b = HORAS[i + 1], t = Math.max(0, Math.min(1, (altura - a[0]) / (b[0] - a[0])));
  return [mezclar(a[1], b[1], t), mezclar(a[2], b[2], t), mezclar(a[3], b[3], t), mezclar(a[4], b[4], t)];
}

/** 0 de noche cerrada, 1 con el Sol arriba. */
const claridad = (alturaSol: number): number => Math.max(0, Math.min(1, (alturaSol + 18) / 18));

const guardado = recordar<Superficie>();
const tramado = recordar<CanvasPattern>();

/** Destello redondo de un color, para no calcularlo en cada estrella. */
const destellos = new Map<number, Superficie>();
function destello(bv: number): Superficie {
  const clave = Math.round(bv * 8);
  let d = destellos.get(clave);
  if (!d) {
    const c = crearLienzo(64, 64), color = mezclar([255, 255, 255], colorEstrella(clave / 8), 1.25);
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    const tinte = color.map((x) => Math.max(0, Math.min(255, x))) as unknown as RGB;
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.2, rgb(mezclar([255, 255, 255], tinte, 0.55), 1));
    g.addColorStop(0.27, rgb(tinte, 0.5));
    g.addColorStop(0.45, rgb(tinte, 0.13));
    g.addColorStop(1, rgb(tinte, 0));
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 64);
    destellos.set(clave, (d = c.canvas));
  }
  return d;
}

const GRADO = Math.PI / 180;
/** Círculo que pasa por tres puntos. */
function circulo(q: (readonly number[] | null)[]): { x: number; y: number; r: number } | null {
  const [a, b, c] = q;
  if (!a || !b || !c) return null;
  const d = 2 * (a[0] * (b[1] - c[1]) + b[0] * (c[1] - a[1]) + c[0] * (a[1] - b[1]));
  if (Math.abs(d) < 1e-6) return null;
  const n = (p: readonly number[]) => p[0] * p[0] + p[1] * p[1];
  const x = (n(a) * (b[1] - c[1]) + n(b) * (c[1] - a[1]) + n(c) * (a[1] - b[1])) / d, y = (n(a) * (c[0] - b[0]) + n(b) * (a[0] - c[0]) + n(c) * (b[0] - a[0])) / d;
  return { x, y, r: Math.hypot(a[0] - x, a[1] - y) };
}

const puntos = new Map<number, Superficie>();
/** Punto redondo de orilla suave para una estrella tenue en movimiento, por grupos de B-V. */
function punto(bv: number): Superficie {
  const clave = Math.round(bv * 4);
  let p = puntos.get(clave);
  if (!p) {
    const c = crearLienzo(8, 8), color = mezclar([255, 255, 255], colorEstrella(clave / 4), 0.45), g = c.createRadialGradient(4, 4, 0, 4, 4, 4);
    g.addColorStop(0, rgb(color));
    g.addColorStop(0.45, rgb(color, 0.85));
    g.addColorStop(1, rgb(color, 0));
    c.fillStyle = g;
    c.fillRect(0, 0, 8, 8);
    puntos.set(clave, (p = c.canvas));
  }
  return p;
}

/** Grano muy fino para que los degradados no hagan escalones. */
function grano(ctx: Lienzo): CanvasPattern {
  const c = crearLienzo(128, 128), img = c.createImageData(128, 128), azar = sorteo(7);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = azar() < 0.5 ? 0 : 255;
    img.data.set([v, v, v, 5], i);
  }
  c.putImageData(img, 0, 0);
  return ctx.createPattern(c.canvas, 'repeat')!;
}

/** Tintas de los nombres: claras de noche; oscuras cuando el cielo de media altura ya es claro y la clara pierde contraste. */
const CLARA: RGB = [243, 237, 224], OSCURA: RGB = [10, 35, 71];
const TINTAS_DE_DIA = { tinta: '#0a2347', tintaSuave: '#0f2d55', halo: 'rgba(206,226,242,0.55)', haloFino: true };

const deHex = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as unknown as RGB;
/** Color de las líneas: el de la cultura mientras se distinga del cielo (3:1, lo que piden las WCAG); si no, casi blanco o azul muy oscuro, con un poco de ese color. */
export function colorLinea(color: string, alturaSol: number): string {
  const c = deHex(color), medio = paletaSol(alturaSol)[1];
  if (contraste(c, medio) >= 3) return color;
  return rgb(cieloClaro(alturaSol) ? mezclar(OSCURA, c, 0.08) : mezclar(CLARA, c, 0.2));
}
/** ¿Ya hay luz para tinta oscura? Solo si se lee bien hasta en el cenit, lo más oscuro del cielo. En el crepúsculo sigue la clara, con sombra. */
export const cieloClaro = (alturaSol: number): boolean => contraste(OSCURA, paletaSol(alturaSol)[0]) >= 3.6;
const TINTAS_DE_CREPUSCULO = { tinta: '#fffaf0', tintaSuave: '#eef2f7', halo: 'rgba(20,34,62,0.62)' };

export const noche: Estilo = {
  id: 'noche',
  nombre: 'Noche real',
  tinta: '#f3ede0',
  tintaSuave: '#b9c3cf',
  halo: 'rgba(10,17,30,0.72)',
  zona: { fuerza: 0.15 },

  tintasSegunCielo(e) {
    return cieloClaro(e.f.alturaSol) ? TINTAS_DE_DIA : e.f.alturaSol > -9 ? TINTAS_DE_CREPUSCULO : null;
  },

  fondo(e) {
    const { ctx } = e, [cenit, medio, horizonte, haciaSol] = paletaSol(e.f.alturaSol);
    const s = e.f.sol.v, largo = Math.hypot(s[0], s[1]) || 1, oscuridad = (1 - claridad(e.f.alturaSol)) ** 2;
    const img = guardado(claveVista(e), () =>
      pintarBoveda(e, 5, (v, via, d, i) => {
        const alto = Math.max(0, v[2]), plano = Math.hypot(v[0], v[1]) || 1;
        const lado = Math.max(0, (v[0] * s[0] + v[1] * s[1]) / (plano * largo)) ** 2;
        // Orilla: del color del horizonte al del lado del Sol. Luego, hacia arriba, a media altura y al cenit.
        const o0 = horizonte[0] + (haciaSol[0] - horizonte[0]) * lado, o1 = horizonte[1] + (haciaSol[1] - horizonte[1]) * lado, o2 = horizonte[2] + (haciaSol[2] - horizonte[2]) * lado;
        let b0, b1, b2;
        if (alto < 0.35) {
          const t = (alto / 0.35) ** 0.6;
          b0 = o0 + (medio[0] - o0) * t; b1 = o1 + (medio[1] - o1) * t; b2 = o2 + (medio[2] - o2) * t;
        } else {
          const t = ((alto - 0.35) / 0.65) ** 0.8;
          b0 = medio[0] + (cenit[0] - medio[0]) * t; b1 = medio[1] + (cenit[1] - medio[1]) * t; b2 = medio[2] + (cenit[2] - medio[2]) * t;
        }
        // La Vía Láctea solo aparece si está oscuro, y el aire del horizonte la apaga.
        const luz = oscuridad > 0 ? via() ** 1.25 * oscuridad * Math.min(1, 0.25 + alto * 2) : 0;
        // El centro brilla más y tira a cálido; las orillas se funden con el cielo.
        d[i] = b0 + luz * 168;
        d[i + 1] = b1 + luz * 152;
        d[i + 2] = b2 + luz * 128;
        d[i + 3] = 255;
      }),
    );
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = e.rapido ? 'low' : 'high';
    const k = e.rapido ? pasoRapido(e) : 5;
    ctx.drawImage(img, -k / 2, -k / 2, img.width * k, img.height * k);
    // El grano solo evita escalones en el cuadro quieto; en movimiento costaba cuadros.
    if (!e.rapido) {
      ctx.fillStyle = tramado('', () => grano(ctx));
      ctx.fillRect(0, 0, e.ancho, e.alto);
    }
  },

  figura(e, v) {
    const { ctx } = e;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const color = colorLinea(e.color, e.f.alturaSol), clara = color !== e.color;
    ctx.strokeStyle = color;
    ctx.globalAlpha = v.figura.orientacion ? 0.18 : v.figura.debate ? (clara ? 0.9 : 0.6) : 0.95;
    ctx.lineWidth = clara ? 2 : 1.8;
    ctx.setLineDash(v.figura.debate ? [1.5, 6] : []);
    for (const t of v.trazos) {
      seguir(ctx, recortarTrazo(t, 7));
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.lineWidth = 1;
    rodearSueltas(ctx, v);
    ctx.globalAlpha = 1;
  },

  estrellas(e) {
    const { ctx } = e, luz = claridad(e.f.alturaSol), escala = e.p.camara.escala;
    // En movimiento, hasta magnitud 5.6; las tenues, como puntos ya dibujados, sin destello.
    cadaEstrella(e, Math.min(e.rapido ? 5.6 : 6.5, 6.5 - luz * 2), (x, y, mag, bv) => {
      const r = radioEstrella(mag, escala), alfa = Math.min(1, 1.18 - mag * 0.12) * (1 - luz * 0.45);
      if (e.rapido && mag > 3.5) {
        ctx.globalAlpha = alfa;
        ctx.drawImage(punto(bv), x - r * 1.6, y - r * 1.6, 3.2 * r, 3.2 * r);
        return;
      }
      const lado = r * 8.4;
      ctx.globalAlpha = alfa;
      ctx.drawImage(destello(bv), x - lado / 2, y - lado / 2, lado, lado);
    });
    ctx.globalAlpha = 1;
    for (const a of e.f.planetas) {
      const q = a.v[2] > 0 && e.p.aPantalla(...a.v);
      if (!q) continue;
      const r = radioEstrella(a.magnitud, escala) * 1.05;
      const c: RGB = a.nombre === 'marte' ? [255, 176, 128] : a.nombre === 'saturno' ? [246, 220, 168] : [255, 246, 222];
      const g = ctx.createRadialGradient(q[0], q[1], 0, q[0], q[1], r * 4);
      g.addColorStop(0, rgb(c, 0.4));
      g.addColorStop(1, rgb(c, 0));
      ctx.fillStyle = g;
      ctx.fillRect(q[0] - r * 4, q[1] - r * 4, r * 8, r * 8);
      ctx.fillStyle = rgb(c);
      ctx.beginPath();
      ctx.arc(q[0], q[1], r, 0, 2 * Math.PI);
      ctx.fill();
    }
  },

  luces(e) {
    const { ctx } = e, s = e.f.sol.v, q = s[2] > -0.005 && e.p.aPantalla(...s);
    if (q) {
      // La luz se suma al cielo («screen»): mezclada encima, el amarillo sobre el azul daba gris.
      // Baja sin escalones hasta cero. Alto, el halo es casi blanco; cerca del horizonte, dorado.
      const R = 260, g = ctx.createRadialGradient(q[0], q[1], 0, q[0], q[1], R), alto = Math.max(0, Math.min(1, e.f.alturaSol / 25));
      const tono = mezclar([255, 206, 132], [236, 240, 244], alto);
      g.addColorStop(0, 'rgb(255,253,246)');
      g.addColorStop(0.05, 'rgb(255,252,240)');
      for (let t = 0.065; t < 1; t += 0.055) {
        const k = 0.8 * Math.exp(-4.6 * t) * (1 - t) ** 2;
        g.addColorStop(t, rgb([tono[0] * k, tono[1] * k, tono[2] * k]));
      }
      g.addColorStop(1, 'rgb(0,0,0)');
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.fillStyle = g;
      ctx.fillRect(q[0] - R, q[1] - R, 2 * R, 2 * R);
      ctx.restore();
    }
    dibujarLuna(e, 13, '#f6f1e4', 'rgba(120,132,150,0.35)', 'rgba(108,104,104,0.5)');
  },

  suelo(e, orilla) {
    // El suelo recibe algo de la luz del cielo: junto al horizonte toma su color y se oscurece hacia abajo.
    const { ctx } = e, luz = claridad(e.f.alturaSol), [, medio, horizonte] = paletaSol(e.f.alturaSol);
    const lejos = mezclar([14, 21, 30], horizonte, 0.1 + luz * 0.14), cerca = mezclar([8, 13, 20], medio, luz * 0.16);
    const c = e.p.camara, frente = e.p.aPantalla(Math.sin((c.acimut * Math.PI) / 180), Math.cos((c.acimut * Math.PI) / 180), 0);
    const y = frente ? frente[1] : e.alto - 58, g = ctx.createLinearGradient(0, y - 30, 0, Math.max(y + 60, e.alto));
    g.addColorStop(0, rgb(lejos));
    g.addColorStop(1, rgb(cerca));
    ctx.fillStyle = g;
    ctx.fill(orilla);
    // Resplandor que sigue la curva: la bruma del horizonte alumbra la orilla del suelo. En esta proyección el horizonte es un círculo.
    const o = c.altura > 2 && circulo([-60, 0, 60].map((a) => e.p.aPantalla(Math.sin((c.acimut + a) * GRADO), Math.cos((c.acimut + a) * GRADO), 0)));
    if (!o) return;
    const brillo = ctx.createRadialGradient(o.x, o.y, o.r, o.x, o.y, o.r + 96);
    brillo.addColorStop(0, rgb(horizonte, 0.16 + luz * 0.2));
    brillo.addColorStop(0.35, rgb(horizonte, 0.06 + luz * 0.08));
    brillo.addColorStop(1, rgb(horizonte, 0));
    ctx.fillStyle = brillo;
    ctx.fill(orilla);
  },
};
