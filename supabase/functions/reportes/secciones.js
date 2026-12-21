// Lo que cambia entre las secciones del sitio que reciben reportes de vecinos: qué pregunta cada una y qué respuestas valen.
// Todo lo demás (lugar, foto, revisión, plazos y límites) es igual para todas y está en servicio.js.
//
// El nombre de cada sección arma sus direcciones: el sitio manda los reportes a /functions/v1/reportes/<seccion>
// y lee los autorizados de publico/<seccion>/reportes.json y publico/<seccion>/fotos/.
// Va en minúsculas y sin acentos, y no puede ser "revision". Los campos no pueden llamarse como los comunes:
// lat, lon, foto, acepto, gps, tomada, lejos.
export const SECCIONES = {
  inundaciones: {
    agua: {valores: ['seco', 'piso', 'tobillo', 'rodilla', 'cintura', 'mas'], falta: 'Falta elegir hasta dónde llega el agua.'},
  },
};
