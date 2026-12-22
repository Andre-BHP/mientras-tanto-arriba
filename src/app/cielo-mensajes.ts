/** Lo que se dicen la página y el worker que pinta el cielo. */
import { SeriesPlanetas } from '../motor/astros';
import { Cultura } from '../motor/cultura';
import { Pto, ViaLactea } from '../motor/dibujo/base';
import { Caja } from '../motor/dibujo/pintor';
import { Catalogo } from '../motor/firmamento';
import { Camara } from '../motor/proyeccion';

/** Una letra declarada en index.html, para que el worker la tenga también. */
export interface Fuente {
  familia: string;
  src: string;
  descriptores: FontFaceDescriptors;
}

/** Todo lo que hace falta para pintar un cuadro; el firmamento lo calcula el worker con la fecha y el lugar. */
export interface PedidoRemoto {
  /** 0: el lienzo principal; 1: el de la cortina. */
  n: 0 | 1;
  numero: number;
  anchoPx: number;
  altoPx: number;
  d: number;
  camara: Camara;
  utc: number;
  latitud: number;
  longitud: number;
  cultura: string;
  estilo: string;
  color: string;
  resaltada: string | null;
  ocupado: Caja[];
  avance: number;
  rapido: boolean;
  /** Mientras se arrastra con la cortina, cada lienzo pinta solo su lado. */
  recorte: { x: number; w: number } | null;
  /** Con la cortina, la franja donde caben los nombres de este lado. */
  franja: { x0: number; x1: number } | null;
  /** Si hay que devolver las figuras dibujadas (para tocarlas y para la lista de figuras a la vista). */
  devolver: boolean;
}

export type Mensaje =
  | { tipo: 'hola' }
  | { tipo: 'fuentes'; fuentes: Fuente[] }
  | { tipo: 'base'; catalogo: Omit<Catalogo, 'indice'>; series: SeriesPlanetas; via: ViaLactea }
  | { tipo: 'lienzo'; n: 0 | 1; lienzo: OffscreenCanvas }
  | { tipo: 'cultura'; cultura: Cultura }
  | { tipo: 'pintar'; pedido: PedidoRemoto }
  | { tipo: 'soltar'; n: 0 | 1 };

export interface FiguraLigera {
  id: string;
  trazos: Pto[][];
  sueltas: Pto[];
  zona: Pto[];
}

export type Respuesta =
  | { tipo: 'hola'; puede: boolean }
  | { tipo: 'dibujadas'; n: 0 | 1; numero: number; cultura: string; figuras: FiguraLigera[] };
