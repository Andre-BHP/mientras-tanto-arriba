/** B. Cianotipia: papel sensible que se pone azul de Prusia donde le da el sol y queda blanco donde algo lo tapó. */
import { RAD } from '../coordenadas';
import { cadaEstrella, claveVista, crearLienzo, pasoRapido, dibujarLuna, Escena, Estilo, Lienzo, pintarBoveda, Pto, radioEstrella, recordar, recortarTrazo, rodearSueltas, RGB, seguir, sorteo, Superficie } from './base';

const PAPEL: RGB = [226, 233, 232];
const guardado = recordar<Superficie>();
const papel = recordar<Superficie>();

/** Ruido suave: una rejilla chica de valores, estirada. */
function manchas(ancho: number, alto: number, celda: number, semilla: number): Superficie {
  const w = Math.ceil(ancho / celda) + 2, h = Math.ceil(alto / celda) + 2, c = crearLienzo(w, h), img = c.createImageData(w, h), azar = sorteo(semilla);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = azar() * 255;
    img.data.set([v, v, v, 255], i);
  }
  c.putImageData(img, 0, 0);
  return c.canvas;
}

/** Fibras y grano del papel de algodón, en gris medio: se aplica encima aclarando y oscureciendo. */
function fibras(ancho: number, alto: number): Superficie {
  const c = crearLienzo(ancho, alto), azar = sorteo(19);
  c.fillStyle = '#808080';
  c.fillRect(0, 0, ancho, alto);
  c.imageSmoothingQuality = 'high';
  c.globalAlpha = 0.2;
  c.drawImage(manchas(ancho, alto, 170, 3), -90, -90, ancho + 260, alto + 260);
  c.globalAlpha = 0.15;
  c.drawImage(manchas(ancho, alto, 46, 4), -23, -23, ancho + 70, alto + 70);
  c.globalAlpha = 0.17;
  c.drawImage(manchas(ancho, alto, 2, 5), 0, 0, ancho + 4, alto + 4);
  c.globalAlpha = 0.13;
  c.drawImage(manchas(ancho, alto, 1, 6), 0, 0);
  c.lineWidth = 0.7;
  for (let i = 0; i < (ancho * alto) / 2600; i++) {
    const x = azar() * ancho, y = azar() * alto, a = azar() * Math.PI, l = 5 + azar() * 20;
    c.strokeStyle = azar() < 0.5 ? '#fff' : '#000';
    c.globalAlpha = 0.05 + azar() * 0.09;
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x + Math.cos(a) * l, y + Math.sin(a) * l, x + Math.cos(a + 0.7) * l * 1.6, y + Math.sin(a + 0.7) * l * 1.6);
    c.stroke();
  }
  c.globalAlpha = 1;
  return c.canvas;
}

const textura = (e: Escena): Superficie => papel(`${e.ancho}x${e.alto}`, () => fibras(e.ancho, e.alto));

/** El baño se da a brocha: las cerdas se pasan de la orilla y dejan rayas sueltas sobre el papel. */
function brochazos(e: Escena, cerdas: number): void {
  const { ctx } = e, azar = sorteo(88), az = e.p.camara.acimut;
  ctx.lineCap = 'round';
  for (let i = 0; i < cerdas; i++) {
    // Cada cerda corre a lo largo del horizonte, unas décimas de grado por debajo.
    const desde = az - 100 + azar() * 200, largo = 1.5 + azar() * 9, baja = azar() ** 4 * 2.6 - 0.15;
    ctx.beginPath();
    for (let k = 0; k <= 4; k++) {
      const a = (desde + (largo * k) / 4) * RAD, h = -baja * RAD;
      const q = e.p.aPantalla(Math.cos(h) * Math.sin(a), Math.cos(h) * Math.cos(a), Math.sin(h));
      if (q) (k ? ctx.lineTo : ctx.moveTo).call(ctx, q[0], q[1]);
    }
    ctx.strokeStyle = `rgba(16,52,104,${0.25 + azar() * 0.6})`;
    ctx.lineWidth = 0.6 + azar() * 1.9;
    ctx.stroke();
  }
}

/** Trazo a mano con tinta opaca: la línea engorda y adelgaza muy poco. */
function tinta(ctx: Lienzo, t: Pto[], grueso: number): void {
  seguir(ctx, t);
  ctx.lineWidth = grueso;
  ctx.stroke();
}

