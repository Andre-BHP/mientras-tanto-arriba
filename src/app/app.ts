import { ChangeDetectionStrategy, Component, computed, effect, ElementRef, inject, signal, viewChild } from '@angular/core';
import { momento } from '../motor/coordenadas';
import { Cultura } from '../motor/cultura';
import { colorCultura, ESTILOS } from '../motor/dibujo/estilos';
import { Caja, familia, pintar } from '../motor/dibujo/pintor';
import { calcular } from '../motor/firmamento';
import { encuadrar } from '../motor/proyeccion';
import { aUTC, FechaLocal } from '../motor/tiempo';
import { Base, Datos } from './datos';

/** Momento fijo de la etapa 1: Orión pasa por lo más alto a las 21:00. */
const [hora, minuto] = (/hora=(\d+):(\d+)/.exec(location.hash) ?? [0, 21, 0]).slice(1).map(Number);
const FECHA: FechaLocal = { anio: 2026, mes: 2, dia: 14, hora, minuto };
const LUGAR = { nombre: 'Guadalajara', zona: 'America/Mexico_City', latitud: 20.6767, longitud: -103.3475 };
const GRUPOS = ['América', 'Asia', 'Europa', 'Oceanía', 'África'];

@Component({
  selector: 'app-root',
  templateUrl: './app.html',
  styleUrl: './app.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(window:resize)': 'medir()', '[attr.data-estilo]': 'estilo().id' },
})
export class App {
  private readonly datos = inject(Datos);
  private readonly lienzo = viewChild.required<ElementRef<HTMLCanvasElement>>('lienzo');
  private readonly anfitrion = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  protected readonly estilos = ESTILOS;
  protected readonly estilo = signal(ESTILOS[0]);
  protected readonly base = signal<Base | null>(null);
  protected readonly cultura = signal<Cultura | null>(null);
  protected readonly error = signal('');
  private readonly tamano = signal({ ancho: innerWidth, alto: innerHeight });

  protected readonly lugar = LUGAR.nombre;
  protected readonly cuando = new Intl.DateTimeFormat('es-MX', { dateStyle: 'full', timeZone: 'UTC' }).format(Date.UTC(FECHA.anio, FECHA.mes - 1, FECHA.dia));
  protected readonly hora = `${FECHA.hora}:${String(FECHA.minuto).padStart(2, '0')}`;

  protected readonly grupos = computed(() => {
    const i = this.base()?.indice ?? [];
    return [
      { nombre: 'México', culturas: i.filter((c) => c.mexico) },
      ...GRUPOS.map((g) => ({ nombre: g === 'América' ? 'Resto de América' : g, culturas: i.filter((c) => c.continente === g && !c.mexico) })),
    ];
  });

  private readonly firmamento = computed(() => {
    const b = this.base();
    return b && calcular(b.catalogo, b.series, momento(aUTC(FECHA, LUGAR.zona), LUGAR.latitud, LUGAR.longitud));
  });
  protected readonly deDia = computed(() => (this.firmamento()?.alturaSol ?? -90) > 0);

  constructor() {
    // Atajo para las capturas: #estilo=papel&cultura=huave&hora=18:50
    const h = new URLSearchParams(location.hash.slice(1));
    this.estilo.set(ESTILOS.find((e) => e.id === h.get('estilo')) ?? ESTILOS[0]);
    void this.iniciar(h.get('cultura') ?? 'maya');
    effect(() => this.dibujar());
  }

  protected medir(): void {
    this.tamano.set({ ancho: innerWidth, alto: innerHeight });
  }

  protected async elegirCultura(id: string): Promise<void> {
    try {
      const c = await this.datos.cultura(id);
      // El lienzo no espera a las fuentes: hay que traerlas antes de escribir.
      const texto = c.figuras.map((f) => f.nombre).join('');
      await Promise.all(['400 16px', '500 16px', 'italic 16px'].map((l) => document.fonts.load(`${l} ${familia(id)}`, texto + 'Aáš')));
      this.cultura.set(c);
      this.error.set('');
    } catch (e) {
      console.error(e);
      this.error.set('No se pudo abrir esta cultura. Intenta de nuevo.');
    }
  }

  private async iniciar(cultura: string): Promise<void> {
    try {
      const b = await this.datos.base();
      this.base.set(b);
      await this.elegirCultura(b.indice.some((c) => c.id === cultura) ? cultura : 'maya');
    } catch (e) {
      console.error(e);
      this.error.set('No se pudieron abrir las estrellas. Recarga la página.');
    }
  }

  private dibujar(): void {
    const b = this.base(), f = this.firmamento(), c = this.cultura(), estilo = this.estilo(), { ancho, alto } = this.tamano();
    const canvas = this.lienzo().nativeElement;
    if (!b || !f || !c) return;
    // Se espera un cuadro para que la interfaz ya tenga su tamaño y los nombres la esquiven.
    requestAnimationFrame(() => {
      const d = Math.min(2, devicePixelRatio || 1);
      if (canvas.width !== Math.round(ancho * d) || canvas.height !== Math.round(alto * d)) {
        canvas.width = Math.round(ancho * d);
        canvas.height = Math.round(alto * d);
      }
      const ctx = canvas.getContext('2d')!;
      ctx.setTransform(d, 0, 0, d, 0, 0);
      const ocupado = Array.from(this.anfitrion.querySelectorAll('[data-ocupa]'), (x): Caja => {
        const r = x.getBoundingClientRect();
        return { x: r.x - 12, y: r.y - 12, w: r.width + 24, h: r.height + 24 };
      });
      const angosto = ancho < 700;
      const pie = this.anfitrion.querySelector('.abajo')!.getBoundingClientRect().height;
      const camara = encuadrar(ancho, alto, 180, angosto ? pie + 6 : 58, angosto ? 92 : 120);
      pintar(ctx, { firmamento: f, catalogo: b.catalogo, via: b.via, cultura: c, estilo, camara, color: colorCultura(c.ficha.id, c.ficha.continente), ocupado });
    });
  }
}
