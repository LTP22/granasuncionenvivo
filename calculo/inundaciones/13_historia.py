"""Máximo de cada año y nivel normal del río en Asunción, desde 1904 → inundaciones/datos/historia.js

La serie diaria de Meteorología (DMH) se ve en casi 3.000 páginas de 15 días. Para no pedirlas todas, baja una
de cada cuatro y después las vecinas de cada máximo anual, hasta que el máximo queda rodeado de días más bajos.
El nivel normal es el promedio de la muestra pareja, sin las páginas agregadas. Los años cerrados no cambian:
basta con correrlo una vez por año.

Uso: python calculo/inundaciones/13_historia.py <carpeta para las páginas>
"""
import collections, datetime as dt, glob, json, os, re, statistics, subprocess, sys

D = sys.argv[1]; URL = 'https://www.meteorologia.gov.py/nivel-rio/vermas_convencional.php?code=2000086218&page='
FILA = re.compile(r'<span>(\d\d)-(\d\d)-(\d{4})</span></td><td[^>]*><span>(-?[\d.]+)\s*m')
os.makedirs(D, exist_ok=True)

def leer():
    P = {}
    for f in glob.glob(f'{D}/*.html'):
        v = [(f'{a}-{m}-{d}', float(x)) for d, m, a, x in FILA.findall(open(f, encoding='utf-8', errors='replace').read())]
        if v: P[int(os.path.basename(f)[:-5])] = v
    return P

def bajar(paginas):                                             # de a tres por segundo, para no cargar el servidor
    faltan = sorted(n for n in paginas if not os.path.exists(f'{D}/{n}.html'))
    print(len(faltan), 'páginas por bajar')
    if not faltan: return False
    with open(f'{D}/lista.txt', 'w', newline='\n') as f:
        f.writelines(f'url = "{URL}{n}"\noutput = "{D}/{n}.html"\n' for n in faltan)
    subprocess.run(['curl', '-s', '-A', 'flood-map/1.0', '--rate', '3/s', '--max-time', '30', '-K', f'{D}/lista.txt'], check=True)
    return True

def maximos(P):
    M = {}
    for v in P.values():
        for f, x in v: M[f[:4]] = min(M.get(f[:4], (0, '')), (-x, f))     # con empate, el primer día
    return M

ultima = (dt.date.today() - dt.date(1904, 2, 4)).days // 15 + 1
bajar(range(1, ultima + 1, 4))
for _ in range(6):
    P = leer(); M = maximos(P)
    cerca = {n + s for n, v in P.items() for s in (-1, 1) if any(x > -M[f[:4]][0] - .35 for f, x in v)}
    if not bajar(n for n in cerca if 1 <= n <= ultima): break

P = leer(); M = maximos(P); hoy = dt.date.today().year
muestra = [x for n, v in P.items() if n % 4 == 1 for f, x in v if int(f[:4]) < hoy]
dias = collections.Counter(f[:4] for v in P.values() for f, _ in v)
assert all(dias[str(a)] >= 60 for a in range(1904, hoy)), 'hay años casi sin datos'
H = {'normal': round(statistics.mean(muestra), 2), 'maximos': [[int(a), -x, f[5:]] for a, (x, f) in sorted(M.items()) if int(a) < hoy]}
open(os.path.join(os.path.dirname(__file__), '..', '..', 'inundaciones', 'datos', 'historia.js'), 'w', encoding='utf-8', newline='\n').write(
    '// Nivel normal (promedio) y máximo de cada año en el puerto de Asunción: año, metros y fecha. Los arma calculo/inundaciones/13_historia.py\n'
    f'// Fuente: Meteorología (DMH), serie diaria desde 1904. Muestra de {len(muestra)} días\n'
    f'export const HISTORIA = {json.dumps(H, separators=(",", ":"))};\n')
print('normal', H['normal'], '·', sorted(H['maximos'], key=lambda m: -m[1])[:6])
