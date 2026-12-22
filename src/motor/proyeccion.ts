/** Proyección estereográfica: pasa la bóveda a la pantalla sin deformar las figuras, solo su tamaño. */
import { RAD, Vector } from './coordenadas';

export interface Camara {
  /** Hacia dónde se mira, en grados: acimut desde el norte y altura sobre el horizonte. */
  acimut: number;
  altura: number;
  /** Pixeles por unidad: más grande, más acercado. */
  escala: number;
  ancho: number;
  alto: number;
}

export interface Proyector {
  camara: Camara;
  /** Punto en pantalla. Nulo si queda casi detrás de quien mira. */
  aPantalla(x: number, y: number, z: number): [number, number] | null;
  /** Pixel -> dirección en el horizonte. */
  aDireccion(px: number, py: number): Vector;
}

/**
 * Se elige la cámara para que el horizonte quede a `suelo` pixeles del borde de abajo.
 * `campo` es lo que abarca, en grados, el lado corto de la pantalla.
 */
export function encuadrar(ancho: number, alto: number, acimut: number, suelo: number, campo: number): Camara {
  const escala = Math.min(ancho, alto) / 2 / (2 * Math.tan((campo * RAD) / 4));
  const altura = (2 * Math.atan((alto / 2 - suelo) / (2 * escala))) / RAD;
  return { acimut, altura, escala, ancho, alto };
}

export function proyector(c: Camara): Proyector {
  const a = c.acimut * RAD, h = c.altura * RAD;
  const sa = Math.sin(a), ca = Math.cos(a), sh = Math.sin(h), ch = Math.cos(h);
  // Tres ejes de quien mira: frente, derecha y arriba.
  const f = [sa * ch, ca * ch, sh], d = [ca, -sa, 0], u = [-sa * sh, -ca * sh, ch];
  const mx = c.ancho / 2, my = c.alto / 2;
  return {
    camara: c,
    aPantalla(x, y, z) {
      const frente = f[0] * x + f[1] * y + f[2] * z;
      if (frente < -0.8) return null;
      // Distancia al centro = 2·escala·tan(ángulo / 2).
      const k = (2 * c.escala) / (1 + frente);
      return [mx + k * (d[0] * x + d[1] * y), my - k * (u[0] * x + u[1] * y + u[2] * z)];
    },
    aDireccion(px, py) {
      const X = (px - mx) / (2 * c.escala), Y = (my - py) / (2 * c.escala);
      const r2 = X * X + Y * Y, k = 2 / (1 + r2), n = (1 - r2) / (1 + r2);
      return [k * (X * d[0] + Y * u[0]) + n * f[0], k * (X * d[1] + Y * u[1]) + n * f[1], k * Y * u[2] + n * f[2]];
    },
  };
}

/** Cámara que pone una dirección (acimut y altura, en grados) en el punto (x, y) de la pantalla, con la escala dada. */
export function centrar(ancho: number, alto: number, donde: { acimut: number; altura: number }, x: number, y: number, escala: number): Camara {
  const c: Camara = { acimut: donde.acimut, altura: donde.altura, escala, ancho, alto };
  const a = donde.acimut * RAD, h = donde.altura * RAD, v: Vector = [Math.sin(a) * Math.cos(h), Math.cos(a) * Math.cos(h), Math.sin(h)];
  // Se corrige la mira hasta que caiga ahí: converge en pocos pasos.
  for (let i = 0; i < 8; i++) {
    const q = proyector(c).aPantalla(...v);
    if (!q) break;
    c.acimut += (q[0] - x) / escala / RAD / Math.max(0.3, Math.cos(c.altura * RAD));
    c.altura = Math.max(-20, Math.min(85, c.altura - (q[1] - y) / escala / RAD));
  }
  return c;
}
