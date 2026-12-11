/** Ciudades de GeoNames: buscar por nombre, hallar la más cercana a unas coordenadas y leer coordenadas escritas a mano. */

export interface Ciudad {
  nombre: string;
  /** Nombre en español, si GeoNames trae uno distinto. */
  espanol: string;
  pais: string;
  estado: string;
  latitud: number;
  longitud: number;
  zona: string;
  poblacion: number;
}

export interface Lugares {
  ciudades: Ciudad[];
  /** Nombres sin acentos ni mayúsculas, para buscar rápido. */
  claves: string[];
  latitudes: Float32Array;
  longitudes: Float32Array;
}

/** Sin acentos, sin mayúsculas y con un solo espacio. «Ciudad de México» -> «ciudad de mexico». */
export const plano = (s: string): string =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[’'`.]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/** Lee ciudades.txt (ver herramientas/preparar_ciudades.py). */
export function leerLugares(texto: string): Lugares {
  const renglones = texto.split(/\r?\n/);
  const zonas = renglones[0].split('\t');
  const estados = new Map(renglones[1].split('\t').map((x) => x.split('=') as [string, string]));
  const ciudades: Ciudad[] = [], claves: string[] = [];
  for (let i = 2; i < renglones.length; i++) {
    const r = renglones[i];
    if (!r) continue;
    const [nombre, pais, estado, lat, lon, zona, pob, espanol = '', otros = ''] = r.split('\t');
    ciudades.push({
      nombre, espanol, pais, estado: estados.get(`${pais}.${estado}`) ?? '', latitud: +lat, longitud: +lon, zona: zonas[+zona], poblacion: parseInt(pob, 36),
    });
    claves.push(plano([nombre, espanol, otros.replace(/\|/g, ' / ')].join(' / ')));
  }
  return { ciudades, claves, latitudes: Float32Array.from(ciudades, (c) => c.latitud), longitudes: Float32Array.from(ciudades, (c) => c.longitud) };
}

const paises = new Intl.DisplayNames(['es'], { type: 'region' });
export const nombrePais = (codigo: string): string => {
  try {
    return paises.of(codigo) ?? codigo;
  } catch {
    return codigo;
  }
};

export const nombreCiudad = (c: Ciudad): string => c.espanol || c.nombre;
/** «Guadalajara, Jalisco, México». */
export const detalleCiudad = (c: Ciudad): string =>
  [nombreCiudad(c), c.estado && ![plano(nombreCiudad(c)), plano(c.nombre)].includes(plano(c.estado)) ? c.estado : '', nombrePais(c.pais)].filter(Boolean).join(', ');

/**
 * Busca por nombre. Lo que va después de una coma filtra por estado o país: «guadalajara, espana».
 * Primero los nombres exactos, luego los que empiezan igual y al final los que lo contienen; en cada grupo, la más poblada.
 * Las ciudades ya vienen ordenadas por población.
 */
export function buscar(l: Lugares, consulta: string, maximo = 8): Ciudad[] {
  const [nombre, ...resto] = consulta.split(',');
  const q = plano(nombre), filtro = plano(resto.join(' '));
  if (q.length < 2) return [];
  const grupos: Ciudad[][] = [[], [], [], []];
  for (let i = 0; i < l.claves.length; i++) {
    const clave = l.claves[i];
    const donde = clave.indexOf(q);
    if (donde < 0) continue;
    const c = l.ciudades[i];
    if (filtro && !filtro.split(' ').every((p) => plano(`${c.estado} ${nombrePais(c.pais)} ${c.pais}`).includes(p))) continue;
    // 0: un nombre igual; 1: un nombre que empieza así; 2: una palabra que empieza así; 3: lo contiene.
    const nombres = clave.split(' / ');
    const g = nombres.includes(q) ? 0 : nombres.some((n) => n.startsWith(q)) ? 1 : donde === 0 || clave[donde - 1] === ' ' ? 2 : 3;
    if (grupos[g].length < maximo) grupos[g].push(c);
    if (grupos[0].length >= maximo) break;
  }
  return grupos.flat().slice(0, maximo);
}

/** Distancia sobre la Tierra en km (fórmula del haversine, radio medio de 6371 km). */
export function distanciaKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const r = Math.PI / 180, a = Math.sin(((lat2 - lat1) * r) / 2) ** 2 + Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(((lon2 - lon1) * r) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(a)));
}

