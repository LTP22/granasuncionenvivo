// El agua: una capa propia de MapLibre que dibuja con WebGL hasta dónde llega el río, punto por punto
import {traer} from '../comun/archivos.js';
import {oscuro, alCambiarTema} from '../comun/sitio.js';
import {map, P, fondo} from '../comun/mapa.js';
import {rio, HOY, REAL, MAX, alCambiar} from './rio.js';

// Fotos de fondo: carpeta, último nivel de detalle, qué tanto se pinta el agua encima y qué dice el cartel
const CBERS = 'Foto: <a href="https://www.gov.br/inpe/">CBERS-4A, INPE</a>, <a href="https://creativecommons.org/licenses/by/4.0/deed.es">CC BY 4.0</a>';
export const FOTOS = {
  antes: {carpeta: 'inundaciones/capas/foto-antes', z: 15, agua: .52, dice: 'Foto del 6/11, antes de la crecida', credito: CBERS},
  crecida: {carpeta: 'inundaciones/capas/foto-crecida', z: 15, agua: .26, dice: 'Foto del 13/12, con el río en 6,63 m. Detalle de calles y techos: 6/11', credito: CBERS}
};
// Colores del agua: hasta hoy (de A a B según la profundidad), lo que se sumaría (mas) y la orilla
const PAL = {claro: {crecA: [.46, .80, .95], crecB: [.13, .52, .78], mas: [.91, .28, .16], orilla: [.04, .22, .34]}, oscuro: {crecA: [.30, .70, .90], crecB: [.10, .40, .60], mas: [1, .42, .29], orilla: [.90, .97, 1]}};
let C = PAL[oscuro() ? 'oscuro' : 'claro'];
alCambiarTema(() => { C = PAL[oscuro() ? 'oscuro' : 'claro'] });

// ---------- La capa de niveles: cada punto guarda el nivel del río al que se inunda ----------
// niveles.webp · R: nivel = 1 + v/25 m, hasta 11,2 · G: 255 visto, 128 reportado, 0 estimado
// niveles-altos.webp, a la mitad de resolución: nivel = 10 + v/12,7 m, hasta 30 (255 es más). Casi nadie la usa,
// así que se baja recién cuando el río se acerca a 10 m o alguien toca un lugar más alto
const TOPE = 11.2;                                             // hasta acá alcanza niveles.webp
const O = -57.78, E = -57.42, N = -25.06, S = -25.50;          // marco de la capa
const datos = {w: 0, h: 0, rg: null}, altos = {w: 0, h: 0, d: null, nuevo: false, pedido: null};
const mx = lo => (lo + 180) / 360, my = la => .5 - Math.asinh(Math.tan(la * Math.PI / 180)) / (2 * Math.PI);
const X0 = mx(O), Y0 = my(N), AW = mx(E) - X0, AH = my(S) - Y0;
async function pixeles(ruta) {                                 // los bytes RGBA tal cual, sin corregir colores
  const r = await traer(ruta);
  if (!r.ok) throw new Error('No se pudo leer ' + ruta);
  const im = await createImageBitmap(await r.blob(), {colorSpaceConversion: 'none', premultiplyAlpha: 'none'});
  const w = im.width, h = im.height, rg = new Uint8Array(w * h * 4), paso = 512;
  const c = document.createElement('canvas'); c.width = w; c.height = paso;
  const g = c.getContext('2d', {willReadFrequently: true});
  for (let y = 0; y < h; y += paso) {
    const k = Math.min(paso, h - y); g.drawImage(im, 0, y, w, k, 0, 0, w, k);
    rg.set(g.getImageData(0, 0, w, k).data, y * w * 4);
  }
  im.close(); return {w, h, rg};
}
export async function leerNiveles() { Object.assign(datos, await pixeles('inundaciones/capas/niveles.webp')) }
export const cargarAltos = () => altos.pedido ??= pixeles('inundaciones/capas/niveles-altos.webp').then(({w, h, rg}) => {
  const d = new Uint8Array(w * h); for (let i = 0; i < d.length; i++) d[i] = rg[i * 4];
  Object.assign(altos, {w, h, d, nuevo: true}); map?.triggerRepaint();
}).catch(e => { altos.pedido = null; console.warn(e) });
alCambiar(() => { if (rio.nivel > REAL - .5) cargarAltos() });
// Nivel al que se inunda una coordenada, o null fuera del marco o antes de leer la capa.
// mas: el agua llega recién con más de n m · falta: es más de 11 m, y el número exacto está en la capa que todavía no se bajó
export const enPunto = (lo, la) => {
  if (!datos.rg) return null;
  const u = (mx(lo) - X0) / AW, v = (my(la) - Y0) / AH;
  if (u < 0 || v < 0 || u >= 1 || v >= 1) return null;
  const i = (Math.floor(v * datos.h) * datos.w + Math.floor(u * datos.w)) * 4, R = datos.rg[i], visto = datos.rg[i + 1];
  if (R < 255) return {n: 1 + R / 25, visto};
  if (!altos.d) return {n: TOPE, mas: true, falta: true, visto};
  const a = altos.d[Math.floor(v * altos.h) * altos.w + Math.floor(u * altos.w)];
  return a === 255 ? {n: MAX, mas: true, visto} : {n: Math.max(TOPE, 10 + a / 12.7), visto};
};

