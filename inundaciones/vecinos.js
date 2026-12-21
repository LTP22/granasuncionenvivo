// Reportes de vecinos de esta sección: hasta dónde llega el agua. El formulario y la lista son los de comun/reportes.js;
// el dato y sus valores tienen que coincidir con supabase/functions/reportes/secciones.js
import {iniciarReportes} from '../comun/reportes.js';
import {enPunto} from './agua.js';
import {HOY} from './rio.js';

const AGUA = {seco: 'Sin agua', piso: 'Moja el piso', tobillo: 'Al tobillo', rodilla: 'A la rodilla', cintura: 'A la cintura', mas: 'Más arriba'};
const DICE = {seco: 'Sin agua', piso: 'El agua moja el piso', tobillo: 'Agua al tobillo', rodilla: 'Agua a la rodilla', cintura: 'Agua a la cintura', mas: 'Agua por encima de la cintura'};
export const cuenta = q => { const a = q.filter(r => r.agua !== 'seco').length, s = q.length - a; return [a && `${a} con agua`, s && `${s} sin agua`].filter(Boolean).join(' y ') };

export const iniciarVecinos = () => iniciarReportes({
  seccion: 'inundaciones', campo: 'agua', opciones: AGUA, titulos: DICE, falta: 'Falta elegir hasta dónde llega el agua.', cuenta,
  // Gotas con punta, para no confundirlas con los avisos oficiales: con agua, olas; sin agua, una tilde
  iconos: {
    'g-agua': ['#175f8c', g => { for (const y of [11.5, 16.5]) { g.moveTo(9, y); g.bezierCurveTo(11, y - 3.6, 13, y - 3.6, 15, y); g.bezierCurveTo(17, y + 3.6, 19, y + 3.6, 21, y) } }],
    'g-seco': ['#1e6b46', g => { g.moveTo(10.5, 14.5); g.lineTo(13.8, 17.8); g.lineTo(19.8, 10.8) }]
  },
  icono: r => r.agua === 'seco' ? 'g-seco' : 'g-agua',
  nota: r => { const p = enPunto(r.lon, r.lat), hay = r.agua !== 'seco', mapa = p ? p.n <= HOY : hay; return mapa !== hay ? `<p>El mapa lo calcula ${mapa ? 'con agua' : 'seco'}: ahí puede estar equivocado.</p>` : '' }
});
