// Recibe los reportes de vecinos, los guarda sin publicar y publica solo los que alguien analizó y autorizó.
// El mismo código corre en Supabase (index.ts) y en la prueba local (reportes/prueba.mjs): cada uno le dice dónde guardar.
// No guarda nombre, teléfono, dirección IP ni los datos ocultos de la foto.
const ZONA = {O: -57.78, E: -57.42, S: -25.50, N: -25.06};      // el mismo recuadro del mapa
const AGUA = ['seco', 'piso', 'tobillo', 'rodilla', 'cintura', 'mas'];
const DIAS = 7;                                                 // días que un reporte se ve en el mapa
const BORRA = 8, OLVIDA = 3;                                    // días hasta borrar un reporte publicado y uno que nadie revisó
const PESO = 700e3;                                             // tamaño máximo de una foto
const ESPERA = 1000, TANDA = 150;                               // reportes que pueden esperar revisión, y que se reciben cada 10 minutos entre todos
const ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const hace = dias => new Date(Date.now() - dias * 864e5).toISOString();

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

// Pedidos de cada conexión en el último minuto. Solo en la memoria del servicio, que se borra sola: no se guarda en ningún lado
const golpes = new Map();
function frena(pedido, para, tope) {
  const ip = (pedido.headers.get('x-forwarded-for') ?? '').split(',')[0].trim();
  if (!ip) return false;
  const t = Date.now(), k = para + ip, g = (golpes.get(k) ?? []).filter(x => t - x < 6e4);
  g.push(t); golpes.set(k, g); if (golpes.size > 20000) golpes.clear();
  return g.length > tope;
}

