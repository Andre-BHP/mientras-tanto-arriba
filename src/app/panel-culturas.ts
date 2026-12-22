import { afterRenderEffect, ChangeDetectionStrategy, Component, computed, DestroyRef, ElementRef, inject, input, output, signal, viewChild } from '@angular/core';
import { colorCultura } from '../motor/dibujo/estilos';
import { DatosMapa, Marca, MEXICO, MUNDO, pintarMapa, pintarNombres, prepararMapa, prepararVista, tocar, vistaLista } from '../motor/dibujo/mapa';
import { Datos, EntradaIndice } from './datos';
import { otroCuadro } from './pausa';

const LETRA = '"Alegreya Sans", sans-serif';
const POR_TANDA = 5;
const PALETA = { mar: '#0c1524', tierra: '#1f2c40', frontera: '#3a4a62', orilla: '#46597a', halo: '#0c1524', texto: '#f3ede0' };
const GRUPOS = ['América', 'Asia', 'Europa', 'Oceanía', 'África'];

/** Elegir cultura en el mapa o en la lista. México se puede acercar: ahí hay 7 muy juntas. */
@Component({
  selector: 'app-panel-culturas',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './paneles.css',
  host: { '(window:resize)': 'medir()' },
  template: `
    <section aria-labelledby="t-culturas">
      <h2 id="t-culturas">{{ titulo() }}</h2>
      @if (ayuda()) {
        <p class="nota">{{ ayuda() }}</p>
      }
      <p class="nota">Toca un territorio o un punto en el mapa, o elige en la lista. Las que no traen territorio llevan un punto en el lugar de donde viene el dato.</p>
      <div class="mapa-barra">
        <div class="alternar" role="group" aria-label="Zona del mapa">
          <button type="button" [attr.aria-pressed]="!enMexico()" (click)="acercar(false)">Mundo</button>
          <button type="button" [attr.aria-pressed]="enMexico()" (click)="acercar(true)">Acercar a México</button>
        </div>
        <p class="pie-mapa" aria-live="polite">
          @if (marcada(); as m) {
            <strong>{{ m.nombre }}</strong> · {{ m.lugar }}
            @if (punto(m.id); as p) {
              <span class="detalle"> · punto: {{ p }}</span>
            }
          } @else if (!mapa()) {
            Abriendo el mapa…
          }
        </p>
      </div>
      <div class="mapa" [class.cerca]="enMexico()" #caja>
        <canvas #lienzo aria-hidden="true" (pointermove)="mover($event)" (pointerleave)="encima.set(null)" (click)="tocarMapa($event)"></canvas>
      </div>
      <p class="nota">Mapa: Natural Earth, dominio público. Territorios: Stellarium y fuentes de cada cultura.</p>

      <div class="lista-culturas">
        @for (g of aLaVista(); track g.nombre) {
          <div class="grupo">
            <h3>{{ g.nombre }} <span class="cuenta">{{ g.total }}</span></h3>
            <ul>
              @for (k of g.culturas; track k.id) {
                <li>
                  <button
                    type="button"
                    class="cultura"
                    [attr.aria-current]="k.id === elegida() ? 'true' : null"
                    (click)="elegir.emit(k.id)"
                    (mouseenter)="encima.set(k.id)"
                    (mouseleave)="encima.set(null)"
                    (focus)="encima.set(k.id)"
                  >
                    <span class="muestra" [style.background]="color(k)"></span>
                    <span class="principal">{{ k.nombre }}</span>
                    <span class="detalle">{{ k.lugar }}</span>
                  </button>
                </li>
              }
            </ul>
          </div>
        }
      </div>
    </section>
  `,
})
export class PanelCulturas {
  private readonly datos = inject(Datos);
  private readonly lienzo = viewChild.required<ElementRef<HTMLCanvasElement>>('lienzo');
  private readonly caja = viewChild.required<ElementRef<HTMLElement>>('caja');

  readonly indice = input.required<EntradaIndice[]>();
  readonly elegida = input<string | null>(null);
  readonly titulo = input('42 culturas');
  readonly ayuda = input('');
  readonly elegir = output<string>();

  /** Si la cultura es de México, el mapa abre acercado ahí. */
  private readonly acercado = signal<boolean | null>(null);
  protected readonly enMexico = computed(() => this.acercado() ?? !!this.indice().find((c) => c.id === this.elegida())?.mexico);
  protected readonly encima = signal<string | null>(null);
  protected readonly mapa = signal<DatosMapa | null>(null);
  private readonly tamano = signal(0);
  private marcas: Marca[] = [];
  private vivo = true;
  private turno = 0;
  private vistaPintada: unknown = null;
  /** Vista y tamaño que se están preparando. */
  private preparando = '';

