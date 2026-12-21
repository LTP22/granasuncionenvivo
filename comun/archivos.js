// Archivos grandes: de jsDelivr si se puede, si no del propio sitio. Las rutas van desde la carpeta del sitio, como en el repositorio
import {CDN} from './config.js';

export const RAIZ = new URL('../', import.meta.url).href;      // comun/ está en la carpeta del sitio
const V = new URL(import.meta.url).search;                      // la misma versión que la página: los datos no se mezclan con los guardados de antes
let cdn = CDN;
const avisos = [];
export const alPerderCdn = f => avisos.push(f);                 // para lo que no baja traer(), como las fotos que pide MapLibre
export const desde = ruta => cdn ? cdn + ruta : RAIZ + ruta;    // de dónde sale un archivo grande

export async function traer(ruta) {
  if (cdn) {
    const corta = new AbortController(), t = setTimeout(() => corta.abort(), 8000);   // corta solo si no empieza a llegar
    try { const r = await fetch(cdn + ruta, {signal: corta.signal}); if (r.ok) return r } catch {} finally { clearTimeout(t) }
    if (cdn) { console.warn('jsDelivr no respondió: se usan los archivos del sitio'); cdn = ''; for (const f of avisos) f() }
  }
  return fetch(RAIZ + ruta + V);
}
export const json = ruta => traer(ruta).then(r => { if (!r.ok) throw new Error(ruta); return r.json() });