// base: la tabla de reportes. fotos: pendientes (privado) y publico, donde también va la lista que lee el mapa
export function crear({clave = '', origenes = [], base, fotos}) {
  const abierto = clave.length >= 12;                           // sin clave nadie podría revisar, así que no se reciben reportes
  const foto = id => `${id}.jpg`, publica = id => `fotos/${id}.jpg`;

  // La lista que lee el mapa es un archivo: así las visitas no tocan la base ni el servicio
  async function publicarLista() {
    const x = {abierto, actualizado: new Date().toISOString(), reportes: await base.publicados(hace(DIAS))};
    await fotos.subir('publico', 'reportes.json', new TextEncoder().encode(JSON.stringify(x)), {tipo: 'application/json', cache: 'max-age=60'});
  }
  // Borra los reportes viejos y sus fotos. Devuelve si sacó alguno del mapa
  async function vaciar() {
    const v = await base.vencidos(hace(BORRA), hace(OLVIDA));
    if (!v.length) return false;
    await fotos.borrar('publico', v.filter(r => r.publicado).map(r => publica(r.id)));
    await fotos.borrar('pendientes', v.filter(r => !r.publicado).map(r => foto(r.id)));
    await base.borrar(v.map(r => r.id));
    return v.some(r => r.publicado);
  }

  async function recibir(pedido, json, mal) {
    if (!abierto) return mal('Los reportes todavía no están habilitados.', 503);
    if (+pedido.headers.get('content-length') > PESO + 20e3) return mal('La foto es demasiado pesada.', 413);
    if (frena(pedido, 'reporte', 6)) return mal('Mandaste varios reportes seguidos. Esperá un minuto.', 429);
    let d; try { d = await pedido.formData() } catch { return mal('El reporte llegó incompleto.') }
    const lat = parseFloat(d.get('lat')), lon = parseFloat(d.get('lon')), agua = d.get('agua'), f = d.get('foto');
    if (!(lat >= ZONA.S && lat <= ZONA.N && lon >= ZONA.O && lon <= ZONA.E)) return mal('El lugar queda fuera del mapa.');
    if (!AGUA.includes(agua)) return mal('Falta elegir hasta dónde llega el agua.');
    if (d.get('acepto') !== 'si') return mal('Falta confirmar que la foto no muestra datos personales.');
    if (!f || typeof f === 'string') return mal('Falta la foto.');
    if (f.size > PESO) return mal('La foto es demasiado pesada.', 413);
    const limpia = limpiar(new Uint8Array(await f.arrayBuffer()));
    if (!limpia) return mal('No se pudo leer la foto. Probá con otra.');
    if (await base.pendientes() >= ESPERA) return mal('Hay muchos reportes esperando revisión. Probá más tarde.', 503);
    if (await base.desde(new Date(Date.now() - 6e5).toISOString()) >= TANDA) return mal('Están llegando muchos reportes. Probá en unos minutos.', 429);
    // Para el análisis: minutos entre la foto y el envío, y metros entre la foto y el lugar. Los calcula el teléfono, así que orientan pero no prueban
    const entero = (k, tope) => { const x = Math.round(parseFloat(d.get(k))); return Number.isFinite(x) ? Math.max(-tope, Math.min(tope, x)) : null };
    const id = crypto.randomUUID(), redondo = x => Math.round(x * 2000) / 2000;   // unos 50 m: no señala una casa
    await fotos.subir('pendientes', foto(id), limpia, {tipo: 'image/jpeg', cache: 'no-store'});
    try { await base.insertar({id, fecha: new Date().toISOString(), lat: redondo(lat), lon: redondo(lon), agua, gps: d.get('gps') === 'si', tomada: entero('tomada', 1e7), lejos: entero('lejos', 1e7)}) }
    catch (e) { await fotos.borrar('pendientes', [foto(id)]).catch(() => {}); throw e }   // que no quede una foto sin reporte
    if (Math.random() < .04 && await vaciar()) await publicarLista();   // por si nadie revisa en varios días
    return json({ok: true}, 201);
  }

  async function claveBien(pedido) {                            // compara los resúmenes para no dar pistas con el tiempo de respuesta
    if (!abierto) return false;
    const h = async t => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)));
    const [a, b] = await Promise.all([h(clave), h(pedido.headers.get('x-clave') ?? '')]);
    return a.reduce((s, x, i) => s | x ^ b[i], 0) === 0;
  }

  async function revisar(pedido, [a, b], json, mal, cors) {
    if (!await claveBien(pedido)) return frena(pedido, 'clave', 10) ? mal('Demasiados intentos. Esperá un minuto.', 429) : mal(abierto ? 'La clave no es correcta.' : 'Falta cargar la clave en Supabase.', 401);
    if (pedido.method === 'GET' && !a) { await vaciar(); await publicarLista(); return json({reportes: await base.lista(hace(BORRA))}) }
    if (pedido.method === 'GET' && a === 'foto' && ID.test(b ?? '')) {
      const r = await base.uno(b), x = r && await fotos.bajar(r.publicado ? 'publico' : 'pendientes', r.publicado ? publica(b) : foto(b));
      return x ? new Response(x, {headers: {...cors, 'content-type': 'image/jpeg', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff'}}) : mal('La foto ya no está.', 404);
    }
    if (!ID.test(a ?? '') || b) return mal('No existe.', 404);
    const r = await base.uno(a);
    if (!r) return mal('Ese reporte ya no existe.', 404);
    if (pedido.method === 'PUT') {
      if (!r.publicado) {
        const x = await fotos.bajar('pendientes', foto(a));
        if (!x) return mal('La foto ya no está. Rechazá el reporte.', 404);
        await fotos.subir('publico', publica(a), x, {tipo: 'image/jpeg', cache: 'max-age=86400'});
        await base.publicar(a); await fotos.borrar('pendientes', [foto(a)]);
      }
      await publicarLista(); return json({ok: true});
    }
    if (pedido.method === 'DELETE') {
      await base.borrar([a]); await fotos.borrar(r.publicado ? 'publico' : 'pendientes', [r.publicado ? publica(a) : foto(a)]);
      if (r.publicado) await publicarLista();
      return json({ok: true});
    }
    return mal('No existe.', 404);
  }

  return async function atender(pedido) {
    const partes = new URL(pedido.url).pathname.split('/').filter(Boolean);
    if (partes[0] === 'functions') partes.splice(0, 2);         // la ruta completa llega en la prueba local
    if (partes[0] === 'reportes') partes.shift();
    const origen = pedido.headers.get('origin'), permitido = origenes.includes(origen);
    const cors = permitido ? {'access-control-allow-origin': origen, vary: 'Origin'} : {vary: 'Origin'};
    const json = (x, estado = 200) => new Response(JSON.stringify(x), {status: estado, headers: {...cors, 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store'}});
    const mal = (error, estado = 400) => json({error}, estado);
    try {
      if (pedido.method === 'OPTIONS') return new Response(null, {status: 204, headers: permitido ? {...cors, 'access-control-allow-methods': 'GET, POST, PUT, DELETE', 'access-control-allow-headers': 'content-type, x-clave', 'access-control-max-age': '86400'} : cors});
      if (partes[0] === 'revision') return await revisar(pedido, partes.slice(1), json, mal, cors);
      if (!partes.length && pedido.method === 'POST') return permitido ? await recibir(pedido, json, mal) : mal('Los reportes se mandan desde el mapa.', 403);
      if (!partes.length && pedido.method === 'GET') return json({abierto});
      return mal('No existe.', 404);
    } catch (e) { console.error(e); return mal('El servicio falló. Probá de nuevo.', 500) }
  };
}
