// Contornos de los barrios, de datos/barrios.json (lo escribe calculo/inundaciones/10_exportar.py). Cada barrio es
// [id, nombre, distrito, hogares, anillos]; cada anillo, enteros en 1/escala de grado, cada punto como diferencia del anterior
// y sin repetir el primero al final. Devuelve el GeoJSON de siempre
export const leerContornos = ({escala, barrios}) => ({type: 'FeatureCollection', features: barrios.map(([id, n, d, h, anillos]) => ({
  type: 'Feature', id, properties: {n, d, h},
  geometry: {type: 'MultiPolygon', coordinates: anillos.map(a => {
    const r = []; let x = 0, y = 0;
    for (let i = 0; i < a.length; i += 2) { x += a[i]; y += a[i + 1]; r.push([x / escala, y / escala]) }
    r.push(r[0]); return [r];
  })}
}))});
