// Gráficos del río: la serie diaria, el máximo de cada año (en el apartado y en la tarjeta del mapa), las cifras sueltas y el registro
import {$, MES, f2, quieto} from '../comun/util.js';
import {ir, tarjeta, volverA} from '../comun/sitio.js';
import {rio, poner, leido, metros, frenar, animar, animando, alCambiar, RECORD, REAL, HOY, ULTIMO, SERIE, MEDIDO, DIA0, U, INI, PREV, NORMAL, ANIOS, ATRASO, CUANDO, fecha, fechaAnio, dm} from './rio.js';

// ---------- Serie diaria ----------
const G = {i: 82, d: 8, a: 16, b: 24};                         // márgenes; a la izquierda van los nombres de las guías
let sx, sy, tramo = 'crecida', t0s = INI, mirado = null;       // mirado: el día que está bajo el mouse
const largo = () => PREV ? PREV.i + .5 : U + Math.max(1, (U - t0s) * .03);   // último día que entra a lo ancho
const mesCorto = i => { const d = new Date(DIA0 + i * 864e5); return `${d.getUTCDate()} ${MES[d.getUTCMonth()].slice(0, 3)}` };
const GUIAS = [[RECORD, 'Récord 9,01'], [8, 'Desastre 8'], [5.5, 'Crítico 5,5'], [4.5, 'Alerta 4,5'], [NORMAL, `Normal ${f2(NORMAL)}`]];
export function dibujarSerie() {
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
  const {nivel, dia, anio} = rio, y = sy(Math.min(leido(), REAL)), i = dia ?? (nivel === HOY && anio === null ? U : null), va = i !== null && i >= t0s; $('cruzL').style.display = nivel > 9.6 ? 'none' : ''; $('cruzL').setAttribute('y1', y); $('cruzL').setAttribute('y2', y);
  $('cruzP').style.display = va ? '' : 'none';
  if (va) { $('cruzP').setAttribute('cx', sx(i)); $('cruzP').setAttribute('cy', sy(SERIE[i])) }
  const enPrev = PREV && nivel === PREV.nivel && i === null, prev = mirado === 'prev' || mirado === null && enPrev, k = typeof mirado === 'number' ? mirado : i;
  $('cruzV').style.display = mirado === null ? 'none' : ''; if (mirado !== null) { const x = sx(prev ? PREV.i : k); $('cruzV').setAttribute('x1', x); $('cruzV').setAttribute('x2', x) }
  $('serieDice').innerHTML = prev ? `<b>${f2(PREV.nivel)} m</b> previstos para el ${fecha(PREV.i)}, con un margen de ${f2(PREV.min)} a ${f2(PREV.max)}`
    : k === null ? `<b>${metros(leido())} m</b> es el nivel elegido en el mapa` : `<b>${f2(SERIE[k])} m</b> el ${fecha(k)}${MEDIDO[k] === null ? ', estimado: ese día no hubo dato' : k > 0 && MEDIDO[k - 1] !== null ? `, ${cambio(SERIE[k] - SERIE[k - 1])}` : ''}`;
  document.querySelector('[data-mapa=dia]').disabled = i === null && !enPrev;
}
alCambiar(lineaSerie);
const cm = v => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(Math.round(v * 100))} cm`;
const cambio = v => Math.abs(v) < .005 ? 'igual que el día anterior' : `${Math.abs(Math.round(v * 100))} cm ${v > 0 ? 'más' : 'menos'} que el día anterior`;
new ResizeObserver(() => dibujarSerie()).observe($('serie'));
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
{ // cifras sueltas, la chispa del panel y el registro diario
  const m1 = v => f2(Math.abs(v)).slice(0, -1) + ' m', falta = RECORD - ULTIMO, sobre = ULTIMO - NORMAL, desde = ATRASO <= 0 ? 'desde ayer' : `el ${dm(U)}`;
  $('rHoy').textContent = f2(ULTIMO) + ' m'; $('rHoyT').textContent = ATRASO <= 1 ? `${CUANDO}, ${fecha(U)}` : CUANDO;
  $('sRio').textContent = `${cm(ULTIMO - SERIE[U - 1])} ${desde}`;
  { const v = SERIE.slice(INI), w = 96, h = 34, lo = Math.min(...v), k = (h - 8) / (Math.max(...v) - lo || 1), p = v.map((y, i) => [(2 + i / (v.length - 1) * (w - 8)).toFixed(1), (h - 4 - (y - lo) * k).toFixed(1)]), f = p.at(-1);
    $('chispa').setAttribute('viewBox', `0 0 ${w} ${h}`); $('chispa').innerHTML = `<polyline points="${p.map(x => x.join()).join(' ')}"/><circle cx="${f[0]}" cy="${f[1]}" r="3.2"/>` }
  $('rDia').textContent = cm(ULTIMO - SERIE[U - 1]); $('rDiaT').textContent = desde;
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
const ANS = [['anios', 'hAnio', 'hDice'], ['anios2', null, 'h2Dice']], ax = {};   // en la tarjeta del mapa y en Gráficos
const ponerAnio = i => { const a = ANIOS[i]; poner(a.n === ULTIMO && i === ANIOS.length - 1 ? HOY : a.n, null, i) };
export function dibujarAnios() {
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
  const a = rio.anio === null ? null : ANIOS[rio.anio], anio = rio.anio;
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
alCambiar(leerHistoria);
{
  const mira = new ResizeObserver(() => dibujarAnios());
  for (const [id] of ANS) {
    const s = $(id); let baja = false; mira.observe(s);
    const elige = e => { const r = s.getBoundingClientRect(); frenar(); ponerAnio(Math.min(ANIOS.length - 1, Math.max(0, Math.floor((e.clientX - r.left) / ax[id])))) };
    s.addEventListener('pointerdown', e => { baja = true; s.setPointerCapture(e.pointerId); elige(e) });
    s.addEventListener('pointermove', e => { if (baja) elige(e) });
    for (const t of ['pointerup', 'pointercancel']) s.addEventListener(t, () => { baja = false });
    s.addEventListener('keydown', e => {
      const n = ANIOS.length - 1, i = rio.anio ?? n, a = {ArrowRight: i + 1, ArrowUp: i + 1, ArrowLeft: i - 1, ArrowDown: i - 1, PageUp: i + 10, PageDown: i - 10, Home: 0, End: n}[e.key];
      if (a === undefined) return; e.preventDefault(); frenar(); ponerAnio(Math.min(n, Math.max(0, a)));
    });
  }
  $('hPlay').onclick = () => {                                  // pasa rápido por los años comunes y se detiene en las crecidas grandes
    if (animando()) return frenar();
    let i = rio.anio === null || rio.anio === ANIOS.length - 1 ? 0 : rio.anio, t0 = performance.now(); const pausa = k => ANIOS[k].n >= 8 ? 1500 : quieto ? 400 : 150;
    ponerAnio(i);
    animar(t => { if (t - t0 >= pausa(i)) { i++; t0 = t; ponerAnio(i) } return i !== ANIOS.length - 1 });
    $('hPlay').textContent = 'Pausar';
  };
}
// Ver en el mapa el día o el año elegido
document.querySelectorAll('[data-mapa]').forEach(b => b.onclick = () => { ir('mapa'); if (b.dataset.mapa === 'anio') { volverA($('bHist')); tarjeta('historia') } });
