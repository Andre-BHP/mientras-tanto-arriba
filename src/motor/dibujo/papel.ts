/** C. Papel perforado: cada estrella es un agujero con luz cálida detrás y las líneas son el hilo que las cose. */
import { pasoRapido, cadaEstrella, claveVista, colorEstrella, crearLienzo, dibujarLuna, Escena, Estilo, mezclar, pintarBoveda, radioEstrella, recordar, recortarTrazo, rodearSueltas, rgb, RGB, seguir, sorteo } from './base';

const LUZ: RGB = [255, 222, 160];
const guardado = recordar<HTMLCanvasElement>();
const fibra = recordar<HTMLCanvasElement>();

/** Papel hecho a mano: fibras largas y grano, en gris medio. */
function pulpa(ancho: number, alto: number): HTMLCanvasElement {
  const c = crearLienzo(ancho, alto), azar = sorteo(41), img = c.createImageData(ancho, alto);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 128 + (azar() - 0.5) * 34;
    img.data.set([v, v, v, 255], i);
  }
  c.putImageData(img, 0, 0);
  for (let i = 0; i < (ancho * alto) / 750; i++) {
    const x = azar() * ancho, y = azar() * alto, a = azar() * Math.PI, l = 6 + azar() * 26, b = (azar() - 0.5) * 1.6;
    c.lineWidth = 0.5 + azar() * 0.8;
    c.strokeStyle = azar() < 0.6 ? '#fff' : '#000';
    c.globalAlpha = 0.05 + azar() * 0.17;
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x + Math.cos(a) * l, y + Math.sin(a) * l, x + Math.cos(a) * l + Math.cos(a + b) * l, y + Math.sin(a) * l + Math.sin(a + b) * l);
    c.stroke();
  }
  c.globalAlpha = 1;
  return c.canvas;
}

/** Agujero: el filo de arriba hace sombra porque el papel tiene grosor. */
function agujero(e: Escena, x: number, y: number, r: number, color: RGB): void {
  const { ctx } = e;
  ctx.fillStyle = rgb(color);
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 2 * Math.PI);
  ctx.fill();
  // El filo con sombra solo cuando el cielo está quieto.
  if (r < 1.5 || e.rapido) return;
  ctx.strokeStyle = 'rgba(58,16,10,0.75)';
  ctx.lineWidth = Math.min(1.1, r * 0.3);
  ctx.beginPath();
  ctx.arc(x, y, r, Math.PI * 1.02, Math.PI * 1.88);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,214,170,0.45)';
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.arc(x, y, r + 0.6, Math.PI * 0.1, Math.PI * 0.85);
  ctx.stroke();
}

const resplandores = new Map<string, HTMLCanvasElement>();
function resplandor(): HTMLCanvasElement {
  let d = resplandores.get('');
  if (!d) {
    const c = crearLienzo(64, 64), g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, rgb(LUZ, 0.55));
    g.addColorStop(0.3, 'rgba(255,170,96,0.22)');
    g.addColorStop(1, 'rgba(255,140,80,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 64);
    resplandores.set('', (d = c.canvas));
  }
  return d;
}