/** La ciudad más cercana y a cuántos km está. */
export function cercana(l: Lugares, lat: number, lon: number): { ciudad: Ciudad; km: number } {
  let mejor = 0, menor = Infinity;
  const k = Math.cos((lat * Math.PI) / 180) ** 2;
  for (let i = 0; i < l.ciudades.length; i++) {
    let dl = Math.abs(l.longitudes[i] - lon);
    if (dl > 180) dl = 360 - dl;
    const d = (l.latitudes[i] - lat) ** 2 + dl * dl * k;
    if (d < menor) {
      menor = d;
      mejor = i;
    }
  }
  const c = l.ciudades[mejor];
  return { ciudad: c, km: distanciaKm(lat, lon, c.latitud, c.longitud) };
}

/**
 * Zona horaria para unas coordenadas: la de la ciudad más cercana. Si no hay ciudad a menos de 300 km (mar abierto, Antártida),
 * la hora solar de la franja: una hora por cada 15 grados de longitud.
 */
export function zonaPara(l: Lugares, lat: number, lon: number): { zona: string; ciudad: Ciudad; km: number; solar: boolean } {
  const { ciudad, km } = cercana(l, lat, lon);
  if (km <= 300) return { zona: ciudad.zona, ciudad, km, solar: false };
  const horas = Math.round(lon / 15);
  // En las zonas «Etc» el signo va al revés: Etc/GMT+6 es seis horas detrás de Greenwich.
  return { zona: horas === 0 ? 'Etc/GMT' : `Etc/GMT${horas > 0 ? '-' : '+'}${Math.abs(horas)}`, ciudad, km, solar: true };
}

/**
 * Lee coordenadas escritas a mano. Acepta «20.677, -103.347», «20.677 N 103.347 O», «20°40′36″N 103°20′51″W» y variantes.
 * Sin letras, la primera es la latitud. Devuelve null si no se entiende o se sale de rango.
 */
export function leerCoordenadas(texto: string): { latitud: number; longitud: number } | null {
  let t = texto.trim().toUpperCase().replace(/[″"]/g, '"').replace(/[′’']/g, "'");
  // Coma decimal solo si es claro: «20,67 -103,35».
  if (/^[-+−]?\d+,\d+\s+[-+−]?\d+,\d+$/.test(t)) t = t.replace(/,/g, '.');
  const parte = String.raw`([-+−]?\d+(?:\.\d+)?)\s*(?:°|º|D|\s)?\s*(?:(\d+(?:\.\d+)?)\s*'\s*)?(?:(\d+(?:\.\d+)?)\s*"\s*)?([NSEOW])?`;
  const m = new RegExp(`^${parte}\\s*[,;/ ]\\s*${parte}$`).exec(t.replace(/\s+/g, ' '));
  if (!m) return null;
  const valor = (g: number, min?: string, seg?: string, letra?: string) => {
    const signo = /^[-−]/.test(m[g]) ? -1 : 1;
    const v = Math.abs(parseFloat(m[g].replace('−', '-'))) + (min ? +min / 60 : 0) + (seg ? +seg / 3600 : 0);
    return { v: v * signo * (letra && 'SOW'.includes(letra) ? -1 : 1), letra };
  };
  let a = valor(1, m[2], m[3], m[4]), b = valor(5, m[6], m[7], m[8]);
  if ((a.letra && 'EOW'.includes(a.letra)) || (b.letra && 'NS'.includes(b.letra))) [a, b] = [b, a];
  if (Math.abs(a.v) > 90 || Math.abs(b.v) > 180 || Number.isNaN(a.v) || Number.isNaN(b.v)) return null;
  return { latitud: a.v, longitud: b.v };
}

/** «20.677° N, 103.347° O». */
export const textoCoordenadas = (lat: number, lon: number, decimales = 3): string =>
  `${Math.abs(lat).toFixed(decimales)}° ${lat >= 0 ? 'N' : 'S'}, ${Math.abs(lon).toFixed(decimales)}° ${lon >= 0 ? 'E' : 'O'}`;