  protected readonly grupos = computed(() => {
    const i = this.indice();
    return [
      { nombre: 'México', culturas: i.filter((c) => c.mexico) },
      ...GRUPOS.map((g) => ({ nombre: g === 'América' ? 'Resto de América' : g, culturas: i.filter((c) => c.continente === g && !c.mexico) })),
    ];
  });
  /**
   * La lista entra por tandas, una por cuadro: armar las 42 de un jalón hacía que el panel tardara en aparecer.
   * El título y el mapa se ven con el toque y la lista termina de llegar enseguida.
   */
  private readonly cuantas = signal(0);
  protected readonly aLaVista = computed(() => {
    let quedan = this.cuantas();
    return this.grupos().flatMap((g) => {
      const culturas = g.culturas.slice(0, Math.max(0, quedan));
      quedan -= g.culturas.length;
      return culturas.length ? [{ nombre: g.nombre, total: g.culturas.length, culturas }] : [];
    });
  });
  protected readonly marcada = computed(() => {
    const id = this.encima() ?? this.elegida();
    return this.indice().find((c) => c.id === id) ?? null;
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => (this.vivo = false));
    afterRenderEffect(() => this.dibujar());
    void this.traerMapa();
    void this.traerLista();
  }

  private async traerMapa(): Promise<void> {
    try {
      await otroCuadro();
      const m = await this.datos.mapa();
      await prepararMapa(m);
      if (this.vivo) this.mapa.set(m);
    } catch (e) {
      console.error(e);
    }
  }

  /** Un cuadro pintado entre tanda y tanda. */
  private async traerLista(): Promise<void> {
    do {
      await otroCuadro();
      if (!this.vivo) return;
      this.cuantas.update((n) => n + POR_TANDA);
    } while (this.cuantas() < this.indice().length);
  }

  protected acercar(si: boolean): void {
    this.acercado.set(si);
    // La caja cambia de forma: se vuelve a medir ya acomodada.
    setTimeout(() => this.medir());
  }

  protected medir(): void {
    this.tamano.update((x) => x + 1);
  }

  protected color = (k: EntradaIndice): string => colorCultura(k.id, k.continente);
  protected punto(id: string): string | null {
    return this.mapa()?.culturas[id]?.punto?.fuente ?? null;
  }

  private dibujar(): void {
    const m = this.mapa(), vista = this.enMexico() ? MEXICO : MUNDO, elegida = this.elegida(), encima = this.encima();
    this.tamano();
    if (!m) return;
    const canvas = this.lienzo().nativeElement, r = this.caja().nativeElement.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1);
    const ancho = Math.round(r.width), alto = Math.round(r.height);
    if (!ancho || !alto) return;
    const nombres = Object.fromEntries(this.indice().map((k) => [k.id, k.nombre]));
    // La primera vez, esta vista se prepara en trozos cortos y se pinta al terminar: de un jalón trababa la entrada del panel.
    const encargo = { datos: m, vista, ancho, alto, d, paleta: PALETA, nombres, letra: LETRA };
    if (!vistaLista(encargo)) {
      const cual = `${ancho}x${alto}|${d}|${vista === MEXICO}`;
      if (cual === this.preparando) return;
      this.preparando = cual;
      // Lo que se ve es de la vista anterior: mientras tanto no se puede tocar.
      this.marcas = [];
      void prepararVista(encargo, () => this.vivo && cual === this.preparando).then((lista) => {
        if (cual === this.preparando) this.preparando = '';
        if (lista) this.medir();
      });
      return;
    }
    if (canvas.width !== Math.trunc(ancho * d) || canvas.height !== Math.trunc(alto * d)) {
      canvas.width = ancho * d;
      canvas.height = alto * d;
    }
    const ctx = canvas.getContext('2d')!;
    ctx.setTransform(d, 0, 0, d, 0, 0);
    const colores = Object.fromEntries(this.indice().map((k) => [k.id, colorCultura(k.id, k.continente)]));
    this.marcas = pintarMapa(ctx, m, vista, colores, PALETA, elegida, encima).marcas;
    // La primera vez los nombres salen un cuadro después: pintar sus letras junto con el mapa trababa.
    const letras = () => pintarNombres(ctx, m, vista, colores, PALETA, nombres, LETRA), turno = ++this.turno;
    if (this.vistaPintada === vista) letras();
    else void otroCuadro().then(() => this.vivo && turno === this.turno && letras());
    this.vistaPintada = vista;
  }

  private bajo(ev: MouseEvent): string | null {
    const canvas = this.lienzo().nativeElement, r = canvas.getBoundingClientRect();
    return tocar(canvas.getContext('2d')!, this.marcas, ev.clientX - r.left, ev.clientY - r.top);
  }

  protected mover(ev: PointerEvent): void {
    const id = this.bajo(ev);
    this.encima.set(id);
    this.lienzo().nativeElement.style.cursor = id ? 'pointer' : 'default';
  }

  protected tocarMapa(ev: MouseEvent): void {
    const id = this.bajo(ev);
    if (id) this.elegir.emit(id);
  }
}
