/** Tiempo: de la hora del reloj en una ciudad al ángulo que ha girado la Tierra. Meeus, capítulos 7, 10 y 12. */

export interface FechaLocal {
  anio: number;
  mes: number;
  dia: number;
  hora: number;
  minuto: number;
}

const formatos = new Map<string, Intl.DateTimeFormat>();

/** Minutos que la zona va adelantada a UTC en ese instante, según las reglas que trae el navegador. */
export function desfaseMinutos(zona: string, instante: number): number {
  let f = formatos.get(zona);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone: zona,
      calendar: 'gregory',
      numberingSystem: 'latn',
      hourCycle: 'h23',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
    });
    formatos.set(zona, f);
  }
  const p: Record<string, number> = {};
  for (const { type, value } of f.formatToParts(instante)) p[type] = Number(value);
  const local = Date.UTC(p['year'], p['month'] - 1, p['day'], p['hour'], p['minute'], p['second']);
  return (local - Math.floor(instante / 1000) * 1000) / 60000;
}

/**
 * Hora del reloj -> milisegundos UTC. Se supone que el reloj marca UTC y se corrige dos veces con el
 * desfase de la zona; la segunda vuelta arregla los días en que cambia el horario.
 */
export function aUTC(f: FechaLocal, zona: string): number {
  const d = new Date(0);
  d.setUTCFullYear(f.anio, f.mes - 1, f.dia);
  d.setUTCHours(f.hora, f.minuto, 0, 0);
  const reloj = d.getTime();
  const primera = reloj - desfaseMinutos(zona, reloj) * 60000;
  return reloj - desfaseMinutos(zona, primera) * 60000;
}

/** Día juliano: días corridos desde el año -4712. El 1 de enero de 1970 a las 0 h es el 2440587.5. */
export const diaJuliano = (utc: number): number => utc / 86400000 + 2440587.5;

/** Siglos de 36525 días desde el 1 de enero de 2000 a las 12 h. Es la «T» de todas las fórmulas de Meeus. */
export const siglosJ2000 = (dj: number): number => (dj - 2451545) / 36525;

/**
 * Segundos entre el tiempo uniforme de las órbitas y el reloj UTC: la Tierra frena un poco y se atrasa.
 * Polinomios de Espenak y Meeus (NASA) para 1900 a 2050; fuera de ahí, la parábola general.
 */
export function deltaT(dj: number): number {
  const a = 2000 + (dj - 2451545) / 365.25;
  let t = a - 2000;
  if (a >= 2005 && a < 2050) return 62.92 + 0.32217 * t + 0.005589 * t * t;
  if (a >= 1986 && a < 2005)
    return 63.86 + 0.3345 * t - 0.060374 * t ** 2 + 0.0017275 * t ** 3 + 0.000651814 * t ** 4 + 0.00002373599 * t ** 5;
  if (a >= 1961 && a < 1986) {
    t = a - 1975;
    return 45.45 + 1.067 * t - (t * t) / 260 - t ** 3 / 718;
  }
  if (a >= 1941 && a < 1961) {
    t = a - 1950;
    return 29.07 + 0.407 * t - (t * t) / 233 + t ** 3 / 2547;
  }
  if (a >= 1920 && a < 1941) {
    t = a - 1920;
    return 21.2 + 0.84493 * t - 0.0761 * t * t + 0.0020936 * t ** 3;
  }
  if (a >= 1900 && a < 1920) {
    t = a - 1900;
    return -2.79 + 1.494119 * t - 0.0598939 * t * t + 0.0061966 * t ** 3 - 0.000197 * t ** 4;
  }
  return -20 + 32 * ((a - 1820) / 100) ** 2;
}

/** Tiempo sidéreo medio en Greenwich, en grados: cuánto ha girado la Tierra respecto a las estrellas (Meeus 12.4). */
export function tiempoSidereo(dj: number): number {
  const t = siglosJ2000(dj);
  const g = 280.46061837 + 360.98564736629 * (dj - 2451545) + 0.000387933 * t * t - (t * t * t) / 38710000;
  return ((g % 360) + 360) % 360;
}

/** Avanza la hora del reloj unos minutos, cambiando de día si hace falta. */
export function sumarMinutos(f: FechaLocal, n: number): FechaLocal {
  const d = new Date(Date.UTC(f.anio, f.mes - 1, f.dia, f.hora, f.minuto + n));
  return { anio: d.getUTCFullYear(), mes: d.getUTCMonth() + 1, dia: d.getUTCDate(), hora: d.getUTCHours(), minuto: d.getUTCMinutes() };
}
