/** Lámina PNG de 2400×3000: el mismo cielo, con lugar, fecha, cultura y crédito escritos abajo. */
import { Cultura } from '../motor/cultura';
import { Estilo } from '../motor/dibujo/base';
import { familia, pintar } from '../motor/dibujo/pintor';
import { Firmamento } from '../motor/firmamento';
import { encuadrar } from '../motor/proyeccion';
import { Base } from './datos';

export interface Pie {
  lugar: string;
  cuando: string;
  coordenadas: string;
}

const ANCHO = 1200, ALTO = 1500, PIE = 340, X = 80;

export async function hacerLamina(base: Base, f: Firmamento, cultura: Cultura, estilo: Estilo, color: string, rumbo: number, pie: Pie): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = ANCHO * 2;
  canvas.height = ALTO * 2;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(2, 2);
  const camara = encuadrar(ANCHO, ALTO, rumbo, PIE, 118);
  pintar(ctx, { firmamento: f, catalogo: base.catalogo, via: base.via, cultura, estilo, camara, color, ocupado: [{ x: 0, y: ALTO - PIE + 20, w: ANCHO, h: PIE }] });

  const pinta = estilo.pie ?? estilo;
  const letra = familia(cultura.ficha.id);
  let y = ALTO - PIE + 96;
  const linea = (texto: string, fuente: string, colorTexto: string, alto: number) => {
    ctx.font = fuente;
    ctx.fillStyle = colorTexto;
    for (const r of partir(ctx, texto, ANCHO - 2 * X)) {
      ctx.fillText(r, X, y);
      y += alto;
    }
  };
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  linea('Mientras tanto, arriba', `700 50px ${letra}`, pinta.tinta, 62);
  linea(pie.lugar, `500 28px ${letra}`, pinta.tinta, 36);
  linea(pie.cuando, `28px ${letra}`, pinta.tintaSuave, 36);
  linea(`Constelaciones ${cultura.ficha.nombre.toLowerCase().startsWith('occidental') ? 'occidentales' : `de la cultura ${cultura.ficha.nombre.charAt(0).toLowerCase() + cultura.ficha.nombre.slice(1)}`}`, `28px ${letra}`, pinta.tintaSuave, 48);
  linea(
    `${pie.coordenadas}. Constelaciones: ${cultura.ficha.autores} (${cultura.ficha.licencia.nombre}). Estrellas: Hipparcos y d3-celestial. Hecha con Mientras tanto, arriba.`,
    `17px ${letra}`,
    pinta.tintaSuave,
    23,
  );
  return new Promise((bien, mal) => canvas.toBlob((b) => (b ? bien(b) : mal(new Error('No se pudo crear la imagen.'))), 'image/png'));
}

/** Parte el texto en renglones que quepan en `ancho`. */
function partir(ctx: CanvasRenderingContext2D, texto: string, ancho: number): string[] {
  const salida: string[] = [];
  let actual = '';
  for (const p of texto.split(' ')) {
    const prueba = actual ? `${actual} ${p}` : p;
    if (ctx.measureText(prueba).width > ancho && actual) {
      salida.push(actual);
      actual = p;
    } else actual = prueba;
  }
  if (actual) salida.push(actual);
  return salida;
}
