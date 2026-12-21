// El mapa base, igual en todas las secciones: fondo propio de OpenStreetMap, barrios, globos, mi ubicación y fotos de fondo.
// Cada sección le suma sus capas, sus fotos y qué se cuenta al tocar un punto. Las páginas con mapa llevan el panel (#panel)
// a la izquierda y los controles a la derecha; en el teléfono, el buscador arriba y el panel en una hoja abajo.
import {$, quieto, chico, esc, avisar} from './util.js';
import {traer, json, desde, alPerderCdn} from './archivos.js';
import {oscuro, alCambiarTema, tocoAfuera, ir, alMostrarApartado} from './sitio.js';
import {hoja, plegar, hojaArriba} from './hoja.js';

export const MARCO = {O: -57.78, E: -57.42, N: -25.06, S: -25.50};   // Gran Asunción: lo que cubren el fondo y los barrios
const {O, E, N, S} = MARCO;
export const dentro = c => c[0] >= O && c[0] <= E && c[1] >= S && c[1] <= N;

// ---------- Colores del fondo ----------
const PAL = {
  claro: {tierra: '#f2f1ed', verde: '#d9e5cf', humedo: '#dfe9dc', urbano: '#eae7e1', edif: '#d6d0c6', edif3: '#e6e1d8', via: '#ffffff', borde: '#cfcac0', rio: '#2a5f80', texto: '#22323c', suave: '#5d6c75', halo: '#ffffff', limite: '#8d8a94'},
  oscuro: {tierra: '#171d21', verde: '#1a2822', humedo: '#1a2725', urbano: '#1c2327', edif: '#2d373d', edif3: '#3a464d', via: '#3d4a52', borde: '#11171a', rio: '#133f59', texto: '#dde7eb', suave: '#93a4ad', halo: '#12181c', limite: '#6b7780'}
};
export let P = PAL[oscuro() ? 'oscuro' : 'claro'];

// ---------- Teselas del mapa base: paquetes JSON propios, en datos/teselas ----------
const paquetes = {};
const paquete = n => paquetes[n] ??= traer(`datos/teselas/${n}.json`).then(r => r.ok ? r.json() : []).then(a => new Map(a)).catch(() => { delete paquetes[n]; return new Map() });
maplibregl.addProtocol('osm', async ({url}) => {
  const [z, x, y] = url.slice(6).split('/').map(Number);
  const p = await paquete(z < 13 ? 'base' : z === 13 ? 'z13' : `z14-${Math.floor(x / 3)}-${Math.floor(y / 3)}`);
  const b = p.get(`${z}/${x}/${y}`);
  if (!b) return {data: new ArrayBuffer(0)};
  const bytes = Uint8Array.from(atob(b), c => c.charCodeAt(0));
  return {data: await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()};
});

// ---------- Estilo ----------
let FONDOS = {};                                               // fotos de fondo de la sección: {nombre: {carpeta, z, dice, credito}}
const ancho = (a, b, c) => ['interpolate', ['exponential', 1.6], ['zoom'], 10, a, 14, b, 18, c];
const clase = (...c) => ['in', ['get', 'class'], ['literal', c]];
const CHICAS = ['minor', 'service', 'track'], MEDIAS = ['tertiary', 'secondary'], GRANDES = ['primary', 'trunk', 'motorway'];
const sinTunel = ['!=', ['get', 'brunnel'], 'tunnel'];
const via = (id, c, w, min) => ({id, type: 'line', source: 'osm', 'source-layer': 'transportation', minzoom: min, filter: ['all', clase(...c), sinTunel], layout: {'line-cap': 'round', 'line-join': 'round'}, paint: {'line-color': P.via, 'line-width': w}});
const borde = (id, c, w, min) => ({...via(id, c, w, min), paint: {'line-color': P.borde, 'line-width': w}});
const rotulo = (id, capa, filtro, min, tam, fuente, extra = {}) => ({id, type: 'symbol', source: 'osm', 'source-layer': capa, minzoom: min, filter: filtro,
  layout: {'text-field': ['get', 'name'], 'text-font': [fuente, 'Barlow'], 'text-size': tam, 'text-max-width': 8, 'text-padding': 6, ...extra}, paint: {'text-color': P.texto, 'text-halo-color': P.halo, 'text-halo-width': 1.6}});
