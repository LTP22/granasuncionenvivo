// Reportes de vecinos: un formulario con el lugar, una foto y el dato propio de la sección, y la lista de los ya autorizados.
// Van al servicio de supabase/ (ver reportes/README.md) y aparecen recién cuando alguien los analiza y los autoriza.
// La página trae el formulario (#reportar), el botón #bRep y la lista (#genS); cada sección dice cuál es su dato y cómo se muestra.
import {$, esc, quieto, avisar} from './util.js';
import {SERVICIO} from './config.js';
import {map, globo, barrios, barrioEn, dentro, puntos, irA, atrapar, fichaDe, alAbrirGlobo, interruptor, sumarRotulo, conMano} from './mapa.js';
import {tarjeta, cerrarTarjeta, volverA, ir, apartado} from './sitio.js';

export let gente = [], reporta = false;                        // los reportes autorizados, y si el servicio recibe nuevos
export const recientes = () => gente.filter(r => Date.now() - new Date(r.fecha) < 48 * 36e5);
export const hace = f => { const m = Math.max(0, (Date.now() - new Date(f)) / 6e4); return m < 2 ? 'recién' : m < 60 ? `hace ${Math.round(m)} min` : m < 1440 ? `hace ${Math.round(m / 60)} h` : m < 2880 ? 'hace 1 día' : `hace ${Math.floor(m / 1440)} días` };
const lugarDe = r => { const b = barrios.find(x => x.id === r.b); return b ? `${b.n}, ${b.d}` : 'Lugar marcado en el mapa' };
let S = null, RECIBE = '', PUBLICO = '', verGente = () => {};
const valor = r => r[S.campo];
export let reportarEn = () => {};                              // abre el formulario con ese lugar marcado

// Un mismo lugar puede tener varios reportes: vale el último y los demás quedan atrás
function ordenar(lista) {
  const m = new Map();
  for (const r of lista) { if (!Object.hasOwn(S.opciones, valor(r))) continue; const k = `${r.lat},${r.lon}`, y = m.get(k); if (y) y.antes.push(r); else m.set(k, {...r, antes: [], b: barrioEn(r.lon, r.lat)?.id}) }
  gente = [...m.values()];
}
function fichaGente(r) {
  const u = `${esc(PUBLICO)}fotos/${esc(r.id)}.jpg`, n = r.antes.length;
  return `<h3>${S.titulos[valor(r)]}</h3><p class="nota">${esc(lugarDe(r))} · ${hace(r.fecha)}</p><a class="foto" href="${u}" target="_blank" rel="noopener"><img src="${u}" alt="Foto mandada por un vecino"></a>${S.nota?.(r) ?? ''}<p class="nota">Reporte de un vecino, revisado antes de publicarse.${n ? ` Hay ${n} más de este lugar.` : ''}</p><button type="button" class="dos" data-rep>Reportar cómo está ahora</button>`;
}
// La lista del apartado donde la sección muestra los reportes
export function pintarReportes() {
  $('genS').hidden = !reporta; if (!reporta) return;
  const q = recientes(); $('genD').textContent = q.length ? `${S.cuenta(q)} en las últimas 48 h. Cada uno se revisa antes de publicarse.` : 'Todavía no hay reportes en las últimas 48 h.';
  $('genL').innerHTML = gente.slice(0, 12).map((r, i) => `<li><button type="button" data-i="${i}"><b>${S.titulos[valor(r)]}</b><span>${hace(r.fecha)}</span><small>${esc(lugarDe(r))}</small></button></li>`).join('');
}
const genteGeo = () => puntos(gente, r => ({c: [r.lon, r.lat], t: S.icono(r), n: S.opciones[valor(r)], v: Date.now() - new Date(r.fecha) > 48 * 36e5}));
// Con el mapa armado. La lista es un archivo que se rehace al autorizar o borrar: las visitas no tocan el servicio. Antes del primero, el servicio dice si recibe
export async function traerReportes() {
  if (!SERVICIO) return;
  const r = await fetch(PUBLICO + 'reportes.json'), d = r.ok ? await r.json() : {...await (await fetch(RECIBE)).json(), reportes: []};
  ordenar(d.reportes.map(({datos, ...r}) => ({...datos, ...r})));   // lo propio de la sección queda junto al lugar y la fecha
  const gota = (nombre, [fondo, dibujo]) => {                  // con punta, para no confundirlos con los avisos oficiales
    const k = 3, c = document.createElement('canvas'); c.width = 30 * k; c.height = 34 * k; const g = c.getContext('2d'); g.scale(k, k);
    g.beginPath(); g.arc(15, 14, 11, Math.PI * .8, Math.PI * .2); g.lineTo(15, 31.5); g.closePath(); g.fillStyle = fondo; g.fill(); g.lineWidth = 2; g.strokeStyle = '#fff'; g.lineJoin = 'round'; g.stroke();
    g.lineCap = 'round'; g.lineWidth = 2.2; g.beginPath(); dibujo(g); g.stroke(); map.addImage(nombre, g.getImageData(0, 0, c.width, c.height), {pixelRatio: k});
  };
  for (const [nombre, x] of Object.entries(S.iconos)) gota(nombre, x);
  map.addSource('gente', {type: 'geojson', data: genteGeo()});
  map.addLayer({id: 'gente', type: 'symbol', source: 'gente', layout: {'icon-image': ['get', 't'], 'icon-size': ['interpolate', ['linear'], ['zoom'], 10, .62, 13, 1], 'icon-anchor': 'bottom', 'icon-allow-overlap': true, 'symbol-sort-key': ['-', 0, ['get', 'i']], 'text-field': ['step', ['zoom'], '', 13, ['get', 'n']], 'text-font': ['Barlow Semibold', 'Barlow'], 'text-size': 13.5, 'text-anchor': 'left', 'text-offset': [1.15, -1.4], 'text-optional': true}, paint: {'icon-opacity': ['case', ['get', 'v'], .6, 1], 'text-halo-width': 1.8}});
  conMano('gente'); sumarRotulo('gente');
  reporta = !!d.abierto; document.body.classList.toggle('reporta', reporta);
  for (const x of ['bRep', 'repInv']) $(x).hidden = !reporta; $('lGen').hidden = !reporta && !gente.length;
  verGente(); pintarReportes();
}

