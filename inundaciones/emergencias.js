// Lugares afectados, refugios, salud y donaciones: en el mapa, en el buscador y en los apartados Novedades y Emergencias
import {LUGARES, NOVEDADES, REF, REFSIN} from './datos/lugares.js';
import {AYUDA} from './datos/ayuda.js';
import {$, esc, llano, miles} from '../comun/util.js';
import {map, P, icono, puntos, irA, fichaDe, interruptor, sumarRotulo, conMano} from '../comun/mapa.js';
import {ir} from '../comun/sitio.js';
import {sumarAlBuscador} from '../comun/buscador.js';
import {enPunto} from './agua.js';
import {HOY} from './rio.js';

const NOM = {i: 'Inundado', c: 'Cerrado', r: 'En riesgo'};
const REFS = REF.split('\n').map(r => r.split('|'));
const fichaLugar = l => `<h3>${esc(l[0])}</h3><p class="nota">${NOM[l[4]]} · ${esc(l[1])}</p><p>${esc(l[5])}</p><p class="nota"><a href="${esc(l[7])}" target="_blank" rel="noopener">${esc(l[6])}</a></p>`;
const llegar = (la, lo) => `<a href="https://www.google.com/maps/dir/?api=1&amp;destination=${la},${lo}" target="_blank" rel="noopener">Cómo llegar</a>`;
const fichaRef = r => `<h3>${esc(r[0])}</h3><p>Refugio${+r[1] ? ` con ${miles(+r[1])} familias` : ''}.${r[4] ? ` ${esc(r[4])}` : ''} ${llegar(r[2], r[3])}</p><p class="nota">Portal Municipal de Emergencia, 19/12</p>`;
const mojado = p => (enPunto(p[3], p[2])?.n ?? 99) <= HOY;       // puntos de ayuda que el propio mapa marca bajo agua
const fichaPunto = (p, que) => `<h3>${esc(p[0])}</h3><p>${que}${p[4] ? `. ${esc(p[4])}` : ''}.${p[1] ? ` ${esc(p[1])}.` : ''} ${llegar(p[2], p[3])}</p>${mojado(p) ? '<p>El mapa marca agua en esta zona. Confirmá antes de ir.</p>' : ''}<p class="nota">Portal Municipal de Emergencia, ${AYUDA.fecha}</p>`;

// ---------- En el mapa ----------
fichaDe('rep', i => fichaLugar(LUGARES[i])); fichaDe('ref', i => fichaRef(REFS[i]));
interruptor('cRep', 'rep'); const verRefugios = interruptor('cRef', 'ref');
export function ponerPuntos() {
  const onda = g => { for (const y of [12, 18]) { g.moveTo(9, y); g.bezierCurveTo(11, y - 4, 13, y - 4, 15, y); g.bezierCurveTo(17, y + 4, 19, y + 4, 21, y) } g.stroke() };
  icono('i', '#c5351a', onda); icono('c', '#13222c', g => { g.moveTo(10, 15); g.lineTo(20, 15); g.lineWidth = 3.4; g.stroke() }); icono('r', '#96640a', g => { g.moveTo(15, 9.5); g.lineTo(15, 16); g.moveTo(15, 20); g.lineTo(15, 20.1); g.lineWidth = 2.8; g.stroke() });
  icono('ref', '#1e6b46', g => { g.moveTo(9.5, 15); g.lineTo(15, 9.5); g.lineTo(20.5, 15); g.moveTo(11.5, 14); g.lineTo(11.5, 20); g.lineTo(18.5, 20); g.lineTo(18.5, 14); g.stroke() }, true);
  map.addSource('rep', {type: 'geojson', data: puntos(LUGARES, l => ({c: [l[3], l[2]], t: l[4], n: l[0]}))});
  map.addSource('ref', {type: 'geojson', data: puntos(REFS, r => ({c: [+r[3], +r[2]], n: r[0]}))});
  const tam = ['interpolate', ['linear'], ['zoom'], 10, .62, 13, 1];
  map.addLayer({id: 'ref', type: 'symbol', source: 'ref', layout: {'icon-image': 'ref', 'icon-size': tam, 'icon-allow-overlap': true, visibility: 'none'}});
  map.addLayer({id: 'rep', type: 'symbol', source: 'rep', layout: {'icon-image': ['get', 't'], 'icon-size': tam, 'icon-allow-overlap': true, 'text-field': ['step', ['zoom'], '', 12.2, ['get', 'n']], 'text-font': ['Barlow Semibold', 'Barlow'], 'text-size': 13.5, 'text-anchor': 'left', 'text-offset': [1.15, 0], 'text-optional': true, 'text-max-width': 11}, paint: {'text-color': P.texto, 'text-halo-color': P.halo, 'text-halo-width': 1.8}});
  conMano('rep'); conMano('ref'); sumarRotulo('rep');
}

