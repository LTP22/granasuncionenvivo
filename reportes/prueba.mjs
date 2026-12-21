// Prueba local del servicio de reportes, sin Supabase ni instalar nada: node reportes/prueba.mjs
// Corre el mismo código que Supabase, pero guarda todo en memoria. Imita las direcciones de Supabase en http://localhost:8795.
// Sitio: http://localhost:8794/inundaciones/?reportes=http://localhost:8795 · Revisión: http://localhost:8794/revisar.html?reportes=http://localhost:8795
import {createServer} from 'node:http';
import {crear} from '../supabase/functions/reportes/servicio.js';

const filas = new Map(), archivos = new Map();
const ver = f => [...filas.values()].filter(f);
const atender = crear({
  clave: process.env.CLAVE ?? 'clave-de-prueba-local',         // solo para esta prueba: la de verdad se carga en Supabase
  origenes: (process.env.ORIGENES ?? 'http://localhost:8794').split(','),
  base: {
    insertar: async r => void filas.set(r.id, {...r, publicado: false}),
    pendientes: async () => ver(r => !r.publicado).length,
    desde: async iso => ver(r => r.fecha > iso).length,
    lista: async iso => ver(r => r.fecha > iso).sort((a, b) => a.publicado - b.publicado || b.fecha.localeCompare(a.fecha)).slice(0, 400),
    publicados: async (seccion, iso) => ver(r => r.seccion === seccion && r.publicado && r.fecha > iso).sort((a, b) => b.fecha.localeCompare(a.fecha)).map(({id, fecha, lat, lon, datos}) => ({id, fecha, lat, lon, datos})),
    uno: async id => filas.get(id) ?? null,
    publicar: async id => { filas.get(id).publicado = true },
    borrar: async ids => ids.forEach(i => filas.delete(i)),
    vencidos: async (a, b) => ver(r => r.publicado ? r.fecha < a : r.fecha < b).map(({id, seccion, publicado}) => ({id, seccion, publicado})),
  },
  fotos: {
    subir: async (balde, ruta, bytes, {tipo, cache}) => void archivos.set(`${balde}/${ruta}`, {bytes: Buffer.from(bytes), tipo, cache}),
    bajar: async (balde, ruta) => archivos.get(`${balde}/${ruta}`)?.bytes ?? null,
    borrar: async (balde, rutas) => rutas.forEach(r => archivos.delete(`${balde}/${r}`)),
  },
});

createServer(async (q, s) => {
  const publico = q.url.match(/^\/storage\/v1\/object\/public\/publico\/([\w./-]+)$/);   // como el lugar público de Supabase
  if (publico) {
    const a = archivos.get(`publico/${publico[1]}`);
    s.writeHead(a ? 200 : 404, {'content-type': a?.tipo ?? 'text/plain', 'cache-control': a?.cache ?? 'no-store', 'access-control-allow-origin': '*'});
    return s.end(a?.bytes ?? 'No existe');
  }
  if (!q.url.startsWith('/functions/v1/reportes')) { s.writeHead(404); return s.end() }
  const partes = []; for await (const p of q) partes.push(p);
  const r = await atender(new Request(`http://localhost:8795${q.url}`, {method: q.method, headers: {...q.headers, 'x-forwarded-for': '127.0.0.1'}, body: partes.length ? Buffer.concat(partes) : undefined}));
  s.writeHead(r.status, Object.fromEntries(r.headers)); s.end(Buffer.from(await r.arrayBuffer()));
}).listen(8795, '127.0.0.1', () => console.log('Servicio de prueba en http://localhost:8795'));
