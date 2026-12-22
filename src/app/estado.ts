/** Lo que se ve (lugar, fecha, cultura, rumbo) y cómo se guarda en el enlace, siempre después de «#». */
import { FechaLocal } from '../motor/tiempo';

export interface Lugar {
  /** Lo que se muestra: «Guadalajara, Jalisco, México», «Cerca de Zapopan, Jalisco, México» o unas coordenadas. */
  nombre: string;
  latitud: number;
  longitud: number;
  zona: string;
  tipo: 'ciudad' | 'coordenadas' | 'exacta' | 'aproximada';
}

export interface Vista {
  lugar: Lugar;
  fecha: FechaLocal;
  cultura: string;
  /** Hacia dónde se mira, en grados desde el norte. */
  rumbo: number;
  estilo?: string;
  /** Cultura del otro lado de la cortina, si se están comparando dos. */
  otra?: string;
}

export const GUADALAJARA: Lugar = { nombre: 'Guadalajara, Jalisco, México', latitud: 20.677, longitud: -103.347, zona: 'America/Mexico_City', tipo: 'ciudad' };

/** Fechas que se aceptan: la fórmula de ΔT y las series de los planetas están probadas en este rango. */
export const ANIO_MIN = 1900;
export const ANIO_MAX = 2100;

/** La hora del reloj ahora mismo en esa zona. */
export function ahora(zona: string): FechaLocal {
  const p: Record<string, string> = {};
  for (const x of new Intl.DateTimeFormat('en-US', { timeZone: zona, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(Date.now()))
    p[x.type] = x.value;
  return { anio: +p['year'], mes: +p['month'], dia: +p['day'], hora: +p['hour'], minuto: +p['minute'] };
}

const dos = (n: number) => String(n).padStart(2, '0');
export const textoFecha = (f: FechaLocal): string => `${String(f.anio).padStart(4, '0')}-${dos(f.mes)}-${dos(f.dia)}`;
export const textoHora = (f: FechaLocal): string => `${dos(f.hora)}:${dos(f.minuto)}`;

/** «2026-02-14» y «21:00» -> fecha. Null si no es una fecha real o se sale del rango. */
export function leerFecha(fecha: string, hora: string): FechaLocal | null {
  const f = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fecha), h = /^(\d{1,2}):(\d{2})$/.exec(hora);
  if (!f || !h) return null;
  const r = { anio: +f[1], mes: +f[2], dia: +f[3], hora: +h[1], minuto: +h[2] };
  const d = new Date(Date.UTC(2000, r.mes - 1, r.dia));
  const diasDelMes = new Date(Date.UTC(r.anio, r.mes, 0)).getUTCDate();
  if (r.anio < ANIO_MIN || r.anio > ANIO_MAX || r.mes < 1 || r.mes > 12 || r.dia < 1 || r.dia > diasDelMes || r.hora > 23 || r.minuto > 59 || Number.isNaN(d.getTime())) return null;
  return r;
}

/** Vista -> texto para después de «#». Las coordenadas van con 4 decimales (unos 10 m) si son exactas y con 3 si no. */
export function aEnlace(v: Vista): string {
  const d = v.lugar.tipo === 'exacta' ? 4 : 3;
  const p = new URLSearchParams({
    cultura: v.cultura,
    fecha: textoFecha(v.fecha),
    hora: textoHora(v.fecha),
    lugar: v.lugar.nombre,
    lat: v.lugar.latitud.toFixed(d),
    lon: v.lugar.longitud.toFixed(d),
    zona: v.lugar.zona,
    tipo: v.lugar.tipo,
    mira: String(Math.round(v.rumbo)),
  });
  if (v.estilo) p.set('estilo', v.estilo);
  if (v.otra) p.set('otra', v.otra);
  return p.toString();
}

/** Texto después de «#» -> lo que traiga de la vista. Lo que falte o no sirva se queda fuera. */
export function deEnlace(hash: string): Partial<Vista> {
  const p = new URLSearchParams(hash.replace(/^#/, '')), r: Partial<Vista> = {};
  const lat = Number(p.get('lat')), lon = Number(p.get('lon')), zona = p.get('zona');
  if (p.has('lat') && p.has('lon') && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 && zona && zonaValida(zona)) {
    const tipo = p.get('tipo');
    r.lugar = {
      nombre: p.get('lugar')?.slice(0, 120) || `${lat}, ${lon}`,
      latitud: lat,
      longitud: lon,
      zona,
      tipo: tipo === 'exacta' || tipo === 'aproximada' || tipo === 'coordenadas' ? tipo : 'ciudad',
    };
  }
  const fecha = leerFecha(p.get('fecha') ?? '', p.get('hora') ?? '');
  if (fecha) r.fecha = fecha;
  if (p.get('cultura')) r.cultura = p.get('cultura')!;
  const mira = Number(p.get('mira'));
  if (p.has('mira') && Number.isFinite(mira)) r.rumbo = ((mira % 360) + 360) % 360;
  if (p.get('estilo')) r.estilo = p.get('estilo')!;
  if (p.get('otra')) r.otra = p.get('otra')!;
  return r;
}

export function zonaValida(zona: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: zona });
    return true;
  } catch {
    return false;
  }
}

const GUARDADO = 'arriba.lugar';
/** El último lugar elegido se queda en este navegador (localStorage). No sale de aquí. */
export function lugarGuardado(): Lugar | null {
  try {
    const l = JSON.parse(localStorage.getItem(GUARDADO) ?? 'null');
    return l && typeof l.latitud === 'number' && typeof l.longitud === 'number' && zonaValida(l.zona) ? l : null;
  } catch {
    return null;
  }
}
export function guardarLugar(l: Lugar): void {
  try {
    localStorage.setItem(GUARDADO, JSON.stringify(l));
  } catch {
    /* Sin almacenamiento (modo privado): no pasa nada. */
  }
}

/** Ocho rumbos, cada 45 grados. */
export const RUMBOS = ['norte', 'noreste', 'este', 'sureste', 'sur', 'suroeste', 'oeste', 'noroeste'];
export const nombreRumbo = (grados: number): string => RUMBOS[Math.round((((grados % 360) + 360) % 360) / 45) % 8];

/** «sábado, 14 de febrero de 2026». */
const FECHA_LARGA = new Intl.DateTimeFormat('es-MX', { dateStyle: 'full', timeZone: 'UTC' });
export function fechaLarga(f: FechaLocal): string {
  return FECHA_LARGA.format(Date.UTC(f.anio, f.mes - 1, f.dia));
}

/** «sábado 14 feb 2026». El día va completo: «mar» se lee como marzo. */
const FECHA_CORTA = new Intl.DateTimeFormat('es-MX', { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
export function fechaCorta(f: FechaLocal): string {
  return FECHA_CORTA.format(Date.UTC(f.anio, f.mes - 1, f.dia)).replace(/,| de(?= )/g, '');
}

/** «UTC−6». */
export function textoDesfase(minutos: number): string {
  const s = minutos < 0 ? '−' : '+', m = Math.abs(minutos);
  return `UTC${minutos === 0 ? '' : s + Math.floor(m / 60) + (m % 60 ? ':' + dos(m % 60) : '')}`;
}
