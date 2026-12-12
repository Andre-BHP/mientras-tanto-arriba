/** A. Noche real: el color de la bóveda sale de la altura del Sol. */
import { pasoRapido, cadaEstrella, claveVista, colorEstrella, contraste, crearLienzo, dibujarLuna, Escena, Estilo, Lienzo, mezclar, pintarBoveda, radioEstrella, recordar, recortarTrazo, rodearSueltas, rgb, RGB, seguir, sorteo } from './base';

/** Altura del Sol y color arriba, a media altura, en el horizonte y en el horizonte del lado del Sol. */
const HORAS: [number, RGB, RGB, RGB, RGB][] = [
  [-18, [10, 17, 33], [15, 26, 44], [33, 47, 62], [36, 50, 64]],
  [-12, [13, 24, 48], [24, 41, 68], [52, 70, 92], [86, 82, 92]],
  [-6, [26, 46, 84], [58, 79, 113], [104, 111, 133], [206, 139, 98]],
  [0, [58, 92, 140], [116, 141, 172], [176, 172, 176], [240, 183, 122]],
  [8, [70, 121, 178], [125, 167, 206], [186, 206, 217], [226, 222, 206]],
  [30, [58, 115, 181], [112, 163, 210], [184, 208, 222], [202, 216, 222]],
];

function paletaSol(altura: number): [RGB, RGB, RGB, RGB] {
  let i = 0;
  while (i < HORAS.length - 2 && altura > HORAS[i + 1][0]) i++;
  const a = HORAS[i], b = HORAS[i + 1], t = Math.max(0, Math.min(1, (altura - a[0]) / (b[0] - a[0])));
  return [mezclar(a[1], b[1], t), mezclar(a[2], b[2], t), mezclar(a[3], b[3], t), mezclar(a[4], b[4], t)];
}

/** 0 de noche cerrada, 1 con el Sol arriba. */
const claridad = (alturaSol: number): number => Math.max(0, Math.min(1, (alturaSol + 18) / 18));

const guardado = recordar<HTMLCanvasElement>();
const tramado = recordar<CanvasPattern>();

/** Destello redondo de un color, para no calcularlo en cada estrella. */
const destellos = new Map<number, HTMLCanvasElement>();
function destello(bv: number): HTMLCanvasElement {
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

const puntos = new Map<number, string>();
/** Color sólido de una estrella tenue, por grupos de B-V. */
function puntoColor(bv: number): string {
  const clave = Math.round(bv * 4);
  let c = puntos.get(clave);
  if (!c) puntos.set(clave, (c = rgb(mezclar([255, 255, 255], colorEstrella(clave / 4), 0.45))));
  return c;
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
const CLARA: RGB = [243, 237, 224], OSCURA: RGB = [15, 53, 101];
const TINTAS_DE_DIA = { tinta: '#0f3565', tintaSuave: '#284a74', halo: 'rgba(214,229,241,0.6)' };

export const noche: Estilo = {
  id: 'noche',
  nombre: 'Noche real',
  tinta: '#f3ede0',
  tintaSuave: '#b9c3cf',
  halo: 'rgba(10,17,30,0.72)',
  zona: { fuerza: 0.15 },

  // Se compara con el color del cielo a media altura, que es donde caen casi todos los nombres: dos cuentas por cuadro.
  tintasSegunCielo(e) {
    const medio = paletaSol(e.f.alturaSol)[1];
    return contraste(OSCURA, medio) > contraste(CLARA, medio) ? TINTAS_DE_DIA : null;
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
        const luz = oscuridad > 0 ? via() ** 0.85 * oscuridad * Math.min(1, 0.25 + alto * 2) : 0;
        d[i] = b0 + luz * 112;
        d[i + 1] = b1 + luz * 110;
        d[i + 2] = b2 + luz * 104;
        d[i + 3] = 255;
      }),
    );
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = e.rapido ? 'low' : 'high';
    const k = e.rapido ? pasoRapido(e) : 5;
    ctx.drawImage(img, -k / 2, -k / 2, img.width * k, img.height * k);
    // El grano solo evita escalones en el cuadro quieto; mientras se arrastra no se nota.
    if (!e.rapido) {
      ctx.fillStyle = tramado('', () => grano(ctx));
      ctx.fillRect(0, 0, e.ancho, e.alto);
    }
  },

  figura(e, v) {
    const { ctx } = e;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = e.color;
    ctx.globalAlpha = v.figura.orientacion ? 0.18 : v.figura.debate ? 0.6 : 0.95;
    ctx.lineWidth = 1.8;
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
    // Mientras se arrastra: hasta magnitud 5, y las tenues como puntos sin destello.
    cadaEstrella(e, Math.min(e.rapido ? 5 : 6.5, 6.5 - luz * 2), (x, y, mag, bv) => {
      const r = radioEstrella(mag, escala), alfa = Math.min(1, 1.18 - mag * 0.12) * (1 - luz * 0.45);
      if (e.rapido && mag > 3.5) {
        ctx.globalAlpha = alfa;
        ctx.fillStyle = puntoColor(bv);
        ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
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
    const s = e.f.sol.v, q = s[2] > -0.005 && e.p.aPantalla(...s);
    if (q) {
      const g = ctx.createRadialGradient(q[0], q[1], 8, q[0], q[1], 150);
      g.addColorStop(0, 'rgba(255,246,220,1)');
      g.addColorStop(0.08, 'rgba(255,240,205,0.6)');
      g.addColorStop(1, 'rgba(255,235,190,0)');
      ctx.fillStyle = g;
      ctx.fillRect(q[0] - 150, q[1] - 150, 300, 300);
    }
    dibujarLuna(e, 11, '#f4efe2', 'rgba(120,132,150,0.35)');
  },

  suelo(e, orilla) {
    const { ctx } = e, luz = claridad(e.f.alturaSol);
    ctx.fillStyle = rgb(mezclar([8, 13, 20], [30, 40, 44], luz));
    ctx.fill(orilla);
  },
};
