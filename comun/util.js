// Herramientas chicas que usan todas las secciones
export const $ = id => document.getElementById(id);
export const raiz = document.documentElement;
export const quieto = matchMedia('(prefers-reduced-motion:reduce)').matches;   // quien pidió menos movimiento
export const chico = matchMedia('(max-width:859px)');                         // teléfono o ventana angosta

export const f2 = n => n.toFixed(2).replace('.', ',');
export const miles = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
export const redondo = n => n >= 1000 ? Math.round(n / 100) * 100 : n >= 100 ? Math.round(n / 10) * 10 : n;
export const corto = n => n >= 1e5 ? Math.round(n / 1000) + ' mil' : miles(redondo(n));
export const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export const llano = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
export const MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

// Un cartel en el medio de la pantalla. Sin texto, lo saca; con ms = 0, queda hasta el próximo
let reloj = 0;
export const avisar = (t, ms = 5000) => { clearTimeout(reloj); $('aviso').hidden = !t; $('aviso').textContent = t; if (t && ms) reloj = setTimeout(() => avisar(''), ms) };
