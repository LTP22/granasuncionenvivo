// Inundaciones: arma la página. Cada parte está en su módulo; acá se conectan entre sí y con lo común del sitio (../comun)
import {$, chico, f2, miles, esc, redondo} from '../comun/util.js';
import {json} from '../comun/archivos.js';
import {iniciarTarjetas, iniciarApartados, ruta, alMostrarApartado} from '../comun/sitio.js';
import {iniciarHoja, acomodarHoja, plegar} from '../comun/hoja.js';
import {map, crearMapa, armarBase, mapaArmado, estiloListo, fuentes, cargarBarrios, barrioEn, marcarBarrio, abrir, alTocar, alAbrirGlobo} from '../comun/mapa.js';
import {sumarBarrios, buscarCalles} from '../comun/buscador.js';
import {reporta, recientes, traerReportes, pintarReportes} from '../comun/reportes.js';
import {rio, poner, frenar, deslizar, metros, RECORD, REAL, MAX, HOY, ULTIMO, U, FOTO, ATRASO, CUANDO, DEL} from './rio.js';
import {agua, FOTOS, leerNiveles, enPunto, cargarAltos} from './agua.js';
import {leer, dibujarRegla, desdePunto, tabla, ponerResumen} from './panel.js';
import {dibujarSerie, dibujarAnios} from './graficos.js';
import {ranking, sumarCifras, enBarrio} from './barrios.js';
import {ponerPuntos, pintarAyuda, sumarEmergencias} from './emergencias.js';
import {iniciarVecinos, cuenta} from './vecinos.js';

crearMapa({fondos: FOTOS});
iniciarVecinos();
// Los botones «Subir el río hasta acá» y «Ver 8 m» de los globos mueven el nivel
alAbrirGlobo(el => { for (const b of el.querySelectorAll('[data-ir]')) b.onclick = () => { deslizar(+b.dataset.ir, 1100); if (chico.matches) plegar(false) } });

// ---------- Lo que se cuenta de un lugar tocado en el mapa ----------
alTocar(async (lo, la) => {
  let p = enPunto(lo, la); if (!p) return;
  if (p.falta) { await cargarAltos(); p = enPunto(lo, la) }        // más de 11 m: el número está en la capa de niveles altos
  const b = barrioEn(lo, la), l = p.n, t = l > REAL ? Math.round(l) : f2(Math.round(l * 10) / 10).slice(0, -1); let h;
  if (l < 1.9) h = '<p>Acá siempre hay agua: es parte del río, un arroyo o una laguna.</p>';
  else if (l <= HOY) h = p.visto > 200 ? `<p>${U === FOTO && ATRASO <= 0 ? 'Hoy está bajo agua, según el satélite' : `El satélite lo vio bajo agua el 19/12, y ${CUANDO} el río ${ATRASO > 0 ? 'estaba' : 'está'} en ${f2(ULTIMO)} m`}. Se habría inundado con el río cerca de los <b>${t} m</b>.</p>` : p.visto > 60 ? '<p>Las autoridades lo reportaron inundado en diciembre, aunque el satélite no lo ve entre las casas.</p>' : `<p>Es probable que tenga agua con el nivel ${DEL}: por la altura del terreno, se inunda con el río cerca de los <b>${t} m</b>. El satélite no puede confirmarlo.</p>`;
  else if (l <= REAL) h = `<p>${p.visto > 200 ? 'El satélite lo vio bajo agua el 19/12. ' : ''}El agua llegaría acá con el río cerca de los <b>${t} m</b>, ${f2(l - HOY).slice(0, -1)} m más que ${CUANDO}. El error ronda 1 m.</p><button type="button" data-ir="${Math.min(REAL, Math.ceil(l * 20) / 20 + .05).toFixed(2)}">Subir el río hasta acá</button>`;
  else if (p.falta) h = `<p>Para que el agua llegue acá, el río tendría que subir a más de ${f2(p.n).slice(0, -1)} m. Es improbable.</p>`;
  else if (p.mas) h = `<p>Ni con el río en ${MAX} m, el tope de la regla, llegaría el agua acá.</p>`;
  else h = `<p>Para que el agua llegue acá, el río tendría que subir a unos <b>${t} m</b>: ${Math.round(l - RECORD)} m más que el récord de 1983. Es improbable.</p>${l + .5 <= MAX ? `<button type="button" data-ir="${Math.ceil(l * 2) / 2 + .5}">Subir el río hasta acá</button>` : ''}`;
  const v = b ? redondo(Math.round(enBarrio(b, rio.nivel))) : 0;
  const s = b && b.h ? `<p class="nota">El barrio tiene ${miles(b.h)} hogares${v ? `. Con ${metros(rio.nivel)} m, el agua alcanza unos ${miles(v)}` : ''}.</p>` : '';
  const cerca = recientes().filter(r => Math.hypot((r.lon - lo) * 100600, (r.lat - la) * 110800) < 200), w = cerca.length ? `<p>Reportes de vecinos a menos de 200 m: ${cuenta(cerca)}.</p>` : '';
  abrir([lo, la], `<h3>${b ? `${esc(b.n)}, ${esc(b.d)}` : 'Este punto'}</h3>${h}${w}${s}${reporta && l >= 1.9 ? '<button type="button" class="dos" data-rep>Reportar cómo está ahora</button>' : ''}`);
  if (b) marcarBarrio(b);                                      // después de abrir: el globo anterior, al cerrarse, la borra
});
// Con el mouse, al lado del puntero: con qué nivel se inunda ese lugar
if (matchMedia('(hover:hover) and (pointer:fine)').matches) {
  map.on('mousemove', e => {
    const p = enPunto(e.lngLat.lng, e.lngLat.lat), c = $('cursor');
    c.hidden = !p || p.n < 1.9 || map.isMoving();
    if (!c.hidden) { c.textContent = p.mas ? `Haría falta un río de más de ${Math.round(p.n)} m` : p.n > REAL ? `Haría falta un río de ~${Math.round(p.n)} m` : `Se inunda con ~${f2(p.n).slice(0, -1)} m`; c.style.transform = `translate(${e.originalEvent.clientX + 16}px,${e.originalEvent.clientY + 14}px)` }
  });
  $('mapa').addEventListener('mouseleave', () => { $('cursor').hidden = true }); map.on('movestart', () => { $('cursor').hidden = true });
}
alMostrarApartado(() => { $('cursor').hidden = true });

