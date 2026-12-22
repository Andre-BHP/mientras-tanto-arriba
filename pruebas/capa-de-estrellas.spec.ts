import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { momento } from '../src/motor/coordenadas';
import { Escena } from '../src/motor/dibujo/base';
import { ESTILOS } from '../src/motor/dibujo/estilos';
import { encuadrar, proyector } from '../src/motor/proyeccion';

/** Lienzo de mentira: solo apunta con qué mezclas se pinta. */
function lienzo(mezclas: Set<string>): any {
  const o: any = { canvas: { width: 390, height: 844 }, globalCompositeOperation: 'source-over' };
  const pinta = new Set(['fill', 'fillRect', 'stroke', 'drawImage']);
  return new Proxy(o, {
    get: (_, k: string) => k in o ? o[k] : (...a: number[]) => {
      if (pinta.has(k)) mezclas.add(o.globalCompositeOperation);
      if (k === 'restore') o.globalCompositeOperation = 'source-over';
      return k === 'createImageData' ? { data: new Uint8ClampedArray(a[0] * a[1] * 4), width: a[0], height: a[1] } : { addColorStop() {} };
    },
    set: (_, k: string, v) => { o[k] = v; return true; },
  });
}

/** Un mediodía: el Sol a 45 grados, de frente. */
function mediodia(ctx: any): Escena {
  const alto = Math.PI / 4, sol = { v: [0, -Math.cos(alto), Math.sin(alto)] };
  return {
    ctx, ancho: 390, alto: 844, p: proyector(encuadrar(390, 844, 180, 100, 92)), figuras: [], color: '#66ccbb', rapido: false,
    via: { ancho: 2, alto: 2, brillo: new Uint8Array(4) },
    catalogo: { total: 1, mag: [1], bv: [0.5] },
    f: { momento: momento(Date.UTC(2026, 11, 22, 19), 20.677, -103.347), alturaSol: 45, sol, luna: { v: [0, -0.8, 0.6], iluminada: 0.5 }, planetas: [{ nombre: 'venus', v: [0.1, -0.8, 0.59], magnitud: -4 }], estrellas: [0, -0.7, 0.71] },
  } as unknown as Escena;
}

describe('Capa de estrellas durante el trazo', () => {
  const antes = (globalThis as any).OffscreenCanvas;
  beforeAll(() => { (globalThis as any).OffscreenCanvas = class { getContext() { return lienzo(new Set()); } }; });
  afterAll(() => { (globalThis as any).OffscreenCanvas = antes; });

  for (const estilo of ESTILOS)
    it(`${estilo.nombre}: va con mezcla normal, para que la capa no tape el cielo con el Sol arriba`, () => {
      const mezclas = new Set<string>();
      estilo.estrellas(mediodia(lienzo(mezclas)));
      expect([...mezclas]).toEqual(['source-over']);
    });

  it('Noche real suma la luz del Sol directo sobre el cielo', () => {
    const mezclas = new Set<string>(), noche = ESTILOS.find((e) => e.id === 'noche')!;
    noche.luces!(mediodia(lienzo(mezclas)));
    expect(mezclas).toContain('screen');
  });
});
