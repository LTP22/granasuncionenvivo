// Recibe los reportes de vecinos, los guarda sin publicar y entrega solo los que alguien analizó y autorizó.
// Corre en Cloudflare Workers: los datos van a D1 (DB) y las fotos a KV (FOTOS). Ver README.md de esta carpeta.
// No guarda nombre, teléfono, dirección IP ni los datos ocultos de la foto.
import REVISAR from './revisar.js';

const ZONA = {O: -57.78, E: -57.42, S: -25.50, N: -25.06};      // el mismo recuadro del mapa
const AGUA = ['seco', 'piso', 'tobillo', 'rodilla', 'cintura', 'mas'];
const DIAS = 7, GUARDA = 60;                                    // días que un reporte queda en el mapa y que se guarda una foto
const PESO = 700e3, ESPERA = 300;                               // tamaño de cada foto y cuántos reportes pueden esperar revisión
const ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

const json = (x, estado = 200, mas = {}) => new Response(JSON.stringify(x), {status: estado, headers: {'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...mas}});
const mal = (error, estado = 400) => json({error}, estado);

// Copia el JPEG sin los bloques donde la cámara anota el lugar, el equipo o comentarios. Devuelve null si no es un JPEG sano
export function limpiar(b) {
  if (b.length < 1000 || b[0] !== 0xFF || b[1] !== 0xD8) return null;
  const partes = [b.subarray(0, 2)]; let i = 2, medida = false;
  while (i + 4 <= b.length) {
    if (b[i] !== 0xFF) return null;
    const m = b[i + 1], largo = b[i + 2] << 8 | b[i + 3], fin = i + 2 + largo;
    if (m === 0xFF) { i++; continue }
    if (largo < 2 || fin > b.length) return null;
    if (m >= 0xC0 && m <= 0xCF && ![0xC4, 0xC8, 0xCC].includes(m)) {
      const alto = b[i + 5] << 8 | b[i + 6], ancho = b[i + 7] << 8 | b[i + 8];
      if (Math.min(alto, ancho) < 100 || Math.max(alto, ancho) > 2000) return null;
      medida = true;
    }
    if (m === 0xDA) {                                           // desde acá vienen los puntos de la imagen
      if (!medida) return null;
      partes.push(b.subarray(i));
      const r = new Uint8Array(partes.reduce((s, p) => s + p.length, 0)); let k = 0;
      for (const p of partes) { r.set(p, k); k += p.length }
      return r;
    }
    if (!(m >= 0xE1 && m <= 0xEF) && m !== 0xFE) partes.push(b.subarray(i, fin));
    i = fin;
  }
  return null;
}

let lista = null;                                               // la tabla se crea sola la primera vez
const preparar = env => lista ??= env.DB.batch([
  env.DB.prepare('CREATE TABLE IF NOT EXISTS reportes_v2 (id TEXT PRIMARY KEY, fecha TEXT NOT NULL, lat REAL NOT NULL, lon REAL NOT NULL, agua TEXT NOT NULL, gps INTEGER NOT NULL, tomada INTEGER, lejos INTEGER, publicado INTEGER NOT NULL DEFAULT 0)'),
  env.DB.prepare('CREATE INDEX IF NOT EXISTS por_fecha ON reportes_v2 (fecha)'),
]).catch(e => { lista = null; throw e });
const abierto = env => (env.CLAVE ?? '').length >= 12;           // sin clave nadie podría revisar, así que no se reciben reportes

// Los publicados se recuerdan medio minuto, para no leer la base en cada visita
let memoria = {t: 0, x: null};
async function publicados(env) {
  if (Date.now() - memoria.t > 3e4) {
    const {results} = await env.DB.prepare('SELECT id, fecha, lat, lon, agua FROM reportes_v2 WHERE publicado = 1 AND fecha > ? ORDER BY fecha DESC LIMIT 1000').bind(new Date(Date.now() - DIAS * 864e5).toISOString()).all();
    memoria = {t: Date.now(), x: results};
  }
  return memoria.x;
}

// Cuenta pedidos por conexión durante un minuto, en la memoria de Cloudflare
const frena = async (env, pedido, para) => env.LIMITE ? !(await env.LIMITE.limit({key: `${para}:${pedido.headers.get('cf-connecting-ip') ?? ''}`})).success : false;

async function recibir(pedido, env) {
  if (!abierto(env)) return mal('Los reportes todavía no están habilitados.', 503);
  if (+pedido.headers.get('content-length') > PESO + 20e3) return mal('La foto es demasiado pesada.', 413);
  if (await frena(env, pedido, 'reporte')) return mal('Mandaste varios reportes seguidos. Esperá un minuto.', 429);
  let d; try { d = await pedido.formData() } catch { return mal('El reporte llegó incompleto.') }
  const lat = parseFloat(d.get('lat')), lon = parseFloat(d.get('lon')), agua = d.get('agua'), foto = d.get('foto');
  if (!(lat >= ZONA.S && lat <= ZONA.N && lon >= ZONA.O && lon <= ZONA.E)) return mal('El lugar queda fuera del mapa.');
  if (!AGUA.includes(agua)) return mal('Falta elegir hasta dónde llega el agua.');
  if (d.get('acepto') !== 'si') return mal('Falta confirmar que la foto no muestra datos personales.');
  if (!foto || typeof foto === 'string') return mal('Falta la foto.');
  if (foto.size > PESO) return mal('La foto es demasiado pesada.', 413);
  const limpia = limpiar(new Uint8Array(await foto.arrayBuffer()));
  if (!limpia) return mal('No se pudo leer la foto. Probá con otra.');
  await preparar(env);
  if ((await env.DB.prepare('SELECT count(*) AS n FROM reportes_v2 WHERE publicado = 0').first()).n >= ESPERA) return mal('Hay muchos reportes esperando revisión. Probá más tarde.', 503);
  // Para el análisis: minutos entre la foto y el envío, y metros entre la foto y el lugar. Los calcula el teléfono, así que orientan pero no prueban
  const entero = (k, tope) => { const x = Math.round(parseFloat(d.get(k))); return Number.isFinite(x) ? Math.max(-tope, Math.min(tope, x)) : null };
  const id = crypto.randomUUID(), redondo = x => Math.round(x * 2000) / 2000;                      // unos 50 m: no señala una casa
  await env.FOTOS.put(id, limpia, {expirationTtl: GUARDA * 86400});
  await env.DB.prepare('INSERT INTO reportes_v2 (id, fecha, lat, lon, agua, gps, tomada, lejos) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').bind(id, new Date().toISOString(), redondo(lat), redondo(lon), agua, d.get('gps') === 'si' ? 1 : 0, entero('tomada', 1e7), entero('lejos', 1e7)).run();
  return json({ok: true}, 201);
}

async function verFoto(env, id, todas) {
  if (!ID.test(id)) return mal('No existe.', 404);
  await preparar(env);
  const r = await env.DB.prepare('SELECT publicado FROM reportes_v2 WHERE id = ?').bind(id).first();
  const foto = r && (r.publicado || todas) && await env.FOTOS.get(id, 'arrayBuffer');
  if (!foto) return mal('No existe.', 404);
  return new Response(foto, {headers: {'content-type': 'image/jpeg', 'x-content-type-options': 'nosniff', 'cache-control': todas ? 'no-store' : 'public, max-age=3600'}});
}

async function clave(pedido, env) {                             // compara los resúmenes para no dar pistas con el tiempo de respuesta
  if (!abierto(env)) return false;
  const h = async t => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)));
  const [a, b] = await Promise.all([h(env.CLAVE), h((pedido.headers.get('authorization') ?? '').replace(/^Bearer /, ''))]);
  return a.reduce((s, x, i) => s | x ^ b[i], 0) === 0;
}