// ---------- Tarjetas, apartados y hoja del teléfono ----------
iniciarTarjetas({
  botones: {capas: $('bCapas'), info: $('bInfo2'), historia: $('bHist'), reportar: $('bRep')},
  alternan: ['capas', 'historia'], fijas: ['historia'], direcciones: {proyecto: 'info'},
  alAbrir: {historia: dibujarAnios},
  alCerrar: {historia: () => { if (rio.anio !== null) deslizar(HOY) }}         // el mapa vuelve a hoy al dejar las crecidas históricas
});
iniciarApartados({
  apartados: {novedades: {titulo: 'Novedades', abrir: pintarReportes}, graficos: {titulo: 'Gráficos', abrir: () => { dibujarSerie(); dibujarAnios() }}, barrios: {titulo: 'Barrios', abrir: ranking}, emergencias: {titulo: 'Emergencias', abrir: pintarAyuda}},
  partes: {refugios: ['emergencias', 'a-refugios'], ayuda: ['emergencias', 'a-salud'], donar: ['emergencias', 'a-donar']},   // direcciones de antes, que siguen andando
  tapa: ['mapa', 'panel', 'regla', 'busca']
});
iniciarHoja({tope: $('regla'), cabeza: $('lectura'), desliza: {el: tabla, mover: x => { frenar(); poner(desdePunto({clientX: x})) }, tocar: x => deslizar(desdePunto({clientX: x}), 260)}});
// Cada parte va a su lugar: en el teléfono el buscador queda arriba del mapa y la regla, acostada adentro de la hoja
function ubicar() {
  const c = chico.matches;
  if (c) { document.body.append($('busca')); $('lectura').prepend(document.querySelector('h1')); $('lectura').after($('regla')) }
  else { $('cabeza').append(document.querySelector('h1'), $('busca')); $('panel').after($('regla')) }
  tabla.setAttribute('aria-orientation', c ? 'horizontal' : 'vertical'); acomodarHoja(); dibujarRegla();
}
chico.addEventListener('change', ubicar);
ubicar(); leer(); ruta();

// ---------- Arranque ----------
(async () => {
  const [, resumen, geo, cifras] = await Promise.all([leerNiveles(), json('inundaciones/datos/niveles.json'), cargarBarrios(), json('inundaciones/datos/barrios.json'), fuentes]);
  sumarCifras(cifras); ponerResumen(resumen);
  sumarBarrios(b => b.c.at(-1) ? 0 : b.d === 'Asunción' ? .05 : .4); sumarEmergencias(); buscarCalles();   // los barrios con agua, primero
  await estiloListo();
  armarBase(geo);
  map.addLayer(agua, 'bMed'); ponerPuntos();
  leer(); mapaArmado();
  traerReportes().catch(e => console.warn('No se pudieron traer los reportes de vecinos:', e));   // el mapa sigue igual
})().catch(e => { console.error(e); $('carga').textContent = 'No se pudieron cargar los datos del mapa. Probá recargar la página.' });
