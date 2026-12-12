import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { buscar, Ciudad, detalleCiudad, leerCoordenadas, Lugares, textoCoordenadas } from '../motor/lugares';
import { aUTC, desfaseMinutos, FechaLocal } from '../motor/tiempo';
import { Datos } from './datos';
import { ahora, ANIO_MAX, ANIO_MIN, leerFecha, Lugar, textoDesfase, textoFecha, textoHora } from './estado';
import { lugarDeCiudad, Ubicacion } from './ubicacion';

/** Dónde y cuándo: buscar ciudad, escribir coordenadas, usar la ubicación del navegador, y la fecha y la hora. */
@Component({
  selector: 'app-panel-lugar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './paneles.css',
  template: `
    <section aria-labelledby="t-lugar">
      <h2 id="t-lugar">Lugar</h2>
      <p class="actual">{{ lugar().nombre }}</p>

      <div class="ubicar">
        <button type="button" class="boton" (click)="ubicar('aproximada')" [disabled]="ocupado()">Usar mi ubicación aproximada</button>
        <button type="button" class="boton" (click)="ubicar('exacta')" [disabled]="ocupado()">Usar mi ubicación exacta</button>
      </div>
      <p class="nota">Aproximada toma la ciudad más cercana; exacta, tus coordenadas, que irán en el enlace si lo compartes. La página no envía tu ubicación a ningún lado.</p>

      <label class="campo" for="buscar-ciudad">Buscar ciudad o escribir coordenadas</label>
      <div class="buscador">
      <input
        #campo
        id="buscar-ciudad"
        type="search"
        autocomplete="off"
        spellcheck="false"
        placeholder="Guadalajara, Oaxaca, Tokio o 20.67, -103.35"
        [value]="consulta()"
        (input)="escribir($any($event.target).value)"
        (keydown.enter)="primero()"
        aria-describedby="ayuda-buscar"
      />
      @if (consulta()) {
        <!-- Botón propio en lugar de la cruz del navegador, que es una imagen distinta en cada uno. -->
        <button type="button" class="borrar" aria-label="Borrar la búsqueda" (click)="escribir(''); campo.focus()">
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" fill="none" /></svg>
        </button>
      }
      </div>
      <p id="ayuda-buscar" class="nota">Si hay varias con el mismo nombre, agrega el estado o el país después de una coma: «Guadalajara, España».</p>

      <div aria-live="polite">
        @if (cargando()) {
          <p class="nota">Abriendo la lista de 162 mil ciudades…</p>
        }
        @if (coordenadas(); as c) {
          <button type="button" class="resultado" (click)="usarCoordenadas(c.latitud, c.longitud)">
            <span class="principal">Usar {{ textoCoordenadas(c.latitud, c.longitud) }}</span>
            <span class="detalle">Coordenadas escritas a mano</span>
          </button>
        }
        @if (resultados().length) {
          <ul class="resultados" aria-label="Ciudades encontradas">
            @for (c of resultados(); track $index) {
              <li>
                <button type="button" class="resultado" (click)="usarCiudad(c)">
                  <span class="principal">{{ detalle(c) }}</span>
                  <span class="detalle">{{ textoCoordenadas(c.latitud, c.longitud, 2) }}@if (c.espanol && c.espanol !== c.nombre) {<span lang="und"> · {{ c.nombre }}</span>}</span>
                </button>
              </li>
            }
          </ul>
        } @else if (sinResultados()) {
          <p class="aviso">No está «{{ consulta() }}» en la lista. Prueba con otro nombre o con el país después de una coma, o escribe sus coordenadas, por ejemplo 20.67, -103.35 (latitud y longitud; el oeste y el sur van en negativo).</p>
        }
        @if (mensaje()) {
          <p class="aviso" role="status">{{ mensaje() }}</p>
        }
      </div>
    </section>

    <section aria-labelledby="t-fecha">
      <h2 id="t-fecha">Fecha y hora</h2>
      <div class="fila">
        <label class="campo">Fecha
          <input type="date" [min]="minimo" [max]="maximo" [value]="textoFecha(fecha())" (change)="cambiarFecha($any($event.target).value, null)" />
        </label>
        <label class="campo">Hora
          <input type="time" [value]="textoHora(fecha())" (change)="cambiarFecha(null, $any($event.target).value)" />
        </label>
      </div>
      <button type="button" class="boton" (click)="fechaCambia.emit(ahora(lugar().zona))">Ahora mismo</button>
      <p class="nota">Hora del reloj en ese lugar ({{ desfase() }} ese día, zona {{ lugar().zona }}). Fechas de {{ minimo.slice(0, 4) }} a {{ maximo.slice(0, 4) }}.</p>
      @if (errorFecha()) {
        <p class="aviso" role="alert">{{ errorFecha() }}</p>
      }
    </section>
  `,
})
export class PanelLugar {
  private readonly datos = inject(Datos);
  private readonly ubicacion = inject(Ubicacion);

