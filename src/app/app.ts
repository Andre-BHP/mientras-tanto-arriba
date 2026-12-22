import { ChangeDetectionStrategy, Component, computed, effect, ElementRef, inject, PLATFORM_ID, signal, untracked, viewChild } from '@angular/core';
import { isPlatformServer } from '@angular/common';
import { sol } from '../motor/astros';
import { alturaYAcimut, momento } from '../motor/coordenadas';
import { Estilo, FiguraVisible } from '../motor/dibujo/base';
import { Cultura, Figura } from '../motor/cultura';
import { colorCultura, ESTILOS } from '../motor/dibujo/estilos';
import { Caja, familia, pintar, tocarFigura } from '../motor/dibujo/pintor';
import { calcular } from '../motor/firmamento';
import { listaReferencias } from '../motor/historia';
import { textoCoordenadas } from '../motor/lugares';
import { encuadrar } from '../motor/proyeccion';
import { aUTC, desfaseMinutos, FechaLocal } from '../motor/tiempo';
import { Creditos } from './creditos';
import { CieloRemoto } from './cielo-remoto';
import { FiguraLigera } from './cielo-mensajes';
import { Base, Datos, EntradaIndice, INDICE_INICIAL } from './datos';
import { aEnlace, ahora, deEnlace, fechaLarga, GUADALAJARA, guardarLugar, Lugar, lugarGuardado, nombreRumbo, textoDesfase, textoHora } from './estado';
import { PanelCulturas } from './panel-culturas';
import { PanelLugar } from './panel-lugar';
import { Ubicacion } from './ubicacion';

/**
 * La primera pantalla se escribe en el HTML al construir el sitio (main.server.ts), con la misma plantilla. Ahí no hay cielo, hora ni
 * enlace: solo las tarjetas.
 */
/** Lo que se tocó en la primera pantalla antes de que arrancara la página (lo apunta el script de index.html). */
declare global {
  interface Window {
    toqueTemprano?: { panel?: string; estilo?: string };
  }
}

type Panel = 'lugar' | 'culturas' | 'comparar' | 'cultura' | 'creditos' | 'bienvenida';

/** El único momento animado: las líneas viejas se borran y las nuevas se trazan de estrella a estrella. */
const BORRAR = 350, TRAZAR = 1250;
const suave = (t: number) => 1 - (1 - t) ** 3;

/** Color del cielo según la altura del Sol, en grados: noche, crepúsculo astronómico, civil, horizonte cálido y día. */
const TONOS: [number, [number, number, number]][] = [[-18, [11, 20, 36]], [-12, [19, 34, 63]], [-6, [36, 64, 107]], [-1, [196, 132, 88]], [6, [126, 168, 214]], [20, [104, 152, 210]]];
function colorCielo(alt: number): string {
  if (alt <= TONOS[0][0]) return `rgb(${TONOS[0][1].join(' ')})`;
  for (let i = 1; i < TONOS.length; i++) {
    const [a1, c1] = TONOS[i];
    if (alt <= a1) {
      const [a0, c0] = TONOS[i - 1], t = (alt - a0) / (a1 - a0);
      return `rgb(${c0.map((x, k) => Math.round(x + (c1[k] - x) * t)).join(' ')})`;
    }
  }
  return `rgb(${TONOS[TONOS.length - 1][1].join(' ')})`;
}

@Component({
  selector: 'app-root',
  templateUrl: './app.html',
  styleUrl: './app.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PanelLugar, PanelCulturas, Creditos],
  host: {
    '(window:resize)': 'medir()',
    '(window:hashchange)': 'leerEnlace()',
    '(window:pointerup)': 'soltar()',
    '(window:pointercancel)': 'soltar()',
    '(document:visibilitychange)': 'visibilidad()',
    '[attr.data-estilo]': 'estilo().id',
    '[style.--velo]': 'velo()',
  },
})
export class App {
  private readonly datos = inject(Datos);
  private readonly ubicacion = inject(Ubicacion);
  private readonly lienzo = viewChild.required<ElementRef<HTMLCanvasElement>>('lienzo');
  /** Segundo lienzo: la otra cultura, recortada por la cortina. */
  private readonly lienzo2 = viewChild<ElementRef<HTMLCanvasElement>>('lienzo2');
  private readonly dialogo = viewChild<ElementRef<HTMLDialogElement>>('dialogo');
  private readonly anfitrion = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  /** true solo al construir el sitio. */
  private readonly alConstruir = isPlatformServer(inject(PLATFORM_ID));
  private readonly reducir = this.alConstruir ? null : matchMedia('(prefers-reduced-motion: reduce)');

