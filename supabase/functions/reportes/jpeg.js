// Copia un JPEG sin los bloques donde la cámara anota el lugar, el equipo o comentarios.
// Devuelve null si no es un JPEG sano o si no tiene las medidas de una foto achicada en el teléfono.
export function limpiar(b) {
  if (b.length < 1000 || b[0] !== 0xFF || b[1] !== 0xD8) return null;
  const partes = [b.subarray(0, 2)]; let i = 2, medida = false;
  while (i + 4 <= b.length) {
    if (b[i] !== 0xFF) return null;
    const m = b[i + 1], largo = b[i + 2] << 8 | b[i + 3], fin = i + 2 + largo;
    if (m === 0xFF) { i++; continue }
    if (largo < 2 || fin > b.length) return null;
    if (m >= 0xC0 && m <= 0xCF && ![0xC4, 0xC8, 0xCC].includes(m)) {
      const alto = b[i + 5] << 8 | b[i + 6], ancho = b[i + 7] << 8 | b[i + 8];
      if (Math.min(alto, ancho) < 100 || Math.max(alto, ancho) > 2000) return null;
      medida = true;
    }
    if (m === 0xDA) {                                           // desde acá vienen los puntos de la imagen
      if (!medida) return null;
      partes.push(b.subarray(i));
      const r = new Uint8Array(partes.reduce((s, p) => s + p.length, 0)); let k = 0;
      for (const p of partes) { r.set(p, k); k += p.length }
      return r;
    }
    if (!(m >= 0xE1 && m <= 0xEF) && m !== 0xFE) partes.push(b.subarray(i, fin));
    i = fin;
  }
  return null;
}
