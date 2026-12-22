/// <reference lib="webworker" />
// Pinta el cielo fuera del hilo de la página, en los lienzos que la página le entrega (OffscreenCanvas).
// Un cuadro completo (miles de estrellas, el fondo y los nombres) tarda cientos de milisegundos en un teléfono lento:
// aquí no traba los botones, el arrastre ni la lectura de pantalla.
import { SeriesPlanetas } from '../motor/astros';
import { momento } from '../motor/coordenadas';
import { Cultura } from '../motor/cultura';
import { FiguraVisible, ViaLactea } from '../motor/dibujo/base';
import { ESTILOS } from '../motor/dibujo/estilos';
import { familia, pintar } from '../motor/dibujo/pintor';
import { calcular, Catalogo, Firmamento } from '../motor/firmamento';
import { Mensaje, PedidoRemoto, Respuesta } from './cielo-mensajes';

let base: { catalogo: Catalogo; series: SeriesPlanetas; via: ViaLactea } | null = null;
const culturas = new Map<string, Cultura>();
/** Letras de cada cultura: el lienzo no espera a las fuentes, así que se cargan antes de escribir. */
const letras = new Map<string, Promise<unknown>>();
const listas = new Set<string>();
const lienzos: (OffscreenCanvas | null)[] = [null, null];
const pendientes: (PedidoRemoto | null)[] = [null, null];
let programado = false;
let ultimo: { clave: string; f: Firmamento } | null = null;

const responder = (r: Respuesta) => postMessage(r);

function firmamento(utc: number, latitud: number, longitud: number): Firmamento {
  const clave = `${utc}|${latitud}|${longitud}`;
  if (ultimo?.clave !== clave) ultimo = { clave, f: calcular(base!.catalogo, base!.series, momento(utc, latitud, longitud)) };
  return ultimo.f;
}

function cargarLetras(c: Cultura): void {
  const id = c.ficha.id;
  if (letras.has(id)) return;
  const texto = c.figuras.map((f) => f.nombre + f.traduccion).join('');
  const p = Promise.all(['400 16px', '500 16px', 'italic 16px'].map((l) => self.fonts.load(`${l} ${familia(id)}`, texto + 'Aáš'))).then(
    () => listas.add(id),
    () => listas.add(id),
  );
  letras.set(id, p);
  p.then(programar);
}

function programar(): void {
  if (programado) return;
  programado = true;
  const correr = () => {
    programado = false;
    cuadro();
  };
  if (typeof self.requestAnimationFrame === 'function') self.requestAnimationFrame(correr);
  else setTimeout(correr, 0);
}

function cuadro(): void {
  if (!base) return;
  for (const n of [0, 1] as const) {
    const p = pendientes[n], lienzo = lienzos[n];
    if (!p || !lienzo) continue;
    const c = culturas.get(p.cultura);
    if (!c) continue;
    // Hasta que lleguen las letras de la cultura no se pinta: un nombre escrito con otra letra se vería brincar.
    if (!listas.has(c.ficha.id)) continue;
    pendientes[n] = null;
    if (lienzo.width !== p.anchoPx || lienzo.height !== p.altoPx) {
      lienzo.width = p.anchoPx;
      lienzo.height = p.altoPx;
    }
    const ctx = lienzo.getContext('2d')!;
    const inicio = performance.now();
    ctx.setTransform(p.d, 0, 0, p.d, 0, 0);
    ctx.save();
    if (p.recorte) {
      ctx.beginPath();
      ctx.rect(p.recorte.x, 0, p.recorte.w, p.camara.alto);
      ctx.clip();
    }
    const dibujadas = pintar(ctx, {
      firmamento: firmamento(p.utc, p.latitud, p.longitud), catalogo: base.catalogo, via: base.via, cultura: c,
      estilo: ESTILOS.find((e) => e.id === p.estilo) ?? ESTILOS[0], camara: p.camara, ocupado: p.ocupado, franja: p.franja, avance: p.avance,
      color: p.color, resaltada: p.resaltada, rapido: p.rapido,
    });
    ctx.restore();
    performance.measure('cuadro', { start: inicio });
    if (p.devolver) responder({ tipo: 'dibujadas', n, numero: p.numero, cultura: p.cultura, figuras: dibujadas.map(aLigera) });
  }
  if (pendientes.some((p, n) => p && lienzos[n] && culturas.has(p.cultura) && listas.has(p.cultura))) programar();
}

const aLigera = (v: FiguraVisible) => ({ id: v.figura.id, trazos: v.trazos, sueltas: v.sueltas, zona: v.zona });

addEventListener('message', ({ data: m }: MessageEvent<Mensaje>) => {
  switch (m.tipo) {
    case 'hola': {
      let puede = false;
      try {
        puede = typeof OffscreenCanvas !== 'undefined' && !!new OffscreenCanvas(1, 1).getContext('2d') && 'fonts' in self && typeof FontFace !== 'undefined';
      } catch {
        puede = false;
      }
      responder({ tipo: 'hola', puede });
      break;
    }
    case 'fuentes':
      for (const f of m.fuentes) {
        try {
          self.fonts.add(new FontFace(f.familia, f.src, f.descriptores));
        } catch {
          // Una letra que no se pudo declarar se reemplaza por la siguiente de la lista.
        }
      }
      break;
    case 'base':
      base = { catalogo: { ...m.catalogo, indice: new Map() }, series: m.series, via: m.via };
      programar();
      break;
    case 'lienzo':
      lienzos[m.n] = m.lienzo;
      break;
    case 'cultura':
      culturas.set(m.cultura.ficha.id, m.cultura);
      cargarLetras(m.cultura);
      break;
    case 'pintar':
      pendientes[m.pedido.n] = m.pedido;
      programar();
      break;
    case 'soltar':
      lienzos[m.n] = null;
      pendientes[m.n] = null;
      break;
  }
});