  protected readonly estilo = signal(ESTILOS[0]);
  protected readonly base = signal<Base | null>(null);
  protected readonly cultura = signal<Cultura | null>(null);
  protected readonly lugar = signal<Lugar>(GUADALAJARA);
  protected readonly fecha = signal<FechaLocal>(ahora(GUADALAJARA.zona));
  protected readonly rumbo = signal(180);
  protected readonly seleccion = signal<Figura | null>(null);
  protected readonly panel = signal<Panel | null>(null);
  protected readonly arrastrando = signal(false);
  protected readonly visibles = signal<Figura[]>([]);
  protected readonly error = signal('');
  protected readonly mensaje = signal('');
  protected readonly ocupado = signal(false);
  protected readonly copiado = signal(false);
  /**
   * Cortina entre dos culturas (idea de iroFactory, de RemiH06, carta iro-020): la otra cultura se pinta en un segundo lienzo
   * con la misma escena y se recorta con clip-path. Mover la cortina no repinta nada.
   */
  protected readonly comparada = signal<Cultura | null>(null);
  /** Dónde está la cortina, en porcentaje del ancho de la pantalla. */
  protected readonly corte = signal(50);
  protected readonly estilos = ESTILOS;
  protected readonly indiceEstilo = computed(() => ESTILOS.indexOf(this.estilo()));
  private readonly tamano = signal(this.alConstruir ? { ancho: 0, alto: 0 } : { ancho: innerWidth, alto: innerHeight });

  private animacion: { previa: Cultura; inicio: number } | null = null;
  private dibujadas: FiguraVisible[] = [];
  private escala = 400;
  private pendiente = false;
  private arrastre: { x: number; rumbo: number; movido: boolean } | null = null;
  private temporizador = 0;
  private medidas: { ocupado: Caja[]; pie: number } | null = null;
  private asa: number | null = null;
  /** Lo que tenía el segundo lienzo la última vez: durante el trazo animado de la izquierda no hace falta repintarlo. */
  private pintado2: unknown[] = [];
  /** El worker que pinta el cielo, si el navegador lo permite. Se pide desde el inicio para que esté listo cuando lleguen las estrellas. */
  private remoto: CieloRemoto | null = null;
  private readonly pedidoRemoto = this.alConstruir ? Promise.resolve(null) : CieloRemoto.crear();

