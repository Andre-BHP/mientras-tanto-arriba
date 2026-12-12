import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import estrellas from '../public/datos/estrellas.json';
import indice from '../public/datos/culturas/indice.json';
import { FichaCultura, leerCultura } from '../src/motor/cultura';
import { crearCatalogo } from '../src/motor/firmamento';

const catalogo = crearCatalogo(estrellas);
/** Figuras que Stellarium publica con nombre pero sin una sola estrella. No se dibujan. */
const VACIAS_EN_STELLARIUM: Record<string, string[]> = {
  japanese: ['Tierras de Cultivo Celestiales (en Mansión del Buey)'],
  korean: ['Doce estados'],
};
const abrir = (r: string) => JSON.parse(readFileSync(`public/datos/culturas/${r}`, 'utf8'));

describe('Las 42 culturas', () => {
  it('son 42 y 8 están en México', () => {
    expect(indice).toHaveLength(42);
    expect(indice.filter((c) => c.mexico)).toHaveLength(8);
  });

  it.each(indice)('$nombre: todas sus estrellas existen y trae autores, fuente y licencia', ({ id, constelaciones }) => {
    const ficha: FichaCultura = abrir(`${id}.json`);
    const crudas = ficha.constelaciones ?? abrir(`${ficha.original}/index.json`).constellations;
    const c = leerCultura(ficha, crudas, catalogo);
    expect(c.faltantes).toEqual([]);
    expect(c.figuras).toHaveLength(constelaciones);
    const vacias = c.figuras.filter((f) => !f.trazos.length && !f.sueltas.length && !f.zona.length).map((f) => f.traduccion);
    expect(vacias).toEqual(VACIAS_EN_STELLARIUM[id] ?? []);
    for (const f of c.figuras) {
      if (!f.orientacion && f.id !== 'CON boorong Kts') expect(f.nombre).not.toBe('');
    }
    expect(ficha.autores && ficha.fuente && ficha.licencia.nombre).toBeTruthy();
  });

  it('las de licencia CC BY-ND no llevan copia modificada', () => {
    for (const id of ['babylonian_mulapin', 'arabic_al-sufi', 'zulu', 'xhosa', 'khoi-san']) {
      expect(abrir(`${id}.json`).constelaciones).toBeUndefined();
      expect(existsSync(`public/datos/culturas/nd/${id}/index.json`)).toBe(true);
    }
  });

  it('la maya lleva su aviso y solo cuatro figuras firmes', () => {
    const maya: FichaCultura = abrir('maya.json');
    expect(maya.aviso).toContain('Los especialistas no se ponen de acuerdo');
    expect(maya.constelaciones!.filter((c) => !c.debate).map((c) => c.es)).toEqual(['Tortuga', 'Fuego primordial', 'Pecaríes', 'Escorpión']);
  });
});
