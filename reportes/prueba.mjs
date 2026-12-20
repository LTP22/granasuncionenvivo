// Prueba local del servicio, sin Cloudflare ni instalar nada: node reportes/prueba.mjs
// Guarda todo en memoria. En el mapa local se usa con ?reportes=http://localhost:8795 y se revisa en /revisar
import {createServer} from 'node:http';
import {DatabaseSync} from 'node:sqlite';
import {readFile} from 'node:fs/promises';
import servicio from './servidor.js';

const base = new DatabaseSync(':memory:'), fotos = new Map(), golpes = new Map();
const consulta = (sql, v = []) => ({bind: (...x) => consulta(sql, x), run: async () => base.prepare(sql).run(...v), first: async () => base.prepare(sql).get(...v) ?? null, all: async () => ({results: base.prepare(sql).all(...v)})});
const env = {
  ORIGENES: process.env.ORIGENES ?? 'http://localhost:8794', MAPA: 'http://localhost:8795/mapa',
  CLAVE: process.env.CLAVE ?? 'clave-de-prueba-local',         // solo para esta prueba: la de verdad se carga en Cloudflare
  DB: {prepare: sql => consulta(sql), batch: q => Promise.all(q.map(x => x.run()))},
  FOTOS: {put: async (k, v) => void fotos.set(k, v), get: async k => fotos.get(k) ?? null, delete: async k => void fotos.delete(k)},
  LIMITE: {limit: async ({key}) => { const t = Date.now(), g = (golpes.get(key) ?? []).filter(x => t - x < 6e4); golpes.set(key, [...g, t]); return {success: g.length < 6} }},
};
createServer(async (q, s) => {
  const m = q.url.match(/^\/mapa\/((?:capas\/niveles\.png)|(?:datos\/(?:nivel\.js|barrios\.json)))$/);   // lo que la página de revisión lee del mapa
  if (m) return s.end(await readFile(new URL(`../${m[1]}`, import.meta.url)));
  const partes = []; for await (const p of q) partes.push(p);
  const r = await servicio.fetch(new Request(`http://localhost:8795${q.url}`, {method: q.method, headers: q.headers, body: partes.length ? Buffer.concat(partes) : undefined}), env);
  s.writeHead(r.status, Object.fromEntries(r.headers)); s.end(Buffer.from(await r.arrayBuffer()));
}).listen(8795, '127.0.0.1', () => console.log('http://localhost:8795/revisar'));