export const cianotipia: Estilo = {
  id: 'cianotipia',
  nombre: 'Cianotipia',
  tinta: '#f4f8f6',
  tintaSuave: '#c3d5e2',
  pie: { tinta: '#0f3565', tintaSuave: '#1f4370' },
  halo: 'rgba(14,49,94,0.78)',
  zona: { color: `rgb(${PAPEL.join()})`, fuerza: 0.17 },

  fondo(e) {
    const { ctx } = e;
    const img = guardado(claveVista(e), () =>
      pintarBoveda(e, 5, (v, via, d, i) => {
        // Azul de Prusia. La Vía Láctea tapó un poco de sol y quedó más clara; cerca del horizonte el baño es más delgado.
        const alto = Math.max(0, v[2]), luz = via() ** 0.8 * 0.42 + (1 - alto) ** 4 * 0.2;
        d[i] = 14 + luz * 128;
        d[i + 1] = 47 + luz * 140;
        d[i + 2] = 96 + luz * 122;
        d[i + 3] = 255;
      }),
    );
    ctx.imageSmoothingQuality = 'high';
    const k = e.rapido ? pasoRapido(e) : 5;
    ctx.drawImage(img, -k / 2, -k / 2, img.width * k, img.height * k);
  },

  figura(e, v) {
    const { ctx } = e;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#eff5f3';
    ctx.globalAlpha = v.figura.orientacion ? 0.2 : v.figura.debate ? 0.66 : 0.96;
    ctx.setLineDash(v.figura.debate ? [1.5, 6] : []);
    for (const t of v.trazos) tinta(ctx, recortarTrazo(t, 7), 1.9);
    ctx.setLineDash([]);
    ctx.lineWidth = 1;
    rodearSueltas(ctx, v);
    ctx.globalAlpha = 1;
  },

  estrellas(e) {
    const { ctx } = e, escala = e.p.camara.escala;
    ctx.fillStyle = '#f7faf8';
    cadaEstrella(e, 6.5, (x, y, mag) => {
      ctx.globalAlpha = Math.min(1, 1.25 - mag * 0.125);
      if (e.rapido && mag > 3.5) {
        // Mientras se arrastra, las tenues son un cuadrito: un arco por estrella cuesta mucho más.
        const r = radioEstrella(mag, escala) * 1.3;
        ctx.fillRect(x - r, y - r, r * 2, r * 2);
        return;
      }
      ctx.beginPath();
      ctx.arc(x, y, radioEstrella(mag, escala) * 1.3, 0, 2 * Math.PI);
      ctx.fill();
    });
    ctx.globalAlpha = 1;
    // Planetas: disco con anillo, como en las cartas impresas.
    ctx.strokeStyle = '#f7faf8';
    ctx.lineWidth = 1.1;
    for (const a of e.f.planetas) {
      const q = a.v[2] > 0 && e.p.aPantalla(...a.v);
      if (!q) continue;
      const r = radioEstrella(a.magnitud, escala);
      ctx.beginPath();
      ctx.arc(q[0], q[1], r, 0, 2 * Math.PI);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(q[0], q[1], r + 3.5, 0, 2 * Math.PI);
      ctx.stroke();
    }
    const s = e.f.sol.v, q = s[2] > -0.005 && e.p.aPantalla(...s);
    if (q) {
      ctx.beginPath();
      ctx.arc(q[0], q[1], 13, 0, 2 * Math.PI);
      ctx.fill();
    }
    dibujarLuna(e, 13, '#f7faf8', 'rgba(150,185,212,0.4)', 'rgba(74,116,160,0.5)');
  },

  suelo(e, orilla) {
    const { ctx } = e;
    // Lo de abajo estuvo tapado: es papel sin revelar. La orilla del baño queda más cargada.
    ctx.strokeStyle = 'rgba(6,28,66,0.45)';
    ctx.lineWidth = 9;
    ctx.stroke(orilla);
    ctx.fillStyle = `rgb(${PAPEL.join()})`;
    ctx.fill(orilla);
    // Mientras se arrastra: sin las cerdas sueltas ni la textura del papel encima.
    if (e.rapido) return;
    brochazos(e, 1300);
    ctx.save();
    ctx.globalCompositeOperation = 'overlay';
    ctx.drawImage(textura(e), 0, 0);
    ctx.restore();
  },
};
