// Barrios: cuánto se inunda cada uno con cada nivel, la tabla del apartado y lo que cuenta el globo de un barrio
import {$, esc, llano, miles, corto, redondo} from '../comun/util.js';
import {barrios, irBarrio, fichaDeBarrio} from '../comun/mapa.js';
import {ir, apartado} from '../comun/sitio.js';
import {recientes} from '../comun/reportes.js';
import {rio, poner, frenar, leido, metros, alCambiar, RECORD, MIN, REAL, MAX, HOY, PREV, DEL, dm} from './rio.js';
import {enCurva} from './panel.js';
import {cuenta} from './vecinos.js';

// Suma a cada barrio sus cifras, de datos/barrios.json de esta sección: c, hogares con agua cada 10 cm de 2 a 10 m;
// f, cada metro desde ahí; q, con qué nivel llega el agua al 5 % y al 50 % de sus casas
let conCifras = false;
export function sumarCifras(cifras) { for (const b of barrios) { const x = cifras[b.id] ?? {}; b.c = x.c ?? new Array(81).fill(0); b.f = x.f; b.n5 = x.q?.[0]; b.n50 = x.q?.[1] } conCifras = true; ranking() }
// Hogares de un barrio que alcanza el agua con ese nivel. Los contornos llegan antes que las cifras: mientras tanto, cero
export const enBarrio = (b, l) => !b.c ? 0 : l <= REAL || !b.f ? enCurva(b.c, Math.min(l, REAL), .1) : enCurva(b.f, l - REAL + MIN, 1);
const corta = l => l > REAL ? Math.round(l) : l < MIN ? `menos de ${MIN}` : metros(l).slice(0, -1);

// ---------- Apartado ----------
let claveBar = '', todosBar = false;
export function ranking() {
  if (!conCifras || apartado !== 'barrios') return;
  const nivel = rio.nivel, orden = document.querySelector('[name=orden]:checked').value, t = llano($('barQ').value.trim()), k = [nivel, orden, t, todosBar].join('|'); if (k === claveBar) return; claveBar = k;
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
alCambiar(ranking);
$('barNiv').onclick = e => { const b = e.target.closest('[data-l]'); if (b) { frenar(); poner(+b.dataset.l) } };
$('barR').oninput = e => { frenar(); const l = +e.target.value; poner(Math.abs(l - HOY) < .03 ? HOY : l) };
$('barT').onclick = e => { const b = e.target.closest('[data-b]'); if (b) { ir('mapa'); irBarrio(barrios.find(x => x.id === +b.dataset.b)) } };
$('barQ').oninput = ranking; $('barMas').onclick = () => { todosBar = true; ranking() };
document.querySelectorAll('[name=orden]').forEach(r => r.onchange = ranking);

// ---------- Globo de un barrio ----------
fichaDeBarrio(b => {
  if (!b.n5) return '<p>No hay datos de hogares para estimar este barrio.</p>';
  const [a, m] = [b.n5, b.n50], hoy = redondo(Math.round(enBarrio(b, HOY))), botones = [...new Set([a, m])].filter(l => l >= MIN && l <= MAX).map(l => `<button type="button" data-ir="${l}">Ver ${corta(l)} m</button>`).join('');
  const p = a > MAX ? `<p>Para que el agua llegue a las primeras casas, el río tendría que subir a unos <b>${corta(a)} m</b>, ${Math.round(a - RECORD)} más que el récord de 1983. Es improbable.</p>`
    : `<p>El agua llega a las primeras casas con el río a unos <b>${corta(a)} m</b>${corta(m) === corta(a) ? ' y casi al mismo tiempo a la mitad del barrio' : ` y a la mitad con <b>${corta(m)} m</b>`}.${a > REAL ? ' Es improbable.' : ''}</p>`;
  const q = recientes().filter(r => r.b === b.id), v = q.length ? `<p>Reportes de vecinos en las últimas 48 h: ${cuenta(q)}.</p>` : '';
  return `${p}${v}${botones ? `<div class="fila">${botones}</div>` : ''}<p class="nota">${hoy >= 5 ? `Con el nivel ${DEL}, unos ${miles(hoy)} de sus ${miles(b.h)} hogares.` : `Tiene ${miles(b.h)} hogares.`} Es una estimación, con un error de 1 m. No cuenta los raudales.</p>`;
});
