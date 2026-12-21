'use strict';
{
// ---------- Constantes ----------
const RECORD = 9.01, MIN = 2, REAL = 10, MAX = 30, ALTO = 150;   // desde REAL el nivel es improbable; ALTO es el tope de la capa de niveles
const O = -57.78, E = -57.42, N = -25.06, S = -25.50;          // marco de los datos
// NIVEL viene de datos/nivel.js, que se actualiza solo todos los días. Un día sin dato es null
const DIA0 = Date.parse(NIVEL.desde + 'T00:00Z'), MEDIDO = NIVEL.valores, U = MEDIDO.length - 1;
const SERIE = MEDIDO.map((v, i) => { if (v !== null) return v; const a = MEDIDO.findLastIndex((x, j) => j < i && x !== null), b = MEDIDO.findIndex((x, j) => j > i && x !== null); return MEDIDO[a] + (MEDIDO[b] - MEDIDO[a]) * (i - a) / (b - a) });
const ULTIMO = SERIE[U], HOY = Math.max(MIN, ULTIMO);          // la regla y el mapa empiezan en MIN
const diaDe = iso => Math.round((Date.parse(iso + 'T00:00Z') - DIA0) / 864e5);
const dm = i => { const d = new Date(DIA0 + i * 864e5); return `${d.getUTCDate()}/${d.getUTCMonth() + 1}` };
const ATRASO = diaDe(new Intl.DateTimeFormat('en-CA', {timeZone: 'America/Asuncion', year: 'numeric', month: '2-digit', day: '2-digit'}).format()) - U;   // días desde el último dato
const CUANDO = ATRASO <= 0 ? 'hoy' : ATRASO === 1 ? 'ayer' : `el ${dm(U)}`, DEL = CUANDO.startsWith('el') ? 'd' + CUANDO : 'de ' + CUANDO;
const PREV = diaDe(PRONOSTICO.fecha) > U && ATRASO + U <= diaDe(PRONOSTICO.fecha) ? {...PRONOSTICO, i: diaDe(PRONOSTICO.fecha)} : null;   // un pronóstico vencido no se muestra
const FOTO = diaDe('2026-12-19');                              // día de la última pasada del satélite
const INI = Math.max(0, diaDe('2026-11-01'));                  // desde acá se cuenta la crecida
const NORMAL = HISTORIA.normal;                                // promedio de todos los días desde 1904
// Máximo de cada año. Los ya cerrados están en datos/historia.js; los otros salen de la serie diaria
const ANIOS = (() => {
  const a = HISTORIA.maximos.map(([y, n, f]) => ({y, n, f})), ult = a.at(-1).y, m = new Map();
  MEDIDO.forEach((v, i) => { const d = new Date(DIA0 + i * 864e5), y = d.getUTCFullYear(); if (v !== null && y > ult && !(m.get(y)?.n >= v)) m.set(y, {y, n: v, f: d.toISOString().slice(5, 10)}) });
  return [...a, ...m.values()];
})();
// Fotos de fondo: carpeta, último nivel de detalle, qué tanto se pinta el agua encima y qué dice el cartel
const FOTOS = {antes: {z: 15, agua: .52, dice: 'Foto del 6/11, antes de la crecida'}, crecida: {z: 15, agua: .26, dice: 'Foto del 13/12, con el río en 6,63 m. Detalle de calles y techos: 6/11'}};
const V = new URL(document.currentScript.src).search;          // misma versión que la página: los datos no se mezclan con los guardados de antes
// Los archivos grandes que no cambian salen de jsDelivr, que copia este repositorio y los sirve gratis desde cerca de cada visitante.
// Van fijados a una etiqueta del repositorio: al cambiarlos hay que crear otra y ponerla acá. Si jsDelivr falla, se usan los de esta página
let CDN = location.hostname === 'localhost' ? '' : 'https://cdn.jsdelivr.net/gh/LTP22/granasuncionenvivo@datos-1/';
const ACA = new URL('.', location.href).href;                   // la carpeta de la página, sin lo que venga después de ? o #
let sinCdn = () => { CDN = '' };
async function traer(ruta, version = '') {
  if (CDN) {
    const corta = new AbortController(), t = setTimeout(() => corta.abort(), 8000);   // corta solo si no empieza a llegar
    try { const r = await fetch(CDN + ruta, {signal: corta.signal}); if (r.ok) return r } catch {} finally { clearTimeout(t) }
    if (CDN) { console.warn('jsDelivr no respondió: se usan los archivos de esta página'); sinCdn() }
  }
  return fetch(ruta + version);
}
const $ = id => document.getElementById(id);
const raiz = document.documentElement;
const quieto = matchMedia('(prefers-reduced-motion:reduce)').matches;
const chico = matchMedia('(max-width:859px)');
const f2 = n => n.toFixed(2).replace('.', ',');
const miles = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const redondo = n => n >= 1000 ? Math.round(n / 100) * 100 : n >= 100 ? Math.round(n / 10) * 10 : n;
const corto = n => n >= 1e5 ? Math.round(n / 1000) + ' mil' : miles(redondo(n));
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const llano = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const fecha = i => { const d = new Date(DIA0 + i * 864e5); return `${d.getUTCDate()} de ${MES[d.getUTCMonth()]}` };

let nivel = HOY, dia = null, anio = null, foto = '', resumen = null, barrios = [], lugares = [];
let apartado = '';                                             // el que se está viendo; vacío es el mapa
// Servicio de reportes de vecinos. En la computadora se puede probar con otro
const SERVICIO = location.hostname === 'localhost' && new URLSearchParams(location.search).get('reportes') || REPORTES;
const SECCION = 'inundaciones';                                // con este nombre guarda el servicio los reportes de esta sección
const RECIBE = `${SERVICIO}/functions/v1/reportes/${SECCION}`, PUBLICO = `${SERVICIO}/storage/v1/object/public/publico/${SECCION}/`;   // el servicio y lo ya autorizado
let gente = [], reporta = false, marcando = false, marcar = () => {}, reportarEn = () => {};

// ---------- Tema ----------
const oscuro = () => raiz.dataset.theme ? raiz.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme:dark)').matches;
const PAL = {
  claro: {tierra: '#f2f1ed', verde: '#d9e5cf', humedo: '#dfe9dc', urbano: '#eae7e1', edif: '#d6d0c6', edif3: '#e6e1d8', via: '#ffffff', borde: '#cfcac0', rio: '#2a5f80', texto: '#22323c', suave: '#5d6c75', halo: '#ffffff', limite: '#8d8a94',
    crecA: [.46, .80, .95], crecB: [.13, .52, .78], mas: [.91, .28, .16], orilla: [.04, .22, .34]},
  oscuro: {tierra: '#171d21', verde: '#1a2822', humedo: '#1a2725', urbano: '#1c2327', edif: '#2d373d', edif3: '#3a464d', via: '#3d4a52', borde: '#11171a', rio: '#133f59', texto: '#dde7eb', suave: '#93a4ad', halo: '#12181c', limite: '#6b7780',
    crecA: [.30, .70, .90], crecB: [.10, .40, .60], mas: [1, .42, .29], orilla: [.90, .97, 1]}
};
let P = PAL[oscuro() ? 'oscuro' : 'claro'];
raiz.toggleAttribute('data-oscuro', oscuro());

// ---------- Teselas del mapa base: paquetes JSON propios ----------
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
  ...Object.keys(FOTOS).map(f => ({id: f, type: 'raster', source: f, layout: {visibility: 'none'}, paint: {'raster-fade-duration': quieto ? 0 : 200}})),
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

const TOPE = [[O - .16, S - .12], [E + .16, N + .12]];
const map = new maplibregl.Map({
  container: 'mapa', center: chico.matches ? [-57.624, -25.284] : [-57.645, -25.288], zoom: chico.matches ? 11.3 : 12, minZoom: 9.6, maxZoom: 18, maxBounds: TOPE, maxPitch: 70, attributionControl: false, fadeDuration: quieto ? 0 : 200,
  style: {version: 8, sources: {
    osm: {type: 'vector', tiles: ['osm://{z}/{x}/{y}'], minzoom: 8, maxzoom: 14, bounds: [O - .02, S - .02, E + .02, N + .02], attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> · OpenMapTiles · Copernicus'},
    barrios: {type: 'geojson', data: {type: 'FeatureCollection', features: []}},
    ...Object.fromEntries(Object.entries(FOTOS).map(([f, {z}]) => [f, {type: 'raster', tiles: [(CDN || ACA) + `capas/foto-${f}/{z}/{x}/{y}.webp`], tileSize: devicePixelRatio >= 1.5 ? 256 : 512, minzoom: 9, maxzoom: z, bounds: [O, S, E, N],
      attribution: 'Foto: <a href="https://www.gov.br/inpe/">CBERS-4A, INPE</a>, <a href="https://creativecommons.org/licenses/by/4.0/deed.es">CC BY 4.0</a>'}]))
  }, layers: capas().filter(c => c.type !== 'symbol')}
});
map.addControl(new maplibregl.AttributionControl({compact: true}), 'bottom-right');
sinCdn = () => { CDN = ''; for (const f in FOTOS) map.getSource(f)?.setTiles([ACA + `capas/foto-${f}/{z}/{x}/{y}.webp`]) };
map.addControl(new maplibregl.NavigationControl({visualizePitch: true}), 'bottom-right');
map.addControl({onAdd: () => $('botones'), onRemove() {}}, 'bottom-right');
for (const t of ['rotate', 'pitch']) map.on(t, () => document.body.classList.toggle('girado', Math.abs(map.getBearing()) > .5 || map.getPitch() > .5));   // en el teléfono la brújula aparece solo si hace falta
map.keyboard.enable();

// ---------- Agua: cada punto guarda el nivel del río al que se inunda ----------
const datos = {w: 0, h: 0, rg: null};                          // R: nivel = 1 + v/25 m · G: 255 visto, 128 reportado, 0 estimado · B: niveles altos, 10 + 140·(v/255)² m
const mx = lo => (lo + 180) / 360, my = la => .5 - Math.asinh(Math.tan(la * Math.PI / 180)) / (2 * Math.PI);
const X0 = mx(O), Y0 = my(N), AW = mx(E) - X0, AH = my(S) - Y0;
async function leerNiveles() {
  const r = await traer('capas/niveles.webp', V);
  if (!r.ok) throw new Error('No se pudo leer la capa de niveles');
  const im = await createImageBitmap(await r.blob(), {colorSpaceConversion: 'none', premultiplyAlpha: 'none'});
  const w = datos.w = im.width, h = datos.h = im.height, rg = new Uint8Array(w * h * 4), paso = 512;
  const c = document.createElement('canvas'); c.width = w; c.height = paso;
  const g = c.getContext('2d', {willReadFrequently: true});
  for (let y = 0; y < h; y += paso) {
    const k = Math.min(paso, h - y); g.drawImage(im, 0, y, w, k, 0, 0, w, k);
    const d = g.getImageData(0, 0, w, k).data;
    rg.set(d, y * w * 4);
  }
  im.close(); datos.rg = rg;
}
// Nivel al que se inunda una coordenada, o null fuera del marco
const enPunto = (lo, la) => {
  if (!datos.rg) return null;
  const u = (mx(lo) - X0) / AW, v = (my(la) - Y0) / AH;
  if (u < 0 || v < 0 || u >= 1 || v >= 1) return null;
  const i = (Math.floor(v * datos.h) * datos.w + Math.floor(u * datos.w)) * 4, n = 1 + datos.rg[i] / 25;
  return {n: n <= REAL ? n : REAL + (ALTO - REAL) * (datos.rg[i + 2] / 255) ** 2, visto: datos.rg[i + 1]};
};
const VS = `#version 300 es
in vec2 p; uniform mat4 m; out vec2 u; void main(){ u=p; gl_Position=m*vec4(p,0.,1.); }`;
const FS = `#version 300 es
precision highp float; precision highp sampler2D;
in vec2 u; out vec4 o; uniform sampler2D t; uniform vec2 tam; uniform float niv,hoy,px,zoom,foto,alto; uniform vec3 cA,cB,cM,cO,cR;
vec3 bic(vec2 q){                                   // interpolación suave: la orilla no se ve pixelada
  q=q*tam-.5; vec2 f=fract(q),i=q-f; vec2 f2=f*f,f3=f2*f;
  vec2 w0=(1.-3.*f+3.*f2-f3)/6., w1=(4.-6.*f2+3.*f3)/6., w2=(1.+3.*f+3.*f2-3.*f3)/6., w3=f3/6.;
  vec2 a=w0+w1,b=w2+w3, c=(i-.5+w1/a)/tam, d=(i+1.5+w3/b)/tam;
  return (texture(t,vec2(c.x,c.y)).rgb*a.x+texture(t,vec2(d.x,c.y)).rgb*b.x)*a.y+(texture(t,vec2(c.x,d.y)).rgb*a.x+texture(t,vec2(d.x,d.y)).rgb*b.x)*b.y;
}
void main(){
  vec3 v=bic(u); float L=1.+v.r*10.2;
  // Pendiente por píxel. De lejos se mide con los vecinos, porque dFdx va de a bloques de 2x2 y dejaba la orilla escalonada
  vec2 ux=dFdx(u),uy=dFdy(u); float lejos=smoothstep(.3,.7,length(ux*tam));
  vec3 gx=dFdx(v),gy=dFdy(v);
  if(lejos>0.){ gx=mix(gx,(texture(t,u+ux).rgb-texture(t,u-ux).rgb)*.5,lejos); gy=mix(gy,(texture(t,u+uy).rgb-texture(t,u-uy).rgb)*.5,lejos); }
  float w=max(12.24*length(vec2(gx.r,gy.r)),.006);
  float d1=(niv-L)/w, d2=(alto-v.b)/max(1.2*length(vec2(gx.b,gy.b)),.0012);           // distancia a la orilla, en píxeles
  float d=niv>10.?d2:d1, dentro=smoothstep(-1.,1.,d);
  float rio=1.-smoothstep(1.7,2.5,L);
  float prof=clamp((niv-L)/3.2,0.,1.);
  vec3 c=mix(cA,cB,prof);
  float a=mix(.80,.93,prof);
  float ext=step(hoy+.005,niv)*smoothstep(-w,w,L-hoy);             // lo que se suma a hoy
  float hondo=niv>10.?clamp((alto-v.b)*1.6,0.,1.):0.;
  c=mix(c,mix(cM,cM*vec3(.52,.40,.62),hondo),ext); a=mix(a,.66+.12*hondo,ext);
  float est=(1.-smoothstep(.2,.45,v.g))*(1.-rio)*(1.-ext);
  float raya=smoothstep(.35,.65,abs(fract((gl_FragCoord.x+gl_FragCoord.y)/(9.*px))-.5)*2.);
  a*=mix(1.,mix(.50,.92,raya),est);
  c=mix(c,cR,rio);
  a=foto>0.?mix((foto+.24*ext)*mix(1.,mix(.55,1.,raya),est),foto*.3,rio):mix(a,1.,rio); a*=dentro;
  float fin=foto>0.?smoothstep(10.5,15.,zoom):smoothstep(10.2,12.5,zoom);
  float or=(1.-smoothstep(.7*px,1.7*px,abs(d)))*mix(.22,.9,fin);       // orilla
  float avance=step(hoy+.005,niv)*smoothstep(1.5*px,5.*px,(niv-hoy)/w);      // ancho de lo que se suma, en píxeles
  float or2=(1.-smoothstep(.5*px,1.3*px,abs(hoy-L)/w))*step(.02,abs(niv-hoy))*.8*fin*(niv>hoy?avance:1.); // orilla de hoy
  vec4 q=vec4(c*a,a); vec3 co=mix(mix(cO,cM*.82,avance),vec3(1.),step(.01,foto)*step(niv,hoy+.005));
  q=mix(q,vec4(cO,1.),or2); q=mix(q,vec4(co,1.),or);
  vec2 bo=smoothstep(vec2(0.),vec2(.004),u)*smoothstep(vec2(0.),vec2(.004),1.-u);
  o=q*bo.x*bo.y;
}`;
const agua = {
  id: 'agua', type: 'custom', renderingMode: '2d',
  onAdd() { this.prog = null },
  armar(gl) {
    const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x };
    const p = this.prog = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS));
    gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    this.u = Object.fromEntries(['m', 't', 'tam', 'niv', 'hoy', 'px', 'zoom', 'foto', 'alto', 'cA', 'cB', 'cM', 'cO', 'cR'].map(n => [n, gl.getUniformLocation(p, n)]));
    this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.tex = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, datos.w, datos.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, datos.rg);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
  },
  render(gl, a) {
    if (!datos.rg) return;
    if (!this.prog) this.armar(gl);
    const M = a.defaultProjectionData.mainMatrix, m = new Float32Array(16), u = this.u;
    for (let i = 0; i < 4; i++) { m[i] = M[i] * AW; m[4 + i] = M[4 + i] * AH; m[8 + i] = M[8 + i]; m[12 + i] = M[i] * X0 + M[4 + i] * Y0 + M[12 + i] }
    gl.useProgram(this.prog); gl.bindVertexArray(this.vao);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.uniformMatrix4fv(u.m, false, m); gl.uniform1i(u.t, 0); gl.uniform2f(u.tam, datos.w, datos.h);
    gl.uniform1f(u.niv, nivel); gl.uniform1f(u.hoy, HOY); gl.uniform1f(u.px, map.getPixelRatio()); gl.uniform1f(u.zoom, map.getZoom()); gl.uniform1f(u.foto, FOTOS[foto]?.agua ?? 0); gl.uniform1f(u.alto, Math.sqrt(Math.max(0, nivel - REAL) / (ALTO - REAL)));
    const r = parseInt(P.rio.slice(1), 16);
    gl.uniform3f(u.cR, (r >> 16) / 255, (r >> 8 & 255) / 255, (r & 255) / 255);
    gl.uniform3fv(u.cA, P.crecA); gl.uniform3fv(u.cB, P.crecB); gl.uniform3fv(u.cM, P.mas); gl.uniform3fv(u.cO, P.orilla);
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.STENCIL_TEST); gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.bindVertexArray(null);
  }
};