  protected readonly utc = computed(() => aUTC(this.fecha(), this.lugar().zona));
  private readonly firmamento = computed(() => {
    const b = this.base(), l = this.lugar();
    return b && calcular(b.catalogo, b.series, momento(this.utc(), l.latitud, l.longitud));
  });
  /** Solo el Sol: el resto del firmamento lo calcula quien pinta (el worker, si lo hay). */
  private readonly alturaSol = computed(() => {
    const b = this.base(), l = this.lugar();
    return b ? alturaYAcimut(sol(b.series, momento(this.utc(), l.latitud, l.longitud)).v).altura : -90;
  });
  protected readonly deDia = computed(() => this.alturaSol() > 0);
  /** Qué tan claro está el cielo: 0 de noche cerrada, 1 con el Sol a menos de 6° bajo el horizonte. El vidrio se vuelve más opaco con él. */
  protected readonly velo = computed(() => Math.min(1, Math.max(0, (this.alturaSol() + 18) / 12)));
  /** Si el momento es de esta hora, se habla en presente. */
  /** Día del lugar elegido: la pista de la hora solo se recalcula cuando cambia el día o el lugar, no la hora. */
  private readonly dia = computed(() => {
    const f = this.fecha(), l = this.lugar();
    return `${f.anio}-${f.mes}-${f.dia}|${l.latitud}|${l.longitud}|${l.zona}`;
  });
  /** La pista de la hora pinta el cielo de ese día: noche, crepúsculo y día según la altura del Sol cada media hora. */
  protected readonly pista = computed(() => {
    const b = this.base();
    this.dia();
    const f = untracked(this.fecha), l = untracked(this.lugar);
    if (!b) return null;
    const paradas: string[] = [];
    for (let i = 0; i <= 48; i++) {
      const min = Math.min(i * 30, 1439);
      const utc = aUTC({ ...f, hora: Math.floor(min / 60), minuto: min % 60 }, l.zona);
      const m = momento(utc, l.latitud, l.longitud);
      paradas.push(`${colorCielo(alturaYAcimut(sol(b.series, m).v).altura)} ${((min / 1435) * 100).toFixed(1)}%`);
    }
    return `linear-gradient(90deg, ${paradas.join(', ')})`;
  });
  protected readonly esAhora = computed(() => Math.abs(this.utc() - Date.now()) < 3600000);
  protected readonly cuando = computed(() => (this.alConstruir ? '\u00a0' : `${fechaLarga(this.fecha())}, ${textoHora(this.fecha())}`));
  protected readonly desfase = computed(() => textoDesfase(desfaseMinutos(this.lugar().zona, this.utc())));
  protected readonly minutos = computed(() => this.fecha().hora * 60 + this.fecha().minuto);
  protected readonly textoHora = computed(() => (this.alConstruir ? '\u00a0' : textoHora(this.fecha())));
  protected readonly mirando = computed(() => nombreRumbo(this.rumbo()));
  /** La que se pidió al abrir la página, y su entrada en la lista mientras llega completa. */
  private readonly pedida = signal('');
  private readonly lista = signal<EntradaIndice[] | null>(null);
  protected readonly ficha = computed(() => this.cultura()?.ficha ?? this.lista()?.find((e) => e.id === this.pedida()) ?? null);
  protected readonly color = computed(() => {
    const c = this.ficha();
    return c ? colorCultura(c.id, c.continente) : '#fff';
  });
  protected readonly familia = computed(() => familia(this.cultura()?.ficha.id ?? ''));
  protected readonly tituloPanel = computed(() =>
    ({ lugar: 'Lugar, fecha y hora', culturas: 'Elegir cultura', comparar: 'Comparar con otra cultura', cultura: 'Sobre esta cultura', creditos: 'Herramientas y créditos', bienvenida: '¿Desde dónde miras?' })[this.panel() ?? 'lugar'],
  );
  /** Lista numerada de la cultura: las citas [n] de sus textos apuntan aquí. */
  protected readonly referencias = computed(() => listaReferencias(this.cultura()?.ficha.referencias ?? ''));
  protected readonly parrafos = (t: string): string[] => t.split(/\n\s*\n/).map((p) => p.replace(/\n/g, ' ').trim()).filter(Boolean);
  protected readonly descripcion = computed(() => {
    const c = this.cultura();
    if (!c) return 'Cargando las estrellas';
    const vis = this.visibles();
    return `Cielo sobre ${this.lugar().nombre}, ${this.cuando()}, mirando al ${this.mirando()}, con las constelaciones de la cultura ${c.ficha.nombre}. ${
      vis.length ? `Se ven ${vis.length}: ${vis.map((f) => f.nombre).join(', ')}.` : 'Ninguna de sus figuras queda a la vista en esta dirección.'
    }${this.comparada() ? ` A la derecha de la cortina, la cultura ${this.comparada()!.ficha.nombre}.` : ''}`;
  });

  constructor() {
    const indice = inject(INDICE_INICIAL);
    if (indice) this.recibirIndice(indice, this.alConstruir ? 'maya' : (deEnlace(location.hash).cultura ?? 'maya'));
    if (this.alConstruir) return;
    const enlace = deEnlace(location.hash), guardado = lugarGuardado();
    const lugar = enlace.lugar ?? guardado ?? GUADALAJARA;
    this.lugar.set(lugar);
    this.fecha.set(enlace.fecha ?? ahora(lugar.zona));
    this.rumbo.set(enlace.rumbo ?? (lugar.latitud < 0 ? 0 : 180));
    this.estilo.set(ESTILOS.find((e) => e.id === enlace.estilo) ?? ESTILOS[0]);
    if (!enlace.lugar && !guardado) this.panel.set('bienvenida');
    const toque = window.toqueTemprano;
    if (toque?.estilo) this.estilo.set(ESTILOS.find((e) => e.id === toque.estilo) ?? this.estilo());
    if (toque?.panel === 'lugar' && !this.panel()) this.panel.set('lugar');
    void this.iniciar(enlace.cultura ?? 'maya', enlace.otra);
    this.reducir!.addEventListener('change', () => {
      if (!this.reducir!.matches) return;
      this.animacion = null;
      this.pedirCuadro();
    });

    // Cada cambio pide un cuadro; el cuadro se pinta en el siguiente refresco de pantalla.
    effect(() => {
      this.base();
      this.utc();
      this.lugar();
      this.cultura();
      this.comparada();
      this.estilo();
      this.tamano();
      this.rumbo();
      this.seleccion();
      this.arrastrando();
      this.pedirCuadro();
    });
    // Abrir o cerrar un panel no cambia el cielo, pero puede mover las tarjetas que los nombres esquivan. Se vuelve a medir
    // después de que el panel ya se vio: medir en el mismo cuadro obligaría a acomodar la página dos veces y el toque tardaría en responder.
    effect(() => {
      this.panel();
      untracked(() => setTimeout(() => this.pedirCuadro(), 0));
    });
    // El enlace se actualiza solo, sin llenar el historial.
    effect(() => {
      const c = this.cultura();
      if (!c || this.arrastrando()) return;
      const hash = '#' + aEnlace(this.vista(c));
      clearTimeout(this.temporizador);
      this.temporizador = window.setTimeout(() => {
        if (location.hash !== hash) history.replaceState(null, '', hash);
      }, 250);
    });
    // Los paneles van en un <dialog>: el foco queda adentro y Esc lo cierra.
    effect(() => {
      const p = this.panel(), d = this.dialogo()?.nativeElement;
      if (!d) return;
      if (p && !d.open) d.showModal();
      else if (!p && d.open) d.close();
    });
  }