async function revisar(pedido, env, partes) {
  if (!await clave(pedido, env)) return await frena(env, pedido, 'clave') ? mal('Demasiados intentos. Esperá un minuto.', 429) : mal('La clave no es correcta.', 401);
  await preparar(env);
  const [que, id] = partes;
  if (pedido.method === 'GET' && que === 'foto') return verFoto(env, id, true);
  if (pedido.method === 'GET' && que === 'reportes') return json({reportes: (await env.DB.prepare('SELECT * FROM reportes_v2 WHERE fecha > ? ORDER BY publicado, fecha DESC LIMIT 400').bind(new Date(Date.now() - GUARDA * 864e5).toISOString()).all()).results});
  if (que !== 'reportes' || !ID.test(id ?? '')) return mal('No existe.', 404);
  memoria.t = 0;
  if (pedido.method === 'PUT') { await env.DB.prepare('UPDATE reportes_v2 SET publicado = 1 WHERE id = ?').bind(id).run(); return json({ok: true}) }
  if (pedido.method === 'DELETE') { await env.DB.prepare('DELETE FROM reportes_v2 WHERE id = ?').bind(id).run(); await env.FOTOS.delete(id); return json({ok: true}) }
  return mal('No existe.', 404);
}

async function atender(pedido, env) {
  const url = new URL(pedido.url), [a, ...resto] = url.pathname.split('/').filter(Boolean);
  if (a === 'revisar' && !resto.length) return new Response(REVISAR.replace('__MAPA__', env.MAPA), {headers: {'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex', 'referrer-policy': 'no-referrer', 'x-frame-options': 'DENY',
    'content-security-policy': `default-src 'none'; img-src blob:; connect-src 'self' ${new URL(env.MAPA).origin}; style-src 'unsafe-inline'; script-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'`}});
  if (a === 'revision') return revisar(pedido, env, resto);
  const origen = pedido.headers.get('origin'), permitido = (env.ORIGENES ?? '').split(/[\s,]+/).includes(origen);
  const cors = permitido ? {'access-control-allow-origin': origen, vary: 'Origin'} : {vary: 'Origin'};
  const con = r => { for (const k in cors) r.headers.set(k, cors[k]); return r };
  if (a === 'reportes' && !resto.length) {
    if (pedido.method === 'POST') return permitido ? con(await recibir(pedido, env)) : mal('Los reportes se mandan desde el mapa.', 403);
    if (pedido.method === 'GET') { await preparar(env); return con(json({abierto: abierto(env), reportes: await publicados(env)}, 200, {'cache-control': 'public, max-age=120'})) }
  }
  if (a === 'foto' && pedido.method === 'GET') return con(await verFoto(env, resto[0] ?? '', false));
  return mal('No existe.', 404);
}

export default {fetch: (pedido, env) => atender(pedido, env).catch(e => { console.error(e); return mal('El servicio falló. Probá de nuevo.', 500) })};
