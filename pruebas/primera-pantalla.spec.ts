import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';
import { ahora, aEnlace, deEnlace, fechaCorta, fechaLarga, GUADALAJARA, Lugar, nombreRumbo, textoHora } from '../src/app/estado';

/** El script de index.html rellena la primera pantalla antes de que arranque Angular: tiene que decir lo mismo que la página. */
const guion = /<script id="primera-pantalla">([\s\S]*?)<\/script>/.exec(readFileSync('src/index.html', 'utf8'))![1];
const plantilla = readFileSync('src/app/app.html', 'utf8');
const pantalla = `<app-root data-estilo="noche">
  <div class="capa recibe"><section class="bienvenida"><button data-toque="ubicar"></button></section></div>
  <button class="cuando" data-toque="lugar"><span class="sitio"><span class="nombre">x</span></span><span class="dia"></span><span class="corta"></span></button>
  <fieldset class="estilos">${['noche', 'cianotipia', 'papel'].map((e, i) => `<label class="opcion${i ? '' : ' activa'}"><input type="radio" name="estilo" value="${e}"${i ? '' : ' checked'}></label>`).join('')}</fieldset>
  <section class="ficha"><h2>Maya</h2></section>
  <div class="tiempo"><label class="hora"><input type="range" min="0" max="1435" step="5"><output></output></label></div><div class="rumbo"><span></span></div>
</app-root>`;

function abrir(hash: string, guardado?: Lugar) {
  const v = new JSDOM(pantalla, { url: 'https://ejemplo.test/' + hash, runScripts: 'outside-only' });
  if (guardado) v.window.localStorage.setItem('arriba.lugar', JSON.stringify(guardado));
  v.window.eval(guion);
  const d = v.window.document, t = (s: string) => d.querySelector(s)?.textContent;
  return { v, d, nombre: t('.sitio .nombre'), dia: t('.cuando .dia'), corta: t('.cuando .corta'), hora: t('.hora output'), rumbo: t('.rumbo span'), ficha: t('.ficha h2'), saluda: !!d.querySelector('.bienvenida') };
}
const igual = (r: ReturnType<typeof abrir>, lugar: Lugar, f = ahora(lugar.zona)) => {
  expect(r.nombre).toBe(lugar.nombre);
  expect(r.dia).toBe(`${fechaLarga(f)}, ${textoHora(f)}`);
  expect(r.corta).toBe(fechaCorta(f));
  expect(r.hora).toBe(textoHora(f));
};

describe('Primera pantalla', () => {
  it('sin enlace ni lugar guardado: Guadalajara, ahora, al sur', () => {
    const r = abrir('');
    igual(r, GUADALAJARA);
    expect(r.rumbo).toBe('Mirando al sur');
    expect(r.ficha).toBe('Maya');
    expect(r.saluda).toBe(true);
  });

  it('con lugar guardado en el hemisferio sur: su hora y mirando al norte', () => {
    const l: Lugar = { nombre: 'Sídney, Australia', latitud: -33.87, longitud: 151.21, zona: 'Australia/Sydney', tipo: 'ciudad' };
    const r = abrir('', l);
    igual(r, l);
    expect(r.rumbo).toBe('Mirando al norte');
    expect(r.saluda).toBe(false);
  });

  it('con enlace: lo mismo que lee la página', () => {
    const lugar: Lugar = { nombre: 'Tokio, Japón', latitud: 35.69, longitud: 139.69, zona: 'Asia/Tokyo', tipo: 'ciudad' };
    const hash = '#' + aEnlace({ lugar, fecha: { anio: 1969, mes: 7, dia: 20, hora: 0, minuto: 5 }, cultura: 'chinese', rumbo: 292, estilo: 'papel' });
    const e = deEnlace(hash), r = abrir(hash);
    igual(r, e.lugar!, e.fecha!);
    expect(r.rumbo).toBe('Mirando al ' + nombreRumbo(e.rumbo!));
    expect(r.ficha).toBeUndefined();
    expect(r.saluda).toBe(false);
    expect(r.d.querySelector('app-root')!.getAttribute('data-estilo')).toBe('papel');
    expect(r.d.querySelector('.opcion.activa input')!.getAttribute('value')).toBe('papel');
  });

  it('apunta lo que se toca antes de que arranque la página', () => {
    const { v, d } = abrir('');
    (d.querySelector('.nombre') as HTMLElement).click();
    (d.querySelector('input[value="cianotipia"]') as HTMLElement).click();
    expect((v.window as unknown as { toqueTemprano: object }).toqueTemprano).toEqual({ panel: 'lugar', estilo: 'cianotipia' });
  });

  it('un enlace roto no la detiene', () => {
    expect(() => abrir('#fecha=nada&hora=99:99&lat=x&zona=Nunca/Jamas')).not.toThrow();
  });

  it('las piezas que rellena existen en la plantilla', () => {
    for (const x of ['class="nombre"', 'class="dia"', 'class="hora"', 'class="tiempo"', 'class="bienvenida', 'class="capa"', 'class="rumbo"', 'class="estilos', 'class="ficha', 'data-toque="lugar"']) expect(plantilla).toContain(x);
  });
});