  readonly lugar = input.required<Lugar>();
  readonly fecha = input.required<FechaLocal>();
  readonly lugarCambia = output<Lugar>();
  readonly fechaCambia = output<FechaLocal>();

  protected readonly consulta = signal('');
  protected readonly cargando = signal(false);
  protected readonly ocupado = signal(false);
  protected readonly mensaje = signal('');
  protected readonly errorFecha = signal('');
  private readonly lista = signal<Lugares | null>(null);

  protected readonly minimo = `${ANIO_MIN}-01-01`;
  protected readonly maximo = `${ANIO_MAX}-12-31`;
  protected readonly textoCoordenadas = textoCoordenadas;
  protected readonly textoFecha = textoFecha;
  protected readonly textoHora = textoHora;
  protected readonly ahora = ahora;
  protected readonly detalle = detalleCiudad;

  protected readonly coordenadas = computed(() => leerCoordenadas(this.consulta()));
  protected readonly resultados = computed(() => {
    const l = this.lista();
    return l && !this.coordenadas() ? buscar(l, this.consulta()) : [];
  });
  protected readonly sinResultados = computed(() => !!this.lista() && !this.coordenadas() && this.consulta().trim().length >= 2 && !this.resultados().length);
  protected readonly desfase = computed(() => {
    const l = this.lugar();
    return textoDesfase(desfaseMinutos(l.zona, aUTC(this.fecha(), l.zona)));
  });

  protected escribir(texto: string): void {
    this.consulta.set(texto);
    this.mensaje.set('');
    if (!this.lista() && texto.trim().length >= 2) void this.abrirLista();
  }

  private async abrirLista(): Promise<void> {
    if (this.cargando()) return;
    this.cargando.set(true);
    try {
      this.lista.set(await this.datos.lugares());
    } catch (e) {
      console.error(e);
      this.mensaje.set('No se pudo abrir la lista de ciudades. Puedes escribir coordenadas.');
    } finally {
      this.cargando.set(false);
    }
  }

  protected primero(): void {
    const c = this.coordenadas();
    if (c) void this.usarCoordenadas(c.latitud, c.longitud);
    else if (this.resultados().length) this.usarCiudad(this.resultados()[0]);
  }

  protected usarCiudad(c: Ciudad): void {
    this.lugarCambia.emit(lugarDeCiudad(c));
    this.consulta.set('');
    this.mensaje.set(`Listo: ${detalleCiudad(c)}.`);
  }

  protected async usarCoordenadas(lat: number, lon: number): Promise<void> {
    try {
      const r = await this.ubicacion.deCoordenadas(lat, lon);
      this.lugarCambia.emit(r.lugar);
      this.consulta.set('');
      this.mensaje.set(
        r.solar
          ? `Listo. No hay ciudades a menos de 300 km: se usa la hora solar de esa longitud (${r.lugar.zona}).`
          : `Listo. La hora local es la de ${r.cerca}, la ciudad más cercana.`,
      );
    } catch (e) {
      console.error(e);
      this.mensaje.set('No se pudo abrir la lista de ciudades para saber la hora local de esas coordenadas.');
    }
  }

  protected async ubicar(tipo: 'exacta' | 'aproximada'): Promise<void> {
    this.ocupado.set(true);
    this.mensaje.set(tipo === 'exacta' ? 'Buscando tu ubicación exacta…' : 'Buscando tu ubicación aproximada…');
    try {
      const l = await this.ubicacion.ubicar(tipo);
      this.lugarCambia.emit(l);
      this.mensaje.set(`Listo: ${l.nombre}.`);
    } catch (e) {
      this.mensaje.set((e as Error).message);
    } finally {
      this.ocupado.set(false);
    }
  }

  protected cambiarFecha(fecha: string | null, hora: string | null): void {
    const f = leerFecha(fecha ?? textoFecha(this.fecha()), hora ?? textoHora(this.fecha()));
    if (!f) {
      this.errorFecha.set(`Esa fecha no se puede calcular aquí: elige una entre ${ANIO_MIN} y ${ANIO_MAX}.`);
      return;
    }
    this.errorFecha.set('');
    this.fechaCambia.emit(f);
  }
}
