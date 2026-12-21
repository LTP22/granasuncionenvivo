// Buscador de barrios, calles y lo que sume cada sección (refugios, lugares…)
import {$, esc, llano, chico} from './util.js';
import {json} from './archivos.js';
import {abrir, volar, irBarrio, cuandoListo, tocar, barrios} from './mapa.js';
import {plegar} from './hoja.js';

// Cada lugar: {n: nombre, t: qué es, p: prioridad (0 primero), y b: un barrio, o c: [lon, lat] y f: su globo; sin f se cuenta como un toque en el mapa}
const lugares = [];
export const sumarAlBuscador = lista => { for (const x of lista) lugares.push({...x, k: llano(x.n)}) };
export const sumarBarrios = (prioridad = b => b.d === 'Asunción' ? .05 : .4) => sumarAlBuscador(barrios.map(b => ({n: b.n, t: b.d, b, p: prioridad(b)})));

let hallados = [], sel = 0;
const q = $('q'), res = $('res');
const cerrar = () => { res.hidden = true; q.setAttribute('aria-expanded', 'false') };
const elegir = x => {
  if (!x) return; cerrar(); q.value = x.n; q.blur(); if (chico.matches) plegar(false);
  if (x.b) return irBarrio(x.b);
  cuandoListo(() => volar(x.c, () => { if (x.f) abrir(x.c, x.f()); else tocar(...x.c) }));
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

// Las calles (datos/calles.json) se bajan recién cuando alguien va a buscar: casi nadie las usa al abrir la página
let calles = null;
export const buscarCalles = () => q.addEventListener('focus', () => {
  calles ??= json('datos/calles.json').then(c => {
    sumarAlBuscador(c.map(x => ({n: x[0], t: 'Calle', c: [x[1], x[2]], p: .5})));
    if (document.activeElement === q) q.oninput();             // si ya estaba escribiendo, se suman a lo que ve
  }).catch(e => { calles = null; console.warn('No se pudieron traer las calles:', e) });
});
