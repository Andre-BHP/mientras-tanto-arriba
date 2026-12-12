import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import indice from '../public/datos/culturas/indice.json';
import { aEnlace, deEnlace, GUADALAJARA, leerFecha, nombreRumbo, textoDesfase } from '../src/app/estado';
import { historiaEn, listaReferencias, seccion, textoPlano } from '../src/motor/historia';
import { buscar, cercana, distanciaKm, leerCoordenadas, leerLugares, zonaPara } from '../src/motor/lugares';
import { aUTC, desfaseMinutos } from '../src/motor/tiempo';
import { contraste, luminancia } from '../src/motor/dibujo/base';

const lugares = leerLugares(readFileSync('public/datos/ciudades.txt', 'utf8'));

describe('Ciudades', () => {
  it('trae más de 160 mil, cada una con zona horaria válida', () => {
    expect(lugares.ciudades.length).toBeGreaterThan(160000);
    const zonas = new Set(lugares.ciudades.map((c) => c.zona));
    for (const z of zonas) expect(() => new Intl.DateTimeFormat('en', { timeZone: z })).not.toThrow();
  });

  it('halla primero la más poblada y entiende el español', () => {
    expect(buscar(lugares, 'guadalajara')[0]).toMatchObject({ pais: 'MX', estado: 'Jalisco' });
    expect(buscar(lugares, 'Guadalajara, España')[0]).toMatchObject({ pais: 'ES' });
    expect(buscar(lugares, 'ciudad de mexico')[0]).toMatchObject({ nombre: 'Mexico City', espanol: 'Ciudad de México' });
    expect(buscar(lugares, 'cdmx')[0]).toMatchObject({ nombre: 'Mexico City' });
    expect(buscar(lugares, 'nueva york')[0]).toMatchObject({ pais: 'US' });
    expect(buscar(lugares, 'San Mateo del Mar')[0]).toMatchObject({ pais: 'MX', estado: 'Oaxaca' });
    expect(buscar(lugares, 'x')).toEqual([]);
  });

  it('pueblos chicos también están (más de 1,000 habitantes)', () => {
    expect(buscar(lugares, 'guachochi')[0]).toMatchObject({ pais: 'MX', estado: 'Chihuahua' });
  });

  it('la más cercana a unas coordenadas', () => {
    const { ciudad, km } = cercana(lugares, 20.72, -103.4);
    expect(km).toBeLessThan(10);
    expect(ciudad.zona).toBe('America/Mexico_City');
    expect(distanciaKm(20.677, -103.347, 19.428, -99.128)).toBeCloseTo(461, -1);
  });

  it('zona horaria de coordenadas: la de la ciudad cercana, o la hora solar en mar abierto', () => {
    expect(zonaPara(lugares, -33.87, 151.21).zona).toBe('Australia/Sydney');
    expect(zonaPara(lugares, 32.5, -117.0).zona).toBe('America/Tijuana');
    const mar = zonaPara(lugares, -40, -130);
    expect(mar.solar).toBe(true);
    expect(mar.zona).toBe('Etc/GMT+9');
  });
});

describe('Coordenadas escritas a mano', () => {
  it.each([
    ['20.677, -103.347', 20.677, -103.347],
    ['20.677 -103.347', 20.677, -103.347],
    ['20,677 -103,347', 20.677, -103.347],
    ['20.677 N 103.347 O', 20.677, -103.347],
    ['20.677N, 103.347W', 20.677, -103.347],
    ['103.347 O 20.677 N', 20.677, -103.347],
    ['20°40′36″N 103°20′49″O', 20.6767, -103.3469],
    ["33°52'S 151°13'E", -33.8667, 151.2167],
  ])('«%s»', (texto, lat, lon) => {
    const c = leerCoordenadas(texto)!;
    expect(c.latitud).toBeCloseTo(lat, 3);
    expect(c.longitud).toBeCloseTo(lon, 3);
  });

  it.each(['Guadalajara', '95, 20', '20, 200', '20.5', ''])('no acepta «%s»', (t) => expect(leerCoordenadas(t)).toBeNull());
});