export const papel: Estilo = {
  id: 'papel',
  nombre: 'Papel perforado',
  tinta: '#fff0d6',
  tintaSuave: '#f0c9a4',
  halo: 'rgba(84,27,18,0.8)',
  zona: { color: rgb(LUZ), fuerza: 0.15 },

  fondo(e) {
    const { ctx } = e, cx = e.ancho / 2, cy = e.alto * 0.46, largo = Math.hypot(cx, cy);
    const img = guardado(claveVista(e), () => {
      const paso = e.rapido ? pasoRapido(e) : 5, w = Math.ceil(e.ancho / paso) + 1;
      return pintarBoveda(e, 5, (_, via, d, i) => {
        // La lámpara está detrás, al centro: ahí el papel se ve más encendido. En la Vía Láctea el papel es más delgado.
        const n = i / 4, x = (n % w) * paso, y = Math.floor(n / w) * paso;
        const cerca = Math.max(0, 1 - Math.hypot(x - cx, (y - cy) * 1.15) / largo / 1.12) ** 1.1;
        const luz = via() ** 0.8 * (0.3 + cerca * 0.5);
        d[i] = 70 + cerca * 92 + luz * 100;
        d[i + 1] = 22 + cerca * 36 + luz * 78;
        d[i + 2] = 17 + cerca * 15 + luz * 36;
        d[i + 3] = 255;
      });
    });
    ctx.imageSmoothingQuality = 'high';
    const k = e.rapido ? pasoRapido(e) : 5;
    ctx.drawImage(img, -k / 2, -k / 2, img.width * k, img.height * k);
    // Mientras se arrastra no se mezcla la fibra: la mezcla «overlay» de toda la pantalla es lo más caro del cuadro.
    if (e.rapido) return;
    ctx.save();
    ctx.globalCompositeOperation = 'overlay';
    ctx.globalAlpha = 1;
    ctx.drawImage(fibra(`${e.ancho}x${e.alto}`, () => pulpa(e.ancho, e.alto)), 0, 0);
    ctx.restore();
  },

  figura(e, v) {
    const { ctx } = e;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const fuerza = v.figura.orientacion ? 0.25 : 1;
    const puntada = v.figura.debate ? [5, 7] : [];
    for (const t of v.trazos) {
      const r = recortarTrazo(t, 2);
      // Sombra del hilo sobre el papel, hilo, y la torcedura de las hebras encima. Mientras se arrastra, solo el hilo.
      ctx.setLineDash(puntada);
      if (e.rapido) {
        ctx.globalAlpha = fuerza * (v.figura.debate ? 0.8 : 1);
        ctx.strokeStyle = e.color;
        ctx.lineWidth = v.figura.debate ? 1.7 : 2.1;
        seguir(ctx, r);
        ctx.stroke();
        continue;
      }
      ctx.save();
      ctx.translate(0.8, 2);
      ctx.globalAlpha = 0.42 * fuerza;
      ctx.strokeStyle = '#2a0905';
      ctx.lineWidth = 2.4;
      seguir(ctx, r);
      ctx.stroke();
      ctx.restore();
      ctx.globalAlpha = fuerza * (v.figura.debate ? 0.8 : 1);
      ctx.strokeStyle = e.color;
      ctx.lineWidth = v.figura.debate ? 1.7 : 2.1;

      seguir(ctx, r);
      ctx.stroke();
      if (!v.figura.debate) {
        ctx.setLineDash([1.2, 2.6]);
        ctx.globalAlpha = 0.3 * fuerza;
        ctx.strokeStyle = '#3a130b';
        ctx.lineWidth = 1.7;
        seguir(ctx, r);
        ctx.stroke();
      }
    }
    ctx.setLineDash([]);
    ctx.globalAlpha = fuerza;
    ctx.strokeStyle = e.color;
    ctx.lineWidth = 1.5;
    rodearSueltas(ctx, v);
    ctx.globalAlpha = 1;
  },

  estrellas(e) {
    const { ctx } = e, escala = e.p.camara.escala, brillo = resplandor();
    cadaEstrella(e, e.rapido ? 5 : 6.3, (x, y, mag, bv) => {
      const r = radioEstrella(mag, escala) * 1.5;
      if (e.rapido && mag > 3.5) {
        // Mientras se arrastra, las tenues son solo un punto de luz.
        ctx.globalAlpha = Math.min(1, 1.3 - mag * 0.13);
        ctx.fillStyle = '#ffe9c2';
        ctx.fillRect(x - r, y - r, r * 2, r * 2);
        return;
      }
      if (mag < (e.rapido ? 2.5 : 4.2)) {
        const l = r * 9;
        ctx.globalAlpha = Math.min(1, 0.95 - mag * 0.13);
        ctx.drawImage(brillo, x - l / 2, y - l / 2, l, l);
      }
      ctx.globalAlpha = Math.min(1, 1.3 - mag * 0.13);
      agujero(e, x, y, r, mezclar([255, 236, 196], colorEstrella(bv), 0.45));
    });
    ctx.globalAlpha = 1;
    for (const a of e.f.planetas) {
      const q = a.v[2] > 0 && e.p.aPantalla(...a.v);
      if (!q) continue;
      const r = radioEstrella(a.magnitud, escala) * 1.2, l = r * 13;
      ctx.drawImage(brillo, q[0] - l / 2, q[1] - l / 2, l, l);
      agujero(e, q[0], q[1], r, a.nombre === 'marte' ? [255, 190, 130] : [255, 244, 212]);
    }
    const s = e.f.sol.v, q = s[2] > -0.005 && e.p.aPantalla(...s);
    if (q) {
      ctx.drawImage(brillo, q[0] - 120, q[1] - 120, 240, 240);
      agujero(e, q[0], q[1], 14, [255, 240, 200]);
    }
    dibujarLuna(e, 12, '#ffefc9', 'rgba(60,18,10,0.35)');
  },

  suelo(e, orilla) {
    const { ctx } = e;
    // Otra hoja, más oscura, pegada encima: deja su sombra en la de atrás y le brilla el canto.
    ctx.save();
    ctx.shadowColor = 'rgba(20,4,2,0.6)';
    ctx.shadowBlur = e.rapido ? 0 : 22;
    ctx.shadowOffsetY = -5;
    ctx.fillStyle = '#34110c';
    ctx.fill(orilla);
    ctx.restore();
    if (!e.rapido) {
      ctx.save();
      ctx.clip(orilla);
      ctx.globalCompositeOperation = 'overlay';
      ctx.globalAlpha = 0.5;
      ctx.drawImage(fibra(`${e.ancho}x${e.alto}`, () => pulpa(e.ancho, e.alto)), 0, 0);
      ctx.restore();
    }
    ctx.strokeStyle = 'rgba(255,190,140,0.32)';
    ctx.lineWidth = 1;
    ctx.stroke(orilla);
  },
};