  /**
   * El cielo solo se pinta cuando algo cambia; lo único que corre solo es el trazo al cambiar de cultura.
   * Con la pestaña oculta ese trazo se salta al final, y si se pide «reducir movimiento» a medio trazo, se corta
   * (idea de makeLoop en iroFactory, de RemiH06, carta iro-002).
   */
  protected visibilidad(): void {
    if (document.hidden) this.animacion = null;
    else this.pedirCuadro();
  }

  protected medir(): void {
    this.tamano.set({ ancho: innerWidth, alto: innerHeight });
  }

  protected leerEnlace(): void {
    const e = deEnlace(location.hash);
    if (e.lugar) this.lugar.set(e.lugar);
    if (e.fecha) this.fecha.set(e.fecha);
    if (e.rumbo !== undefined) this.rumbo.set(e.rumbo);
    void this.seguirEnlace(e.cultura, e.otra);
  }

  /** Primero la cultura principal y después la comparada: si el enlace las intercambia, así no se estorban. */
  private async seguirEnlace(cultura?: string, otra?: string): Promise<void> {
    if (cultura && cultura !== this.cultura()?.ficha.id) await this.elegirCultura(cultura);
    if (otra === this.comparada()?.ficha.id) return;
    if (otra && otra !== this.cultura()?.ficha.id) await this.compararCon(otra);
    else this.comparada.set(null);
  }

  /** Lo que va en el enlace. */
  private vista(c: Cultura) {
    return {
      lugar: this.lugar(), fecha: this.fecha(), cultura: c.ficha.id, rumbo: this.rumbo(),
      estilo: this.estilo() === ESTILOS[0] ? undefined : this.estilo().id,
      otra: this.comparada()?.ficha.id,
    };
  }

  private recibirIndice(l: EntradaIndice[], cultura: string): void {
    this.pedida.set(l.some((c) => c.id === cultura) ? cultura : 'maya');
    this.lista.set(l);
  }

  private async iniciar(cultura: string, otra?: string): Promise<void> {
    this.datos.indice().then(
      (l) => this.recibirIndice(l, cultura),
      () => undefined,
    );
    try {
      const b = await this.datos.base();
      // Antes de pintar el primer cuadro: un lienzo que ya pintó la página no se le puede entregar al worker.
      this.remoto = await this.pedidoRemoto;
      if (this.remoto) {
        this.remoto.base(b);
        this.remoto.alDibujar = (n, cultura, figuras) => this.recibirDibujadas(n, cultura, figuras);
      }
      this.base.set(b);
      // Los paneles se cargan aparte (@defer): se traen cuando la página ya está quieta, para que abrirlos no espere a la red.
      const traer = () => void Promise.all([import('./panel-lugar'), import('./panel-culturas'), import('./creditos')]).catch(() => undefined);
      if ('requestIdleCallback' in window) requestIdleCallback(traer, { timeout: 4000 });
      else setTimeout(traer, 2000);
      await this.elegirCultura(b.indice.some((c) => c.id === cultura) ? cultura : 'maya');
      if (otra && otra !== this.cultura()?.ficha.id && b.indice.some((c) => c.id === otra)) await this.compararCon(otra);
    } catch (e) {
      console.error(e);
      this.error.set('No se pudieron abrir las estrellas. Recarga la página.');
    }
  }

