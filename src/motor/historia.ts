/**
 * Textos de description.md de Stellarium. Para las culturas CC BY-ND el archivo se lee intacto en la página y aquí solo se
 * aparta la parte de cada constelación, sin traducir ni recortar. Hace lo mismo que texto_plano y subsecciones de
 * herramientas/preparar_culturas.py.
 */

const quitarMarcas = (s: string): string =>
  s.replace(/[*_`[\]]/g, '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

const entidades: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', mdash: '—', ndash: '–', hellip: '…', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”',
  laquo: '«', raquo: '»', deg: '°', middot: '·', times: '×', epsilon: 'ε', alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ',
};
const entidad = (x: string, e: string): string =>
  e[0] !== '#' ? (entidades[e] ?? x) : String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : +e.slice(1));

/** Markdown o HTML -> párrafos de texto: sin imágenes, etiquetas ni marcas de énfasis. */
export function textoPlano(md: string): string {
  let t = md.replace(/<\/?notr>/g, '');
  t = t.replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/<img[^>]*>/gi, '');
  t = t.replace(/<br\s*\/?>|<\/p>|<\/tr>|<\/li>/gi, '\n').replace(/<\/td>\s*<td[^>]*>/gi, ' ').replace(/<[^>]+>/g, '');
  // Las citas [#3] quedan como [3]: el número de la lista de referencias de la cultura.
  t = t.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/\[#(\d+)\]/g, '[$1]');
  t = t.replace(/(?<![\w*])[*_]{1,2}([^*_\n]+?)[*_]{1,2}(?![\w*])/g, '$1');
  const renglones = t.split('\n').flatMap((r) => {
    r = r.trim();
    if (/^\|?[\s:|-]+\|?$/.test(r) && r.includes('-')) return [];
    if (r.startsWith('|')) r = r.replace(/^\||\|$/g, '').split('|').map((x) => x.trim()).filter(Boolean).join(' · ');
    return [r.replace(/^#+\s*/, '')];
  });
  return renglones.join('\n').replace(/\n{3,}/g, '\n\n').replace(/&(#x?[\da-f]+|\w+);/gi, entidad).trim();
}

/** Texto bajo el encabezado de la constelación (niveles 3 a 6), buscado por su nombre en inglés o el nativo. */
export function historiaEn(md: string, nombres: string[]): string | null {
  const buscados = nombres.filter(Boolean).map(quitarMarcas);
  for (const m of md.matchAll(/^(#{3,6})\s+(.+?)\s*$/gm)) {
    const t = quitarMarcas(m[2]);
    if (!buscados.some((n) => t === n || t.startsWith(n + ' ') || t.startsWith(n + '('))) continue;
    const desde = m.index! + m[0].length;
    const sig = new RegExp(`^#{1,${m[1].length}}\\s`, 'm').exec(md.slice(desde));
    const cuerpo = md.slice(desde, sig ? desde + sig.index : md.length).trim();
    if (cuerpo) return textoPlano(cuerpo) || null;
  }
  return null;
}

/** Sección de nivel 2 («## Introduction»). */
export function seccionCruda(md: string, titulo: string): string {
  const m = new RegExp(`^## ${titulo}\\s*\\n([\\s\\S]*?)(?=^## |$(?![\\s\\S]))`, 'm').exec(md);
  return m ? m[1].trim() : '';
}

export const seccion = (md: string, titulo: string): string => textoPlano(seccionCruda(md, titulo));

export interface Referencia {
  n: number;
  texto: string;
  url: string;
}

/** La sección References de Stellarium: renglones «- [#1]: texto», con el primer enlace aparte. */
export function listaReferencias(md: string): Referencia[] {
  const salida: Referencia[] = [];
  for (const r of md.split('\n')) {
    const m = /^\s*[-*]?\s*\[#(\d+)\]:?\s*(.+)$/.exec(r);
    if (!m) continue;
    const url = /\]\((https?:[^)\s]+)\)|<?(https?:\/\/[^\s>)]+)/.exec(m[2]);
    salida.push({ n: +m[1], texto: textoPlano(m[2]), url: url ? (url[1] ?? url[2]) : '' });
  }
  return salida;
}
