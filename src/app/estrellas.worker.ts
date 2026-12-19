/// <reference lib="webworker" />
// Abre y prepara las 41 mil estrellas fuera del hilo de la página: leer el archivo y armar el catálogo
// tardaba medio segundo en un teléfono lento, y mientras tanto la página no respondía.
import { crearCatalogo } from '../motor/firmamento';

addEventListener('message', async ({ data: url }: MessageEvent<string>) => {
  try {
    const r = await fetch(url);
    if (!r.ok) throw new Error(`No se pudo abrir estrellas.json (${r.status})`);
    const archivo = await r.json();
    const { indice: _, ...c } = crearCatalogo(archivo);
    // El índice (número Hipparcos -> posición) viaja como la lista del archivo, en su orden: copiar un Map de 41 mil entradas es lento.
    const hip = Int32Array.from(archivo.hip as number[]);
    postMessage({ catalogo: c, hip }, [c.xyz.buffer, c.mueven.buffer, c.velocidad.buffer, c.mag.buffer, c.bv.buffer, hip.buffer]);
  } catch (e) {
    postMessage({ error: (e as Error).message });
  }
});
