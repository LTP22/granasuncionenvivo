// El panel del mapa: la lectura del nivel, las cifras, la regla hidrométrica y los niveles de referencia
import {$, chico, quieto, f2, miles, corto} from '../comun/util.js';
import {rio, poner, leido, metros, frenar, deslizar, animar, animando, alCambiar, RECORD, MIN, REAL, MAX, HOY, ULTIMO, SERIE, MEDIDO, U, INI, ATRASO, CUANDO, PREV, NORMAL, ANIOS, fecha, fechaAnio, dm} from './rio.js';

// ---------- Cifras: hogares, km² y edificios con cada nivel, de datos/niveles.json ----------
let resumen = null;
export const enCurva = (a, l, paso) => { const x = (l - MIN) / paso, i = Math.min(a.length - 2, Math.max(0, Math.floor(x))); return a[i] + (a[i + 1] - a[i]) * Math.min(1, Math.max(0, x - i)) };
// Valor de una tabla del resumen a cualquier nivel: cada 5 cm hasta 10 m, cada metro desde ahí
const valor = (k, l) => l <= REAL ? enCurva(resumen[k], l, resumen.paso) : enCurva(resumen.alto[k], l - REAL + MIN, 1);
export const ponerResumen = r => { resumen = r; leer() };

// ---------- Lectura ----------
const estado = l => l > REAL && l !== ULTIMO ? 'Este nivel es improbable. El récord es de 9,01 m, en 1983.' : l > 9.01 ? 'Más que el récord de 1983, que fue de 9,01 m.' : l >= 9.005 ? 'El máximo registrado, el 29 de mayo de 1983.' : PREV && l === PREV.nivel && l !== ULTIMO ? `Pronóstico del ${PREV.emitido}. El margen va de ${f2(PREV.min)} a ${f2(PREV.max)} m.` : l >= 8 ? 'Nivel de desastre: 8 m o más.' : l >= 5.5 ? 'Nivel crítico: desde 5,50 m.' : l >= 4.5 ? 'Nivel de alerta: desde 4,50 m.' : l === NORMAL ? 'Es lo normal: el promedio de todos los días desde 1904.' : l >= MIN ? 'Por debajo del nivel de alerta.' : `Por debajo del nivel de alerta. El mapa muestra ${MIN} m, su mínimo.`;
const corto2 = l => l > REAL && l !== ULTIMO ? 'Nivel improbable.' : l > RECORD + .004 ? 'Más que el récord de 1983.' : l >= RECORD - .004 ? 'El récord, de 1983.' : PREV && l === PREV.nivel ? `Es lo previsto para el ${dm(PREV.i)}.` : l >= 8 ? 'Nivel de desastre.' : l >= 5.5 ? 'Nivel crítico.' : l >= 4.5 ? 'Nivel de alerta.' : l === NORMAL ? 'Es lo normal.' : 'Sin alerta.';
export function leer() {
  const {nivel, dia, anio} = rio, real = leido(), t = metros(real), sube = nivel > HOY + .004;
  document.body.classList.toggle('sube', sube); document.body.classList.toggle('improbable', nivel > REAL && nivel !== HOY);
  $('nivel').textContent = t + ' m'; $('manoN').textContent = t;
  $('cuando').textContent = anio !== null ? `El ${fechaAnio(anio)} de ${ANIOS[anio].y} el río llegó a` : dia !== null ? MEDIDO[dia] === null ? `El ${fecha(dia)}, sin dato, serían unos` : `El ${fecha(dia)} el río estaba en` : nivel === HOY ? ATRASO <= 0 ? `Hoy, ${fecha(U)}, el río está en` : ATRASO === 1 ? `Ayer, ${fecha(U)}, el río estaba en` : `Último dato, ${fecha(U)}: el río estaba en` : sube ? 'Si el río subiera a' : 'Con el río en';
  $('estado').textContent = estado(real);
  const movido = nivel !== HOY || dia !== null || anio !== null;                // lo que sigue es para la hoja del teléfono
  document.body.classList.toggle('movido', movido); $('volver').hidden = !movido; $('volver').textContent = ATRASO <= 0 ? 'Hoy' : 'Volver';
  $('breve').textContent = movido ? `${anio !== null ? `Máximo de ${ANIOS[anio].y}.` : dia !== null ? `El ${fecha(dia)}.` : sube ? 'Si el río subiera.' : nivel === NORMAL ? 'Promedio desde 1904.' : 'Si el río bajara.'} ${corto2(real)}` : `${ATRASO <= 0 ? 'Hoy' : ATRASO === 1 ? 'Ayer' : `Al ${dm(U)}`}. ${corto2(real)}`;
  tabla.style.setProperty('--p', alturaDe(nivel) * 100 + '%');
  tabla.setAttribute('aria-valuenow', nivel); tabla.setAttribute('aria-valuetext', `${t} metros. ${estado(real)}`);
  document.querySelectorAll('#presets [data-n]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.n === nivel));
  $('claveMas').style.opacity = sube ? 1 : .45;
  const alturaPx = tabla.clientHeight;
  if (!chico.matches) for (const s of $('marcas').children) s.style.visibility = Math.abs(alturaDe(+s.dataset.l) - alturaDe(nivel)) * alturaPx < 30 ? 'hidden' : '';   // no tapar la lectura
  if (!resumen) return;
  for (const [k, id, dec] of [['hogares', 'Hog', 0], ['km2', 'Km', 1], ['edificios', 'Ed', 0]]) {
    const v = valor(k, nivel), h = valor(k, HOY), dif = v - h;
    $('f' + id).textContent = dec ? miles(Math.round(v)) : '~' + corto(Math.round(v));
    const r = dec ? miles(Math.round(Math.abs(dif))) : corto(Math.round(Math.abs(dif)));
    $('d' + id).textContent = nivel === HOY || r === '0' ? '' : `${dif > 0 ? '+' : '−'}${r} que ${CUANDO}`;
  }
}
alCambiar(leer);

// ---------- Regla ----------
// Una sola regla con dos escalas: de 2 a 10 m, en detalle; de 10 a 30 m, comprimida
const CORTE = .7;
const alturaDe = l => l <= REAL ? (l - MIN) / (REAL - MIN) * CORTE : CORTE + (l - REAL) / (MAX - REAL) * (1 - CORTE);
const nivelDe = a => a <= CORTE ? MIN + a / CORTE * (REAL - MIN) : REAL + (a - CORTE) / (1 - CORTE) * (MAX - REAL);
export const tabla = $('tabla');
new ResizeObserver(() => dibujarRegla()).observe(tabla);
export function dibujarRegla() {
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
// Nivel del punto de la regla donde está el puntero; cerca de un nivel de referencia, se pega a él
export const desdePunto = e => {
  const r = tabla.getBoundingClientRect(), a = chico.matches ? (e.clientX - r.left) / r.width : (r.bottom - e.clientY) / r.height;
  let l = nivelDe(Math.min(1, Math.max(0, a))); for (const i of [HOY, PREV?.nivel ?? HOY, RECORD, NORMAL]) if (Math.abs(l - i) < (chico.matches ? .07 : .045)) l = i; return l;
};
const pasoEn = d => d > 0 ? rio.nivel >= REAL ? 10 : 1 : rio.nivel > REAL ? 10 : 1;   // 5 cm abajo de 10 m, medio metro arriba
let arrastra = false;
tabla.addEventListener('pointerdown', e => { if (chico.matches && e.pointerType === 'touch') return; arrastra = true; tabla.setPointerCapture(e.pointerId); frenar(); poner(desdePunto(e)) });   // con el dedo, en la hoja, decide el gesto de la hoja
tabla.addEventListener('pointermove', e => { if (arrastra) poner(desdePunto(e)) });
for (const t of ['pointerup', 'pointercancel']) tabla.addEventListener(t, () => { arrastra = false });
tabla.addEventListener('wheel', e => { e.preventDefault(); frenar(); poner(rio.nivel - Math.sign(e.deltaY) * .05 * pasoEn(-e.deltaY)) }, {passive: false});
tabla.addEventListener('keydown', e => {
  const d = {ArrowUp: .05, ArrowRight: .05, ArrowDown: -.05, ArrowLeft: -.05, PageUp: .5, PageDown: -.5}[e.key];
  if (d) poner(rio.nivel + d * pasoEn(d)); else if (e.key === 'Home') poner(MIN); else if (e.key === 'End') poner(MAX); else return;
  frenar(); e.preventDefault();
});

// ---------- Niveles de referencia y recorrido día a día ----------
$('pHoy').dataset.n = HOY; if (ATRASO > 0) $('pHoy').textContent = 'Último dato';
$('pNormal').dataset.n = NORMAL; $('pNormal').textContent = `Normal, ${f2(NORMAL)} m`;
if (PREV) { $('pPrev').dataset.n = PREV.nivel; $('pPrev').textContent = 'Previsto ' + dm(PREV.i) } else $('pPrev').remove();
document.querySelectorAll('#presets [data-n]').forEach(b => b.onclick = () => deslizar(+b.dataset.n));
$('volver').onclick = () => deslizar(HOY);
$('play').onclick = () => {
  if (animando()) return frenar();
  const i0 = Math.max(INI, SERIE.findIndex((v, i) => i >= INI && v >= MIN)), t0 = performance.now(), ms = quieto ? 900 : Math.max(120, Math.min(520, 15000 / (U - i0 || 1)));
  animar(t => {
    const x = (t - t0) / ms, i = Math.min(SERIE.length - 1, i0 + Math.floor(x)), j = Math.min(SERIE.length - 1, i + 1), k = quieto ? 0 : x - Math.floor(x);
    const fin = i === SERIE.length - 1; poner(fin ? HOY : SERIE[i] + (SERIE[j] - SERIE[i]) * k, fin ? null : i);
    return !fin;
  });
  $('play').textContent = 'Pausar';
};
