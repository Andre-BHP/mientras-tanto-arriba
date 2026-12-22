import { ChangeDetectionStrategy, Component, computed, effect, ElementRef, inject, PLATFORM_ID, signal, untracked, viewChild } from '@angular/core';
import { isPlatformServer } from '@angular/common';
import { sol } from '../motor/astros';
import { alturaYAcimut, aplicar, momento, RAD, separacion, type Vector } from '../motor/coordenadas';
import { Estilo, FiguraVisible } from '../motor/dibujo/base';
import { Cultura, Figura } from '../motor/cultura';
import { colorCultura, ESTILOS } from '../motor/dibujo/estilos';
import { Caja, familia, pintar, tocarFigura } from '../motor/dibujo/pintor';
import { calcular } from '../motor/firmamento';
import { listaReferencias } from '../motor/historia';
import { textoCoordenadas } from '../motor/lugares';
import { Camara, centrar, encuadrar, proyector } from '../motor/proyeccion';
import { aUTC, desfaseMinutos, FechaLocal, sumarMinutos } from '../motor/tiempo';
import { Creditos } from './creditos';
import { CieloRemoto } from './cielo-remoto';
import { FiguraLigera } from './cielo-mensajes';
import { Base, Datos, EntradaIndice, INDICE_INICIAL } from './datos';
import { aEnlace, ahora, ANIO_MAX, deEnlace, fechaCorta, fechaLarga, GUADALAJARA, guardarLugar, Lugar, lugarGuardado, nombreRumbo, textoDesfase, textoHora } from './estado';
import { PanelCulturas } from './panel-culturas';
import { PanelLugar } from './panel-lugar';
import { otroCuadro } from './pausa';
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

type Panel = 'lugar' | 'culturas' | 'comparar' | 'cultura' | 'creditos';

/** El momento animado, al abrir y al cambiar de cultura: las líneas viejas se borran y las nuevas se trazan de estrella a estrella. */
const BORRAR = 350, TRAZAR = 1250;
/** Lo que tarda el cielo en girar hasta la figura elegida. */
const VIAJE = 650;
/** «Dejar correr la noche»: minutos de cielo por segundo. */
const VELOCIDAD = 45;
const dos = (n: number) => String(Math.floor(n)).padStart(2, '0');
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