describe('Enlace después de #', () => {
  it('ida y vuelta', () => {
    const v = { lugar: GUADALAJARA, fecha: { anio: 1950, mes: 1, dia: 1, hora: 0, minuto: 5 }, cultura: 'huave', rumbo: 270 };
    const r = deEnlace('#' + aEnlace(v));
    expect(r).toEqual({ ...v, lugar: { ...GUADALAJARA } });
  });

  it('la ubicación exacta guarda 4 decimales; la aproximada, 3', () => {
    const exacta = aEnlace({ lugar: { ...GUADALAJARA, latitud: 20.676712, tipo: 'exacta' }, fecha: { anio: 2026, mes: 2, dia: 14, hora: 21, minuto: 0 }, cultura: 'maya', rumbo: 180 });
    expect(exacta).toContain('lat=20.6767&');
    expect(aEnlace({ lugar: { ...GUADALAJARA, latitud: 20.676712, tipo: 'aproximada' }, fecha: { anio: 2026, mes: 2, dia: 14, hora: 21, minuto: 0 }, cultura: 'maya', rumbo: 180 })).toContain('lat=20.677&');
  });

  it('la cultura comparada va y vuelve; sin ella, no aparece', () => {
    const v = { lugar: GUADALAJARA, fecha: { anio: 2026, mes: 2, dia: 14, hora: 21, minuto: 0 }, cultura: 'maya', rumbo: 180, otra: 'chinese' };
    expect(deEnlace('#' + aEnlace(v)).otra).toBe('chinese');
    expect(aEnlace({ ...v, otra: undefined })).not.toContain('otra=');
  });

  it('ignora lo que no sirve', () => {
    expect(deEnlace('#lat=95&lon=0&zona=UTC&fecha=2026-02-30&hora=21:00&mira=x')).toEqual({});
    expect(deEnlace('#lat=10&lon=10&zona=No/Existe')).toEqual({});
  });

  it('fechas: solo reales y entre 1900 y 2100', () => {
    expect(leerFecha('2024-02-29', '23:59')).toEqual({ anio: 2024, mes: 2, dia: 29, hora: 23, minuto: 59 });
    expect(leerFecha('2023-02-29', '10:00')).toBeNull();
    expect(leerFecha('1899-12-31', '10:00')).toBeNull();
    expect(leerFecha('2101-01-01', '10:00')).toBeNull();
  });

  it('rumbos y desfase', () => {
    expect(nombreRumbo(180)).toBe('sur');
    expect(nombreRumbo(350)).toBe('norte');
    expect(nombreRumbo(-45)).toBe('noroeste');
    expect(textoDesfase(-360)).toBe('UTC−6');
    expect(textoDesfase(330)).toBe('UTC+5:30');
  });

  it('México quitó el horario de verano en 2022; Tijuana lo conserva', () => {
    const julio21 = { anio: 2021, mes: 7, dia: 1, hora: 12, minuto: 0 }, julio23 = { ...julio21, anio: 2023 };
    expect(desfaseMinutos('America/Mexico_City', aUTC(julio21, 'America/Mexico_City'))).toBe(-300);
    expect(desfaseMinutos('America/Mexico_City', aUTC(julio23, 'America/Mexico_City'))).toBe(-360);
    expect(desfaseMinutos('America/Tijuana', aUTC(julio23, 'America/Tijuana'))).toBe(-420);
  });
});

