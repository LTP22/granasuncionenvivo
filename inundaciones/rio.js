// El río Paraguay en Asunción: la serie diaria, los niveles de referencia y el nivel que se está mirando en el mapa
import {NIVEL} from './datos/nivel.js';
import {HISTORIA} from './datos/historia.js';
import {PRONOSTICO} from './datos/lugares.js';
import {$, MES, f2, quieto} from '../comun/util.js';
import {map} from '../comun/mapa.js';

export const RECORD = 9.01, MIN = 2, REAL = 10, MAX = 30;      // desde REAL el nivel es improbable
// NIVEL viene de datos/nivel.js, que se actualiza solo todos los días. Un día sin dato es null
export const DIA0 = Date.parse(NIVEL.desde + 'T00:00Z'), MEDIDO = NIVEL.valores, U = MEDIDO.length - 1;
export const SERIE = MEDIDO.map((v, i) => { if (v !== null) return v; const a = MEDIDO.findLastIndex((x, j) => j < i && x !== null), b = MEDIDO.findIndex((x, j) => j > i && x !== null); return MEDIDO[a] + (MEDIDO[b] - MEDIDO[a]) * (i - a) / (b - a) });
export const ULTIMO = SERIE[U], HOY = Math.max(MIN, ULTIMO);   // la regla y el mapa empiezan en MIN
const diaDe = iso => Math.round((Date.parse(iso + 'T00:00Z') - DIA0) / 864e5);
export const dm = i => { const d = new Date(DIA0 + i * 864e5); return `${d.getUTCDate()}/${d.getUTCMonth() + 1}` };
export const fecha = i => { const d = new Date(DIA0 + i * 864e5); return `${d.getUTCDate()} de ${MES[d.getUTCMonth()]}` };
export const ATRASO = diaDe(new Intl.DateTimeFormat('en-CA', {timeZone: 'America/Asuncion', year: 'numeric', month: '2-digit', day: '2-digit'}).format()) - U;   // días desde el último dato
export const CUANDO = ATRASO <= 0 ? 'hoy' : ATRASO === 1 ? 'ayer' : `el ${dm(U)}`, DEL = CUANDO.startsWith('el') ? 'd' + CUANDO : 'de ' + CUANDO;
export const PREV = diaDe(PRONOSTICO.fecha) > U && ATRASO + U <= diaDe(PRONOSTICO.fecha) ? {...PRONOSTICO, i: diaDe(PRONOSTICO.fecha)} : null;   // un pronóstico vencido no se muestra
export const FOTO = diaDe('2026-12-19');                       // día de la última pasada del satélite
export const INI = Math.max(0, diaDe('2026-11-01'));           // desde acá se cuenta la crecida
export const NORMAL = HISTORIA.normal;                         // promedio de todos los días desde 1904
// Máximo de cada año. Los ya cerrados están en datos/historia.js; los otros salen de la serie diaria
export const ANIOS = (() => {
  const a = HISTORIA.maximos.map(([y, n, f]) => ({y, n, f})), ult = a.at(-1).y, m = new Map();
  MEDIDO.forEach((v, i) => { const d = new Date(DIA0 + i * 864e5), y = d.getUTCFullYear(); if (v !== null && y > ult && !(m.get(y)?.n >= v)) m.set(y, {y, n: v, f: d.toISOString().slice(5, 10)}) });
  return [...a, ...m.values()];
})();
export const fechaAnio = i => { const [m, d] = ANIOS[i].f.split('-'); return `${+d} de ${MES[m - 1]}` };

// ---------- El nivel que se mira ----------
// nivel: el del mapa. dia: si es el de un día de la serie. anio: si es el máximo de un año
export const rio = {nivel: HOY, dia: null, anio: null};
const avisos = [];
export const alCambiar = f => avisos.push(f);                  // se avisa una vez por cuadro, no en cada movimiento
let pedido = 0;
export function poner(l, d = null, a = null) {
  l = Math.min(MAX, Math.max(MIN, l)); rio.nivel = l === HOY ? l : l > REAL ? Math.round(l * 10) / 10 : Math.round(l * 100) / 100; rio.dia = d; rio.anio = a;
  map?.triggerRepaint();
  if (!pedido) pedido = requestAnimationFrame(() => { pedido = 0; for (const f of avisos) f() });
}
export const metros = l => l > REAL ? l.toFixed(1).replace('.', ',') : f2(l);
// Lo que midió el río, aunque el mapa no baje de MIN
export const leido = () => { const {nivel, dia, anio} = rio; return nivel === HOY && dia === null ? ULTIMO : dia !== null && SERIE[dia] < MIN ? SERIE[dia] : anio !== null && ANIOS[anio].n < MIN ? ANIOS[anio].n : nivel };

// ---------- Animaciones: ir a un nivel, recorrer días o años ----------
let cuadro = 0;
export const animando = () => !!cuadro;
export const frenar = () => { if (cuadro) cancelAnimationFrame(cuadro); cuadro = 0; $('play').textContent = 'Ver día a día'; $('hPlay').textContent = 'Recorrer' };
// paso(t) devuelve true mientras siga
export const animar = paso => { const f = t => { cuadro = paso(t) ? requestAnimationFrame(f) : 0; if (!cuadro) frenar() }; cuadro = requestAnimationFrame(f) };
export function deslizar(a, ms = 650) {
  frenar(); if (quieto) return poner(a);
  const de = rio.nivel, t0 = performance.now();
  animar(t => { const k = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - k, 3); poner(k === 1 ? a : de + (a - de) * e); return k < 1 });
}