// ---------- Lectura del nivel ----------
const indice = l => Math.min(resumen.km2.length - 1, Math.max(0, Math.round((l - resumen.desde) / resumen.paso)));
const enCurva = (a, l, paso) => { const x = (l - MIN) / paso, i = Math.min(a.length - 2, Math.max(0, Math.floor(x))); return a[i] + (a[i + 1] - a[i]) * Math.min(1, Math.max(0, x - i)) };
// Valor de una tabla del resumen a cualquier nivel: cada 5 cm hasta 10 m, cada metro desde ahí
const valor = (k, l) => l <= REAL ? enCurva(resumen[k], l, resumen.paso) : enCurva(resumen.alto[k], l - REAL + MIN, 1);
const enBarrio = (b, l) => l <= REAL || !b.f ? enCurva(b.c, Math.min(l, REAL), .1) : enCurva(b.f, l - REAL + MIN, 1);
const estado = l => l > REAL && l !== ULTIMO ? 'Este nivel es improbable. El récord es de 9,01 m, en 1983.' : l > 9.01 ? 'Más que el récord de 1983, que fue de 9,01 m.' : l >= 9.005 ? 'El máximo registrado, el 29 de mayo de 1983.' : PREV && l === PREV.nivel && l !== ULTIMO ? `Pronóstico del ${PREV.emitido}. El margen va de ${f2(PREV.min)} a ${f2(PREV.max)} m.` : l >= 8 ? 'Nivel de desastre: 8 m o más.' : l >= 5.5 ? 'Nivel crítico: desde 5,50 m.' : l >= 4.5 ? 'Nivel de alerta: desde 4,50 m.' : l === NORMAL ? 'Es lo normal: el promedio de todos los días desde 1904.' : l >= MIN ? 'Por debajo del nivel de alerta.' : `Por debajo del nivel de alerta. El mapa muestra ${MIN} m, su mínimo.`;
let pedido = 0;
function poner(l, d = null, a = null) {
  l = Math.min(MAX, Math.max(MIN, l)); nivel = l === HOY ? l : l > REAL ? Math.round(l * 10) / 10 : Math.round(l * 100) / 100; dia = d; anio = a;
  map.triggerRepaint();
  if (!pedido) pedido = requestAnimationFrame(() => { pedido = 0; leer() });
}
const metros = l => l > REAL ? l.toFixed(1).replace('.', ',') : f2(l);
const leido = () => nivel === HOY && dia === null ? ULTIMO : dia !== null && SERIE[dia] < MIN ? SERIE[dia] : anio !== null && ANIOS[anio].n < MIN ? ANIOS[anio].n : nivel;   // lo que midió el río, aunque el mapa no baje de MIN
const corto2 = l => l > REAL && l !== ULTIMO ? 'Nivel improbable.' : l > RECORD + .004 ? 'Más que el récord de 1983.' : l >= RECORD - .004 ? 'El récord, de 1983.' : PREV && l === PREV.nivel ? `Es lo previsto para el ${dm(PREV.i)}.` : l >= 8 ? 'Nivel de desastre.' : l >= 5.5 ? 'Nivel crítico.' : l >= 4.5 ? 'Nivel de alerta.' : l === NORMAL ? 'Es lo normal.' : 'Sin alerta.';
function leer() {
  const real = leido(), t = metros(real), sube = nivel > HOY + .004;
  document.body.classList.toggle('sube', sube); document.body.classList.toggle('improbable', nivel > REAL && nivel !== HOY);
  $('nivel').textContent = t + ' m'; $('manoN').textContent = t;
  $('cuando').textContent = anio !== null ? `El ${fechaAnio(anio)} de ${ANIOS[anio].y} el río llegó a` : dia !== null ? MEDIDO[dia] === null ? `El ${fecha(dia)}, sin dato, serían unos` : `El ${fecha(dia)} el río estaba en` : nivel === HOY ? ATRASO <= 0 ? `Hoy, ${fecha(U)}, el río está en` : ATRASO === 1 ? `Ayer, ${fecha(U)}, el río estaba en` : `Último dato, ${fecha(U)}: el río estaba en` : sube ? 'Si el río subiera a' : 'Con el río en';
  $('estado').textContent = estado(real);
  const movido = nivel !== HOY || dia !== null || anio !== null;                // lo que sigue es para la hoja del teléfono
  document.body.classList.toggle('movido', movido); $('volver').hidden = !movido; $('volver').textContent = ATRASO <= 0 ? 'Hoy' : 'Volver';
  $('breve').textContent = movido ? `${anio !== null ? `Máximo de ${ANIOS[anio].y}.` : dia !== null ? `El ${fecha(dia)}.` : sube ? 'Si el río subiera.' : nivel === NORMAL ? 'Promedio desde 1904.' : 'Si el río bajara.'} ${corto2(real)}` : `${ATRASO <= 0 ? 'Hoy' : ATRASO === 1 ? 'Ayer' : `Al ${dm(U)}`}. ${corto2(real)}`;
  const alto = alturaDe(nivel) * 100;
  tabla.style.setProperty('--p', alto + '%');
  $('tabla').setAttribute('aria-valuenow', nivel); $('tabla').setAttribute('aria-valuetext', `${t} metros. ${estado(real)}`);
  document.querySelectorAll('#presets [data-n]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.n === nivel));
  $('claveMas').style.opacity = sube ? 1 : .45;
  const alturaPx = $('tabla').clientHeight;
  if (!chico.matches) for (const s of $('marcas').children) s.style.visibility = Math.abs(alturaDe(+s.dataset.l) - alturaDe(nivel)) * alturaPx < 30 ? 'hidden' : '';   // no tapar la lectura
  lineaSerie(); leerHistoria();
  if (!resumen) return;
  for (const [k, id, dec] of [['hogares', 'Hog', 0], ['km2', 'Km', 1], ['edificios', 'Ed', 0]]) {
    const v = valor(k, nivel), h = valor(k, HOY), dif = v - h;
    $('f' + id).textContent = dec ? miles(Math.round(v)) : '~' + corto(Math.round(v));
    const r = dec ? miles(Math.round(Math.abs(dif))) : corto(Math.round(Math.abs(dif)));
    $('d' + id).textContent = nivel === HOY || r === '0' ? '' : `${dif > 0 ? '+' : '−'}${r} que ${CUANDO}`;
  }
  ranking();
}
let claveBar = '', todosBar = false;
function ranking() {
  if (!barrios.length || apartado !== 'barrios') return;
  const orden = document.querySelector('[name=orden]:checked').value, t = llano($('barQ').value.trim()), k = [nivel, orden, t, todosBar].join('|'); if (k === claveBar) return; claveBar = k;
  const q = barrios.filter(b => b.h).map(b => ({b, v: enBarrio(b, nivel), h: enBarrio(b, HOY)})), con = q.filter(x => x.v >= 5).length, sube = nivel > HOY + .004;
  $('barDice').innerHTML = `Con el río en <b>${metros(leido())} m</b>, el agua llega a ${con} barrios y a unos ${corto(Math.round(q.reduce((s, x) => s + x.v, 0)))} hogares.${sube ? ' En rojo, lo que se suma al nivel actual.' : ''}`;
  $('barNiv').innerHTML = [['Hoy', HOY], ...(PREV ? [[`Previsto ${dm(PREV.i)}`, PREV.nivel]] : []), ['Récord', RECORD]].map(([s, l]) => `<button type="button" class="chico" data-l="${l}" aria-pressed="${l === nivel}">${s}</button>`).join('');
  if (document.activeElement !== $('barR') || +$('barR').value !== nivel) $('barR').value = Math.min(REAL, nivel);
  $('barR').style.setProperty('--v', Math.min(REAL, nivel)); $('barR').setAttribute('aria-valuetext', `${metros(leido())} metros`);
  const nom = (x, y) => x.b.n.localeCompare(y.b.n, 'es'), n5 = x => x.b.n5 ?? 99, ver = q.filter(x => llano(`${x.b.n} ${x.b.d}`).includes(t)).sort(orden === 'abc' ? nom : orden === 'antes' ? (x, y) => n5(x) - n5(y) || nom(x, y) : (x, y) => y.v - x.v || n5(x) - n5(y));
  const m = Math.max(1, ...q.map(x => x.v)), tope = todosBar || t ? ver.length : 40;
  $('barT').tBodies[0].innerHTML = ver.slice(0, tope).map(({b, v, h}) => { const n = v >= 5 ? redondo(Math.round(v)) : 0, p = Math.min(100, v / b.h * 100), ya = Math.min(v, h);
    return `<tr><th scope="row"><button type="button" data-b="${b.id}">${esc(b.n)}<small>${esc(b.d)}</small></button></th><td><b>${n ? miles(n) : 'Ninguno'}</b>${n ? `<i style="width:${Math.max(1, v / m * 100)}%${v - ya > .5 ? `;background:linear-gradient(90deg,var(--crec) ${ya / v * 100}%,var(--mas) 0)` : ''}"></i>` : ''}</td><td>${n ? (p < 1 ? 'Menos de 1' : Math.round(p)) + ' %' : ''}</td><td>${b.n5 ? b.n5 > MAX ? 'Más de 30 m' : corta(b.n5) + ' m' : ''}</td></tr>` }).join('') || '<tr><td colspan="4">Ningún barrio con ese nombre.</td></tr>';
  $('barMas').hidden = ver.length <= tope; $('barMas').textContent = `Ver los ${ver.length} barrios`;
}
$('barNiv').onclick = e => { const b = e.target.closest('[data-l]'); if (b) { frenar(); poner(+b.dataset.l) } };
$('barR').oninput = e => { frenar(); const l = +e.target.value; poner(Math.abs(l - HOY) < .03 ? HOY : l) };
$('barT').onclick = e => { const b = e.target.closest('[data-b]'); if (b) { ir('mapa'); irBarrio(barrios.find(x => x.id === +b.dataset.b)) } };
$('barQ').oninput = ranking; $('barMas').onclick = () => { todosBar = true; ranking() };
document.querySelectorAll('[name=orden]').forEach(r => r.onchange = ranking);

// ---------- Regla ----------
// Una sola regla con dos escalas: de 2 a 10 m, en detalle; de 10 a 30 m, comprimida
const CORTE = .7;
const alturaDe = l => l <= REAL ? (l - MIN) / (REAL - MIN) * CORTE : CORTE + (l - REAL) / (MAX - REAL) * (1 - CORTE);
const nivelDe = a => a <= CORTE ? MIN + a / CORTE * (REAL - MIN) : REAL + (a - CORTE) / (1 - CORTE) * (MAX - REAL);
const tabla = $('tabla');
new ResizeObserver(dibujarRegla).observe(tabla);
function dibujarRegla() {
  if (chico.matches) return dibujarAcostada();
  const w = tabla.clientWidth, h = tabla.clientHeight, y = l => h - alturaDe(l) * h, linea = l => `<rect x="0" y="${y(l) - 1}" width="${w}" height="2"/>`; let s = `<rect class="zona" x="0" y="0" width="${w}" height="${y(REAL)}"/>`;
  for (let i = 0; i < (REAL - MIN) * 10; i += 2) { // bloques de 10 cm, como en una regla de río
    const a = MIN + i / 10; s += `<rect x="${Math.floor(i / 5) % 2 ? w - 17 : 0}" y="${y(a + .1)}" width="17" height="${y(a) - y(a + .1)}"/>`;
  }
  for (let l = MIN; l < REAL; l++) s += linea(l) + `<text x="${w / 2}" y="${y(l) - 7}" text-anchor="middle">${l}</text>`;
  for (let l = REAL; l < MAX; l += 5) s += linea(l) + `<text class="zona" x="${w / 2}" y="${y(l) - 7}" text-anchor="middle">${l}</text>`;
  for (let l = REAL; l < MAX; l++) s += `<rect x="${w - 9}" y="${y(l) - .5}" width="9" height="1.5"/>`;
  $('escala').setAttribute('viewBox', `0 0 ${w} ${h}`); $('escala').innerHTML = s;
  const puestas = [];                                          // por orden de importancia: la que no entra, no se pone
  $('marcas').innerHTML = [[HOY, ATRASO > 1 ? 'Último dato' : CUANDO[0].toUpperCase() + CUANDO.slice(1)], [RECORD, 'Récord 1983'], ...(PREV ? [[PREV.nivel, 'Previsto']] : []), [5.5, 'Crítico'], [4.5, 'Alerta'], [NORMAL, 'Normal'], [20, 'Improbable']].filter(([l]) => puestas.every(p => Math.abs(p - y(l)) > 17) && puestas.push(y(l))).map(([l, t]) => `<span data-l="${l}" style="top:${y(l)}px"${l > REAL ? ' class="zona"' : ''}>${t}</span>`).join(''); leer();
}
// En el teléfono la regla va acostada adentro de la hoja
function dibujarAcostada() {
  const w = tabla.clientWidth, h = tabla.clientHeight, x = l => alturaDe(l) * w; if (!w) return;
  let s = `<rect class="zona" x="${x(REAL)}" y="0" width="${w - x(REAL)}" height="${h}"/>`;
  for (let i = 0; i < (REAL - MIN) * 10; i += 2) { const a = MIN + i / 10; s += `<rect x="${x(a)}" y="${Math.floor(i / 5) % 2 ? h - 8 : 0}" width="${x(a + .1) - x(a)}" height="8"/>` }
  for (let l = MIN + 1; l < REAL; l++) s += `<text x="${x(l)}" y="${h / 2 + 6}" text-anchor="middle">${l}</text>`;
  for (let l = REAL; l < MAX; l += 5) s += `<rect x="${x(l) - .5}" y="0" width="1" height="${h}"/><text class="zona" x="${x(l) + 5}" y="${h / 2 + 5}">${l}</text>`;
  $('escala').setAttribute('viewBox', `0 0 ${w} ${h}`); $('escala').innerHTML = s;
  const hoy = ATRASO > 1 ? 'Último dato' : CUANDO[0].toUpperCase() + CUANDO.slice(1), cerca = Math.abs(x(HOY) - x(RECORD)) < 90, puestas = [];
  // Hoy y el récord pueden quedar pegados: uno se escribe hacia cada lado
  $('marcas').innerHTML = [[HOY, hoy, x(HOY) < 36 ? 'ini' : cerca ? HOY < RECORD ? 'fin' : 'ini' : 'medio'], [RECORD, 'Récord 1983', cerca ? HOY < RECORD ? 'ini' : 'fin' : 'medio'], [NORMAL, 'Normal', x(NORMAL) < 26 ? 'ini' : 'medio'], [5.5, 'Crítico', 'medio'], [4.5, 'Alerta', 'medio']].filter(([l, t, k]) => {
    const n = t.length * 6.4 + 8, a = x(l) - (k === 'fin' ? n : k === 'medio' ? n / 2 : 0);
    return a > -4 && a + n < w + 8 && puestas.every(([p, q]) => a > q || a + n < p) && puestas.push([a, a + n]);
  }).map(([l, t, k]) => `<span class="${k}" style="left:${x(l)}px">${t}</span>`).join(''); leer();
}
const desdePunto = e => {
  const r = tabla.getBoundingClientRect(), a = chico.matches ? (e.clientX - r.left) / r.width : (r.bottom - e.clientY) / r.height;
  let l = nivelDe(Math.min(1, Math.max(0, a))); for (const i of [HOY, PREV?.nivel ?? HOY, RECORD, NORMAL]) if (Math.abs(l - i) < (chico.matches ? .07 : .045)) l = i; return l;
};
const pasoEn = d => d > 0 ? nivel >= REAL ? 10 : 1 : nivel > REAL ? 10 : 1;   // 5 cm abajo de 10 m, medio metro arriba
let arrastra = false;
tabla.addEventListener('pointerdown', e => { if (chico.matches && e.pointerType === 'touch') return; arrastra = true; tabla.setPointerCapture(e.pointerId); frenar(); poner(desdePunto(e)) });   // con el dedo, en la hoja, decide el gesto de más abajo
tabla.addEventListener('pointermove', e => { if (arrastra) poner(desdePunto(e)) });
for (const t of ['pointerup', 'pointercancel']) tabla.addEventListener(t, () => { arrastra = false });
tabla.addEventListener('wheel', e => { e.preventDefault(); frenar(); poner(nivel - Math.sign(e.deltaY) * .05 * pasoEn(-e.deltaY)) }, {passive: false});
tabla.addEventListener('keydown', e => {
  const d = {ArrowUp: .05, ArrowRight: .05, ArrowDown: -.05, ArrowLeft: -.05, PageUp: .5, PageDown: -.5}[e.key];
  if (d) poner(nivel + d * pasoEn(d)); else if (e.key === 'Home') poner(MIN); else if (e.key === 'End') poner(MAX); else return;
  frenar(); e.preventDefault();
});

// ---------- Niveles de referencia y animación ----------
let cuadro = 0;
const frenar = () => { if (cuadro) cancelAnimationFrame(cuadro); cuadro = 0; $('play').textContent = 'Ver día a día'; $('hPlay').textContent = 'Recorrer' };
function deslizar(a, ms = 650) {
  frenar(); if (quieto) return poner(a);
  const de = nivel, t0 = performance.now();
  const paso = t => { const k = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - k, 3); poner(k === 1 ? a : de + (a - de) * e); cuadro = k < 1 ? requestAnimationFrame(paso) : 0 };
  cuadro = requestAnimationFrame(paso);
}
$('pHoy').dataset.n = HOY; if (ATRASO > 0) $('pHoy').textContent = 'Último dato';
$('pNormal').dataset.n = NORMAL; $('pNormal').textContent = `Normal, ${f2(NORMAL)} m`;
if (PREV) { $('pPrev').dataset.n = PREV.nivel; $('pPrev').textContent = 'Previsto ' + dm(PREV.i) } else $('pPrev').remove();
document.querySelectorAll('#presets [data-n]').forEach(b => b.onclick = () => deslizar(+b.dataset.n));
$('volver').onclick = () => deslizar(HOY);
$('play').onclick = () => {
  if (cuadro) return frenar();
  const i0 = Math.max(INI, SERIE.findIndex((v, i) => i >= INI && v >= MIN)), t0 = performance.now(), ms = quieto ? 900 : Math.max(120, Math.min(520, 15000 / (U - i0 || 1)));
  const paso = t => {
    const x = (t - t0) / ms, i = Math.min(SERIE.length - 1, i0 + Math.floor(x)), j = Math.min(SERIE.length - 1, i + 1), k = quieto ? 0 : x - Math.floor(x);
    const fin = i === SERIE.length - 1; poner(fin ? HOY : SERIE[i] + (SERIE[j] - SERIE[i]) * k, fin ? null : i);
    if (fin) frenar(); else cuadro = requestAnimationFrame(paso);
  };
  cuadro = requestAnimationFrame(paso); $('play').textContent = 'Pausar';
};