// ---------- En el buscador ----------
export const sumarEmergencias = () => sumarAlBuscador([
  ...LUGARES.map(l => ({n: l[0], t: 'Lugar afectado', c: [l[3], l[2]], f: () => fichaLugar(l), p: .1})),
  ...AYUDA.donar.map(p => ({n: p[0], t: 'Donaciones', c: [p[3], p[2]], f: () => fichaPunto(p, 'Punto de donación'), p: .3})),
  ...AYUDA.salud.map(p => ({n: p[0], t: 'Salud', c: [p[3], p[2]], f: () => fichaPunto(p, 'Dispensario municipal'), p: .3})),
  ...REFS.map(r => ({n: r[0], t: 'Refugio', c: [+r[3], +r[2]], f: () => fichaRef(r), p: .3}))]);

// ---------- Novedades ----------
$('novT').textContent = `Novedades del ${NOVEDADES.fecha}`;
$('novL').innerHTML = NOVEDADES.lista.map(([t, m, u]) => `<li><p>${esc(t)}</p><a href="${esc(u)}" target="_blank" rel="noopener">${esc(m)}</a></li>`).join('');
$('lugL').innerHTML = LUGARES.map((l, i) => `<li><h3>${esc(l[0])}</h3><span class="est-${l[4]}">${NOM[l[4]]}</span><p>${esc(l[5])}</p><p class="nota">${esc(l[1])} · <a href="${esc(l[7])}" target="_blank" rel="noopener">${esc(l[6])}</a> · <button type="button" class="enlace" data-i="${i}">Ver en el mapa</button></p></li>`).join('');
$('lugL').onclick = e => { const b = e.target.closest('[data-i]'); if (b) { const l = LUGARES[b.dataset.i]; irA([l[3], l[2]], () => fichaLugar(l)) } };

// ---------- Emergencias ----------
{
  const orden = [...REFS, ...REFSIN.split('\n').map(r => r.split('|'))].map((r, i) => ({r, i, k: llano(r[0])})).sort((a, b) => b.r[1] - a.r[1]);   // los que no tienen lugar van sin botón
  let todos = false;
  const pintar = () => { const t = llano($('refQ').value.trim()), q = orden.filter(x => x.k.includes(t)), tope = todos || t ? q.length : 12; $('refMas').hidden = q.length <= tope; $('refMas').textContent = `Ver los ${q.length} refugios`; $('refL').innerHTML = q.slice(0, tope).map(({r, i}) => { const h = `<b>${esc(r[0])}</b>${+r[1] ? `<span>${miles(+r[1])} familias</span>` : ''}`; return r[2] ? `<li><button type="button" data-i="${i}">${h}</button></li>` : `<li><div>${h}<small>Sin ubicación publicada</small></div></li>` }).join('') || '<li class="nota">Ningún refugio con ese nombre.</li>' };
  $('refDice').textContent = `${orden.length} refugios con ${miles(orden.reduce((s, x) => s + +x.r[1], 0))} familias, al 19 de diciembre. El portal municipal publica la ubicación de ${REFS.length}: tocá uno para verlo en el mapa.`;
  $('refQ').oninput = pintar; $('refMas').onclick = () => { todos = true; pintar() }; pintar();
  $('refL').onclick = e => { const b = e.target.closest('[data-i]'); if (b) { const r = REFS[b.dataset.i]; irA([+r[3], +r[2]], () => fichaRef(r)) } };
  $('refMapa').textContent = `Ver los ${REFS.length} en el mapa`; $('refMapa').onclick = () => { $('cRef').checked = true; verRefugios(); ir('mapa') };
  document.querySelectorAll('.ayF').forEach(x => x.textContent = AYUDA.fecha);
  $('dinL').innerHTML = AYUDA.dinero.map(([n, v, u]) => `<li><a href="${u}" target="_blank" rel="noopener"><b>${esc(n)}</b><span>${esc(v)}</span></a></li>`).join('');
}
export function pintarAyuda() {                                // cada vez que se abre: el aviso de agua depende del nivel
  for (const [id, q, que] of [['salL', AYUDA.salud, 'Dispensario municipal'], ['donL', AYUDA.donar, 'Punto de donación']]) {
    $(id).innerHTML = q.map((p, i) => `<li><button type="button" data-i="${i}"><b>${esc(p[0])}</b><small>${[p[4], p[1]].filter(Boolean).map(esc).join('. ')}${mojado(p) ? ' <i class="ojo">El mapa marca agua en la zona: confirmá antes de ir.</i>' : ''}</small></button></li>`).join('');
    $(id).onclick = e => { const b = e.target.closest('[data-i]'); if (b) { const p = q[b.dataset.i]; irA([p[3], p[2]], () => fichaPunto(p, que)) } };
  }
}
