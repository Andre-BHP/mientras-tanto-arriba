/** La página le pasa sus lienzos a un worker y le pide cuadros; el worker los pinta sin trabar la página. */
import { Cultura } from '../motor/cultura';
import { Base } from './datos';
import { FiguraLigera, Fuente, Mensaje, PedidoRemoto, Respuesta } from './cielo-mensajes';

/** Las letras de fuentes.css, con sus direcciones completas. */
function fuentesDeLaPagina(): Fuente[] {
  const fuentes: Fuente[] = [];
  for (const hoja of Array.from(document.styleSheets)) {
    let reglas: CSSRuleList;
    try {
      reglas = hoja.cssRules;
    } catch {
      continue;
    }
    for (const r of Array.from(reglas)) {
      if (!(r instanceof CSSFontFaceRule)) continue;
      const s = r.style, desde = hoja.href ?? document.baseURI;
      const src = s.getPropertyValue('src').replace(/url\((['"]?)([^'")]+)\1\)/g, (_m: string, _q: string, u: string) => `url("${new URL(u, desde).href}")`);
      const familia = s.getPropertyValue('font-family').trim().replace(/^["']|["']$/g, '');
      if (!familia || !src) continue;
      fuentes.push({
        familia,
        src,
        descriptores: {
          weight: s.getPropertyValue('font-weight') || 'normal',
          style: s.getPropertyValue('font-style') || 'normal',
          unicodeRange: s.getPropertyValue('unicode-range') || undefined,
          display: 'block',
        },
      });
    }
  }
  return fuentes;
}

export class CieloRemoto {
  private readonly enviadas = new Set<string>();
  private readonly adoptados: (HTMLCanvasElement | null)[] = [null, null];
  private numero = 0;
  /** Al terminar un cuadro completo: las figuras que quedaron a la vista. */
  alDibujar: (n: 0 | 1, cultura: string, figuras: FiguraLigera[]) => void = () => undefined;

  private constructor(private readonly w: Worker) {
    w.onmessage = ({ data }: MessageEvent<Respuesta>) => {
      if (data.tipo === 'dibujadas' && data.numero === this.ultimos[data.n]) this.alDibujar(data.n, data.cultura, data.figuras);
    };
  }

  private readonly ultimos = [0, 0];

  /**
   * Crea el worker y le pregunta si puede pintar (OffscreenCanvas y letras dentro del worker). Si no puede, o tarda, la página pinta sola.
   * Se llama antes de tocar los lienzos: un lienzo que ya tiene contexto no se puede entregar.
   */
  static crear(): Promise<CieloRemoto | null> {
    if (typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined' || !('transferControlToOffscreen' in HTMLCanvasElement.prototype)) return Promise.resolve(null);
    return new Promise((ok) => {
      let w: Worker;
      try {
        w = new Worker(new URL('./cielo.worker', import.meta.url), { type: 'module' });
      } catch {
        ok(null);
        return;
      }
      const rendirse = () => {
        w.terminate();
        ok(null);
      };
      const espera = setTimeout(rendirse, 4000);
      w.onerror = (e) => {
        e.preventDefault();
        clearTimeout(espera);
        rendirse();
      };
      w.onmessage = ({ data }: MessageEvent<Respuesta>) => {
        if (data.tipo !== 'hola') return;
        clearTimeout(espera);
        if (!data.puede) return rendirse();
        w.onerror = null;
        const r = new CieloRemoto(w);
        r.enviar({ tipo: 'fuentes', fuentes: fuentesDeLaPagina() });
        ok(r);
      };
      w.postMessage({ tipo: 'hola' } satisfies Mensaje);
    });
  }

  private enviar(m: Mensaje, pasar: Transferable[] = []): void {
    this.w.postMessage(m, pasar);
  }

  base(b: Base): void {
    const { indice: _, ...catalogo } = b.catalogo;
    this.enviar({ tipo: 'base', catalogo, series: b.series, via: b.via });
  }

  /** Entrega el lienzo al worker, una sola vez por elemento. */
  adoptar(n: 0 | 1, lienzo: HTMLCanvasElement): void {
    if (this.adoptados[n] === lienzo) return;
    this.adoptados[n] = lienzo;
    const fuera = lienzo.transferControlToOffscreen();
    this.enviar({ tipo: 'lienzo', n, lienzo: fuera }, [fuera]);
  }

  soltar(n: 0 | 1): void {
    if (!this.adoptados[n]) return;
    this.adoptados[n] = null;
    this.enviar({ tipo: 'soltar', n });
  }

  cultura(c: Cultura): void {
    if (this.enviadas.has(c.ficha.id)) return;
    this.enviadas.add(c.ficha.id);
    this.enviar({ tipo: 'cultura', cultura: c });
  }

  pintar(p: Omit<PedidoRemoto, 'numero'>): void {
    const numero = ++this.numero;
    if (p.devolver) this.ultimos[p.n] = numero;
    this.enviar({ tipo: 'pintar', pedido: { ...p, numero } });
  }
}