// ---------- Gráfico del río ----------
const G = {i: 82, d: 8, a: 16, b: 24};                         // márgenes; a la izquierda van los nombres de las guías
let sx, sy, tramo = 'crecida', t0s = INI, mirado = null;       // mirado: el día que está bajo el mouse
const largo = () => PREV ? PREV.i + .5 : U + Math.max(1, (U - t0s) * .03);   // último día que entra a lo ancho
const mesCorto = i => { const d = new Date(DIA0 + i * 864e5); return `${d.getUTCDate()} ${MES[d.getUTCMonth()].slice(0, 3)}` };
const GUIAS = [[RECORD, 'Récord 9,01'], [8, 'Desastre 8'], [5.5, 'Crítico 5,5'], [4.5, 'Alerta 4,5'], [NORMAL, `Normal ${f2(NORMAL)}`]];
function dibujarSerie() {
  const w = $('serie').clientWidth, h = $('serie').clientHeight, n = largo(), u = U; if (!w) return;
  t0s = tramo === 'crecida' ? INI : Math.max(0, U - tramo + 1);
  const ver = SERIE.slice(t0s), piso = Math.min(0, Math.floor(Math.min(...ver))), techo = Math.max(9.6, ULTIMO + .5, (PREV?.max ?? 0) + .3);
  sx = i => G.i + (i - t0s) / (n - t0s) * (w - G.i - G.d); sy = v => h - G.b - (v - piso) / (techo - piso) * (h - G.a - G.b);
  const pts = ver.map((v, k) => `${sx(t0s + k).toFixed(1)},${sy(v).toFixed(1)}`).join(' ');
  const max = Math.max(...ver), pico = t0s + ver.indexOf(max), antes = ver.slice(0, pico - t0s + 1), pozo = t0s + antes.indexOf(Math.min(...antes)), baja = max - ULTIMO > .3;
  let ejes = '', ult = -99;
  const marca = i => tramo === '15' ? (u - i) % 5 === 0 : new Date(DIA0 + i * 864e5).getUTCDate() === 1;
  for (let i = t0s; i <= u; i++) if (marca(i) && sx(i) - ult > 46 && w - sx(i) > (PREV ? 62 : 24)) { ejes += `<text x="${sx(i)}" y="${h - 4}" text-anchor="middle">${mesCorto(i)}</text>`; ult = sx(i) }
  $('serie').setAttribute('aria-label', `Nivel del río en Asunción del ${fecha(t0s)} al ${fecha(u)}: el mínimo fue de ${f2(SERIE[pozo])} metros, el ${fecha(pozo)}, y el máximo de ${f2(max)}, el ${fecha(pico)}. El último dato es ${f2(ULTIMO)}.${PREV ? ` Se prevén ${f2(PREV.nivel)} metros para el ${fecha(PREV.i)}.` : ''}`);
  $('serie').innerHTML = `${GUIAS.map(([l, s]) => `<line class="guia" x1="${G.i}" x2="${w - G.d}" y1="${sy(l)}" y2="${sy(l)}"/><text class="eje" x="0" y="${sy(l) + 4.5}">${s}</text>`).join('')}
    <polygon points="${sx(t0s)},${sy(piso)} ${pts} ${sx(u)},${sy(piso)}" fill="var(--crec)" opacity=".2"/>
    <line x1="${G.i}" x2="${w - G.d}" y1="${sy(piso)}" y2="${sy(piso)}" stroke="var(--linea)"/>
    ${PREV ? `<line x1="${sx(PREV.i)}" x2="${sx(PREV.i)}" y1="${sy(PREV.min)}" y2="${sy(PREV.max)}" stroke="var(--mas)" stroke-width="7" opacity=".3" stroke-linecap="round"/>` : ''}
    <polyline points="${pts}" fill="none" stroke="var(--crec)" stroke-width="2.5" stroke-linejoin="round"/>
    ${PREV ? `<line x1="${sx(u)}" y1="${sy(ULTIMO)}" x2="${sx(PREV.i)}" y2="${sy(PREV.nivel)}" stroke="var(--mas)" stroke-width="2" stroke-dasharray="4 3"/><circle cx="${sx(PREV.i)}" cy="${sy(PREV.nivel)}" r="4" fill="var(--mas)"/><text x="${w - 2}" y="${h - 4}" text-anchor="end">${mesCorto(PREV.i)}</text>` : ''}
    ${ejes}${tramo !== '15' ? `<text x="${sx(pozo)}" y="${sy(SERIE[pozo]) + (sy(SERIE[pozo]) + 20 > h - G.b ? -9 : 17)}" text-anchor="middle">${f2(SERIE[pozo])} m</text>` : ''}${baja ? `<text x="${sx(pico)}" y="${sy(max) - 9}" text-anchor="middle">${f2(max)} m</text>` : ''}
    <text class="f" x="${sx(u) - (baja ? 0 : 10)}" y="${sy(ULTIMO) + (baja ? 20 : -8)}" text-anchor="end">${f2(ULTIMO)} m</text>
    <line id="cruzV" y1="${G.a}" y2="${sy(piso)}" stroke="var(--tinta)" stroke-width="1.5" opacity=".5"/><g id="cruz"><line id="cruzL" x1="${G.i}" x2="${w - G.d}" stroke="var(--tinta)" stroke-width="1.5" stroke-dasharray="2 3"/><circle id="cruzP" r="5" fill="var(--papel)" stroke="var(--tinta)" stroke-width="2.5"/></g>`;
  lineaSerie();
}
function lineaSerie() {
  if (!sx || !$('cruzL')) return;
  const y = sy(Math.min(leido(), REAL)), i = dia ?? (nivel === HOY && anio === null ? U : null), va = i !== null && i >= t0s; $('cruzL').style.display = nivel > 9.6 ? 'none' : ''; $('cruzL').setAttribute('y1', y); $('cruzL').setAttribute('y2', y);
  $('cruzP').style.display = va ? '' : 'none';
  if (va) { $('cruzP').setAttribute('cx', sx(i)); $('cruzP').setAttribute('cy', sy(SERIE[i])) }
  const enPrev = PREV && nivel === PREV.nivel && i === null, prev = mirado === 'prev' || mirado === null && enPrev, k = typeof mirado === 'number' ? mirado : i;
  $('cruzV').style.display = mirado === null ? 'none' : ''; if (mirado !== null) { const x = sx(prev ? PREV.i : k); $('cruzV').setAttribute('x1', x); $('cruzV').setAttribute('x2', x) }
  $('serieDice').innerHTML = prev ? `<b>${f2(PREV.nivel)} m</b> previstos para el ${fecha(PREV.i)}, con un margen de ${f2(PREV.min)} a ${f2(PREV.max)}`
    : k === null ? `<b>${metros(leido())} m</b> es el nivel elegido en el mapa` : `<b>${f2(SERIE[k])} m</b> el ${fecha(k)}${MEDIDO[k] === null ? ', estimado: ese día no hubo dato' : k > 0 && MEDIDO[k - 1] !== null ? `, ${cambio(SERIE[k] - SERIE[k - 1])}` : ''}`;
  document.querySelector('[data-mapa=dia]').disabled = i === null && !enPrev;
}
const cm = v => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(Math.round(v * 100))} cm`;
const cambio = v => Math.abs(v) < .005 ? 'igual que el día anterior' : `${Math.abs(Math.round(v * 100))} cm ${v > 0 ? 'más' : 'menos'} que el día anterior`;
new ResizeObserver(dibujarSerie).observe($('serie'));
document.querySelectorAll('[name=tramo]').forEach(r => r.onchange = () => { tramo = r.value; dibujarSerie() });
{
  let baja = false, x0 = 0;
  const cual = e => { const r = $('serie').getBoundingClientRect(), i = Math.round(t0s + (e.clientX - r.left - G.i) / (r.width - G.i - G.d) * (largo() - t0s)); return PREV && i > (U + PREV.i) / 2 ? 'prev' : Math.min(U, Math.max(t0s, i)) };
  const elige = e => { const j = cual(e); frenar(); if (j === 'prev') poner(PREV.nivel); else poner(j === U ? HOY : SERIE[j], j === U ? null : j) };
  $('serie').addEventListener('pointerdown', e => { x0 = e.clientX; baja = e.pointerType !== 'touch'; if (baja) elige(e) });
  $('serie').addEventListener('pointermove', e => { if (e.pointerType === 'touch') { if (Math.abs(e.clientX - x0) > 8) baja = true } else { mirado = cual(e); lineaSerie() } if (baja) elige(e) });
  $('serie').addEventListener('click', elige);
  for (const t of ['pointerup', 'pointerleave', 'pointercancel']) $('serie').addEventListener(t, () => { baja = false; if (t !== 'pointerup' && mirado !== null) { mirado = null; lineaSerie() } });
}
{ // datos sueltos y registro diario
  const m1 = v => f2(Math.abs(v)).slice(0, -1) + ' m', falta = RECORD - ULTIMO, sobre = ULTIMO - NORMAL;
  $('rHoy').textContent = f2(ULTIMO) + ' m'; $('rHoyT').textContent = ATRASO <= 1 ? `${CUANDO}, ${fecha(U)}` : CUANDO;
  $('sRio').textContent = `${cm(ULTIMO - SERIE[U - 1])} ${ATRASO <= 0 ? 'desde ayer' : `el ${dm(U)}`}`;
  { const v = SERIE.slice(INI), w = 96, h = 34, lo = Math.min(...v), k = (h - 8) / (Math.max(...v) - lo || 1), p = v.map((y, i) => [(2 + i / (v.length - 1) * (w - 8)).toFixed(1), (h - 4 - (y - lo) * k).toFixed(1)]), f = p.at(-1);
    $('chispa').setAttribute('viewBox', `0 0 ${w} ${h}`); $('chispa').innerHTML = `<polyline points="${p.map(x => x.join()).join(' ')}"/><circle cx="${f[0]}" cy="${f[1]}" r="3.2"/>` }
  $('rDia').textContent = cm(ULTIMO - SERIE[U - 1]); $('rDiaT').textContent = ATRASO <= 0 ? 'desde ayer' : `el ${dm(U)}`;
  $('rRec').textContent = cm(Math.abs(falta)).slice(1); $('rRecT').textContent = falta >= 0 ? 'para el récord de 1983' : 'sobre el récord de 1983';
  $('rNor').textContent = m1(sobre); $('rNorT').textContent = sobre >= 0 ? 'sobre lo normal' : 'bajo lo normal';
  const filas = []; for (let i = U; i > Math.max(0, U - 60); i--) filas.push(`<tr><td>${mesCorto(i)}</td><td>${MEDIDO[i] === null ? 'Sin dato' : f2(MEDIDO[i]) + ' m'}</td><td>${MEDIDO[i] === null || MEDIDO[i - 1] === null ? '' : cm(MEDIDO[i] - MEDIDO[i - 1])}</td></tr>`);
  $('registro').querySelector('tbody').innerHTML = filas.join('');
  $('csv').onclick = () => {
    const a = document.createElement('a'); a.download = 'nivel-rio-asuncion.csv';
    a.href = URL.createObjectURL(new Blob(['fecha,nivel_m\n' + MEDIDO.map((v, i) => `${new Date(DIA0 + i * 864e5).toISOString().slice(0, 10)},${v ?? ''}`).join('\n') + '\n'], {type: 'text/csv'}));
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };
}

// ---------- Crecidas históricas: el mapa con el máximo de cada año ----------
const fechaAnio = i => { const [m, d] = ANIOS[i].f.split('-'); return `${+d} de ${MES[m - 1]}` };
const ANS = [['anios', 'hAnio', 'hDice'], ['anios2', null, 'h2Dice']], ax = {};   // en la tarjeta del mapa y en Gráficos
const ponerAnio = i => { const a = ANIOS[i]; poner(a.n === ULTIMO && i === ANIOS.length - 1 ? HOY : a.n, null, i) };
function dibujarAnios() {
  for (const [id] of ANS) {
    const s = $(id), w = s.clientWidth, h = s.clientHeight; if (!w) continue;
    const n = ANIOS.length, lado = 46, p = (w - lado) / n, y = v => h - 20 - Math.max(0, v) / 9.6 * (h - 26), y0 = ANIOS[0].y, cada = w > 620 ? 10 : 20; ax[id] = p;
    let r = '', e = '';
    ANIOS.forEach((a, i) => { r += `<rect data-i="${i}"${a.n >= 8 ? ' class="alto"' : ''} x="${(i * p + p * .12).toFixed(2)}" y="${y(a.n).toFixed(1)}" width="${(p * .76).toFixed(2)}" height="${Math.max(1, y(0) - y(a.n)).toFixed(1)}"/>` });
    for (let k = Math.ceil(y0 / cada) * cada; k <= ANIOS.at(-1).y; k += cada) { const x = (k - y0 + .5) * p; if (x > 14 && x < w - lado) e += `<text x="${x}" y="${h - 4}" text-anchor="middle">${k}</text>` }
    s.innerHTML = `${r}${[[8, '8 m'], [NORMAL, 'Normal']].map(([l, t]) => `<line class="guia" x1="0" x2="${w - lado + 2}" y1="${y(l)}" y2="${y(l)}"/><text x="${w}" y="${y(l) + 4.5}" text-anchor="end">${t}</text>`).join('')}${e}`;
    s.setAttribute('viewBox', `0 0 ${w} ${h}`); s.setAttribute('aria-valuemin', y0); s.setAttribute('aria-valuemax', ANIOS.at(-1).y);
  }
  leerHistoria();
}
function leerHistoria() {
  const a = anio === null ? null : ANIOS[anio];
  document.querySelector('[data-mapa=anio]').disabled = !a;
  for (const [id, tit, dice] of ANS) {
    if (!$(id).clientWidth) continue;
    $(id).querySelector('.sel')?.classList.remove('sel');
    if (!a) { if (tit) $(tit).textContent = 'Crecidas históricas'; $(dice).textContent = 'Tocá un año, o deslizá por el gráfico.'; continue }
    const puesto = ANIOS.filter(x => x.n > a.n).length + 1, igual = a.n < 4.5 ? 'No llegó al nivel de alerta.' : a.n < 5.5 ? 'Nivel de alerta.' : a.n < 8 ? 'Nivel crítico.' : 'Nivel de desastre.';
    const s = `${anio === ANIOS.length - 1 ? 'Lo más alto hasta ahora, el' : 'El'} ${fechaAnio(anio)}. ${puesto === 1 ? 'Es el récord.' : puesto <= 10 ? `La ${puesto}.ª más alta desde ${ANIOS[0].y}.` : igual}`;
    $(id).querySelector(`[data-i="${anio}"]`)?.classList.add('sel');
    if (tit) { $(tit).innerHTML = `${a.y} <span>${f2(a.n)} m</span>`; $(dice).textContent = s } else $(dice).innerHTML = `<b>${a.y}: ${f2(a.n)} m.</b> ${s}`;
    $(id).setAttribute('aria-valuenow', a.y); $(id).setAttribute('aria-valuetext', `${a.y}: ${f2(a.n)} metros`);
  }
}
{
  const mira = new ResizeObserver(dibujarAnios);
  for (const [id] of ANS) {
    const s = $(id); let baja = false; mira.observe(s);
    const elige = e => { const r = s.getBoundingClientRect(); frenar(); ponerAnio(Math.min(ANIOS.length - 1, Math.max(0, Math.floor((e.clientX - r.left) / ax[id])))) };
    s.addEventListener('pointerdown', e => { baja = true; s.setPointerCapture(e.pointerId); elige(e) });
    s.addEventListener('pointermove', e => { if (baja) elige(e) });
    for (const t of ['pointerup', 'pointercancel']) s.addEventListener(t, () => { baja = false });
    s.addEventListener('keydown', e => {
      const n = ANIOS.length - 1, i = anio ?? n, a = {ArrowRight: i + 1, ArrowUp: i + 1, ArrowLeft: i - 1, ArrowDown: i - 1, PageUp: i + 10, PageDown: i - 10, Home: 0, End: n}[e.key];
      if (a === undefined) return; e.preventDefault(); frenar(); ponerAnio(Math.min(n, Math.max(0, a)));
    });
  }
  $('hPlay').onclick = () => {                                  // pasa rápido por los años comunes y se detiene en las crecidas grandes
    if (cuadro) return frenar();
    let i = anio === null || anio === ANIOS.length - 1 ? 0 : anio, t0 = performance.now(); const pausa = k => ANIOS[k].n >= 8 ? 1500 : quieto ? 400 : 150;
    ponerAnio(i);
    const paso = t => {
      if (t - t0 >= pausa(i)) { i++; t0 = t; ponerAnio(i) }
      if (i === ANIOS.length - 1) frenar(); else cuadro = requestAnimationFrame(paso);
    };
    cuadro = requestAnimationFrame(paso); $('hPlay').textContent = 'Pausar';
  };
}

// ---------- Barrios ----------
const dentroDe = (p, a) => { let d = false; for (let i = 0, j = a.length - 1; i < a.length; j = i++) { const [x, y] = a[i], [z, w] = a[j]; if (y > p[1] !== w > p[1] && p[0] < (z - x) * (p[1] - y) / (w - y) + x) d = !d } return d };
const barrioEn = (lo, la) => barrios.find(b => lo >= b.q[0] && lo <= b.q[2] && la >= b.q[1] && la <= b.q[3] && b.g.some(q => dentroDe([lo, la], q[0])));
const margen = () => chico.matches ? {top: 80, left: 30, right: 66, bottom: hoja.baja + 24} : {top: 60, bottom: 60, left: 400, right: 190};
function irBarrio(b) {
  if (!armado) { pendiente = () => irBarrio(b); return }
  if (chico.matches) plegar(false);
  map.setFilter('barrioSel', ['==', ['id'], b.id]);
  const m = margen(), ya = map.getPadding(); m.top = 260;   // lugar para el globo, que va arriba del barrio
  for (const k in m) m[k] = Math.max(0, m[k] - (ya[k] ?? 0));                     // el mapa ya suma su propio margen
  map.once('moveend', () => { abrir([(b.q[0] + b.q[2]) / 2, b.q[3]], `<h3>${esc(b.n)}, ${esc(b.d)}</h3>${fichaBarrio(b)}`, 'bottom'); map.setFilter('barrioSel', ['==', ['id'], b.id]) });
  map.fitBounds([[b.q[0], b.q[1]], [b.q[2], b.q[3]]], {padding: m, maxZoom: 15, duration: quieto ? 0 : 900});
}
const corta = l => l > REAL ? Math.round(l) : l < MIN ? `menos de ${MIN}` : f2(l).slice(0, -1);
const cuenta = q => { const a = q.filter(r => r.agua !== 'seco').length, s = q.length - a; return [a && `${a} con agua`, s && `${s} sin agua`].filter(Boolean).join(' y ') };
const recientes = () => gente.filter(r => Date.now() - new Date(r.fecha) < 48 * 36e5);
function fichaBarrio(b) {
  if (!b.n5) return '<p>No hay datos de hogares para estimar este barrio.</p>';
  const [a, m] = [b.n5, b.n50], hoy = redondo(Math.round(enBarrio(b, HOY))), botones = [...new Set([a, m])].filter(l => l >= MIN && l <= MAX).map(l => `<button type="button" data-ir="${l}">Ver ${corta(l)} m</button>`).join('');
  const p = a > MAX ? `<p>Para que el agua llegue a las primeras casas, el río tendría que subir a unos <b>${corta(a)} m</b>, ${Math.round(a - RECORD)} más que el récord de 1983. Es improbable.</p>`
    : `<p>El agua llega a las primeras casas con el río a unos <b>${corta(a)} m</b>${corta(m) === corta(a) ? ' y casi al mismo tiempo a la mitad del barrio' : ` y a la mitad con <b>${corta(m)} m</b>`}.${a > REAL ? ' Es improbable.' : ''}</p>`;
  const q = recientes().filter(r => r.b === b.id), v = q.length ? `<p>Reportes de vecinos en las últimas 48 h: ${cuenta(q)}.</p>` : '';
  return `${p}${v}${botones ? `<div class="fila">${botones}</div>` : ''}<p class="nota">${hoy >= 5 ? `Con el nivel ${DEL}, unos ${miles(hoy)} de sus ${miles(b.h)} hogares.` : `Tiene ${miles(b.h)} hogares.`} Es una estimación, con un error de 1 m. No cuenta los raudales.</p>`;
}

// ---------- Globos ----------
const globo = new maplibregl.Popup({maxWidth: '310px', offset: 10, focusAfterOpen: false, closeOnClick: false});
globo.on('close', () => map.setFilter('barrioSel', ['==', ['id'], -1]));
// Corre el mapa para que el globo entre entero: en el teléfono entre el buscador, los botones y la hoja; en la computadora, entre la barra de arriba, la regla y los créditos
function acomodar() {
  document.body.classList.add('globo');
  const g = globo.getElement().getBoundingClientRect(), der = innerWidth - (chico.matches ? 64 : 100), aba = innerHeight - (chico.matches ? hoja.baja + 10 : 52);
  const izq = chico.matches ? 10 : panel.getBoundingClientRect().right + 12;
  const dx = g.right > der ? g.right - der : g.left < izq ? g.left - izq : 0, dy = g.top < 70 ? g.top - 70 : g.bottom > aba ? g.bottom - aba : 0;
  if (dx || dy) map.panBy([dx, dy], {duration: quieto ? 0 : 300});
}
globo.on('close', () => document.body.classList.remove('globo'));
const abrir = (c, h, ancla) => { globo.options.anchor = ancla; globo.setLngLat(c).setHTML(`<div class="pop">${h}</div>`).addTo(map); acomodar(); for (const b of globo.getElement().querySelectorAll('[data-ir]')) b.onclick = () => { deslizar(+b.dataset.ir, 1100); if (chico.matches) plegar(false) }; const r = globo.getElement().querySelector('[data-rep]'); if (r) r.onclick = () => reportarEn(c) };
function contar(lo, la) {
  const p = enPunto(lo, la); if (!p) return;
  const b = barrioEn(lo, la), l = p.n, t = l > REAL ? Math.round(l) : f2(Math.round(l * 10) / 10).slice(0, -1); let h;
  if (l < 1.9) h = '<p>Acá siempre hay agua: es parte del río, un arroyo o una laguna.</p>';
  else if (l <= HOY) h = p.visto > 200 ? `<p>${U === FOTO && ATRASO <= 0 ? 'Hoy está bajo agua, según el satélite' : `El satélite lo vio bajo agua el 19/12, y ${CUANDO} el río ${ATRASO > 0 ? 'estaba' : 'está'} en ${f2(ULTIMO)} m`}. Se habría inundado con el río cerca de los <b>${t} m</b>.</p>` : p.visto > 60 ? '<p>Las autoridades lo reportaron inundado en diciembre, aunque el satélite no lo ve entre las casas.</p>' : `<p>Es probable que tenga agua con el nivel ${DEL}: por la altura del terreno, se inunda con el río cerca de los <b>${t} m</b>. El satélite no puede confirmarlo.</p>`;
  else if (l <= REAL) h = `<p>${p.visto > 200 ? 'El satélite lo vio bajo agua el 19/12. ' : ''}El agua llegaría acá con el río cerca de los <b>${t} m</b>, ${f2(l - HOY).slice(0, -1)} m más que ${CUANDO}. El error ronda 1 m.</p><button type="button" data-ir="${Math.min(REAL, Math.ceil(l * 20) / 20 + .05).toFixed(2)}">Subir el río hasta acá</button>`;
  else h = `<p>Para que el agua llegue acá, el río tendría que subir a unos <b>${t} m</b>: ${Math.round(l - RECORD)} m más que el récord de 1983. Es improbable.</p>${l + .5 <= MAX ? `<button type="button" data-ir="${Math.ceil(l * 2) / 2 + .5}">Subir el río hasta acá</button>` : ''}`;
  const v = b ? redondo(Math.round(enBarrio(b, nivel))) : 0;
  if (b) map.setFilter('barrioSel', ['==', ['id'], b.id]);
  const s = b && b.h ? `<p class="nota">El barrio tiene ${miles(b.h)} hogares${v ? `. Con ${metros(nivel)} m, el agua alcanza unos ${miles(v)}` : ''}.</p>` : '';
  const cerca = recientes().filter(r => Math.hypot((r.lon - lo) * 100600, (r.lat - la) * 110800) < 200), w = cerca.length ? `<p>Reportes de vecinos a menos de 200 m: ${cuenta(cerca)}.</p>` : '';
  const ult = b?.id; abrir([lo, la], `<h3>${b ? `${esc(b.n)}, ${esc(b.d)}` : 'Este punto'}</h3>${h}${w}${s}${reporta && l >= 1.9 ? '<button type="button" class="dos" data-rep>Reportar cómo está ahora</button>' : ''}`); if (ult !== undefined) map.setFilter('barrioSel', ['==', ['id'], ult]);
}
const NOM = {i: 'Inundado', c: 'Cerrado', r: 'En riesgo'};
const fichaLugar = l => `<h3>${esc(l[0])}</h3><p class="nota">${NOM[l[4]]} · ${esc(l[1])}</p><p>${esc(l[5])}</p><p class="nota"><a href="${esc(l[7])}" target="_blank" rel="noopener">${esc(l[6])}</a></p>`;
const llegar = (la, lo) => `<a href="https://www.google.com/maps/dir/?api=1&amp;destination=${la},${lo}" target="_blank" rel="noopener">Cómo llegar</a>`;
const fichaRef = r => `<h3>${esc(r[0])}</h3><p>Refugio${+r[1] ? ` con ${miles(+r[1])} familias` : ''}.${r[4] ? ` ${esc(r[4])}` : ''} ${llegar(r[2], r[3])}</p><p class="nota">Portal Municipal de Emergencia, 19/12</p>`;
const mojado = p => (enPunto(p[3], p[2])?.n ?? 99) <= HOY;       // puntos de ayuda que el propio mapa marca bajo agua
const fichaPunto = (p, que) => `<h3>${esc(p[0])}</h3><p>${que}${p[4] ? `. ${esc(p[4])}` : ''}.${p[1] ? ` ${esc(p[1])}.` : ''} ${llegar(p[2], p[3])}</p>${mojado(p) ? '<p>El mapa marca agua en esta zona. Confirmá antes de ir.</p>' : ''}<p class="nota">Portal Municipal de Emergencia, ${AYUDA.fecha}</p>`;

// ---------- Lugares y refugios ----------
const REFS = REF.split('\n').map(r => r.split('|'));
function icono(nombre, fondo, dibujo, forma) {
  const k = 3, t = 30, c = document.createElement('canvas'); c.width = c.height = t * k; const g = c.getContext('2d'); g.scale(k, k);
  g.beginPath(); if (forma) g.roundRect(4, 4, 22, 22, 6); else g.arc(15, 15, 11, 0, 7);
  g.fillStyle = fondo; g.fill(); g.lineWidth = 2; g.strokeStyle = '#fff'; g.stroke();
  g.fillStyle = g.strokeStyle = '#fff'; g.lineWidth = 2; g.lineCap = g.lineJoin = 'round'; g.beginPath(); dibujo(g);
  if (map.hasImage(nombre)) map.removeImage(nombre); map.addImage(nombre, g.getImageData(0, 0, t * k, t * k), {pixelRatio: k});
}
const puntos = (a, f) => ({type: 'FeatureCollection', features: a.map((x, i) => ({type: 'Feature', id: i, properties: {i, ...f(x)}, geometry: {type: 'Point', coordinates: f(x).c}}))});
function ponerPuntos() {
  const onda = g => { for (const y of [12, 18]) { g.moveTo(9, y); g.bezierCurveTo(11, y - 4, 13, y - 4, 15, y); g.bezierCurveTo(17, y + 4, 19, y + 4, 21, y) } g.stroke() };
  icono('i', '#c5351a', onda); icono('c', '#13222c', g => { g.moveTo(10, 15); g.lineTo(20, 15); g.lineWidth = 3.4; g.stroke() }); icono('r', '#96640a', g => { g.moveTo(15, 9.5); g.lineTo(15, 16); g.moveTo(15, 20); g.lineTo(15, 20.1); g.lineWidth = 2.8; g.stroke() });
  icono('ref', '#1e6b46', g => { g.moveTo(9.5, 15); g.lineTo(15, 9.5); g.lineTo(20.5, 15); g.moveTo(11.5, 14); g.lineTo(11.5, 20); g.lineTo(18.5, 20); g.lineTo(18.5, 14); g.stroke() }, true);
  map.addSource('rep', {type: 'geojson', data: puntos(LUGARES, l => ({c: [l[3], l[2]], t: l[4], n: l[0]}))});
  map.addSource('ref', {type: 'geojson', data: puntos(REFS, r => ({c: [+r[3], +r[2]], n: r[0]}))});
  const tam = ['interpolate', ['linear'], ['zoom'], 10, .62, 13, 1];
  map.addLayer({id: 'ref', type: 'symbol', source: 'ref', layout: {'icon-image': 'ref', 'icon-size': tam, 'icon-allow-overlap': true, visibility: 'none'}});
  map.addLayer({id: 'rep', type: 'symbol', source: 'rep', layout: {'icon-image': ['get', 't'], 'icon-size': tam, 'icon-allow-overlap': true, 'text-field': ['step', ['zoom'], '', 12.2, ['get', 'n']], 'text-font': ['Barlow Semibold', 'Barlow'], 'text-size': 13.5, 'text-anchor': 'left', 'text-offset': [1.15, 0], 'text-optional': true, 'text-max-width': 11}, paint: {'text-color': P.texto, 'text-halo-color': P.halo, 'text-halo-width': 1.8}});
  for (const id of ['rep', 'ref']) { map.on('mouseenter', id, () => { map.getCanvas().style.cursor = 'pointer' }); map.on('mouseleave', id, () => { map.getCanvas().style.cursor = '' }) }
}
map.on('click', e => {
  globo.remove();                                              // se cierra acá y no sola, así el mismo toque puede abrir otra
  if (cierra) return void (cierra = false);                    // ese toque era para cerrar el menú de capas
  if (marcando) return marcar([e.lngLat.lng, e.lngLat.lat]);
  if (chico.matches && (hoja.estado === 'media' || hoja.estado === 'alta')) return plegar(false);
  const c = ['gente', 'rep', 'ref'].filter(i => map.getLayer(i)), q = c.length ? map.queryRenderedFeatures([[e.point.x - 6, e.point.y - 6], [e.point.x + 6, e.point.y + 6]], {layers: c})[0] : null;
  if (!q) return contar(e.lngLat.lng, e.lngLat.lat);
  abrir(q.geometry.coordinates, {gente: () => fichaGente(gente[q.properties.i]), rep: () => fichaLugar(LUGARES[q.properties.i]), ref: () => fichaRef(REFS[q.properties.i])}[q.layer.id]());
});
if (matchMedia('(hover:hover) and (pointer:fine)').matches) {
  map.on('mousemove', e => {
    const p = enPunto(e.lngLat.lng, e.lngLat.lat), c = $('cursor');
    c.hidden = !p || p.n < 1.9 || map.isMoving();
    if (!c.hidden) { c.textContent = p.n > REAL ? `Haría falta un río de ~${Math.round(p.n)} m` : `Se inunda con ~${f2(p.n).slice(0, -1)} m`; c.style.transform = `translate(${e.originalEvent.clientX + 16}px,${e.originalEvent.clientY + 14}px)` }
  });
  $('mapa').addEventListener('mouseleave', () => { $('cursor').hidden = true }); map.on('movestart', () => { $('cursor').hidden = true });
}

// ---------- Capas ----------
const ver = (id, s) => map.setLayoutProperty(id, 'visibility', s ? 'visible' : 'none');
let pendiente = null, armado = false;                                            // hasta que el mapa esté armado solo se anota lo elegido
function aplicarCapas() {
  foto = document.querySelector('[name=fondo]:checked').value;
  if (!armado) return;
  ver('rep', $('cRep').checked); ver('ref', $('cRef').checked); if (map.getLayer('gente')) ver('gente', $('cGen').checked); ver('edif3', $('c3d').checked);
  for (const f in FOTOS) ver(f, foto === f);
  for (const id of ['bMed', 'bGra']) ver(id, !foto);
  for (const id of ['vChi', 'vMed', 'vGra']) map.setPaintProperty(id, 'line-opacity', foto ? ['interpolate', ['linear'], ['zoom'], 12, .34, 15.5, .12] : 1);
  $('sello').hidden = !foto; if (foto) $('sello').textContent = FOTOS[foto].dice;
  rotulos();
  map.triggerRepaint();
}
$('cRep').onchange = $('cRef').onchange = aplicarCapas;
$('c3d').onchange = e => { aplicarCapas(); map.easeTo(e.target.checked ? {pitch: 58, bearing: -18, zoom: Math.max(map.getZoom(), 15), duration: quieto ? 0 : 900} : {pitch: 0, bearing: 0, duration: quieto ? 0 : 700}) };
document.querySelectorAll('[name=fondo]').forEach(r => r.onchange = aplicarCapas);

// ---------- Tarjetas sobre el mapa, de a una por vez ----------
let cierra = false, vuelve = null;
const BOTON = {capas: $('bCapas'), info: $('bInfo2'), historia: $('bHist'), reportar: $('bRep')};
const abierta = () => Object.keys(BOTON).find(k => !$(k).hidden);
function tarjeta(id) {                                         // abre esa y cierra las demás; sin nombre, las cierra todas
  if (abierta() === 'historia' && id !== 'historia' && anio !== null) deslizar(HOY);
  for (const k in BOTON) { $(k).hidden = k !== id; BOTON[k].setAttribute('aria-expanded', k === id) }
  document.body.classList.toggle('reportando', id === 'reportar');
  if (id !== 'info' && location.hash === '#proyecto') history.replaceState(null, '', location.pathname + location.search);
  if (id && chico.matches) plegar(false);
}
const cerrarTarjeta = () => { tarjeta(); vuelve?.focus({preventScroll: true}) };
for (const k of ['capas', 'historia']) BOTON[k].onclick = () => { vuelve = BOTON[k]; tarjeta($(k).hidden ? k : null); if (k === 'historia' && !$(k).hidden) dibujarAnios() };
for (const x of ['capasX', 'infoX', 'histX']) $(x).onclick = cerrarTarjeta;
// Un toque afuera cierra capas e información. Las crecidas históricas quedan, para poder mover el mapa
addEventListener('pointerdown', e => { const k = abierta(); cierra = !!k && k !== 'historia' && !e.target.closest('#capas,#info,#reportar,#bCapas,#bRep'); if (cierra) tarjeta() }, true);
addEventListener('keydown', e => { if (e.key === 'Escape') { if (abierta()) cerrarTarjeta(); else if (apartado && !e.target.value) ir('mapa') } });

// ---------- Apartados: Novedades, Gráficos, Barrios y Emergencias ----------
// Cada uno tiene su dirección (#graficos), así se puede compartir y el botón Atrás vuelve al mapa
const APARTADOS = {novedades: 'Novedades', graficos: 'Gráficos', barrios: 'Barrios', emergencias: 'Emergencias'};
const PARTES = {refugios: 'a-refugios', ayuda: 'a-salud', donar: 'a-donar'};          // direcciones de antes, que siguen andando
function mostrar(k) {                                          // vacío es el mapa
  const cambia = k !== apartado; apartado = k;
  $('datos').hidden = !k; document.body.classList.toggle('viendo', !!k);
  for (const x in APARTADOS) $('s-' + x).hidden = x !== k;
  document.querySelectorAll('#nav li a').forEach(a => a.dataset.ap === (k || 'mapa') ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  for (const id of ['mapa', 'panel', 'regla', 'busca']) $(id).inert = !!k;
  document.title = `${k ? APARTADOS[k] + ' · ' : ''}Inundaciones · Gran Asunción en Vivo`;
  if (!k || !cambia) return;
  tarjeta(); globo.remove(); $('cursor').hidden = true; $('datos').scrollTop = 0; $('datos').focus({preventScroll: true});
  if (k === 'graficos') { dibujarSerie(); dibujarAnios() } else if (k === 'barrios') ranking(); else if (k === 'emergencias') pintarAyuda(); else pintarGente();
}
function ruta() {
  const k = location.hash.slice(1);
  if (k in APARTADOS) mostrar(k); else if (k in PARTES) { mostrar('emergencias'); $(PARTES[k]).scrollIntoView() } else { mostrar(''); if (k === 'proyecto') tarjeta('info') }
}
function ir(k) {
  if (k === 'mapa') { tarjeta(); plegar(false) }
  if ((location.hash.slice(1) || 'mapa') !== k) history.pushState(null, '', k === 'mapa' ? location.pathname + location.search : '#' + k);
  ruta();
}
addEventListener('popstate', ruta);
document.addEventListener('click', e => { const a = e.target.closest('[data-ap]'); if (a && !e.ctrlKey && !e.metaKey && !e.shiftKey) { e.preventDefault(); vuelve = a; ir(a.dataset.ap) } });
document.querySelectorAll('[data-a]').forEach(b => b.onclick = () => $(b.dataset.a).scrollIntoView({behavior: quieto ? 'auto' : 'smooth'}));
document.querySelectorAll('[data-mapa]').forEach(b => b.onclick = () => { ir('mapa'); if (b.dataset.mapa === 'anio') { vuelve = BOTON.historia; tarjeta('historia'); dibujarAnios() } });
$('novT').textContent = `Novedades del ${NOVEDADES.fecha}`;
$('novL').innerHTML = NOVEDADES.lista.map(([t, m, u]) => `<li><p>${esc(t)}</p><a href="${esc(u)}" target="_blank" rel="noopener">${esc(m)}</a></li>`).join('');
$('lugL').innerHTML = LUGARES.map((l, i) => `<li><h3>${esc(l[0])}</h3><span class="est-${l[4]}">${NOM[l[4]]}</span><p>${esc(l[5])}</p><p class="nota">${esc(l[1])} · <a href="${esc(l[7])}" target="_blank" rel="noopener">${esc(l[6])}</a> · <button type="button" class="enlace" data-i="${i}">Ver en el mapa</button></p></li>`).join('');
$('lugL').onclick = e => { const b = e.target.closest('[data-i]'); if (b) { const l = LUGARES[b.dataset.i]; irA([l[3], l[2]], () => fichaLugar(l)) } };
const irA = (p, ficha) => { const ya = () => volar(p, () => abrir(p, ficha())); ir('mapa'); if (armado) ya(); else pendiente = ya };
{
  const orden = [...REFS, ...REFSIN.split('\n').map(r => r.split('|'))].map((r, i) => ({r, i, k: llano(r[0])})).sort((a, b) => b.r[1] - a.r[1]);   // los que no tienen lugar van sin botón
  let todos = false;
  const pintar = () => { const t = llano($('refQ').value.trim()), q = orden.filter(x => x.k.includes(t)), tope = todos || t ? q.length : 12; $('refMas').hidden = q.length <= tope; $('refMas').textContent = `Ver los ${q.length} refugios`; $('refL').innerHTML = q.slice(0, tope).map(({r, i}) => { const h = `<b>${esc(r[0])}</b>${+r[1] ? `<span>${miles(+r[1])} familias</span>` : ''}`; return r[2] ? `<li><button type="button" data-i="${i}">${h}</button></li>` : `<li><div>${h}<small>Sin ubicación publicada</small></div></li>` }).join('') || '<li class="nota">Ningún refugio con ese nombre.</li>' };
  $('refDice').textContent = `${orden.length} refugios con ${miles(orden.reduce((s, x) => s + +x.r[1], 0))} familias, al 19 de diciembre. El portal municipal publica la ubicación de ${REFS.length}: tocá uno para verlo en el mapa.`;
  $('refQ').oninput = pintar; $('refMas').onclick = () => { todos = true; pintar() }; pintar();
  $('refL').onclick = e => { const b = e.target.closest('[data-i]'); if (b) { const r = REFS[b.dataset.i]; irA([+r[3], +r[2]], () => fichaRef(r)) } };
  $('refMapa').textContent = `Ver los ${REFS.length} en el mapa`; $('refMapa').onclick = () => { $('cRef').checked = true; aplicarCapas(); ir('mapa') };
  document.querySelectorAll('.ayF').forEach(x => x.textContent = AYUDA.fecha);
  $('dinL').innerHTML = AYUDA.dinero.map(([n, v, u]) => `<li><a href="${u}" target="_blank" rel="noopener"><b>${esc(n)}</b><span>${esc(v)}</span></a></li>`).join('');
}
function pintarAyuda() {                                       // cada vez que se abre: el aviso de agua depende del nivel
  for (const [id, q, que] of [['salL', AYUDA.salud, 'Dispensario municipal'], ['donL', AYUDA.donar, 'Punto de donación']]) {
    $(id).innerHTML = q.map((p, i) => `<li><button type="button" data-i="${i}"><b>${esc(p[0])}</b><small>${[p[4], p[1]].filter(Boolean).map(esc).join('. ')}${mojado(p) ? ' <i class="ojo">El mapa marca agua en la zona: confirmá antes de ir.</i>' : ''}</small></button></li>`).join('');
    $(id).onclick = e => { const b = e.target.closest('[data-i]'); if (b) { const p = q[b.dataset.i]; irA([p[3], p[2]], () => fichaPunto(p, que)) } };
  }
}

// ---------- Mi ubicación: se usa en el momento y no se guarda ni se manda a ningún lado ----------
let yo = null, reloj = 0;
const avisar = (t, ms = 5000) => { clearTimeout(reloj); $('aviso').hidden = !t; $('aviso').textContent = t; if (t && ms) reloj = setTimeout(() => avisar(''), ms) };
$('bAca').onclick = () => {
  if (!navigator.geolocation) return avisar('Este navegador no da la ubicación. Podés buscar tu barrio o tocar el mapa.');
  avisar('Buscando tu ubicación…', 0);
  navigator.geolocation.getCurrentPosition(p => {
    const c = [p.coords.longitude, p.coords.latitude];
    if (!armado || c[0] < O || c[0] > E || c[1] < S || c[1] > N) return avisar(armado ? 'Estás fuera de la zona que cubre este mapa.' : 'El mapa todavía está cargando. Probá de nuevo en unos segundos.');
    avisar('');
    if (!yo) { const d = document.createElement('div'); d.className = 'yo'; yo = new maplibregl.Marker({element: d}) }
    yo.setLngLat(c).addTo(map); volar(c, () => contar(...c));
  }, e => avisar(e.code === 1 ? 'No hay permiso para ver tu ubicación. Podés buscar tu barrio o tocar el mapa.' : 'No se pudo encontrar tu ubicación. Podés buscar tu barrio o tocar el mapa.'), {enableHighAccuracy: true, timeout: 12000, maximumAge: 60000});
};

// ---------- Reportes de vecinos ----------
// Van a un servicio aparte (carpeta reportes/) y aparecen acá recién cuando alguien los analiza y los autoriza.
const AGUA = {seco: 'Sin agua', piso: 'Moja el piso', tobillo: 'Al tobillo', rodilla: 'A la rodilla', cintura: 'A la cintura', mas: 'Más arriba'};
const DICE = {seco: 'Sin agua', piso: 'El agua moja el piso', tobillo: 'Agua al tobillo', rodilla: 'Agua a la rodilla', cintura: 'Agua a la cintura', mas: 'Agua por encima de la cintura'};
const hace = f => { const m = Math.max(0, (Date.now() - new Date(f)) / 6e4); return m < 2 ? 'recién' : m < 60 ? `hace ${Math.round(m)} min` : m < 1440 ? `hace ${Math.round(m / 60)} h` : m < 2880 ? 'hace 1 día' : `hace ${Math.floor(m / 1440)} días` };
const lugarDe = r => { const b = barrios.find(x => x.id === r.b); return b ? `${b.n}, ${b.d}` : 'Lugar marcado en el mapa' };
// Un mismo lugar puede tener varios reportes: vale el último y los demás quedan atrás
function ordenar(lista) {
  const m = new Map();
  for (const r of lista) { if (!AGUA[r.agua]) continue; const k = `${r.lat},${r.lon}`, y = m.get(k); if (y) y.antes.push(r); else m.set(k, {...r, antes: [], b: barrioEn(r.lon, r.lat)?.id}) }
  gente = [...m.values()];
}
function fichaGente(r) {
  const p = enPunto(r.lon, r.lat), hay = r.agua !== 'seco', mapa = p ? p.n <= HOY : hay, u = `${esc(PUBLICO)}fotos/${esc(r.id)}.jpg`, n = r.antes.length;
  return `<h3>${DICE[r.agua]}</h3><p class="nota">${esc(lugarDe(r))} · ${hace(r.fecha)}</p><a class="foto" href="${u}" target="_blank" rel="noopener"><img src="${u}" alt="Foto mandada por un vecino"></a>${mapa !== hay ? `<p>El mapa lo calcula ${mapa ? 'con agua' : 'seco'}: ahí puede estar equivocado.</p>` : ''}<p class="nota">Reporte de un vecino, revisado antes de publicarse.${n ? ` Hay ${n} más de este lugar.` : ''}</p><button type="button" class="dos" data-rep>Reportar cómo está ahora</button>`;
}
function pintarGente() {
  $('genS').hidden = !reporta; if (!reporta) return;
  const q = recientes(); $('genD').textContent = q.length ? `${cuenta(q)} en las últimas 48 h. Cada uno se revisa antes de publicarse.` : 'Todavía no hay reportes en las últimas 48 h.';
  $('genL').innerHTML = gente.slice(0, 12).map((r, i) => `<li><button type="button" data-i="${i}"><b>${DICE[r.agua]}</b><span>${hace(r.fecha)}</span><small>${esc(lugarDe(r))}</small></button></li>`).join('');
}
$('genL').onclick = e => { const b = e.target.closest('[data-i]'); if (b) { const r = gente[b.dataset.i]; irA([r.lon, r.lat], () => fichaGente(r)) } };
const genteGeo = () => puntos(gente, r => ({c: [r.lon, r.lat], t: r.agua === 'seco' ? 'g-seco' : 'g-agua', n: AGUA[r.agua], v: Date.now() - new Date(r.fecha) > 48 * 36e5}));
async function traerGente() {
  if (!SERVICIO) return;
  // La lista es un archivo que se rehace al autorizar o borrar: las visitas no tocan el servicio. Antes del primero, el servicio dice si recibe
  const r = await fetch(PUBLICO + 'reportes.json'), d = r.ok ? await r.json() : {...await (await fetch(RECIBE)).json(), reportes: []};
  ordenar(d.reportes.map(({datos, ...r}) => ({...datos, ...r})));   // lo propio de la sección (agua) queda junto al lugar y la fecha
  const gota = (nombre, fondo, dibujo) => {                    // con punta, para no confundirlos con los avisos oficiales
    const k = 3, c = document.createElement('canvas'); c.width = 30 * k; c.height = 34 * k; const g = c.getContext('2d'); g.scale(k, k);
    g.beginPath(); g.arc(15, 14, 11, Math.PI * .8, Math.PI * .2); g.lineTo(15, 31.5); g.closePath(); g.fillStyle = fondo; g.fill(); g.lineWidth = 2; g.strokeStyle = '#fff'; g.lineJoin = 'round'; g.stroke();
    g.lineCap = 'round'; g.lineWidth = 2.2; g.beginPath(); dibujo(g); g.stroke(); map.addImage(nombre, g.getImageData(0, 0, c.width, c.height), {pixelRatio: k});
  };
  gota('g-agua', '#175f8c', g => { for (const y of [11.5, 16.5]) { g.moveTo(9, y); g.bezierCurveTo(11, y - 3.6, 13, y - 3.6, 15, y); g.bezierCurveTo(17, y + 3.6, 19, y + 3.6, 21, y) } });
  gota('g-seco', '#1e6b46', g => { g.moveTo(10.5, 14.5); g.lineTo(13.8, 17.8); g.lineTo(19.8, 10.8) });
  map.addSource('gente', {type: 'geojson', data: genteGeo()});
  map.addLayer({id: 'gente', type: 'symbol', source: 'gente', layout: {'icon-image': ['get', 't'], 'icon-size': ['interpolate', ['linear'], ['zoom'], 10, .62, 13, 1], 'icon-anchor': 'bottom', 'icon-allow-overlap': true, 'symbol-sort-key': ['-', 0, ['get', 'i']], 'text-field': ['step', ['zoom'], '', 13, ['get', 'n']], 'text-font': ['Barlow Semibold', 'Barlow'], 'text-size': 13.5, 'text-anchor': 'left', 'text-offset': [1.15, -1.4], 'text-optional': true}, paint: {'icon-opacity': ['case', ['get', 'v'], .6, 1], 'text-color': P.texto, 'text-halo-color': P.halo, 'text-halo-width': 1.8}});
  map.on('mouseenter', 'gente', () => { map.getCanvas().style.cursor = 'pointer' }); map.on('mouseleave', 'gente', () => { map.getCanvas().style.cursor = '' });
  reporta = !!d.abierto; document.body.classList.toggle('reporta', reporta);
  for (const x of ['bRep', 'repInv']) $(x).hidden = !reporta; $('lGen').hidden = !reporta && !gente.length;
  aplicarCapas(); pintarGente();
}
if (SERVICIO) {
  $('cGen').onchange = aplicarCapas; $('repX').onclick = cerrarTarjeta;
  $('repA').innerHTML = Object.entries(AGUA).map(([k, t]) => `<label><input type="radio" name="agua" value="${k}"><span>${t}</span></label>`).join('');
  let imagen = null, tapas = [], datosFoto = {}, donde = null, conGps = false, pin = null;
  const lienzo = $('repFoto'), error = (t, campo) => { $('repE').hidden = !t; $('repE').textContent = t; if (t) (campo ?? $('repE')).scrollIntoView({block: 'center', behavior: quieto ? 'auto' : 'smooth'}) };
  const redonda = x => Math.round(x * 2000) / 2000;            // unos 50 m: el lugar exacto no sale del teléfono
  const abrirReporte = de => {
    vuelve = de ?? vuelve; if (apartado) ir('mapa'); tarjeta('reportar');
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

  const dentro = c => c[0] >= O && c[0] <= E && c[1] >= S && c[1] <= N;
  const dice = t => { $('repLu').hidden = !t; $('repLu').textContent = t };
  const fijar = (c, como) => {
    donde = c; conGps = como === 'gps'; const b = barrioEn(...c); error('');
    $('repAca').setAttribute('aria-pressed', como === 'gps'); $('repMar').setAttribute('aria-pressed', como !== 'gps');
    if (!pin) { const d = document.createElement('div'); d.className = 'pin'; pin = new maplibregl.Marker({element: d, anchor: 'bottom', draggable: true}); pin.on('dragend', () => { const {lng, lat} = pin.getLngLat(); if (dentro([lng, lat])) fijar([lng, lat]); else pin.setLngLat(donde) }) }
    pin.setLngLat(c).addTo(map); dice(b ? `${b.n}, ${b.d}` : 'Lugar marcado en el mapa');
  };
  const dejarDeMarcar = () => { marcando = false; $('marcar').hidden = true; document.body.classList.remove('marcando') };
  marcar = c => { if (!dentro(c)) return avisar('Ese lugar queda fuera del mapa.'); dejarDeMarcar(); fijar(c); abrirReporte() };
  reportarEn = c => { globo.remove(); fijar(c); abrirReporte() };
  $('repMar').onclick = () => { tarjeta(); marcando = true; $('marcar').hidden = false; document.body.classList.add('marcando') };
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
    const agua = document.querySelector('[name=agua]:checked')?.value;
    if (!donde) return error('Falta tu ubicación. También podés marcar tu zona en el mapa.', $('repAca'));
    if (!agua) return error('Falta elegir hasta dónde llega el agua.', $('repA'));
    if (!imagen) return error('Falta la foto: sin ella no se puede comprobar el reporte.', $('repSub'));
    if (!$('repS').checked) return error('Falta confirmar que la foto es de ahora y no muestra datos personales.', $('repS'));
    const b = $('repOk'); b.disabled = true; b.textContent = 'Enviando…';
    try {
      const d = new FormData(), lat = redonda(donde[1]), lon = redonda(donde[0]); d.append('lat', lat); d.append('lon', lon); d.append('agua', agua);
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

// ---------- Buscador ----------
let hallados = [], sel = 0;
const volar = (c, alLlegar) => { if (chico.matches) plegar(false); map.once('moveend', alLlegar); map.easeTo({center: c, zoom: Math.max(15.5, Math.min(16.5, map.getZoom())), duration: quieto ? 0 : 900}) };
const q = $('q'), res = $('res');
const cerrar = () => { res.hidden = true; q.setAttribute('aria-expanded', 'false') };
const elegir = x => {
  if (!x) return; cerrar(); q.value = x.n; q.blur(); if (chico.matches) plegar(false);
  if (x.b) return irBarrio(x.b);
  if (!armado) { pendiente = () => elegir(x); return }
  volar(x.c, () => { if (x.f) abrir(x.c, x.f()); else contar(...x.c) });
};
const pintar = () => { res.innerHTML = hallados.map((x, i) => `<li role="option" aria-selected="${i === sel}" data-i="${i}"><span>${esc(x.n)}</span><small>${esc(x.t)}</small></li>`).join('') || '<li>Sin resultados</li>'; res.hidden = false; q.setAttribute('aria-expanded', 'true') };
q.oninput = () => {
  const t = llano(q.value.trim()); if (t.length < 2) return cerrar();
  const p = lugares.map(x => { const i = x.k.indexOf(t); return i < 0 ? null : [(i === 0 ? 0 : x.k[i - 1] === ' ' ? 1 : 2) + x.p + x.k.length / 200, x] }).filter(Boolean).sort((a, b) => a[0] - b[0]);
  const ya = new Set(); hallados = p.map(x => x[1]).filter(x => !ya.has(x.k + x.t) && ya.add(x.k + x.t)).slice(0, 7); sel = 0; pintar();
};
q.onkeydown = e => { if (e.key === 'Enter') elegir(hallados[sel]); else if (e.key === 'Escape') cerrar(); else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { if (!hallados.length) return; e.preventDefault(); sel = (sel + (e.key === 'ArrowDown' ? 1 : hallados.length - 1)) % hallados.length; pintar() } };
res.onpointerdown = e => { const l = e.target.closest('[data-i]'); if (l) { e.preventDefault(); elegir(hallados[+l.dataset.i]) } };
q.onblur = () => setTimeout(cerrar, 120);

// ---------- Hoja del teléfono ----------
// Cuatro alturas: mini (solo el nivel), baja (nivel y regla), media y alta. Se arrastra desde cualquier parte y sigue al dedo;
// al soltar va a la altura más cercana de adonde iba. Arriba del todo, el contenido se desplaza como siempre.
const panel = $('panel'), resto = $('resto');
const hoja = {y: 0, v: 0, cuadro: 0, puntos: {}, estado: 'baja', baja: 140};      // y: cuánto está corrida hacia abajo, en píxeles
const mover = y => { hoja.y = y; panel.style.transform = `translateY(${y}px)` };
function medir() {
  if (!chico.matches) return;
  const h = panel.offsetHeight, aba = parseFloat(getComputedStyle(panel).paddingBottom) || 0, mini = $('regla').offsetTop + 2 + aba;
  hoja.baja = $('regla').offsetTop + $('regla').offsetHeight + 26 + aba; raiz.style.setProperty('--baja', hoja.baja + 'px');
  hoja.puntos = {alta: 0, media: h - Math.round(Math.max(hoja.baja + 190, innerHeight * .52)), baja: h - hoja.baja, mini: h - mini};
  if (hoja.puntos.media < 60) delete hoja.puntos.media;
  if (!hoja.cuadro && !gesto) { if (!(hoja.estado in hoja.puntos)) hoja.estado = 'alta'; mover(hoja.puntos[hoja.estado]) }
}
function soltar(n, v = 0) {                                    // resorte sin rebote, que sale con la velocidad del dedo
  cancelAnimationFrame(hoja.cuadro); hoja.cuadro = 0; hoja.estado = n; panel.dataset.alto = n;
  $('asa').setAttribute('aria-expanded', n === 'media' || n === 'alta'); if (n !== 'alta') resto.scrollTo({top: 0, behavior: quieto ? 'auto' : 'smooth'});
  const a = hoja.puntos[n], w = 2 * Math.PI / .34; let t0 = performance.now(); hoja.v = v;
  if (quieto || document.hidden) return mover(a);
  const paso = t => {
    let k = Math.min(.05, Math.max(0, (t - t0) / 1000)), y = hoja.y; t0 = t;
    for (; k > 0; k -= .004) { const d = Math.min(k, .004); hoja.v += (-w * w * (y - a) - 2 * w * hoja.v) * d; y += hoja.v * d }
    const fin = Math.abs(y - a) < .5 && Math.abs(hoja.v) < 10; mover(fin ? a : Math.max(0, y)); hoja.cuadro = fin ? 0 : requestAnimationFrame(paso);
  };
  hoja.cuadro = requestAnimationFrame(paso);
}
const plegar = a => { if (chico.matches && a !== (hoja.estado === 'media' || hoja.estado === 'alta')) soltar(a ? 'media' in hoja.puntos ? 'media' : 'alta' : 'baja') };
let gesto = null;
function tocar(x, y, en) {
  gesto = {x, y, en, y0: hoja.y, modo: hoja.cuadro ? 'hoja' : '', pasos: [[performance.now(), y]]};
  cancelAnimationFrame(hoja.cuadro); hoja.cuadro = 0;          // se puede agarrar mientras se mueve
}
function seguir(x, y) {                                        // devuelve true si el gesto es nuestro y no del navegador
  const g = gesto, dx = x - g.x, dy = y - g.y, arriba = hoja.estado === 'alta' && resto.contains(g.en);
  if (!g.modo) {
    const tira = arriba && resto.scrollTop <= 0 && dy > 0 && dy > Math.abs(dx);
    if (!tira && Math.hypot(dx, dy) < 6) return false;
    if (Math.abs(dx) > Math.abs(dy)) g.modo = tabla.contains(g.en) ? 'regla' : 'nada';
    else if (arriba && !tira) g.modo = 'nada'; else { g.modo = 'hoja'; g.x = x; g.y = y }
  }
  if (g.modo === 'regla') { frenar(); poner(desdePunto({clientX: x})) }
  if (g.modo === 'hoja') {
    const t = performance.now(), max = hoja.puntos.mini, n = g.y0 + y - g.y, pasa = n - max;
    mover(pasa > 0 ? max + pasa * 55 / (55 + pasa) * .55 : Math.max(0, n));      // más abajo del mínimo ofrece resistencia
    g.pasos.push([t, y]); while (g.pasos.length > 2 && t - g.pasos[0][0] > 90) g.pasos.shift();
  }
  return g.modo === 'regla' || g.modo === 'hoja';
}
function dejar() {                                             // devuelve true si hubo gesto y no un toque
  const g = gesto; gesto = null; if (!g) return false;
  if (g.modo === 'hoja') {
    const [a, b] = [g.pasos[0], g.pasos.at(-1)], v = performance.now() - b[0] > 80 || b[0] === a[0] ? 0 : (b[1] - a[1]) / (b[0] - a[0]) * 1000;
    const meta = hoja.y + v * .3; soltar(Object.entries(hoja.puntos).sort((p, q) => Math.abs(p[1] - meta) - Math.abs(q[1] - meta))[0][0], v);
  }
  return g.modo === 'hoja' || g.modo === 'regla';
}
panel.addEventListener('touchstart', e => { if (!chico.matches) return; if (e.touches.length > 1) { dejar(); return } tocar(e.touches[0].clientX, e.touches[0].clientY, e.target) }, {passive: true});
panel.addEventListener('touchmove', e => { if (gesto && seguir(e.touches[0].clientX, e.touches[0].clientY) && e.cancelable) e.preventDefault() }, {passive: false});
panel.addEventListener('touchend', e => {
  if (!gesto) return; const {en, x} = gesto;
  if (dejar()) { if (e.cancelable) e.preventDefault() } else if (tabla.contains(en)) { e.preventDefault(); deslizar(desdePunto({clientX: x}), 260) }
});
panel.addEventListener('touchcancel', dejar);
{ // con el mouse, en una ventana angosta
  const ir = e => { if (gesto) seguir(e.clientX, e.clientY) };
  const fin = () => { removeEventListener('pointermove', ir); removeEventListener('pointerup', fin); if (dejar()) addEventListener('click', e => { e.stopPropagation(); e.preventDefault() }, {capture: true, once: true}) };
  panel.addEventListener('pointerdown', e => { if (!chico.matches || e.pointerType !== 'mouse' || e.button || e.target.closest('#tabla')) return; tocar(e.clientX, e.clientY, e.target); addEventListener('pointermove', ir); addEventListener('pointerup', fin) });
}
const alternar = () => hoja.estado === 'mini' ? soltar('baja') : plegar(hoja.estado === 'baja');
$('asa').onclick = alternar; $('lectura').onclick = e => { if (chico.matches && !e.target.closest('button')) alternar() };
resto.addEventListener('focusin', e => { if (chico.matches && hoja.estado !== 'alta' && e.target.matches(':focus-visible')) soltar('alta') });
// Cada parte va a su lugar: en el teléfono el buscador queda arriba del mapa y la regla, adentro de la hoja
function ubicar() {
  const c = chico.matches;
  if (c) { document.body.append($('busca')); $('lectura').prepend(document.querySelector('h1')); $('lectura').after($('regla')) }
  else { $('cabeza').append(document.querySelector('h1'), $('busca')); panel.after($('regla')); panel.style.transform = ''; delete panel.dataset.alto }
  tabla.setAttribute('aria-orientation', c ? 'horizontal' : 'vertical'); medir(); dibujarRegla();
}
chico.addEventListener('change', ubicar); new ResizeObserver(medir).observe(panel);

// ---------- Cambio de tema ----------
document.querySelectorAll('[name=tema]').forEach(r => {
  r.checked = r.value === (raiz.dataset.theme ?? '');
  r.onchange = () => { if (r.value) raiz.dataset.theme = r.value; else delete raiz.dataset.theme; try { r.value ? localStorage.setItem('tema', r.value) : localStorage.removeItem('tema') } catch {} };
});
function tema() {
  document.querySelectorAll('meta[name=theme-color]').forEach((m, i) => { m.content = (raiz.dataset.theme ? oscuro() : i) ? '#171d21' : '#f2f1ed' });
  P = PAL[oscuro() ? 'oscuro' : 'claro']; raiz.toggleAttribute('data-oscuro', oscuro());
  if (!armado) return;
  for (const c of capas()) if (map.getLayer(c.id)) for (const [k, v] of Object.entries(c.paint ?? {})) if (/color/.test(k)) map.setPaintProperty(c.id, k, v);
  rotulos(); map.triggerRepaint();
}
function rotulos() {                                           // sobre la foto, los nombres van en blanco
  for (const id of ['tCalle', 'tAvda', 'tBarrio', 'tCiudad', 'rep', 'gente']) if (map.getLayer(id)) {
    map.setPaintProperty(id, 'text-color', foto ? '#fff' : P.texto); map.setPaintProperty(id, 'text-halo-color', foto ? 'rgba(8,18,24,.78)' : P.halo);
  }
}
const temaObs = new MutationObserver(tema); temaObs.observe(raiz, {attributes: true, attributeFilter: ['data-theme']});
matchMedia('(prefers-color-scheme:dark)').addEventListener('change', tema);

// ---------- Arranque ----------
const json = u => traer(u, V).then(r => { if (!r.ok) throw new Error(u); return r.json() });
const listo = new Promise(r => map.isStyleLoaded() ? r() : map.once('style.load', r));   // no espera a las teselas
const fuentes = Promise.race([new Promise(r => setTimeout(r, 3000)), Promise.all([document.fonts.load('500 16px Barlow'), document.fonts.load('600 16px Barlow'), document.fonts.load('700 27px "Barlow Semi Condensed"')]).catch(() => {})]);
ubicar(); leer(); ruta();
(async () => {
  const [, res0, geo, calles] = await Promise.all([leerNiveles(), json('datos/niveles.json'), json('datos/barrios.json'), json('datos/calles.json'), fuentes]);
  resumen = res0;
  barrios = geo.features.map(f => { const g = f.geometry.coordinates, x = g.flatMap(p => p[0].map(a => a[0])), y = g.flatMap(p => p[0].map(a => a[1])); return {id: f.id, n: f.properties.n, d: f.properties.d, h: f.properties.h, c: f.properties.c ?? new Array(81).fill(0), f: f.properties.f, n5: f.properties.q?.[0], n50: f.properties.q?.[1], g, q: [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)]} });
  lugares = [...barrios.map(b => ({n: b.n, t: b.d, b, p: b.c.at(-1) ? 0 : b.d === 'Asunción' ? .05 : .4})), ...LUGARES.map(l => ({n: l[0], t: 'Lugar afectado', c: [l[3], l[2]], f: () => fichaLugar(l), p: .1})), ...AYUDA.donar.map(p => ({n: p[0], t: 'Donaciones', c: [p[3], p[2]], f: () => fichaPunto(p, 'Punto de donación'), p: .3})), ...AYUDA.salud.map(p => ({n: p[0], t: 'Salud', c: [p[3], p[2]], f: () => fichaPunto(p, 'Dispensario municipal'), p: .3})), ...REFS.map(r => ({n: r[0], t: 'Refugio', c: [+r[3], +r[2]], f: () => fichaRef(r), p: .3})), ...calles.map(c => ({n: c[0], t: 'Calle', c: [c[1], c[2]], p: .5}))].map(x => ({...x, k: llano(x.n)}));
  await listo;
  map.getSource('barrios').setData(geo);
  map.addLayer(agua, 'bMed'); ponerPuntos();
  for (const c of capas()) if (c.type === 'symbol') map.addLayer(c, 'ref');   // los rótulos esperan a su tipografía
  if (!chico.matches) map.easeTo({padding: {left: 300, right: 80, top: 0, bottom: 0}, duration: 0}); else { map.easeTo({padding: {left: 0, right: 0, top: 50, bottom: hoja.baja}, duration: 0}); document.querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show') }
  armado = true; aplicarCapas(); tema();
  leer(); $('carga').remove(); pendiente?.(); traerGente().catch(e => console.warn('No se pudieron traer los reportes de vecinos:', e));   // el mapa sigue igual
})().catch(e => { console.error(e); $('carga').textContent = 'No se pudieron cargar los datos del mapa. Probá recargar la página.' });

}
