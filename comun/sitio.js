// Lo que comparten las páginas del sitio: el tema claro u oscuro, las tarjetas sobre el mapa y los apartados a pantalla completa
import {$, raiz, quieto, chico} from './util.js';
import {plegar} from './hoja.js';

// ---------- Tema ----------
// La página guarda la elección en localStorage y la lee antes de dibujarse (en su <head>), para no parpadear
export const oscuro = () => raiz.dataset.theme ? raiz.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme:dark)').matches;
const cambios = [];
export const alCambiarTema = f => cambios.push(f);
function tema() {
  document.querySelectorAll('meta[name=theme-color]').forEach((m, i) => { m.content = (raiz.dataset.theme ? oscuro() : i) ? '#171d21' : '#f2f1ed' });
  raiz.toggleAttribute('data-oscuro', oscuro());
  for (const f of cambios) f();
}
document.querySelectorAll('[name=tema]').forEach(r => {
  r.checked = r.value === (raiz.dataset.theme ?? '');
  r.onchange = () => { if (r.value) raiz.dataset.theme = r.value; else delete raiz.dataset.theme; try { r.value ? localStorage.setItem('tema', r.value) : localStorage.removeItem('tema') } catch {} };
});
new MutationObserver(tema).observe(raiz, {attributes: true, attributeFilter: ['data-theme']});
matchMedia('(prefers-color-scheme:dark)').addEventListener('change', tema);
tema();

// ---------- Tarjetas sobre el mapa, de a una por vez ----------
let BOTON = {}, FIJAS = [], DIRECCIONES = {}, AL_ABRIR = {}, AL_CERRAR = {}, AFUERA = '';
let vuelve = null, cierra = false;
export const volverA = el => { vuelve = el };                   // adónde vuelve el foco al cerrar la tarjeta
export const abierta = () => Object.keys(BOTON).find(k => !$(k).hidden);
export function tarjeta(id) {                                  // abre esa y cierra las demás; sin nombre, las cierra todas
  const antes = abierta(); if (antes && antes !== id) AL_CERRAR[antes]?.();
  for (const k in BOTON) { $(k).hidden = k !== id; BOTON[k].setAttribute('aria-expanded', k === id) }
  document.body.classList.toggle('reportando', id === 'reportar');
  const h = location.hash.slice(1); if (Object.hasOwn(DIRECCIONES, h) && DIRECCIONES[h] !== id) history.replaceState(null, '', location.pathname + location.search);
  if (id && chico.matches) plegar(false);
  if (id) AL_ABRIR[id]?.();
}
export const cerrarTarjeta = () => { tarjeta(); vuelve?.focus({preventScroll: true}) };
export const tocoAfuera = () => { const c = cierra; cierra = false; return c };   // ese toque era para cerrar una tarjeta, no para el mapa

// botones: {tarjeta: el botón que la abre}. alternan: las que su botón abre y cierra. fijas: las que no se cierran al tocar afuera.
// direcciones: {proyecto: 'info'}, direcciones (#proyecto) que abren una tarjeta. alAbrir y alCerrar: {tarjeta: función}
export function iniciarTarjetas(o) {
  ({botones: BOTON, fijas: FIJAS = [], direcciones: DIRECCIONES = {}, alAbrir: AL_ABRIR = {}, alCerrar: AL_CERRAR = {}} = o);
  AFUERA = Object.entries(BOTON).flatMap(([k, b]) => ['#' + k, '#' + b.id]).join(',');
  for (const k of o.alternan ?? []) BOTON[k].onclick = () => { vuelve = BOTON[k]; tarjeta($(k).hidden ? k : null) };
  for (const k in BOTON) { const x = $(k).querySelector('.cerrar'); if (x) x.onclick = cerrarTarjeta }
  // Un toque afuera cierra la tarjeta, salvo las fijas: las crecidas históricas quedan, para poder mover el mapa
  addEventListener('pointerdown', e => { const k = abierta(); cierra = !!k && !FIJAS.includes(k) && !e.target.closest(AFUERA); if (cierra) tarjeta() }, true);
  addEventListener('keydown', e => { if (e.key === 'Escape') { if (abierta()) cerrarTarjeta(); else if (apartado && !e.target.value) ir('mapa') } });
}

// ---------- Apartados a pantalla completa ----------
// Cada uno tiene su dirección (#graficos), así se puede compartir y el botón Atrás vuelve al mapa
export let apartado = '';                                      // el que se está viendo; vacío es el mapa
const TITULO = document.title;
let APARTADOS = {}, PARTES = {}, TAPA = [];
const avisos = [];
export const alMostrarApartado = f => avisos.push(f);
function mostrar(k) {                                          // vacío es el mapa
  const cambia = k !== apartado; apartado = k;
  $('datos').hidden = !k; document.body.classList.toggle('viendo', !!k);
  for (const x in APARTADOS) $('s-' + x).hidden = x !== k;
  document.querySelectorAll('#nav li a').forEach(a => a.dataset.ap === (k || 'mapa') ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  for (const id of TAPA) $(id).inert = !!k;
  document.title = `${k ? APARTADOS[k].titulo + ' · ' : ''}${TITULO}`;
  if (!k || !cambia) return;
  tarjeta(); for (const f of avisos) f(k); $('datos').scrollTop = 0; $('datos').focus({preventScroll: true});
  APARTADOS[k].abrir?.();
}
export function ruta() {
  const k = location.hash.slice(1), x = Object.hasOwn;
  if (x(APARTADOS, k)) mostrar(k); else if (x(PARTES, k)) { mostrar(PARTES[k][0]); $(PARTES[k][1]).scrollIntoView() } else { mostrar(''); if (x(DIRECCIONES, k)) tarjeta(DIRECCIONES[k]) }
}
export function ir(k) {
  if (k === 'mapa') { tarjeta(); plegar(false) }
  if ((location.hash.slice(1) || 'mapa') !== k) history.pushState(null, '', k === 'mapa' ? location.pathname + location.search : '#' + k);
  ruta();
}
// apartados: {novedades: {titulo, abrir}}, cada uno en <section id="s-novedades">. partes: {refugios: ['emergencias', 'a-refugios']}, direcciones
// viejas que llevan a una parte de un apartado. tapa: lo que queda debajo del apartado y no tiene que recibir el foco
export function iniciarApartados(o) {
  ({apartados: APARTADOS, partes: PARTES = {}, tapa: TAPA = []} = o);
  addEventListener('popstate', ruta);
  document.addEventListener('click', e => { const a = e.target.closest('[data-ap]'); if (a && !e.ctrlKey && !e.metaKey && !e.shiftKey) { e.preventDefault(); vuelve = a; ir(a.dataset.ap) } });
  document.querySelectorAll('[data-a]').forEach(b => b.onclick = () => $(b.dataset.a).scrollIntoView({behavior: quieto ? 'auto' : 'smooth'}));
}