/** El rumbo con más figuras. Si empata con el de ahora, se queda. */
function mejorRumbo(cuentas: (rumbo: number) => number, actual: number): { rumbo: number; cuantas: number } {
  let mejor = { rumbo: actual, cuantas: cuentas(actual) };
  for (let r = 0; r < 360; r += 45) if (cuentas(r) > mejor.cuantas) mejor = { rumbo: r, cuantas: cuentas(r) };
  return mejor;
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
    '(window:pointerup)': 'soltar($event)',
    '(window:pointercancel)': 'soltar($event)',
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
  /** Lo que se ve dentro del panel: va un cuadro atrás de `panel`. El diálogo abre vacío y el foco queda en él. */
  protected readonly adentro = signal<Panel | null>(null);
  /** Las tarjetas que el panel taparía se esconden, o vuelven, en un cuadro aparte. */
  protected readonly tapadas = signal(false);
  /** Media altura del cielo libre y alto de lo que hay abajo, para la cortina y la sugerencia de girar. */
  protected readonly libreMedio = signal('50%');
  protected readonly pieCss = signal('130px');
  protected readonly arrastrando = signal(false);
  /** Mientras se arrastra el cielo, las tarjetas se desvanecen. */
  protected readonly moviendoCielo = signal(false);
  /** La noche corre sola, solo porque se pidió. */
  protected readonly corriendo = signal(false);
  /** Cuadros de paso: se pinta con menos detalle y sin nombres. */
  private readonly depaso = computed(() => this.arrastrando() || (this.corriendo() && !this.reducir?.matches) || this.viajando());
  /** El cielo gira hacia la figura elegida, o de regreso. */
  private readonly viajando = signal(false);
  private viaje: { desde: Camara; inicio: number } | null = null;
  private camara: Camara | null = null;
  /** En el teléfono, la hoja de abajo desplegada. */
  protected readonly abierta = signal(false);
  /** Primera visita: una franja pregunta desde dónde se mira, sin tapar el cielo. */
  protected readonly recibe = signal(this.alConstruir);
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
  /** Dónde quedó al soltarla: ahí se vuelven a acomodar los nombres de cada lado. */
  private readonly corteFijo = signal(50);
  protected readonly estilos = ESTILOS;
  protected readonly indiceEstilo = computed(() => ESTILOS.indexOf(this.estilo()));
  private readonly tamano = signal(this.alConstruir ? { ancho: 0, alto: 0 } : { ancho: innerWidth, alto: innerHeight });

  private animacion: { previa: Cultura | null; inicio: number } | null = null;
  private dibujadas: FiguraVisible[] = [];
  private escala = 400;
  private pendiente = false;
  private arrastre: { x: number; rumbo: number; movido: boolean } | null = null;
  private temporizador = 0;
  private medidas: { ocupado: Caja[]; pie: number } | null = null;
  private asa: number | null = null;
  /** Alto de las tarjetas de abajo en escritorio. */
  private pieAbajo = 0;
  private sueloPc = 58;
  private turno = 0;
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
  /**
   * Qué tan claro está el cielo: 0 de noche cerrada, 1 con el Sol a menos de 6° bajo el horizonte. El vidrio se vuelve más opaco con él.
   * Va en pasos de 0.05, que no se distinguen, y un cuadro después: cada cambio revisa los estilos de toda la página y el toque tardaría en responder.
   */
  private readonly veloJusto = computed(() => Math.round(Math.min(1, Math.max(0, (this.alturaSol() + 18) / 12)) * 20) / 20);
  protected readonly velo = signal(0);
  /** Si el momento es de esta hora, se habla en presente. */
  /** Día del lugar elegido: la pista de la hora solo se recalcula cuando cambia el día o el lugar, no la hora. */
  private readonly dia = computed(() => {
    const f = this.fecha(), l = this.lugar();
    return `${f.anio}-${f.mes}-${f.dia}|${l.latitud}|${l.longitud}|${l.zona}`;
  });
  /** La pista de la hora pinta el cielo de ese día: noche, crepúsculo y día según la altura del Sol cada media hora. */
  protected readonly delDia = computed(() => {
    const b = this.base();
    this.dia();
    const f = untracked(this.fecha), l = untracked(this.lugar);
    if (!b) return null;
    const paradas: string[] = [], marcas: { texto: string; minutos: number; hora: string }[] = [];
    let antes = NaN;
    for (let i = 0; i <= 48; i++) {
      const min = Math.min(i * 30, 1439);
      const utc = aUTC({ ...f, hora: Math.floor(min / 60), minuto: min % 60 }, l.zona);
      const m = momento(utc, l.latitud, l.longitud);
      const alt = alturaYAcimut(sol(b.series, m).v).altura + 0.833;
      // El centro del botón recorre la pista menos su propio ancho (22 px): los colores y las marcas van con él.
      paradas.push(`${colorCielo(alt)} calc(11px + (100% - 22px) * ${(min / 1435).toFixed(3)})`);
      // Sale o se pone cuando su orilla toca el horizonte (−0.833°). Entre media hora y media hora, en línea recta: falla menos de un minuto o dos.
      if (antes * alt < 0) {
        const x = Math.round(min - 30 + (30 * antes) / (antes - alt));
        marcas.push({ texto: alt > 0 ? 'Amanece' : 'Anochece', minutos: x, hora: `${dos(x / 60)}:${dos(x % 60)}` });
      }
      antes = alt;
    }
    return { pista: `linear-gradient(90deg, ${paradas.join(', ')})`, marcas };
  });
  protected readonly esAhora = computed(() => Math.abs(this.utc() - Date.now()) < 3600000);
  protected readonly cuando = computed(() => (this.alConstruir ? '\u00a0' : `${fechaLarga(this.fecha())}, ${textoHora(this.fecha())}`));
  /** Para la barra del teléfono; ahí la hora se lee en la hoja de abajo. */
  protected readonly cuandoCorto = computed(() => (this.alConstruir ? '\u00a0' : fechaCorta(this.fecha())));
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
    ({ lugar: 'Lugar, fecha y hora', culturas: 'Elegir cultura', comparar: 'Comparar con otra cultura', cultura: 'Sobre esta cultura', creditos: 'Herramientas y créditos' })[this.panel() ?? 'lugar'],
  );
  /** El cielo lleva medio segundo sin moverse. Antes de eso no se ofrece nada: estorbaría al soltar el dedo. */
  private readonly quieto = signal(true);
  /** Si aquí casi no hay figuras y en otra dirección sí, se ofrece girar. No se gira solo: marearía. */
  protected readonly haciaDonde = computed(() => {
    const c = this.cultura();
    if (!c || !this.quieto() || this.seleccion() || this.comparada() || this.recibe() || this.mensaje()) return null;
    const cuentas = this.cuentas(c), aqui = cuentas(this.rumbo()), mejor = mejorRumbo(cuentas, this.rumbo());
    return aqui <= 1 && mejor.cuantas >= aqui + 2 ? { ...mejor, nombre: nombreRumbo(mejor.rumbo) } : null;
  });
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
    this.recibe.set(!enlace.lugar && !guardado);
    const toque = window.toqueTemprano;
    if (toque?.estilo) this.estilo.set(ESTILOS.find((e) => e.id === toque.estilo) ?? this.estilo());
    if (toque?.panel === 'lugar') this.panel.set('lugar');
    if (toque?.panel === 'cerrar') this.quedarseAqui();
    if (toque?.panel === 'ubicar') void this.ubicarDesdeBienvenida();
    void this.iniciar(enlace.cultura ?? 'maya', enlace.otra, enlace.rumbo === undefined);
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
      this.depaso();
      this.corteFijo();
      this.pedirCuadro();
    });
    effect(() => {
      const v = this.veloJusto();
      if (v !== untracked(this.velo)) void otroCuadro().then(() => this.velo.set(this.veloJusto()));
    });
    let reposo = 0;
    effect(() => {
      clearTimeout(reposo);
      if (this.depaso()) this.quieto.set(false);
      else if (!untracked(this.quieto)) reposo = window.setTimeout(() => this.quieto.set(true), 500);
    });
    // Al elegir una figura el cielo gira hasta centrarla; al cerrar su ficha, regresa.
    let antes: Figura | null = null;
    effect(() => {
      const f = this.seleccion();
      untracked(() => {
        if (f === antes) return;
        antes = f;
        this.medidas = null;
        // En el teléfono la hoja desplegada asomaría detrás de la ficha.
        if (f) this.abierta.set(false);
        if (this.camara && !this.reducir!.matches && !document.hidden) {
          this.viaje = { desde: this.camara, inicio: performance.now() };
          this.viajando.set(true);
        }
      });
    });
    // Abrir o cerrar un panel no cambia el cielo, pero puede mover las tarjetas que los nombres esquivan. Se vuelve a medir
    // después de que el panel ya se vio: medir en el mismo cuadro obligaría a acomodar la página dos veces y el toque tardaría en responder.
    effect(() => {
      this.panel();
      this.abierta();
      this.recibe();
      this.haciaDonde();
      untracked(() => setTimeout(() => this.pedirCuadro(), 0));
    });
    // El enlace se actualiza solo, sin llenar el historial.
    effect(() => {
      const c = this.cultura();
      if (!c || this.depaso()) return;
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
      if (untracked(() => this.adentro() !== p || this.tapadas() !== !!p)) void this.porCuadros(p);
    });
  }

  /** Abrir o cerrar va en un cuadro, las tarjetas de atrás en otro y lo de adentro en otro. Juntos trababan el toque. */
  private async porCuadros(p: Panel | null): Promise<void> {
    await otroCuadro();
    if (this.panel() !== p) return;
    if (p) this.tapadas.set(true);
    else this.adentro.set(null);
    await otroCuadro();
    if (this.panel() !== p) return;
    if (p) this.adentro.set(p);
    else this.tapadas.set(false);
  }

  /** Espera a que el panel termine de cerrarse, y un cuadro más. */
  private async panelCerrado(): Promise<void> {
    for (let i = 0; i < 8 && (this.adentro() || this.tapadas()); i++) await otroCuadro();
    await otroCuadro();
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

  /** Cuántas figuras de una cultura caben en el cuadro al mirar hacia cada rumbo. */
  private cuentas(c: Cultura): (rumbo: number) => number {
    const l = this.lugar(), m = momento(this.utc(), l.latitud, l.longitud).deJ2000, campo = this.tamano().ancho < 900 ? 32 : 62;
    const donde = c.figuras.filter((f) => !f.orientacion).map((f) => alturaYAcimut(aplicar(m, f.centro))).filter((q) => q.altura > 8 && q.altura < 78);
    return (rumbo) => donde.filter((q) => Math.abs(((q.acimut - rumbo + 540) % 360) - 180) < campo).length;
  }

  /** Cámara que deja la figura elegida en medio del cielo libre, más cerca si es chica. */
  private camaraFigura(f: Figura, normal: Camara): Camara {
    const l = this.lugar(), m = momento(this.utc(), l.latitud, l.longitud).deJ2000, { ancho, alto } = normal;
    // Solo cuenta lo que está sobre el horizonte: hay figuras largas con el centro ya puesto.
    // Los tramos se parten: uno que se mete bajo el horizonte cuenta hasta donde se ve.
    const tramos = f.trazos.flatMap((t) => t.slice(1).flatMap((b, i) => [0, 0.2, 0.4, 0.6, 0.8, 1].map((k): Vector => [t[i][0] + (b[0] - t[i][0]) * k, t[i][1] + (b[1] - t[i][1]) * k, t[i][2] + (b[2] - t[i][2]) * k])));
    const puntos = [...tramos, ...f.sueltas, ...f.zona].map((p) => aplicar(m, p)).filter((p) => p[2] > 0);
    if (!puntos.length) return normal;
    const suma = puntos.reduce<Vector>((s, p) => [s[0] + p[0], s[1] + p[1], s[2] + p[2]], [0, 0, 0]), largo = Math.hypot(...suma) || 1;
    const centro: Vector = [suma[0] / largo, suma[1] / largo, suma[2] / largo], donde = alturaYAcimut(centro);
    const r = this.anfitrion.querySelector('aside.figura')?.getBoundingClientRect(), angosto = ancho < 900;
    const arriba = angosto ? (this.anfitrion.querySelector('.cabeza')?.getBoundingClientRect().bottom ?? 0) : 0;
    const abajo = angosto ? (r?.top ?? alto) : alto - this.pieAbajo, derecha = angosto ? ancho : (r?.left ?? ancho), izquierda = angosto ? 0 : 60;
    const radio = Math.max(2, ...puntos.map((p) => separacion(p, centro))) * RAD;
    const lado = Math.min(derecha - izquierda, abajo - arriba), escala = (0.3 * lado) / (2 * Math.tan(Math.min(1, radio) / 2));
    const x = (izquierda + derecha) / 2, y = (arriba + abajo) / 2, dentro = [(derecha - izquierda) / 2 - 24, (abajo - arriba) / 2 - 24];
    let c = centrar(ancho, alto, donde, x, y, Math.min(normal.escala * 2.4, escala));
    // Se aleja hasta que la figura completa quepa en el cielo libre.
    for (let i = 0; i < 6; i++) {
      const p = proyector(c), sobra = Math.max(...puntos.map((v) => p.aPantalla(...v)).map((q) => (q ? Math.max(Math.abs(q[0] - x) / dentro[0], Math.abs(q[1] - y) / dentro[1]) : 3)));
      if (sobra <= 1) break;
      c = centrar(ancho, alto, donde, x, y, Math.max(normal.escala * 0.35, c.escala / Math.min(2, sobra * 1.03)));
    }
    return c;
  }

  private async iniciar(cultura: string, otra: string | undefined, girar: boolean): Promise<void> {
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
      await this.elegirCultura(b.indice.some((c) => c.id === cultura) ? cultura : 'maya', girar);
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

  protected async elegirCultura(id: string, girar = false): Promise<void> {
    const cierra = this.panel() === 'culturas';
    if (cierra) this.panel.set(null);
    if (id === this.cultura()?.ficha.id) return;
    try {
      if (cierra) await this.panelCerrado();
      const c = await this.abrir(id);
      if (id === this.comparada()?.ficha.id) this.comparada.set(null);
      const previa = this.cultura();
      // La primera vez no hay nada que borrar: se trazan directo. Sin worker se salta, para no trabar el arranque.
      this.animacion = this.reducir!.matches || (!previa && !this.remoto) ? null : { previa, inicio: performance.now() - (previa ? 0 : BORRAR) };
      if (girar) this.rumbo.set(mejorRumbo(this.cuentas(c), this.rumbo()).rumbo);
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
    const cierra = this.panel() === 'comparar';
    if (cierra) this.panel.set(null);
    if (id === this.cultura()?.ficha.id) return this.avisar('Esa ya es la cultura de la izquierda.');
    if (id === this.comparada()?.ficha.id) return;
    try {
      if (cierra) await this.panelCerrado();
      const c = await this.abrir(id);
      this.seleccion.set(null);
      this.corte.set(50);
      this.corteFijo.set(50);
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
    this.corteFijo.set(this.corte());
  }

  protected fijarCorte(): void {
    this.corteFijo.set(this.corte());
  }

  /**
   * El cielo avanza solo hasta que amanece o se detiene. De día empieza al anochecer. Con «reducir movimiento» no se desliza: salta
   * de media hora en media hora.
   */
  protected correr(): void {
    if (this.corriendo()) return this.parar();
    const noche = this.deDia() && this.delDia()?.marcas.find((m) => m.texto === 'Anochece');
    if (noche) this.moverHora(noche.minutos);
    this.seleccion.set(null);
    this.corriendo.set(true);
    const turno = ++this.turno, saltos = this.reducir!.matches;
    let previo = performance.now(), resto = 0, total = 0;
    const paso = () => {
      if (!this.corriendo() || turno !== this.turno) return;
      const t = performance.now();
      resto += saltos ? 30 : (Math.min(100, t - previo) / 1000) * VELOCIDAD;
      previo = t;
      const n = Math.floor(resto);
      resto -= n;
      total += n;
      const f = sumarMinutos(this.fecha(), n);
      if (f.anio > ANIO_MAX) return this.parar();
      if (n) this.fecha.set(f);
      if (total >= 1440 || (total > 60 && this.alturaSol() > -0.833)) return this.parar();
      siguiente();
    };
    const siguiente = () => (saltos ? setTimeout(paso, 1500) : requestAnimationFrame(paso));
    siguiente();
  }

  private parar(): void {
    this.corriendo.set(false);
  }

  protected volverAhora(): void {
    this.parar();
    this.fecha.set(ahora(this.lugar().zona));
  }

  protected cambiarLugar(l: Lugar): void {
    this.recibe.set(false);
    // La hora del reloj se queda igual: las 21:00 en Tokio son otro instante que las 21:00 en Guadalajara.
    this.lugar.set(l);
    guardarLugar(l);
  }

  protected cambiarFecha(f: FechaLocal): void {
    this.parar();
    this.fecha.set(f);
  }

  protected moverHora(minutos: number): void {
    this.parar();
    this.fecha.update((f) => ({ ...f, hora: Math.floor(minutos / 60), minuto: minutos % 60 }));
  }

  /** Deja la figura elegida y sigue mirando hacia donde se estaba viendo. */
  private soltarFigura(): void {
    if (this.seleccion() && this.camara) this.rumbo.set(((this.camara.acimut % 360) + 360) % 360);
    this.seleccion.set(null);
  }

  protected girar(grados: number): void {
    this.soltarFigura();
    this.rumbo.update((r) => (((Math.round((r + grados) / 45) * 45) % 360) + 360) % 360);
  }

  /** La ciudad más cercana. La ubicación exacta está en el panel del lugar, con su explicación. */
  protected async ubicarDesdeBienvenida(): Promise<void> {
    this.ocupado.set(true);
    this.mensaje.set('Buscando tu ubicación…');
    try {
      const l = await this.ubicacion.ubicar('aproximada');
      this.cambiarLugar(l);
      this.fecha.set(ahora(l.zona));
      this.rumbo.set(l.latitud < 0 ? 0 : 180);
      this.mensaje.set('');
    } catch (e) {
      this.avisar((e as Error).message);
    } finally {
      this.ocupado.set(false);
    }
  }

  protected quedarseAqui(): void {
    guardarLugar(this.lugar());
    this.recibe.set(false);
  }

  protected cerrarDialogo(): void {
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
    if (!a.movido) {
      // Si había una figura al centro, se suelta y el cielo se arrastra desde donde se estaba viendo.
      if (this.seleccion() && this.camara) {
        a.rumbo = this.camara.acimut;
        this.seleccion.set(null);
      }
      this.empezarArrastre();
      this.moviendoCielo.set(true);
    }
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
    this.terminarArrastre();
  }

  private terminarArrastre(): void {
    this.arrastrando.set(false);
    this.moviendoCielo.set(false);
  }

  protected empezarArrastre(): void {
    this.arrastrando.set(true);
  }

  protected soltar(ev: Event): void {
    // Si el navegador se queda con el gesto (pointercancel), el arrastre termina ahí.
    if (ev.type === 'pointercancel') this.arrastre = null;
    if (this.arrastre) return;
    this.terminarArrastre();
  }

  protected tecla(ev: KeyboardEvent): void {
    const pasos: Record<string, number> = { ArrowLeft: -15, ArrowRight: 15 };
    if (ev.key in pasos) {
      ev.preventDefault();
      this.soltarFigura();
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
    if (!this.depaso() || !this.medidas) {
      this.medidas = {
        ocupado: Array.from(this.anfitrion.querySelectorAll('[data-ocupa]'), (x): Caja => {
          const r = x.getBoundingClientRect();
          return { x: r.x - 12, y: r.y - 12, w: r.width + 24, h: r.height + 24 };
        }).filter((x) => x.w > 24),
        // En el teléfono, todo lo de abajo: el horizonte queda justo encima.
        // Al desplegar la hoja el horizonte no brinca: se queda donde estaba.
        pie: this.abierta() && this.medidas ? this.medidas.pie : alto - Math.min(alto - 120, ...Array.from(this.anfitrion.querySelectorAll('[data-pie]'), (x) => x.getBoundingClientRect()).filter((r) => r.height > 0).map((r) => r.top)),
      };
      // El asa de la cortina va a media altura del cielo que queda libre entre las tarjetas de arriba y las de abajo.
      // Las marcadas data-pie van abajo en el teléfono; en escritorio la barra de herramientas sube, así que ahí cuenta dónde quedó.
      const cajas = Array.from(this.anfitrion.querySelectorAll('[data-ocupa]'), (x) => ({ r: x.getBoundingClientRect(), pie: x.hasAttribute('data-pie') })).filter((c) => c.r.width > 0);
      const deAbajo = (c: (typeof cajas)[number]) => c.pie && (ancho < 900 || c.r.top >= alto / 2);
      const arriba = Math.max(0, ...cajas.filter((c) => !deAbajo(c)).map((c) => c.r.bottom));
      const abajo = Math.min(alto, ...cajas.filter(deAbajo).map((c) => c.r.top));
      this.pieAbajo = alto - abajo;
      // Con la barra en un solo renglón, el horizonte y los rumbos quedan arriba de ella.
      const barra = this.anfitrion.querySelector('.mando')?.getBoundingClientRect();
      if (barra?.height) this.sueloPc = barra.height < 110 ? alto - barra.top + 12 : 58;
      // Van en los elementos que las usan, no en toda la página: heredarlas obligaría a revisar todos los estilos.
      this.libreMedio.set(`${Math.round((arriba + abajo) / 2)}px`);
      this.pieCss.set(`${Math.round(this.medidas.pie)}px`);
      const linea = this.anfitrion.querySelector<HTMLElement>('.linea-cortina');
      linea?.style.setProperty('--libre-medio', this.libreMedio());
      linea?.style.setProperty('--pie', this.pieCss());
      // El asa y los dos letreros de la cortina también se apartan.
      for (const x of Array.from(this.anfitrion.querySelectorAll('.linea-cortina .lado, .linea-cortina .asa'))) {
        const r = x.getBoundingClientRect();
        this.medidas.ocupado.push({ x: r.x - 8, y: r.y - 6, w: r.width + 16, h: r.height + 12 });
      }
    }
    const { ocupado, pie } = this.medidas, angosto = ancho < 900;
    const normal = encuadrar(ancho, alto, this.rumbo(), angosto ? pie + 6 : this.sueloPc, angosto ? 92 : 120), elegida = this.seleccion();
    let camara = elegida ? this.camaraFigura(elegida, normal) : normal;
    const v = this.viaje;
    if (v) {
      const t = (performance.now() - v.inicio) / VIAJE;
      if (t < 1) {
        const k = t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2, de = v.desde, a = (x: number, y: number) => x + (y - x) * k;
        camara = { ancho, alto, acimut: de.acimut + ((((camara.acimut - de.acimut) % 360) + 540) % 360 - 180) * k, altura: a(de.altura, camara.altura), escala: a(de.escala, camara.escala) };
        this.pedirCuadro();
      } else {
        this.viaje = null;
        // El cuadro completo, con nombres, es el que sigue.
        this.viajando.set(false);
      }
    }
    this.camara = camara;
    this.escala = camara.escala;

    let mostrar = c, avance = 1;
    const a = this.animacion;
    if (a) {
      const t = performance.now() - a.inicio;
      if (t < BORRAR) {
        mostrar = a.previa ?? c;
        avance = 1 - suave(t / BORRAR);
      } else if (t < BORRAR + TRAZAR) avance = suave((t - BORRAR) / TRAZAR);
      else this.animacion = null;
    }
    const sel = this.seleccion(), rapido = this.depaso();
    // Con la cortina y mientras se arrastra el cielo, cada lienzo pinta solo su lado: son dos cielos por cuadro.
    // Al soltar se pintan completos, para que mover la cortina no tenga que repintar.
    const otra = this.comparada(), lienzo2 = this.lienzo2()?.nativeElement, linea = (this.corte() / 100) * ancho;
    const mitad = !!otra && rapido, fija = (this.corteFijo() / 100) * ancho;
    const color = colorCultura(mostrar.ficha.id, mostrar.ficha.continente), resaltada = mostrar === c ? (sel?.id ?? null) : null;
    // El segundo lienzo solo se repinta si cambió algo suyo (no durante el trazo de la izquierda). El elemento entra en la clave:
    // al volver a comparar con la misma cultura hay un lienzo nuevo, en blanco.
    const clave2 = [b, this.utc(), this.lugar(), lienzo2, otra, estilo, anchoPx, altoPx, this.rumbo(), rapido, mitad ? linea : fija, ocupado.map((o) => `${o.x | 0},${o.y | 0},${o.w | 0},${o.h | 0}`).join(' ')];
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
        recorte: mitad ? { x: 0, w: linea + 2 } : null, franja: otra ? { x0: 0, x1: fija } : null,
        devolver: mostrar === c && !this.animacion && !rapido,
      });
      if (otra && lienzo2) {
        remoto.adoptar(1, lienzo2);
        remoto.cultura(otra);
        if (pintar2)
          remoto.pintar({
            ...comun, n: 1, cultura: otra.ficha.id, color: colorCultura(otra.ficha.id, otra.ficha.continente), resaltada: null, avance: 1,
            recorte: mitad ? { x: linea - 2, w: ancho - linea + 2 } : null, franja: { x0: fija, x1: ancho }, devolver: false,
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
    const dibujadas = pintar(ctx, { firmamento: f!, catalogo: b.catalogo, via: b.via, cultura: mostrar, estilo, camara, ocupado, avance, color, resaltada, rapido, franja: otra ? { x0: 0, x1: fija } : null });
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
        color: colorCultura(otra.ficha.id, otra.ficha.continente), resaltada: null, rapido, franja: { x0: fija, x1: ancho },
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
    if (!this.depaso() && !this.animacion) this.ponerVisibles(this.dibujadas);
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
