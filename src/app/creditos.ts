import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { EntradaIndice } from './datos';

const enlace = (fuente: string): string | null => /https?:\/\/\S+/.exec(fuente)?.[0] ?? null;

/** Herramientas y créditos: cada cultura con autores, fuente y licencia, y todo lo demás que se usó. */
@Component({
  selector: 'app-creditos',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './paneles.css',
  template: `
    <section aria-labelledby="t-creditos" class="creditos">
      <h2 id="t-creditos">Herramientas y créditos</h2>
      <p>
        Las posiciones del Sol, la Luna, los planetas y las estrellas se calculan en esta página, con las fórmulas de Jean Meeus, sin
        llamar a ningún otro servidor. Cada archivo de datos conserva su licencia original, no la del proyecto.
      </p>
      <p>
        Son 42 culturas, no todas: faltan, entre otras, la purépecha, la wixárika, la zapoteca y la inca, porque no se hallaron fuentes
        con estrellas identificadas. De la mixteca solo se halló una figura, las Pléyades.
      </p>

      <h3>Culturas</h3>
      @for (g of grupos(); track g.nombre) {
      <h4>{{ g.nombre }}</h4>
      <ul class="lista-creditos">
        @for (k of g.culturas; track k.id) {
          <li>
            <strong>{{ k.nombre }}</strong>. @if (!k.fuente.startsWith(k.autores)) {{{ k.autores }}. }
            @if (enlace(k.fuente); as u) {
              <a [href]="u" target="_blank" rel="noopener noreferrer">{{ sinEnlace(k.fuente, u) }}</a>.
            } @else {
              {{ sinPunto(k.fuente) }}.
            }
            @if (k.licencia.url) {
              <a [href]="k.licencia.url" target="_blank" rel="noopener noreferrer">{{ k.licencia.nombre }}</a>.
            } @else {
              {{ sinPunto(k.licencia.nombre) }}.
            }
          </li>
        }
      </ul>
      }
      <p class="nota">
        CC BY-ND (babilónica, árabe, zulú, xhosa, khoi y san): sus archivos se usan intactos y sus textos van en su idioma original.
        CC BY-NC-SA (maya) y potawatomi: uso no comercial; esta página no vende ni lleva anuncios.
        A las demás de Stellarium se les quitaron las ilustraciones y se les agregaron nombres e historias en español, con la traducción de Stellarium, revisada.
      </p>

      <h3>Fuentes de las culturas hechas aquí</h3>
      <ul class="lista-creditos">
        <li>Huave: Alessandro Lupo, «Conoscenze astronomiche e concezioni cosmologiche dei Huave di San Mateo del Mar», p. 280 y figura 3. <a href="https://rosa.uniroma1.it/rosa03/uomo/article/download/15958/15356/30935" target="_blank" rel="noopener noreferrer">Artículo</a>.</li>
        <li>Kumiai: Michael Connolly, <cite>Maay Uuyow: Kumeyaay Cosmology</cite>, 2016, p. 43, citado en Wikipedia, «Kumeyaay astronomy».</li>
        <li>Rarámuri y tepehuana: Carl Lumholtz, <cite>Unknown Mexico</cite>, vol. 1, 1902, dominio público. <a href="https://www.gutenberg.org/ebooks/16426" target="_blank" rel="noopener noreferrer">Proyecto Gutenberg 16426</a>.</li>
        <li>Mixteca: Esther Katz, «Astros, tiempo y ciclo de vida entre los mixtecos, Oaxaca, México», <cite>Revista Anthropológicas</cite> 28(1), 2017, pp. 118-119. <a href="https://periodicos.ufpe.br/revistas/revistaanthropologicas/article/view/24006" target="_blank" rel="noopener noreferrer">Artículo</a>.</li>
      </ul>

      <h3>Datos</h3>
      <ul class="lista-creditos">
        <li><a href="https://github.com/Stellarium/stellarium" target="_blank" rel="noopener noreferrer">Stellarium</a>: 37 culturas y sus traducciones al español (commit 0cdd458).</li>
        <li><a href="https://github.com/ofrohn/d3-celestial" target="_blank" rel="noopener noreferrer">d3-celestial</a>, de Olaf Frohn: estrellas y Vía Láctea. BSD-3.</li>
        <li>Mares de la Luna: posición y diámetro, de la lista de <a href="https://en.wikipedia.org/wiki/List_of_maria_on_the_Moon" target="_blank" rel="noopener noreferrer">Wikipedia</a> (CC BY-SA 4.0). El dibujo es un croquis de círculos.</li>
        <li>Catálogo Hipparcos (ESA, 1997; VizieR I/239): estrellas que faltaban y el movimiento propio de las que más se mueven.</li>
        <li><a href="https://www.geonames.org/" target="_blank" rel="noopener noreferrer">GeoNames</a>: 162 mil ciudades, sus nombres en español y su zona horaria. CC BY 4.0.</li>
        <li><a href="https://www.naturalearthdata.com/" target="_blank" rel="noopener noreferrer">Natural Earth</a>: costas y fronteras del mapa. Dominio público.</li>
        <li>VSOP87, de P. Bretagnon y G. Francou: órbitas de los planetas.</li>
        <li>Jean Meeus, <cite>Astronomical Algorithms</cite>, 2.ª ed.: fórmulas. Fred Espenak y Jean Meeus: diferencia entre la hora civil y la de los astros.</li>
        <li>Las zonas horarias y sus cambios (México quitó el horario de verano en 2022) vienen en el navegador.</li>
      </ul>

      <h3>Letras</h3>
      <p>
        <a href="https://github.com/huertatipografica/Alegreya-Sans" target="_blank" rel="noopener noreferrer">Alegreya Sans</a>, de Juan Pablo del Peral (Huerta
        Tipográfica), y Noto Sans, Noto Serif Tibetan y Noto Naskh Arabic, de Google. Licencia OFL.
      </p>

      <h3>Herramientas e ideas</h3>
      <ul class="lista-creditos">
        <li><a href="https://angular.dev" target="_blank" rel="noopener noreferrer">Angular</a> y TypeScript, para la página.</li>
        <li><a href="https://rhodesmill.org/skyfield/" target="_blank" rel="noopener noreferrer">Skyfield</a>, de Brandon Rhodes, con DE440s del JPL: solo para comprobar los cálculos.</li>
        <li>La baraja de ideas de Uatu y Gambit, de André: cartas dis-019, dis-023, dis-110 y dis-126.</li>
        <li><a href="https://github.com/RemiH06" target="_blank" rel="noopener noreferrer">RemLam (@RemiH06)</a>, de Bakery y Doll.</li>
        <li>Tres ideas de <a href="https://github.com/RemiH06/iroFactory" target="_blank" rel="noopener noreferrer">iroFactory</a>, de RemiH06 (MIT), adaptadas con código propio: la cortina entre dos culturas (iro-020), la tinta de los nombres según el color del cielo (iro-004) y no animar con la pestaña oculta (iro-002).</li>
        <li>Claude, de Anthropic, en el código.</li>
      </ul>
    </section>
  `,
})
export class Creditos {
  readonly indice = input.required<EntradaIndice[]>();
  protected readonly grupos = computed(() => {
    const i = this.indice();
    return [
      { nombre: 'México', culturas: i.filter((c) => c.mexico) },
      ...['América', 'Asia', 'Europa', 'Oceanía', 'África'].map((g) => ({ nombre: g === 'América' ? 'Resto de América' : g, culturas: i.filter((c) => c.continente === g && !c.mexico) })),
    ];
  });
  protected readonly enlace = enlace;
  protected sinPunto = (t: string): string => t.replace(/[.\s]+$/, '');
  protected sinEnlace = (f: string, u: string): string => f.replace(u, '').replace(/, commit [0-9a-f]+/, '').replace(/[.\s]+$/, '');
}