  /** Abre una cultura con sus letras ya cargadas: el lienzo no espera a las fuentes, hay que traerlas antes de escribir. */
  private async abrir(id: string): Promise<Cultura> {
    const c = await this.datos.cultura(id);
    const texto = c.figuras.map((f) => f.nombre + f.traduccion).join('');
    await Promise.all(['400 16px', '500 16px', 'italic 16px'].map((l) => document.fonts.load(`${l} ${familia(id)}`, texto + 'Aáš')));
    return c;
  }

  protected async elegirCultura(id: string): Promise<void> {
    if (this.panel() === 'culturas') this.panel.set(null);
    if (id === this.cultura()?.ficha.id) return;
    try {
      const c = await this.abrir(id);
      if (id === this.comparada()?.ficha.id) this.comparada.set(null);
      const previa = this.cultura();
      this.animacion = previa && !this.reducir!.matches ? { previa, inicio: performance.now() } : null;
      this.seleccion.set(null);
      this.cultura.set(c);
      this.error.set('');
    } catch (e) {
      console.error(e);
      // Si ya hay una cultura a la vista, la tarjeta sigue con ella: el aviso va arriba.
      if (this.cultura()) this.avisar('No se pudo abrir esa cultura. Intenta de nuevo.');
      else this.error.set('No se pudo abrir esta cultura. Intenta de nuevo.');
    }
  }

  protected async compararCon(id: string): Promise<void> {
    if (this.panel() === 'comparar') this.panel.set(null);
    if (id === this.cultura()?.ficha.id) return this.avisar('Esa ya es la cultura de la izquierda.');
    if (id === this.comparada()?.ficha.id) return;
    try {
      const c = await this.abrir(id);
      this.seleccion.set(null);
      this.corte.set(50);
      this.comparada.set(c);
    } catch (e) {
      console.error(e);
      this.avisar('No se pudo abrir esa cultura para comparar.');
    }
  }

  protected terminarComparar(): void {
    this.comparada.set(null);
  }

  /** ¿Este punto de la pantalla queda del lado de la otra cultura? */
  private delOtroLado(x: number): boolean {
    return !!this.comparada() && x >= (this.corte() / 100) * this.tamano().ancho;
  }

  // El asa de la cortina se arrastra; el control de rango hace lo mismo con teclado.
  protected tomarAsa(ev: PointerEvent): void {
    this.asa = ev.pointerId;
    (ev.target as HTMLElement).setPointerCapture(ev.pointerId);
  }

  protected moverAsa(ev: PointerEvent): void {
    if (this.asa !== ev.pointerId) return;
    this.corte.set(Math.round(Math.min(95, Math.max(5, (ev.clientX / this.tamano().ancho) * 100))));
  }

  protected soltarAsa(): void {
    this.asa = null;
  }

  protected cambiarLugar(l: Lugar): void {
    // La hora del reloj se queda igual: las 21:00 en Tokio son otro instante que las 21:00 en Guadalajara.
    this.lugar.set(l);
    guardarLugar(l);
  }

  protected cambiarFecha(f: FechaLocal): void {
    this.fecha.set(f);
  }

  protected moverHora(minutos: number): void {
    this.fecha.update((f) => ({ ...f, hora: Math.floor(minutos / 60), minuto: minutos % 60 }));
  }

  protected girar(grados: number): void {
    this.rumbo.update((r) => (((Math.round((r + grados) / 45) * 45) % 360) + 360) % 360);
  }

  protected async ubicarDesdeBienvenida(tipo: 'exacta' | 'aproximada'): Promise<void> {
    this.ocupado.set(true);
    this.mensaje.set('Buscando tu ubicación…');
    try {
      const l = await this.ubicacion.ubicar(tipo);
      this.cambiarLugar(l);
      this.fecha.set(ahora(l.zona));
      this.rumbo.set(l.latitud < 0 ? 0 : 180);
      this.mensaje.set('');
      this.panel.set(null);
    } catch (e) {
      this.mensaje.set((e as Error).message);
    } finally {
      this.ocupado.set(false);
    }
  }

  protected quedarseAqui(): void {
    guardarLugar(this.lugar());
    this.panel.set(null);
  }

  protected cerrarDialogo(): void {
    if (this.panel() === 'bienvenida') guardarLugar(this.lugar());
    this.panel.set(null);
  }

  /** Toque en el fondo del diálogo (fuera de la hoja): cierra. */
  protected fondoDialogo(ev: MouseEvent): void {
    if (ev.target === this.dialogo()?.nativeElement) this.cerrarDialogo();
  }

