// Versión de los archivos del sitio. Los navegadores guardan los .js y .css: cada página los pide con ?v=N y, al cambiar N,
// todos bajan los nuevos juntos. Los módulos se piden entre sí sin número, así que cada página lleva un mapa de importación
// (<script type="importmap">) que se lo agrega. Este programa arma ese mapa recorriendo los módulos desde la entrada de cada página.
//
//   node herramientas/version.mjs            sube la versión en 1 y rehace los mapas de importación
//   node herramientas/version.mjs 30         pone la versión 30
//   node herramientas/version.mjs --revisar  no cambia nada: avisa si un mapa no coincide con los módulos (sale con error)
//
// Se corre antes de publicar un cambio en cualquier .js o .css del sitio. Necesita Node 18 o más nuevo y nada más.
import {readFileSync, writeFileSync, readdirSync, existsSync} from 'node:fs';
import {dirname, join, relative, resolve, sep} from 'node:path';
import {fileURLToPath} from 'node:url';

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..');
// Archivos que la tarea diaria (.github/workflows/nivel.yml) rehace: van sin número, para que lleguen al día. GitHub Pages los guarda 10 minutos
const FRESCOS = ['inundaciones/datos/nivel.js'];

const unix = p => p.split(sep).join('/');
const desdeRaiz = p => unix(relative(RAIZ, p));
// Las páginas: index.html y revisar.html en la raíz y en cada carpeta de primer nivel
const paginas = [RAIZ, ...readdirSync(RAIZ, {withFileTypes: true}).filter(d => d.isDirectory() && !d.name.startsWith('.')).map(d => join(RAIZ, d.name))]
  .flatMap(c => readdirSync(c).filter(n => n.endsWith('.html')).map(n => join(c, n)));

// Los módulos que alcanza una entrada, por sus import estáticos y dinámicos con texto fijo
function modulos(entrada, vistos = new Set()) {
  if (vistos.has(entrada)) return vistos;
  if (!existsSync(entrada)) throw new Error(`No existe ${desdeRaiz(entrada)}`);
  vistos.add(entrada);
  const t = readFileSync(entrada, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  for (const m of t.matchAll(/(?:^|[;\s}])(?:import|export)\s*(?:[\w$*{}\s,]+?\s*from\s*)?['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)/g)) {
    const r = m[1] ?? m[2];
    if (r.startsWith('.')) modulos(resolve(dirname(entrada), r.split('?')[0]), vistos);
  }
  return vistos;
}

const pedido = process.argv[2], revisar = pedido === '--revisar';
let actual = 0;
for (const p of paginas) for (const m of readFileSync(p, 'utf8').matchAll(/\?v=(\d+)/g)) actual = Math.max(actual, +m[1]);
const v = revisar ? actual : pedido ? +pedido : actual + 1;
if (!Number.isInteger(v) || v < 1) { console.error('La versión tiene que ser un número entero, como 30'); process.exit(1) }

let mal = 0;
for (const p of paginas) {
  const html = readFileSync(p, 'utf8'), carpeta = dirname(p);
  // Las entradas: <script type="module" src="..."> y los import de los <script type="module"> escritos en la página
  const entradas = [...html.matchAll(/<script\s+type="module"\s+src="([^"?]+)[^"]*"/g)].map(m => resolve(carpeta, m[1]));
  for (const s of html.matchAll(/<script\s+type="module">([\s\S]*?)<\/script>/g))
    for (const m of s[1].matchAll(/from\s*['"](\.[^'"?]+)[^'"]*['"]/g)) entradas.push(resolve(carpeta, m[1]));
  const todos = new Set(); for (const e of entradas) modulos(e, todos);
  for (const e of entradas) todos.delete(e);                   // la entrada ya lleva su número en la página
  const rel = f => { const r = unix(relative(carpeta, f)); return r.startsWith('.') ? r : './' + r };
  const lista = [...todos].filter(f => !FRESCOS.includes(desdeRaiz(f))).map(rel).sort();
  const mapa = `<script type="importmap">\n{"imports": {\n${lista.map(r => `  "${r}": "${r}?v=${v}"`).join(',\n')}\n}}\n</script>`;
  const hay = html.match(/<script type="importmap">[\s\S]*?<\/script>/);
  let nuevo = html;
  if (entradas.length && lista.length) {
    if (!hay) { console.error(`${desdeRaiz(p)}: falta <script type="importmap"> antes del primer módulo`); mal++; continue }
    nuevo = nuevo.replace(hay[0], mapa);
  } else if (hay) { console.error(`${desdeRaiz(p)}: tiene un mapa de importación que no usa`); mal++; continue }
  nuevo = nuevo.replace(/\?v=\d+/g, `?v=${v}`);
  if (revisar) { if (hay && hay[0] !== mapa.replace(/\?v=\d+/g, `?v=${v}`)) { console.error(`${desdeRaiz(p)}: el mapa de importación no coincide con los módulos`); mal++ } continue }
  if (nuevo !== html) { writeFileSync(p, nuevo); console.log(`${desdeRaiz(p)}: versión ${v}${lista.length ? `, ${lista.length} módulos en el mapa` : ''}`) }
}
if (mal) process.exit(1);
if (revisar) console.log(`Los mapas de importación están al día (versión ${v})`);