const capas = () => [
  {id: 'tierra', type: 'background', paint: {'background-color': P.tierra}},
  {id: 'urbano', type: 'fill', source: 'osm', 'source-layer': 'landuse', filter: clase('residential', 'suburb', 'commercial', 'industrial'), paint: {'fill-color': P.urbano}},
  {id: 'verde', type: 'fill', source: 'osm', 'source-layer': 'landcover', filter: clase('wood', 'grass', 'farmland'), paint: {'fill-color': P.verde, 'fill-opacity': .8}},
  {id: 'humedo', type: 'fill', source: 'osm', 'source-layer': 'landcover', filter: clase('wetland'), paint: {'fill-color': P.humedo}},
  {id: 'rio', type: 'fill', source: 'osm', 'source-layer': 'water', filter: ['!=', ['get', 'class'], 'swimming_pool'], paint: {'fill-color': P.rio}},
  {id: 'arroyo', type: 'line', source: 'osm', 'source-layer': 'waterway', minzoom: 11, paint: {'line-color': P.rio, 'line-width': ancho(.4, 1.3, 5)}},
  {id: 'edif', type: 'fill', source: 'osm', 'source-layer': 'building', minzoom: 14, paint: {'fill-color': P.edif, 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 14, .5, 15, 1]}},
  ...Object.keys(FONDOS).map(f => ({id: f, type: 'raster', source: f, layout: {visibility: 'none'}, paint: {'raster-fade-duration': quieto ? 0 : 200}})),
  borde('bMed', MEDIAS, ancho(.8, 4.4, 22), 12), borde('bGra', GRANDES, ancho(1.6, 6.4, 28), 10),
  via('vChi', CHICAS, ancho(.1, 1.4, 11), 12.5), via('vMed', MEDIAS, ancho(.5, 3, 19), 10.5), via('vGra', GRANDES, ancho(1, 4.6, 24), 9),
  {id: 'limite', type: 'line', source: 'osm', 'source-layer': 'boundary', filter: ['<=', ['get', 'admin_level'], 2], paint: {'line-color': P.limite, 'line-width': 1.2, 'line-dasharray': [5, 3]}},
  {id: 'barrioSel', type: 'line', source: 'barrios', filter: ['==', ['id'], -1], paint: {'line-color': P.texto, 'line-width': 2.4}},
  {id: 'edif3', type: 'fill-extrusion', source: 'osm', 'source-layer': 'building', minzoom: 14, layout: {visibility: 'none'}, paint: {'fill-extrusion-color': P.edif3, 'fill-extrusion-height': ['max', 3.5, ['coalesce', ['get', 'render_height'], 4]], 'fill-extrusion-opacity': .94}},
  rotulo('tCalle', 'transportation_name', ['!', clase(...GRANDES)], 14.6, 12.5, 'Barlow Medium', {'symbol-placement': 'line', 'text-max-angle': 30}),
  rotulo('tAvda', 'transportation_name', clase(...GRANDES, 'secondary'), 12.6, 13, 'Barlow Medium', {'symbol-placement': 'line', 'text-max-angle': 30}),
  {...rotulo('tRio', 'waterway', ['in', ['get', 'class'], ['literal', ['river']]], 9.5, ['interpolate', ['linear'], ['zoom'], 10, 13, 14, 19], 'Barlow Medium', {'symbol-placement': 'line', 'symbol-spacing': 420, 'text-letter-spacing': .12}), paint: {'text-color': '#eaf6fb', 'text-halo-color': 'rgba(10,50,74,.55)', 'text-halo-width': 1.2}},
  rotulo('tBarrio', 'place', clase('suburb', 'quarter', 'neighbourhood'), 12.4, ['interpolate', ['linear'], ['zoom'], 12, 12.5, 15, 15], 'Barlow Medium'),
  rotulo('tCiudad', 'place', clase('city', 'town', 'village'), 8, ['interpolate', ['linear'], ['zoom'], 9, ['match', ['get', 'class'], 'city', 16, 12.5], 13, ['match', ['get', 'class'], 'city', 25, 17]], 'Barlow Semibold')
];
const fotoEn = f => desde(FONDOS[f].carpeta + '/{z}/{x}/{y}.webp');

