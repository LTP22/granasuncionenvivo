// Lo que depende de dónde se publica el sitio. Lo usan todas las secciones y la revisión de reportes.
const local = ['localhost', '127.0.0.1'].includes(location.hostname);

// Servicio que recibe los reportes de vecinos (ver reportes/README.md), sin barra al final.
// Vacío, o si el servicio no tiene clave cargada, las páginas no muestran el botón de reportar.
// En la computadora se puede probar con otro: ?reportes=http://localhost:8795
export const SERVICIO = local && new URLSearchParams(location.search).get('reportes') || '';

// Los archivos grandes que no cambian salen de jsDelivr, que copia este repositorio y los sirve gratis desde cerca de cada visitante.
// Van fijados a una etiqueta del repositorio: al cambiar alguno hay que crear otra etiqueta y ponerla acá. Si jsDelivr falla, se usan los del sitio
export const CDN = local ? '' : 'https://cdn.jsdelivr.net/gh/LTP22/granasuncionenvivo@datos-3/';