  protected elegirEstilo(e: Estilo): void {
    this.estilo.set(e);
  }

  protected async copiarEnlace(): Promise<void> {
    const c = this.cultura();
    if (!c) return;
    const url = location.href.split('#')[0] + '#' + aEnlace(this.vista(c));
    try {
      await navigator.clipboard.writeText(url);
      this.copiado.set(true);
      setTimeout(() => this.copiado.set(false), 2000);
      this.avisar(this.lugar().tipo === 'exacta' ? 'Enlace copiado. Lleva tus coordenadas exactas.' : 'Enlace copiado.');
    } catch {
      this.avisar('No se pudo copiar. El enlace está en la barra de direcciones.');
    }
  }

  protected async descargarLamina(): Promise<void> {
    const b = this.base(), f = this.firmamento(), c = this.cultura();
    if (!b || !f || !c || this.ocupado()) return;
    this.ocupado.set(true);
    this.avisar('Preparando la lámina…');
    try {
      const l = this.lugar();
      // La lámina se arma con su propio código, que se trae solo cuando se pide.
      const { hacerLamina } = await import('./lamina');
      const blob = await hacerLamina(b, f, c, this.estilo(), this.color(), this.rumbo(), {
        lugar: l.nombre,
        cuando: `${this.cuando()} (${this.desfase()}), mirando al ${this.mirando()}`,
        coordenadas: textoCoordenadas(l.latitud, l.longitud, l.tipo === 'exacta' ? 4 : 2),
      });
      const a = document.createElement('a'), fe = this.fecha();
      a.href = URL.createObjectURL(blob);
      a.download = `arriba-${c.ficha.id}-${fe.anio}-${String(fe.mes).padStart(2, '0')}-${String(fe.dia).padStart(2, '0')}.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
      this.avisar('Lámina descargada: 2400 × 3000 pixeles.');
    } catch (e) {
      console.error(e);
      this.avisar('No se pudo crear la lámina.');
    } finally {
      this.ocupado.set(false);
    }
  }

  private avisar(texto: string): void {
    this.mensaje.set(texto);
    setTimeout(() => this.mensaje() === texto && this.mensaje.set(''), 4000);
  }

  // Arrastrar el cielo a los lados cambia hacia dónde se mira; tocar una figura la elige.
  protected bajar(ev: PointerEvent): void {
    if (ev.button !== 0) return;
    this.arrastre = { x: ev.clientX, rumbo: this.rumbo(), movido: false };
    (ev.target as HTMLElement).setPointerCapture(ev.pointerId);
  }

  protected mover(ev: PointerEvent): void {
    const a = this.arrastre;
    if (!a) {
      const sobre = !this.delOtroLado(ev.clientX) && tocarFigura(this.dibujadas, ev.clientX, ev.clientY);
      this.lienzo().nativeElement.style.cursor = sobre ? 'pointer' : 'grab';
      return;
    }
    const dx = ev.clientX - a.x;
    if (!a.movido && Math.abs(dx) < 6) return;
    if (!a.movido) this.arrastrando.set(true);
    a.movido = true;
    // Cerca del centro, un pixel equivale a 1/escala radianes.
    this.rumbo.set((((a.rumbo - (dx / this.escala) * (180 / Math.PI)) % 360) + 360) % 360);
  }

  protected subir(ev: PointerEvent): void {
    const a = this.arrastre;
    this.arrastre = null;
    if (a && !a.movido) {
      // Del otro lado de la cortina no se elige nada: la ficha es de la cultura principal.
      const f = this.delOtroLado(ev.clientX) ? null : tocarFigura(this.dibujadas, ev.clientX, ev.clientY);
      this.seleccion.set(f && f.id !== this.seleccion()?.id ? f : null);
    }
    this.arrastrando.set(false);
  }

  protected soltar(): void {
    if (!this.arrastre) this.arrastrando.set(false);
  }

  protected tecla(ev: KeyboardEvent): void {
    const pasos: Record<string, number> = { ArrowLeft: -15, ArrowRight: 15 };
    if (ev.key in pasos) {
      ev.preventDefault();
      this.rumbo.update((r) => (((r + pasos[ev.key]) % 360) + 360) % 360);
    } else if (ev.key === 'Escape') this.seleccion.set(null);
  }

  protected elegirFigura(f: Figura): void {
    this.seleccion.set(f);
    if (this.panel() === 'cultura') this.panel.set(null);
  }

  private pedirCuadro(): void {
    if (this.pendiente) return;
    this.pendiente = true;
    requestAnimationFrame(() => {
      this.pendiente = false;
      untracked(() => this.cuadro());
    });
  }

  /** Pinta un cuadro. Si hay cambio de cultura en curso, pide el siguiente. */
  private cuadro(): void {
    const b = this.base(), c = this.cultura(), estilo = this.estilo(), { ancho, alto } = this.tamano();
    const canvas = this.lienzo().nativeElement, remoto = this.remoto;
    const f = remoto ? null : this.firmamento();
    if (!b || !c || (!remoto && !f)) return;
    const inicio = performance.now();
    const d = Math.min(2, devicePixelRatio || 1), anchoPx = Math.round(ancho * d), altoPx = Math.round(alto * d);
    // Medir la interfaz obliga al navegador a acomodarla: mientras se arrastra se usan las medidas del cuadro anterior.
    if (!this.arrastrando() || !this.medidas) {
      this.medidas = {
        ocupado: Array.from(this.anfitrion.querySelectorAll('[data-ocupa]'), (x): Caja => {
          const r = x.getBoundingClientRect();
          return { x: r.x - 12, y: r.y - 12, w: r.width + 24, h: r.height + 24 };
        }).filter((x) => x.w > 24),
        // En el teléfono, todo lo de abajo: el horizonte queda justo encima.
        pie: alto - Math.min(alto - 120, ...Array.from(this.anfitrion.querySelectorAll('[data-pie]'), (x) => x.getBoundingClientRect().top)),
      };
      // El asa de la cortina va a media altura del cielo que queda libre entre las tarjetas de arriba y las de abajo.
      // Las marcadas data-pie van abajo en el teléfono; en escritorio la barra de herramientas sube, así que ahí cuenta dónde quedó.
      const cajas = Array.from(this.anfitrion.querySelectorAll('[data-ocupa]'), (x) => ({ r: x.getBoundingClientRect(), pie: x.hasAttribute('data-pie') })).filter((c) => c.r.width > 0);
      const deAbajo = (c: (typeof cajas)[number]) => c.pie && (ancho < 900 || c.r.top >= alto / 2);
      const arriba = Math.max(0, ...cajas.filter((c) => !deAbajo(c)).map((c) => c.r.bottom));
      const abajo = Math.min(alto, ...cajas.filter(deAbajo).map((c) => c.r.top));
      this.anfitrion.style.setProperty('--libre-medio', `${Math.round((arriba + abajo) / 2)}px`);
      this.anfitrion.style.setProperty('--pie', `${Math.round(this.medidas.pie)}px`);
    }
    const { ocupado, pie } = this.medidas, angosto = ancho < 900;
    const camara = encuadrar(ancho, alto, this.rumbo(), angosto ? pie + 6 : 58, angosto ? 92 : 120);
    this.escala = camara.escala;

    let mostrar = c, avance = 1;
    const a = this.animacion;
    if (a) {
      const t = performance.now() - a.inicio;
      if (t < BORRAR) {
        mostrar = a.previa;
        avance = 1 - suave(t / BORRAR);
      } else if (t < BORRAR + TRAZAR) avance = suave((t - BORRAR) / TRAZAR);
      else this.animacion = null;
    }
    const sel = this.seleccion(), rapido = this.arrastrando();
    // Con la cortina y mientras se arrastra el cielo, cada lienzo pinta solo su lado: son dos cielos por cuadro.
    // Al soltar se pintan completos, para que mover la cortina no tenga que repintar.
    const otra = this.comparada(), lienzo2 = this.lienzo2()?.nativeElement, linea = (this.corte() / 100) * ancho;
    const mitad = !!otra && rapido;
    const color = colorCultura(mostrar.ficha.id, mostrar.ficha.continente), resaltada = mostrar === c ? (sel?.id ?? null) : null;
    // El segundo lienzo solo se repinta si cambió algo suyo (no durante el trazo de la izquierda). El elemento entra en la clave:
    // al volver a comparar con la misma cultura hay un lienzo nuevo, en blanco.
    const clave2 = [b, this.utc(), this.lugar(), lienzo2, otra, estilo, anchoPx, altoPx, this.rumbo(), rapido, mitad && linea, ocupado.map((o) => `${o.x | 0},${o.y | 0},${o.w | 0},${o.h | 0}`).join(' ')];
    const pintar2 = !!otra && !!lienzo2 && clave2.some((x, i) => x !== this.pintado2[i]);
    if (pintar2) this.pintado2 = clave2;
    if (!otra) this.pintado2 = [];

    if (remoto) {
      // El worker calcula el firmamento con la fecha y el lugar, y pinta. Las figuras dibujadas llegan después, en recibirDibujadas.
      const l = this.lugar(), comun = { anchoPx, altoPx, d, camara, utc: this.utc(), latitud: l.latitud, longitud: l.longitud, estilo: estilo.id, ocupado, rapido };
      remoto.adoptar(0, canvas);
      remoto.cultura(mostrar);
      remoto.pintar({
        ...comun, n: 0, cultura: mostrar.ficha.id, color, resaltada, avance,
        recorte: mitad ? { x: 0, w: linea + 2 } : null,
        devolver: mostrar === c && !this.animacion && !rapido,
      });
      if (otra && lienzo2) {
        remoto.adoptar(1, lienzo2);
        remoto.cultura(otra);
        if (pintar2)
          remoto.pintar({
            ...comun, n: 1, cultura: otra.ficha.id, color: colorCultura(otra.ficha.id, otra.ficha.continente), resaltada: null, avance: 1,
            recorte: mitad ? { x: linea - 2, w: ancho - linea + 2 } : null, devolver: false,
          });
      } else remoto.soltar(1);
      performance.measure('cuadro', { start: inicio });
      if (this.animacion) this.pedirCuadro();
      return;
    }

    if (canvas.width !== anchoPx || canvas.height !== altoPx) {
      canvas.width = anchoPx;
      canvas.height = altoPx;
    }
    const ctx = canvas.getContext('2d')!;
    ctx.setTransform(d, 0, 0, d, 0, 0);
    ctx.save();
    if (mitad) {
      ctx.beginPath();
      ctx.rect(0, 0, linea + 2, alto);
      ctx.clip();
    }
    const dibujadas = pintar(ctx, { firmamento: f!, catalogo: b.catalogo, via: b.via, cultura: mostrar, estilo, camara, ocupado, avance, color, resaltada, rapido });
    ctx.restore();
    if (mostrar === c) this.dibujadas = dibujadas;
    if (otra && lienzo2 && pintar2) {
      if (lienzo2.width !== anchoPx || lienzo2.height !== altoPx) {
        lienzo2.width = anchoPx;
        lienzo2.height = altoPx;
      }
      const ctx2 = lienzo2.getContext('2d')!;
      ctx2.setTransform(d, 0, 0, d, 0, 0);
      ctx2.save();
      if (mitad) {
        ctx2.beginPath();
        ctx2.rect(linea - 2, 0, ancho - linea + 2, alto);
        ctx2.clip();
      }
      pintar(ctx2, {
        firmamento: f!, catalogo: b.catalogo, via: b.via, cultura: otra, estilo, camara, ocupado, avance: 1,
        color: colorCultura(otra.ficha.id, otra.ficha.continente), resaltada: null, rapido,
      });
      ctx2.restore();
    }
    // Se mide cada cuadro (se ve en la pestaña Rendimiento del navegador): debe tardar menos de 33 ms.
    performance.measure('cuadro', { start: inicio });
    if (this.animacion) {
      this.pedirCuadro();
      return;
    }
    if (!rapido) this.ponerVisibles(dibujadas);
  }

  /** Figuras que pintó el worker en un cuadro completo: sirven para tocarlas y para la lista de figuras a la vista. */
  private recibirDibujadas(n: 0 | 1, cultura: string, figuras: FiguraLigera[]): void {
    const c = this.cultura();
    if (n !== 0 || c?.ficha.id !== cultura) return;
    const porId = new Map(c.figuras.map((f) => [f.id, f]));
    this.dibujadas = figuras.flatMap((v) => {
      const figura = porId.get(v.id);
      return figura ? [{ ...v, figura }] : [];
    });
    if (!this.arrastrando() && !this.animacion) this.ponerVisibles(this.dibujadas);
  }

  /** Lista de las figuras a la vista, para el teclado y los lectores de pantalla. */
  private ponerVisibles(dibujadas: FiguraVisible[]): void {
    const { ancho, alto } = this.tamano();
    const vistas = dibujadas
      .filter((v) => !v.figura.orientacion && [...v.trazos.flat(), ...v.sueltas, ...v.zona].some((q) => q[0] > 0 && q[0] < ancho && q[1] > 0 && q[1] < alto))
      .map((v) => v.figura);
    const antes = this.visibles();
    if (vistas.length !== antes.length || vistas.some((x, i) => x !== antes[i])) this.visibles.set(vistas);
  }
}