describe('Historias', () => {
  it('texto plano: sin imágenes, etiquetas ni marcas', () => {
    const md = '<table class="layout">\n<tr><td><img src="x.png"/></td><td>_Zaamth_ - Los **cangrejos** [#1].<br>Otra línea.</td></tr>\n</table>';
    expect(textoPlano(md)).toBe('Zaamth - Los cangrejos [1].\nOtra línea.');
    expect(textoPlano('Stars&rsquo; Road &mdash; Milky Way &#8211; &#x2014;')).toBe('Stars’ Road — Milky Way – —');
    expect(textoPlano('|Nombre|Significado|\n|---|---|\n|Won|Bumerang|')).toBe('Nombre · Significado\nWon · Bumerang');
  });

  it('las culturas CC BY-ND: su historia sale intacta de description.md, en inglés', () => {
    const md = readFileSync('public/datos/culturas/nd/zulu/description.md', 'utf8');
    const ficha = JSON.parse(readFileSync('public/datos/culturas/nd/zulu/index.json', 'utf8'));
    const con = ficha.constellations.filter((c: { common_name: { english?: string; native?: string } }) => historiaEn(md, [c.common_name.english ?? '', c.common_name.native ?? '']));
    expect(con.length).toBeGreaterThan(0);
    expect(seccion(md, 'Introduction').length).toBeGreaterThan(20);
  });

  it('referencias numeradas, con su enlace', () => {
    const r = listaReferencias('- [#1]: [Website about Samis](http://www.eng.samer.se)\n - [#3]: Bo Lundmark. Sun and Moon cult, 1982.');
    expect(r).toEqual([
      { n: 1, texto: 'Website about Samis', url: 'http://www.eng.samer.se' },
      { n: 3, texto: 'Bo Lundmark. Sun and Moon cult, 1982.', url: '' },
    ]);
  });

  it('ningún texto queda con huecos de citas o entidades sin traducir', () => {
    for (const { id } of indice) {
      const f = JSON.parse(readFileSync(`public/datos/culturas/${id}.json`, 'utf8'));
      const textos = [f.introduccion?.texto ?? '', ...(f.constelaciones ?? []).map((c: { historia?: { texto: string } }) => c.historia?.texto ?? '')];
      for (const t of textos) expect(t, id).not.toMatch(/ en {1,2}y \.|&[a-z]+;| ,/);
    }
  });

  it('597 historias de Stellarium y propias, todas en español', () => {
    let total = 0;
    for (const { id } of indice) {
      const f = JSON.parse(readFileSync(`public/datos/culturas/${id}.json`, 'utf8'));
      if (f.introduccion) expect(f.introduccion.idioma, `${id}: introducción`).toBe('es');
      for (const c of f.constelaciones ?? []) {
        if (!c.historia) continue;
        total++;
        expect(c.historia.idioma, `${id}: ${c.id}`).toBe('es');
        expect(c.historia.texto).not.toMatch(/<[a-z]|\\[nrt]|\t/);
      }
    }
    // Las de las culturas CC BY-ND no cuentan: van intactas, en inglés, en public/datos/culturas/nd/.
    expect(total).toBe(597);
  });
});

describe('Contraste WCAG para la tinta de los nombres', () => {
  it('blanco y negro dan 21:1; un color consigo mismo, 1:1', () => {
    expect(luminancia([255, 255, 255])).toBeCloseTo(1, 6);
    expect(contraste([0, 0, 0], [255, 255, 255])).toBeCloseTo(21, 6);
    expect(contraste([104, 152, 210], [104, 152, 210])).toBeCloseTo(1, 6);
  });

  it('#777 sobre blanco da 4.48:1, como las calculadoras de la WCAG', () => {
    expect(contraste([0x77, 0x77, 0x77], [255, 255, 255])).toBeCloseTo(4.48, 2);
  });
});

describe('Para compartir', () => {
  const html = readFileSync('src/index.html', 'utf8');
  const meta = (k: string) => html.match(new RegExp(`(?:property|name)="${k}" content="([^"]+)"`))?.[1];

  it('Open Graph completo, con imagen de 1200 × 630 que existe', () => {
    for (const k of ['og:title', 'og:description', 'og:url', 'og:image', 'og:image:alt', 'twitter:card', 'description', 'theme-color']) expect(meta(k), k).toBeTruthy();
    const png = readFileSync('public/' + meta('og:image')!.split('/').pop());
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630]);
  });

  it('el manifest apunta a íconos que existen, con uno adaptable de 512', () => {
    const m = JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8')) as { icons: { src: string; sizes: string; purpose?: string }[] };
    for (const i of m.icons) expect(() => readFileSync('public/' + i.src), i.src).not.toThrow();
    expect(m.icons.some((i) => i.purpose === 'maskable' && i.sizes === '512x512')).toBe(true);
  });
});