// ---------- El mapa ----------
export let map = null;
let estilo = null;
export const estiloListo = () => estilo;                       // no espera a las teselas
// Las tipografías de los rótulos, hasta 3 segundos: si no llegan, MapLibre usa las suyas
export const fuentes = Promise.race([new Promise(r => setTimeout(r, 3000)), Promise.all([document.fonts.load('500 16px Barlow'), document.fonts.load('600 16px Barlow'), document.fonts.load('700 27px "Barlow Semi Condensed"')]).catch(() => {})]);
// fondos: fotos que se pueden elegir en el menú de capas, además del mapa
export function crearMapa({fondos = {}} = {}) {
  FONDOS = fondos;
  map = new maplibregl.Map({
    container: 'mapa', center: chico.matches ? [-57.624, -25.284] : [-57.645, -25.288], zoom: chico.matches ? 11.3 : 12, minZoom: 9.6, maxZoom: 18, maxBounds: [[O - .16, S - .12], [E + .16, N + .12]], maxPitch: 70, attributionControl: false, fadeDuration: quieto ? 0 : 200,
    style: {version: 8, sources: {
      osm: {type: 'vector', tiles: ['osm://{z}/{x}/{y}'], minzoom: 8, maxzoom: 14, bounds: [O - .02, S - .02, E + .02, N + .02], attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> · OpenMapTiles · Copernicus'},
      barrios: {type: 'geojson', data: {type: 'FeatureCollection', features: []}},
      ...Object.fromEntries(Object.entries(FONDOS).map(([f, {z, credito}]) => [f, {type: 'raster', tiles: [fotoEn(f)], tileSize: devicePixelRatio >= 1.5 ? 256 : 512, minzoom: 9, maxzoom: z, bounds: [O, S, E, N], attribution: credito}]))
    }, layers: capas().filter(c => c.type !== 'symbol')}       // los rótulos esperan a su tipografía: los pone armarBase
  });
  estilo = new Promise(r => map.isStyleLoaded() ? r() : map.once('style.load', r));
  map.addControl(new maplibregl.AttributionControl({compact: true}), 'bottom-right');
  alPerderCdn(() => { for (const f in FONDOS) map.getSource(f)?.setTiles([fotoEn(f)]) });
  map.addControl(new maplibregl.NavigationControl({visualizePitch: true}), 'bottom-right');
  map.addControl({onAdd: () => $('botones'), onRemove() {}}, 'bottom-right');
  for (const t of ['rotate', 'pitch']) map.on(t, () => document.body.classList.toggle('girado', Math.abs(map.getBearing()) > .5 || map.getPitch() > .5));   // en el teléfono la brújula aparece solo si hace falta
  map.keyboard.enable();
  map.on('click', clic);
  globo.on('close', () => map.setFilter('barrioSel', ['==', ['id'], -1]));
  $('bAca').onclick = ubicarme;
  for (const r of document.querySelectorAll('[name=fondo]')) r.onchange = aplicarFondo;
  interruptor('c3d', 'edif3');
  $('c3d').addEventListener('change', () => { map.easeTo($('c3d').checked ? {pitch: 58, bearing: -18, zoom: Math.max(map.getZoom(), 15), duration: quieto ? 0 : 900} : {pitch: 0, bearing: 0, duration: quieto ? 0 : 700}) });
  aplicarFondo();
  return map;
}
// Con el estilo cargado: los barrios y los rótulos del fondo. Lo que la sección agregue después queda encima
export function armarBase(geo) {
  map.getSource('barrios').setData(geo);
  for (const c of capas()) if (c.type === 'symbol') map.addLayer(c);
}

// ---------- Mientras carga ----------
let armado = false, pendiente = null;
export const listo = () => armado;
export const cuandoListo = f => { if (armado) f(); else pendiente = f };   // hasta que el mapa esté armado solo se anota lo último que se pidió
export function mapaArmado() {
  if (!chico.matches) map.easeTo({padding: {left: 300, right: 80, top: 0, bottom: 0}, duration: 0}); else { map.easeTo({padding: {left: 0, right: 0, top: 50, bottom: hoja.baja}, duration: 0}); document.querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show') }
  armado = true; for (const f of interruptores) f(); aplicarFondo(); repintar();
  $('carga').remove(); pendiente?.(); pendiente = null;
}

// ---------- Capas: fotos de fondo e interruptores del menú ----------
export let fondo = '';                                         // la foto elegida; vacío es el mapa
const ver = (id, s) => map.setLayoutProperty(id, 'visibility', s ? 'visible' : 'none');
export const verCapa = (id, s) => { if (armado && map.getLayer(id)) ver(id, s) };
const interruptores = [];
// Un interruptor del menú de capas que muestra u oculta esas capas. Devuelve la función que lo aplica, por si la capa llega después
export function interruptor(caja, ...ids) { const f = () => { for (const id of ids) verCapa(id, $(caja).checked) }; $(caja).addEventListener('change', f); interruptores.push(f); return f }
function aplicarFondo() {
  fondo = document.querySelector('[name=fondo]:checked').value;
  if (!armado) return;
  for (const f in FONDOS) ver(f, fondo === f);
  for (const id of ['bMed', 'bGra']) ver(id, !fondo);
  for (const id of ['vChi', 'vMed', 'vGra']) map.setPaintProperty(id, 'line-opacity', fondo ? ['interpolate', ['linear'], ['zoom'], 12, .34, 15.5, .12] : 1);
  $('sello').hidden = !fondo; if (fondo) $('sello').textContent = FONDOS[fondo].dice;
  rotulos(); map.triggerRepaint();
}
const ROTULOS = ['tCalle', 'tAvda', 'tBarrio', 'tCiudad'];
export const sumarRotulo = id => { ROTULOS.push(id); if (armado) rotulos() };   // capas de la sección con nombres que tienen que leerse sobre la foto
function rotulos() {                                           // sobre la foto, los nombres van en blanco
  for (const id of ROTULOS) if (map.getLayer(id)) { map.setPaintProperty(id, 'text-color', fondo ? '#fff' : P.texto); map.setPaintProperty(id, 'text-halo-color', fondo ? 'rgba(8,18,24,.78)' : P.halo) }
}
function repintar() {
  if (!armado) return;
  for (const c of capas()) if (map.getLayer(c.id)) for (const [k, v] of Object.entries(c.paint ?? {})) if (/color/.test(k)) map.setPaintProperty(c.id, k, v);
  rotulos(); map.triggerRepaint();
}
alCambiarTema(() => { P = PAL[oscuro() ? 'oscuro' : 'claro']; repintar() });

// ---------- Puntos e íconos ----------
export const puntos = (a, f) => ({type: 'FeatureCollection', features: a.map((x, i) => ({type: 'Feature', id: i, properties: {i, ...f(x)}, geometry: {type: 'Point', coordinates: f(x).c}}))});
// Ícono redondo (o cuadrado, con forma) de 30 px con un dibujo blanco
export function icono(nombre, fondo, dibujo, forma) {
  const k = 3, t = 30, c = document.createElement('canvas'); c.width = c.height = t * k; const g = c.getContext('2d'); g.scale(k, k);
  g.beginPath(); if (forma) g.roundRect(4, 4, 22, 22, 6); else g.arc(15, 15, 11, 0, 7);
  g.fillStyle = fondo; g.fill(); g.lineWidth = 2; g.strokeStyle = '#fff'; g.stroke();
  g.fillStyle = g.strokeStyle = '#fff'; g.lineWidth = 2; g.lineCap = g.lineJoin = 'round'; g.beginPath(); dibujo(g);
  if (map.hasImage(nombre)) map.removeImage(nombre); map.addImage(nombre, g.getImageData(0, 0, t * k, t * k), {pixelRatio: k});
}
export function conMano(id) { map.on('mouseenter', id, () => { map.getCanvas().style.cursor = 'pointer' }); map.on('mouseleave', id, () => { map.getCanvas().style.cursor = '' }) }

// ---------- Globos ----------
export const globo = new maplibregl.Popup({maxWidth: '310px', offset: 10, focusAfterOpen: false, closeOnClick: false});
globo.on('close', () => document.body.classList.remove('globo'));
alMostrarApartado(() => globo.remove());
// Corre el mapa para que el globo entre entero: en el teléfono entre el buscador, los botones y la hoja; en la computadora, entre la barra de arriba, el panel, los controles y los créditos
function acomodar() {
  document.body.classList.add('globo');
  const g = globo.getElement().getBoundingClientRect(), der = innerWidth - (chico.matches ? 64 : 100), aba = innerHeight - (chico.matches ? hoja.baja + 10 : 52);
  const izq = chico.matches ? 10 : $('panel').getBoundingClientRect().right + 12;
  const dx = g.right > der ? g.right - der : g.left < izq ? g.left - izq : 0, dy = g.top < 70 ? g.top - 70 : g.bottom > aba ? g.bottom - aba : 0;
  if (dx || dy) map.panBy([dx, dy], {duration: quieto ? 0 : 300});
}
const enGlobo = [];
export const alAbrirGlobo = f => enGlobo.push(f);             // para darles vida a los botones que la sección pone en sus globos: f(elemento, lugar)
export const abrir = (c, h, ancla) => { globo.options.anchor = ancla; globo.setLngLat(c).setHTML(`<div class="pop">${h}</div>`).addTo(map); acomodar(); for (const f of enGlobo) f(globo.getElement(), c) };
export const volar = (c, alLlegar) => { if (chico.matches) plegar(false); map.once('moveend', alLlegar); map.easeTo({center: c, zoom: Math.max(15.5, Math.min(16.5, map.getZoom())), duration: quieto ? 0 : 900}) };
export const irA = (p, ficha) => { ir('mapa'); cuandoListo(() => volar(p, () => abrir(p, ficha()))) };   // desde un apartado: vuelve al mapa y abre el globo de ese lugar

// ---------- Toques en el mapa ----------
const FICHAS = {};
let suelto = () => {}, atrapa = null;
export const fichaDe = (capa, f) => { FICHAS[capa] = f };      // globo de un punto de esa capa: f(número del punto)
export const alTocar = f => { suelto = f };                    // lo que se cuenta de un lugar que no es un punto de ninguna capa
export const tocar = (lo, la) => suelto(lo, la);
export const atrapar = f => { atrapa = f };                    // los próximos toques son para esto, como marcar dónde se saca una foto; null lo deja
function clic(e) {
  globo.remove();                                              // se cierra acá y no sola, así el mismo toque puede abrir otra
  if (tocoAfuera()) return;
  const c = [e.lngLat.lng, e.lngLat.lat];
  if (atrapa) return atrapa(c);
  if (hojaArriba()) return plegar(false);
  const ids = Object.keys(FICHAS).filter(i => map.getLayer(i)), q = ids.length ? map.queryRenderedFeatures([[e.point.x - 6, e.point.y - 6], [e.point.x + 6, e.point.y + 6]], {layers: ids})[0] : null;
  if (!q) return tocar(...c);
  abrir(q.geometry.coordinates, FICHAS[q.layer.id](q.properties.i));
}

// ---------- Barrios: contornos, nombres y hogares de datos/barrios.json ----------
export let barrios = [];
export async function cargarBarrios() {
  const geo = await json('datos/barrios.json');
  barrios = geo.features.map(f => { const g = f.geometry.coordinates, x = g.flatMap(p => p[0].map(a => a[0])), y = g.flatMap(p => p[0].map(a => a[1])); return {id: f.id, n: f.properties.n, d: f.properties.d, h: f.properties.h, g, q: [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)]} });
  return geo;
}
const dentroDe = (p, a) => { let d = false; for (let i = 0, j = a.length - 1; i < a.length; j = i++) { const [x, y] = a[i], [z, w] = a[j]; if (y > p[1] !== w > p[1] && p[0] < (z - x) * (p[1] - y) / (w - y) + x) d = !d } return d };
export const barrioEn = (lo, la) => barrios.find(b => lo >= b.q[0] && lo <= b.q[2] && la >= b.q[1] && la <= b.q[3] && b.g.some(q => dentroDe([lo, la], q[0])));
export const marcarBarrio = b => map.setFilter('barrioSel', ['==', ['id'], b ? b.id : -1]);
let fichaBarrio = () => '';
export const fichaDeBarrio = f => { fichaBarrio = f };         // lo que cuenta la sección de cada barrio
const margen = () => chico.matches ? {top: 80, left: 30, right: 66, bottom: hoja.baja + 24} : {top: 60, bottom: 60, left: 400, right: 190};
export function irBarrio(b) {
  if (!armado) { pendiente = () => irBarrio(b); return }
  if (chico.matches) plegar(false);
  marcarBarrio(b);
  const m = margen(), ya = map.getPadding(); m.top = 260;     // lugar para el globo, que va arriba del barrio
  for (const k in m) m[k] = Math.max(0, m[k] - (ya[k] ?? 0));                     // el mapa ya suma su propio margen
  map.once('moveend', () => { abrir([(b.q[0] + b.q[2]) / 2, b.q[3]], `<h3>${esc(b.n)}, ${esc(b.d)}</h3>${fichaBarrio(b)}`, 'bottom'); marcarBarrio(b) });
  map.fitBounds([[b.q[0], b.q[1]], [b.q[2], b.q[3]]], {padding: m, maxZoom: 15, duration: quieto ? 0 : 900});
}

// ---------- Mi ubicación: se usa en el momento y no se guarda ni se manda a ningún lado ----------
let yo = null;
function ubicarme() {
  if (!navigator.geolocation) return avisar('Este navegador no da la ubicación. Podés buscar tu barrio o tocar el mapa.');
  avisar('Buscando tu ubicación…', 0);
  navigator.geolocation.getCurrentPosition(p => {
    const c = [p.coords.longitude, p.coords.latitude];
    if (!armado || !dentro(c)) return avisar(armado ? 'Estás fuera de la zona que cubre este mapa.' : 'El mapa todavía está cargando. Probá de nuevo en unos segundos.');
    avisar('');
    if (!yo) { const d = document.createElement('div'); d.className = 'yo'; yo = new maplibregl.Marker({element: d}) }
    yo.setLngLat(c).addTo(map); volar(c, () => tocar(...c));
  }, e => avisar(e.code === 1 ? 'No hay permiso para ver tu ubicación. Podés buscar tu barrio o tocar el mapa.' : 'No se pudo encontrar tu ubicación. Podés buscar tu barrio o tocar el mapa.'), {enableHighAccuracy: true, timeout: 12000, maximumAge: 60000});
}