// ---------- Dibujo ----------
const VS = `#version 300 es
in vec2 p; uniform mat4 m; out vec2 u; void main(){ u=p; gl_Position=m*vec4(p,0.,1.); }`;
const FS = `#version 300 es
precision highp float; precision highp sampler2D;
in vec2 u; out vec4 o; uniform sampler2D t,t2; uniform vec2 tam,tam2; uniform float niv,hoy,px,zoom,foto,alto; uniform vec3 cA,cB,cM,cO,cR;
vec3 bic(sampler2D s,vec2 tm,vec2 q){               // interpolación suave: la orilla no se ve pixelada
  q=q*tm-.5; vec2 f=fract(q),i=q-f; vec2 f2=f*f,f3=f2*f;
  vec2 w0=(1.-3.*f+3.*f2-f3)/6., w1=(4.-6.*f2+3.*f3)/6., w2=(1.+3.*f+3.*f2-3.*f3)/6., w3=f3/6.;
  vec2 a=w0+w1,b=w2+w3, c=(i-.5+w1/a)/tm, d=(i+1.5+w3/b)/tm;
  return (texture(s,vec2(c.x,c.y)).rgb*a.x+texture(s,vec2(d.x,c.y)).rgb*b.x)*a.y+(texture(s,vec2(c.x,d.y)).rgb*a.x+texture(s,vec2(d.x,d.y)).rgb*b.x)*b.y;
}
void main(){
  vec3 v=bic(t,tam,u); float L=1.+v.r*10.2;
  // Pendiente por píxel. De lejos se mide con los vecinos, porque dFdx va de a bloques de 2x2 y dejaba la orilla escalonada
  vec2 ux=dFdx(u),uy=dFdy(u); float lejos=smoothstep(.3,.7,length(ux*tam));
  vec3 gx=dFdx(v),gy=dFdy(v);
  if(lejos>0.){ gx=mix(gx,(texture(t,u+ux).rgb-texture(t,u-ux).rgb)*.5,lejos); gy=mix(gy,(texture(t,u+uy).rgb-texture(t,u-uy).rgb)*.5,lejos); }
  float w=max(12.24*length(vec2(gx.r,gy.r)),.006);
  // Por encima de 11 m manda la capa de niveles altos (la página no pide más de 11 m hasta que llega)
  float b=0.,bx=0.,by=0.;
  if(niv>11.){
    b=bic(t2,tam2,u).r; bx=dFdx(b); by=dFdy(b); float l2=smoothstep(.3,.7,length(ux*tam2));
    if(l2>0.){ bx=mix(bx,(texture(t2,u+ux).r-texture(t2,u-ux).r)*.5,l2); by=mix(by,(texture(t2,u+uy).r-texture(t2,u-uy).r)*.5,l2); }
  }
  float d1=(niv-L)/w, d2=(alto-b)/max(1.2*length(vec2(bx,by)),.0012);           // distancia a la orilla, en píxeles
  float d=niv>11.?d2:d1, dentro=smoothstep(-1.,1.,d);
  float rio=1.-smoothstep(1.7,2.5,L);
  float prof=clamp((niv-L)/3.2,0.,1.);
  vec3 c=mix(cA,cB,prof);
  float a=mix(.80,.93,prof);
  float ext=step(hoy+.005,niv)*smoothstep(-w,w,L-hoy);             // lo que se suma a hoy
  float hondo=niv>11.?clamp((alto-b)*.8,0.,1.):0.;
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
export const agua = {
  id: 'agua', type: 'custom', renderingMode: '2d',
  onAdd() { this.prog = null },
  armar(gl) {
    const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x };
    const p = this.prog = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS));
    gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    this.u = Object.fromEntries(['m', 't', 't2', 'tam', 'tam2', 'niv', 'hoy', 'px', 'zoom', 'foto', 'alto', 'cA', 'cB', 'cM', 'cO', 'cR'].map(n => [n, gl.getUniformLocation(p, n)]));
    this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.tex = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, datos.w, datos.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, datos.rg);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    this.tex2 = gl.createTexture(); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.tex2);   // niveles altos: vacía hasta que llegan
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 1, 1, 0, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array(1));
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.activeTexture(gl.TEXTURE0);
  },
  render(gl, a) {
    if (!datos.rg) return;
    if (!this.prog) this.armar(gl);
    const M = a.defaultProjectionData.mainMatrix, m = new Float32Array(16), u = this.u;
    for (let i = 0; i < 4; i++) { m[i] = M[i] * AW; m[4 + i] = M[4 + i] * AH; m[8 + i] = M[8 + i]; m[12 + i] = M[i] * X0 + M[4 + i] * Y0 + M[12 + i] }
    gl.useProgram(this.prog); gl.bindVertexArray(this.vao);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.tex2);
    if (altos.nuevo) { gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, altos.w, altos.h, 0, gl.RED, gl.UNSIGNED_BYTE, altos.d); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); altos.nuevo = false }
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.uniformMatrix4fv(u.m, false, m); gl.uniform1i(u.t, 0); gl.uniform1i(u.t2, 1); gl.uniform2f(u.tam, datos.w, datos.h); gl.uniform2f(u.tam2, altos.w || 1, altos.h || 1);
    const niv = altos.d ? rio.nivel : Math.min(rio.nivel, 11);   // mientras no llegan los niveles altos, el agua se muestra hasta 11 m
    gl.uniform1f(u.niv, niv); gl.uniform1f(u.hoy, HOY); gl.uniform1f(u.px, map.getPixelRatio()); gl.uniform1f(u.zoom, map.getZoom()); gl.uniform1f(u.foto, FOTOS[fondo]?.agua ?? 0); gl.uniform1f(u.alto, Math.max(0, niv - REAL) * 12.7 / 255);
    const r = parseInt(P.rio.slice(1), 16);
    gl.uniform3f(u.cR, (r >> 16) / 255, (r >> 8 & 255) / 255, (r & 255) / 255);
    gl.uniform3fv(u.cA, C.crecA); gl.uniform3fv(u.cB, C.crecB); gl.uniform3fv(u.cM, C.mas); gl.uniform3fv(u.cO, C.orilla);
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.STENCIL_TEST); gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.bindVertexArray(null);
  }
};
