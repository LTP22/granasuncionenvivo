// Hoja del teléfono: en una ventana angosta, el panel de la página (#panel) va abajo y se arrastra.
// Cuatro alturas: mini (solo la cabeza), baja (hasta el tope que elige la sección), media y alta. Se arrastra desde cualquier parte y sigue al dedo;
// al soltar va a la altura más cercana de adonde iba. Arriba del todo, el contenido (#resto) se desplaza como siempre.
import {$, raiz, quieto, chico} from './util.js';

const panel = $('panel'), resto = $('resto');
export const hoja = {y: 0, v: 0, cuadro: 0, puntos: {}, estado: 'baja', baja: 140};   // y: cuánto está corrida hacia abajo, en píxeles
let tope = null, desliza = null, gesto = null;
const mover = y => { hoja.y = y; panel.style.transform = `translateY(${y}px)` };
function medir() {
  if (!chico.matches || !tope) return;
  const h = panel.offsetHeight, aba = parseFloat(getComputedStyle(panel).paddingBottom) || 0, mini = tope.offsetTop + 2 + aba;
  hoja.baja = tope.offsetTop + tope.offsetHeight + 26 + aba; raiz.style.setProperty('--baja', hoja.baja + 'px');
  hoja.puntos = {alta: 0, media: h - Math.round(Math.max(hoja.baja + 190, innerHeight * .52)), baja: h - hoja.baja, mini: h - mini};
  if (hoja.puntos.media < 60) delete hoja.puntos.media;
  if (!hoja.cuadro && !gesto) { if (!(hoja.estado in hoja.puntos)) hoja.estado = 'alta'; mover(hoja.puntos[hoja.estado]) }
}
// Después de que la sección acomoda sus partes para el teléfono o la computadora
export function acomodarHoja() { if (chico.matches) medir(); else { cancelAnimationFrame(hoja.cuadro); hoja.cuadro = 0; panel.style.transform = ''; delete panel.dataset.alto } }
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
// true la sube a media (o alta), false la baja
export const plegar = a => { if (chico.matches && hoja.puntos.baja !== undefined && a !== (hoja.estado === 'media' || hoja.estado === 'alta')) soltar(a ? 'media' in hoja.puntos ? 'media' : 'alta' : 'baja') };
export const hojaArriba = () => chico.matches && (hoja.estado === 'media' || hoja.estado === 'alta');
function tocar(x, y, en) {
  gesto = {x, y, en, y0: hoja.y, modo: hoja.cuadro ? 'hoja' : '', pasos: [[performance.now(), y]]};
  cancelAnimationFrame(hoja.cuadro); hoja.cuadro = 0;          // se puede agarrar mientras se mueve
}
function seguir(x, y) {                                        // devuelve true si el gesto es nuestro y no del navegador
  const g = gesto, dx = x - g.x, dy = y - g.y, arriba = hoja.estado === 'alta' && resto.contains(g.en);
  if (!g.modo) {
    const tira = arriba && resto.scrollTop <= 0 && dy > 0 && dy > Math.abs(dx);
    if (!tira && Math.hypot(dx, dy) < 6) return false;
    if (Math.abs(dx) > Math.abs(dy)) g.modo = desliza?.el.contains(g.en) ? 'costado' : 'nada';
    else if (arriba && !tira) g.modo = 'nada'; else { g.modo = 'hoja'; g.x = x; g.y = y }
  }
  if (g.modo === 'costado') desliza.mover(x);
  if (g.modo === 'hoja') {
    const t = performance.now(), max = hoja.puntos.mini, n = g.y0 + y - g.y, pasa = n - max;
    mover(pasa > 0 ? max + pasa * 55 / (55 + pasa) * .55 : Math.max(0, n));      // más abajo del mínimo ofrece resistencia
    g.pasos.push([t, y]); while (g.pasos.length > 2 && t - g.pasos[0][0] > 90) g.pasos.shift();
  }
  return g.modo === 'costado' || g.modo === 'hoja';
}
function dejar() {                                             // devuelve true si hubo gesto y no un toque
  const g = gesto; gesto = null; if (!g) return false;
  if (g.modo === 'hoja') {
    const [a, b] = [g.pasos[0], g.pasos.at(-1)], v = performance.now() - b[0] > 80 || b[0] === a[0] ? 0 : (b[1] - a[1]) / (b[0] - a[0]) * 1000;
    const meta = hoja.y + v * .3; soltar(Object.entries(hoja.puntos).sort((p, q) => Math.abs(p[1] - meta) - Math.abs(q[1] - meta))[0][0], v);
  }
  return g.modo === 'hoja' || g.modo === 'costado';
}
const alternar = () => hoja.estado === 'mini' ? soltar('baja') : plegar(hoja.estado === 'baja');

// tope: lo último que se ve con la hoja baja. cabeza: lo que se ve siempre; tocarla sube o baja la hoja.
// desliza: {el, mover(x), tocar(x)}, lo que se arrastra de costado con el dedo, como la regla de Inundaciones
export function iniciarHoja(opciones) {
  ({tope, desliza = null} = opciones);
  panel.addEventListener('touchstart', e => { if (!chico.matches) return; if (e.touches.length > 1) { dejar(); return } tocar(e.touches[0].clientX, e.touches[0].clientY, e.target) }, {passive: true});
  panel.addEventListener('touchmove', e => { if (gesto && seguir(e.touches[0].clientX, e.touches[0].clientY) && e.cancelable) e.preventDefault() }, {passive: false});
  panel.addEventListener('touchend', e => {
    if (!gesto) return; const {en, x} = gesto;
    if (dejar()) { if (e.cancelable) e.preventDefault() } else if (desliza?.el.contains(en)) { e.preventDefault(); desliza.tocar(x) }
  });
  panel.addEventListener('touchcancel', dejar);
  { // con el mouse, en una ventana angosta
    const ir = e => { if (gesto) seguir(e.clientX, e.clientY) };
    const fin = () => { removeEventListener('pointermove', ir); removeEventListener('pointerup', fin); if (dejar()) addEventListener('click', e => { e.stopPropagation(); e.preventDefault() }, {capture: true, once: true}) };
    panel.addEventListener('pointerdown', e => { if (!chico.matches || e.pointerType !== 'mouse' || e.button || desliza?.el.contains(e.target)) return; tocar(e.clientX, e.clientY, e.target); addEventListener('pointermove', ir); addEventListener('pointerup', fin) });
  }
  $('asa').onclick = alternar; opciones.cabeza.onclick = e => { if (chico.matches && !e.target.closest('button')) alternar() };
  resto.addEventListener('focusin', e => { if (chico.matches && hoja.estado !== 'alta' && e.target.matches(':focus-visible')) soltar('alta') });
  new ResizeObserver(medir).observe(panel);
}