// s: {seccion, campo, opciones: {valor: rótulo corto}, titulos: {valor: título}, falta: aviso si no se elige, iconos: {nombre: [color, dibujo(g)]},
//     icono(r): nombre del ícono, cuenta(lista): resumen en palabras, nota(r): lo que se agrega al globo, como qué dice el mapa de ese lugar}
// seccion y campo son los de supabase/functions/reportes/secciones.js
export function iniciarReportes(s) {
  S = s; if (!SERVICIO) return;
  RECIBE = `${SERVICIO}/functions/v1/reportes/${S.seccion}`; PUBLICO = `${SERVICIO}/storage/v1/object/public/publico/${S.seccion}/`;   // el servicio y lo ya autorizado
  fichaDe('gente', i => fichaGente(gente[i])); verGente = interruptor('cGen', 'gente');
  alAbrirGlobo((el, c) => { const r = el.querySelector('[data-rep]'); if (r) r.onclick = () => reportarEn(c) });
  $('genL').onclick = e => { const b = e.target.closest('[data-i]'); if (b) { const r = gente[b.dataset.i]; irA([r.lon, r.lat], () => fichaGente(r)) } };
  $('repA').innerHTML = Object.entries(S.opciones).map(([k, t]) => `<label><input type="radio" name="${S.campo}" value="${k}"><span>${t}</span></label>`).join('');
  let imagen = null, tapas = [], datosFoto = {}, donde = null, conGps = false, pin = null;
  const lienzo = $('repFoto'), error = (t, campo) => { $('repE').hidden = !t; $('repE').textContent = t; if (t) (campo ?? $('repE')).scrollIntoView({block: 'center', behavior: quieto ? 'auto' : 'smooth'}) };
  const redonda = x => Math.round(x * 2000) / 2000;            // unos 50 m: el lugar exacto no sale del teléfono
  const abrirReporte = de => {
    if (de) volverA(de); if (apartado) ir('mapa'); tarjeta('reportar');
    if (!donde) navigator.permissions?.query({name: 'geolocation'}).then(p => { if (p.state === 'granted' && !donde && !$('reportar').hidden) ubicarme() }).catch(() => {});   // si ya dio permiso, se busca sola
  };
  for (const x of ['bRep', 'bRep2', 'bRep3']) $(x).onclick = e => abrirReporte(e.currentTarget);

  // Fecha y lugar que anotó la cámara. Se usan acá mismo para comprobar el reporte: solo se manda hace cuánto y a qué distancia se sacó
  function leerCamara(b) {
    const v = new DataView(b), r = {}; let i = 2;
    try {
      if (v.getUint16(0) !== 0xFFD8) return r;
      while (v.getUint16(i) !== 0xFFE1 || v.getUint32(i + 4) !== 0x45786966) { if (v.getUint8(i) !== 0xFF || v.getUint16(i) === 0xFFDA) return r; i += 2 + v.getUint16(i + 2) }
      const t = i + 10, le = v.getUint16(t) === 0x4949, u16 = p => v.getUint16(p, le), u32 = p => v.getUint32(p, le);
      const tabla = p => { const m = new Map(), n = u16(t + p); for (let k = 0; k < n; k++) { const e = t + p + 2 + k * 12; m.set(u16(e), e + 8) } return m };
      const raizT = tabla(u32(t + 4)), ex = raizT.has(0x8769) && tabla(u32(raizT.get(0x8769))), gp = raizT.has(0x8825) && tabla(u32(raizT.get(0x8825)));
      if (ex && ex.has(0x9003)) { const p = t + u32(ex.get(0x9003)), s = String.fromCharCode(...new Uint8Array(b, p, 19)).match(/^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d):(\d\d)$/); if (s) r.fecha = +new Date(s[1], s[2] - 1, s[3], s[4], s[5], s[6]) }
      const grados = k => { const p = t + u32(gp.get(k)), q = j => u32(p + j * 8) / (u32(p + j * 8 + 4) || 1); return q(0) + q(1) / 60 + q(2) / 3600 };
      if (gp && gp.has(2) && gp.has(4)) { const la = grados(2) * (v.getUint8(gp.get(1)) === 83 ? -1 : 1), lo = grados(4) * (v.getUint8(gp.get(3)) === 87 ? -1 : 1); if (la || lo) r.lugar = [lo, la] }
    } catch {}
    return r;
  }
  // La foto se achica y se vuelve a dibujar: así queda sin el lugar, la hora ni el equipo que anota la cámara
  function dibujarFoto() {
    const g = lienzo.getContext('2d'), {width: w, height: h} = lienzo, r = Math.max(w, h) * .07; g.drawImage(imagen, 0, 0, w, h);
    for (const [x, y] of tapas) {                               // 4 × 4 cuadros de color: lo de abajo no se puede recuperar
      const m = document.createElement('canvas'), k = m.getContext('2d'); m.width = m.height = 4; k.fillStyle = '#888'; k.fillRect(0, 0, 4, 4); k.drawImage(lienzo, x - r, y - r, 2 * r, 2 * r, 0, 0, 4, 4);
      g.save(); g.beginPath(); g.arc(x, y, r, 0, 7); g.clip(); g.imageSmoothingEnabled = false; g.drawImage(m, x - r, y - r, 2 * r, 2 * r); g.restore();
    }
    $('repDes').disabled = !tapas.length;
  }
  const quitarFoto = () => { imagen = null; tapas = []; datosFoto = {}; $('repV').hidden = true; $('repSub').hidden = false; $('repS').checked = false };
  $('repF').onchange = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try {
      const b = await createImageBitmap(f, {imageOrientation: 'from-image'}), k = Math.min(1, 1280 / Math.max(b.width, b.height));
      if (Math.min(b.width, b.height) < 200) return error('Esa foto es muy chica. Probá con otra.');
      datosFoto = leerCamara(await f.slice(0, 262144).arrayBuffer()); imagen = b; tapas = []; $('repS').checked = false; lienzo.width = Math.round(b.width * k); lienzo.height = Math.round(b.height * k); dibujarFoto();
      $('repV').hidden = false; $('repSub').hidden = true; error('');
    } catch { error('No se pudo abrir esa foto. Probá con otra, o sacala de nuevo.') }
  };
  lienzo.onclick = e => { const r = lienzo.getBoundingClientRect(); tapas.push([(e.clientX - r.left) / r.width * lienzo.width, (e.clientY - r.top) / r.height * lienzo.height]); dibujarFoto() };
  $('repDes').onclick = () => { tapas.pop(); dibujarFoto() };

  const dice = t => { $('repLu').hidden = !t; $('repLu').textContent = t };
  const fijar = (c, como) => {
    donde = c; conGps = como === 'gps'; const b = barrioEn(...c); error('');
    $('repAca').setAttribute('aria-pressed', como === 'gps'); $('repMar').setAttribute('aria-pressed', como !== 'gps');
    if (!pin) { const d = document.createElement('div'); d.className = 'pin'; pin = new maplibregl.Marker({element: d, anchor: 'bottom', draggable: true}); pin.on('dragend', () => { const {lng, lat} = pin.getLngLat(); if (dentro([lng, lat])) fijar([lng, lat]); else pin.setLngLat(donde) }) }
    pin.setLngLat(c).addTo(map); dice(b ? `${b.n}, ${b.d}` : 'Lugar marcado en el mapa');
  };
  let marcando = false;
  const dejarDeMarcar = () => { marcando = false; atrapar(null); $('marcar').hidden = true; document.body.classList.remove('marcando') };
  const marcar = c => { if (!dentro(c)) return avisar('Ese lugar queda fuera del mapa.'); dejarDeMarcar(); fijar(c); abrirReporte() };
  reportarEn = c => { globo.remove(); fijar(c); abrirReporte() };
  $('repMar').onclick = () => { tarjeta(); marcando = true; atrapar(marcar); $('marcar').hidden = false; document.body.classList.add('marcando') };
  $('marcarX').onclick = () => { dejarDeMarcar(); abrirReporte() };
  addEventListener('keydown', e => { if (e.key === 'Escape' && marcando) { dejarDeMarcar(); abrirReporte() } });
  function ubicarme() {
    if (!navigator.geolocation) return error('Este navegador no da la ubicación. Marcá tu zona en el mapa.', $('repMar'));
    dice('Buscando tu ubicación…'); $('repAca').disabled = true;
    const mal = t => { dice(donde ? 'Queda el lugar que habías marcado.' : ''); error(t, $('repMar')) };
    navigator.geolocation.getCurrentPosition(p => {
      $('repAca').disabled = false; const c = [p.coords.longitude, p.coords.latitude]; if (!dentro(c)) return mal('Estás fuera de la zona que cubre este mapa.');
      fijar(c, 'gps'); map.jumpTo({center: c, zoom: Math.max(15, map.getZoom())});
      if (p.coords.accuracy > 300) dice(`${$('repLu').textContent}. La ubicación llegó con poca precisión: si no es tu zona, marcala en el mapa.`);
    }, e => { $('repAca').disabled = false; mal(e.code === 1 ? 'No hay permiso para ver tu ubicación. Marcá tu zona en el mapa.' : 'No se pudo encontrar tu ubicación. Marcá tu zona en el mapa.') }, {enableHighAccuracy: true, timeout: 12000, maximumAge: 60000});
  }
  $('repAca').onclick = ubicarme;

  $('repC').onsubmit = async e => {
    e.preventDefault(); error('');
    const elegido = document.querySelector(`[name=${S.campo}]:checked`)?.value;
    if (!donde) return error('Falta tu ubicación. También podés marcar tu zona en el mapa.', $('repAca'));
    if (!elegido) return error(S.falta, $('repA'));
    if (!imagen) return error('Falta la foto: sin ella no se puede comprobar el reporte.', $('repSub'));
    if (!$('repS').checked) return error('Falta confirmar que la foto es de ahora y no muestra datos personales.', $('repS'));
    const b = $('repOk'); b.disabled = true; b.textContent = 'Enviando…';
    try {
      const d = new FormData(), lat = redonda(donde[1]), lon = redonda(donde[0]); d.append('lat', lat); d.append('lon', lon); d.append(S.campo, elegido);
      let foto; for (const q of [.82, .7, .55, .4]) { foto = await new Promise(r => lienzo.toBlob(r, 'image/jpeg', q)); if (foto.size < 650e3) break }
      d.append('acepto', 'si'); d.append('foto', foto, 'foto.jpg'); d.append('gps', conGps ? 'si' : 'no');
      if (datosFoto.fecha) d.append('tomada', Math.round((Date.now() - datosFoto.fecha) / 6e4));
      if (datosFoto.lugar) d.append('lejos', Math.round(Math.hypot((datosFoto.lugar[0] - lon) * 100600, (datosFoto.lugar[1] - lat) * 110800)));
      const r = await fetch(RECIBE, {method: 'POST', body: d, signal: AbortSignal.timeout(60000)}), x = await r.json().catch(() => ({}));
      if (!r.ok) return error(x.error ?? 'No se pudo enviar. Probá de nuevo.');
      quitarFoto(); donde = null; pin.remove(); $('repC').reset(); dice(''); for (const y of ['repAca', 'repMar']) $(y).setAttribute('aria-pressed', false); $('repC').scrollTop = 0;
      cerrarTarjeta(); avisar('Gracias. Lo comprobamos antes de sumarlo al mapa, para no mostrar información falsa.', 8000);
    } catch { error('No se pudo enviar. Revisá la conexión y probá de nuevo: no se borró nada.') }
    finally { b.disabled = false; b.textContent = 'Enviar para revisar' }
  };
}
