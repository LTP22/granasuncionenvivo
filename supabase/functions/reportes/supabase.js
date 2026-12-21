// Dónde guarda el servicio en Supabase, por su API: la tabla reportes, con los de todas las secciones, y dos lugares para archivos,
// pendientes (privado) y publico, con una carpeta por sección.
// La llave secreta solo existe dentro de Supabase y nunca llega al navegador.
export function supabase(url, llave) {
  const cab = llave.startsWith('sb_') ? {apikey: llave} : {apikey: llave, authorization: `Bearer ${llave}`};   // las llaves nuevas no son JWT
  const pedir = async (ruta, {tolera = [], ...op} = {}) => {
    const r = await fetch(url + ruta, {...op, headers: {...cab, ...op.headers}});
    if (!r.ok && !tolera.includes(r.status)) throw new Error(`${op.method ?? 'GET'} ${ruta.split('?')[0]}: ${r.status} ${await r.text()}`);
    return r;
  };
  const tabla = (q = '', op) => pedir('/rest/v1/reportes' + q, op);
  const filas = async q => (await tabla(q)).json();
  const contar = async q => +((await tabla(q + '&select=id', {method: 'HEAD', headers: {prefer: 'count=exact'}})).headers.get('content-range') ?? '*/0').split('/')[1];
  const t = iso => `"${iso}"`, cambio = {'content-type': 'application/json', prefer: 'return=minimal'};
  return {
    base: {
      insertar: r => tabla('', {method: 'POST', headers: cambio, body: JSON.stringify(r)}),
      pendientes: () => contar('?publicado=is.false'),
      desde: iso => contar(`?fecha=gt.${iso}`),
      lista: iso => filas(`?select=*&fecha=gt.${iso}&order=publicado.asc,fecha.desc&limit=400`),
      publicados: (seccion, iso) => filas(`?select=id,fecha,lat,lon,datos&seccion=eq.${seccion}&publicado=is.true&fecha=gt.${iso}&order=fecha.desc&limit=1000`),
      uno: async id => (await filas(`?select=*&id=eq.${id}`))[0] ?? null,
      publicar: id => tabla(`?id=eq.${id}`, {method: 'PATCH', headers: cambio, body: JSON.stringify({publicado: true})}),
      borrar: async ids => { if (ids.length) await tabla(`?id=in.(${ids.join(',')})`, {method: 'DELETE', headers: {prefer: 'return=minimal'}}) },
      vencidos: (a, b) => filas(`?select=id,seccion,publicado&or=${encodeURIComponent(`(and(publicado.is.true,fecha.lt.${t(a)}),and(publicado.is.false,fecha.lt.${t(b)}))`)}&limit=500`),
    },
    fotos: {
      subir: (balde, ruta, bytes, {tipo, cache}) => pedir(`/storage/v1/object/${balde}/${ruta}`, {method: 'POST', headers: {'content-type': tipo, 'cache-control': cache, 'x-upsert': 'true'}, body: bytes}),
      bajar: async (balde, ruta) => { const r = await pedir(`/storage/v1/object/${balde}/${ruta}`, {tolera: [400, 404]}); return r.ok ? new Uint8Array(await r.arrayBuffer()) : null },
      borrar: async (balde, rutas) => { if (rutas.length) await pedir(`/storage/v1/object/${balde}`, {method: 'DELETE', headers: {'content-type': 'application/json'}, body: JSON.stringify({prefixes: rutas})}) },
    },
  };
}
