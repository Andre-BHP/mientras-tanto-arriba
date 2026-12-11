import { describe, expect, it } from 'vitest';
import estrellas from '../public/datos/estrellas.json';
import series from '../public/datos/planetas.json';
import { SeriesPlanetas } from '../src/motor/astros';
import { aVector, momento, separacion, Vector } from '../src/motor/coordenadas';
import { calcular, crearCatalogo } from '../src/motor/firmamento';
import { aUTC, diaJuliano, tiempoSidereo } from '../src/motor/tiempo';
import referencia from './skyfield.json';

const catalogo = crearCatalogo(estrellas);
/** Altura y acimut de Skyfield -> el mismo vector este, norte, arriba del motor. */
const deSkyfield = (p: { altura: number; acimut: number }): Vector => aVector(90 - p.acimut, p.altura);
const maximo: Record<string, number> = { estrellas: 0, Luna: 0, 'Sol y planetas': 0 };

describe('Ejemplos resueltos de Meeus', () => {
  it('día juliano del 4 de octubre de 1957 (7.a)', () => {
    expect(diaJuliano(Date.UTC(1957, 9, 4, 19, 26, 24))).toBeCloseTo(2436116.31, 5);
  });
  it('tiempo sidéreo del 10 de abril de 1987 a las 19:21 (12.b)', () => {
    expect(tiempoSidereo(2446896.30625)).toBeCloseTo(128.7378734, 5);
  });
});

describe.each(referencia)('$nombre', (r) => {
  const [anio, mes, dia, hora, minuto] = r.fecha;
  const utc = aUTC({ anio, mes, dia, hora, minuto }, r.zona);
  const f = calcular(catalogo, series.planetas as SeriesPlanetas, momento(utc, r.latitud, r.longitud));

  it('la hora local pasa a UTC igual que en Python', () => expect(utc).toBe(r.utc));

  it.each(r.estrellas)('$nombre a menos de 0.1 grados', (e) => {
    const i = catalogo.indice.get(e.hip)! * 3;
    const d = separacion([f.estrellas[i], f.estrellas[i + 1], f.estrellas[i + 2]], deSkyfield(e));
    maximo['estrellas'] = Math.max(maximo['estrellas'], d);
    expect(d).toBeLessThan(0.1);
  });

  it.each(r.astros)('$nombre dentro de su margen', (a) => {
    const mio = [f.sol, f.luna, ...f.planetas].find((x) => x.nombre === a.nombre)!;
    const d = separacion(mio.v, deSkyfield(a));
    const grupo = a.nombre === 'Luna' ? 'Luna' : 'Sol y planetas';
    maximo[grupo] = Math.max(maximo[grupo], d);
    expect(d).toBeLessThan(a.nombre === 'Luna' ? 0.5 : 0.2);
  });
});

describe('Resumen', () => {
  it('diferencia más grande contra Skyfield', () => {
    console.log(Object.entries(maximo).map(([k, v]) => `${k}: ${v.toFixed(4)} grados`).join(' | '));
    expect(maximo['estrellas']).toBeGreaterThan(0);
  });
});
