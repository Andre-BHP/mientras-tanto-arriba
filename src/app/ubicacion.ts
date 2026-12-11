import { inject, Injectable } from '@angular/core';
import { Ciudad, detalleCiudad, textoCoordenadas, zonaPara } from '../motor/lugares';
import { Datos } from './datos';
import { Lugar } from './estado';

export const lugarDeCiudad = (c: Ciudad): Lugar => ({ nombre: detalleCiudad(c), latitud: c.latitud, longitud: c.longitud, zona: c.zona, tipo: 'ciudad' });

/** Pide la ubicación al navegador. La página no la manda a ningún lado: solo calcula con ella. */
@Injectable({ providedIn: 'root' })
export class Ubicacion {
  private readonly datos = inject(Datos);

  /**
   * Exacta: las coordenadas tal cual. Aproximada: las de la ciudad más cercana de la lista.
   * En las dos, la hora local es la de esa ciudad.
   */
  async ubicar(tipo: 'exacta' | 'aproximada'): Promise<Lugar> {
    if (!('geolocation' in navigator) || !isSecureContext) throw new Error('Este navegador no puede dar tu ubicación aquí. Busca tu ciudad o escribe coordenadas.');
    const [posicion, lugares] = await Promise.all([
      new Promise<GeolocationPosition>((bien, mal) =>
        navigator.geolocation.getCurrentPosition(bien, mal, { enableHighAccuracy: tipo === 'exacta', timeout: 20000, maximumAge: tipo === 'exacta' ? 0 : 600000 }),
      ).catch((e: GeolocationPositionError) => {
        throw new Error(
          e.code === 1
            ? 'No diste permiso para usar tu ubicación. Puedes buscar tu ciudad o escribir coordenadas.'
            : e.code === 3
              ? 'Tu ubicación tardó demasiado en llegar. Intenta otra vez o busca tu ciudad.'
              : 'El navegador no pudo saber dónde estás. Busca tu ciudad o escribe coordenadas.',
        );
      }),
      this.datos.lugares(),
    ]);
    const { latitude: lat, longitude: lon } = posicion.coords;
    const z = zonaPara(lugares, lat, lon);
    if (tipo === 'aproximada') return { ...lugarDeCiudad(z.ciudad), nombre: `Cerca de ${detalleCiudad(z.ciudad)}`, tipo: 'aproximada' };
    return { nombre: z.km < 30 ? `Cerca de ${detalleCiudad(z.ciudad)}` : textoCoordenadas(lat, lon), latitud: lat, longitud: lon, zona: z.zona, tipo: 'exacta' };
  }

  /** Coordenadas escritas a mano: la zona horaria sale de la ciudad más cercana. */
  async deCoordenadas(lat: number, lon: number): Promise<{ lugar: Lugar; cerca: string; solar: boolean }> {
    const z = zonaPara(await this.datos.lugares(), lat, lon);
    return { lugar: { nombre: textoCoordenadas(lat, lon), latitud: lat, longitud: lon, zona: z.zona, tipo: 'coordenadas' }, cerca: detalleCiudad(z.ciudad), solar: z.solar };
  }
}
