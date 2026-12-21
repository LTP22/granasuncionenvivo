"""Escribe lo que lee la página: la capa de niveles, inundaciones/datos/niveles.json
y los barrios: sus contornos, que usa todo el sitio, en datos/barrios.json, y sus cifras por nivel en inundaciones/datos/barrios.json.

Capa de niveles, en Mercator, partida en dos para que la página baje al abrirse solo lo que usa casi siempre:
- inundaciones/capas/niveles.webp (y su copia en PNG): R = nivel, 1 + v/25 m, hasta 11,2 m; G = 255 visto por satélite, 128 reportado, 0 estimado.
- inundaciones/capas/niveles-altos.webp, a la mitad de resolución, en gris: niveles improbables, 10 + v/12,7 m, hasta 30 m, el tope de la regla.
  255 es más de 30 m. La página la baja recién cuando alguien sube el río por encima de 10 m.
Los hogares del censo 2022 de cada barrio se reparten según sus edificios.

Uso: python 10_exportar.py <datos> <carpeta del sitio>
"""
import sys, json, math, pickle, gzip, collections, re, time, numpy as np
from scipy import ndimage as nd
from PIL import Image, ImageDraw
t0 = time.time()
B, O = (sys.argv[1], sys.argv[2])
D = B + '/s1/'
H, W = (4800, 3600)
A = 0.00010238
BAJO = 2          # primer nivel de las tablas, en metros
w, e, n, s = (-57.78, -57.42, -25.06, -25.5)
F = np.load(D + 'L.npy')
z = np.load(D + 'urbano.npz')
hab = z['habit']
now = z['new'] | hab
nan = np.load(D + 'nanawa.npy') & ~now
my = lambda la: math.log(math.tan(math.pi / 4 + math.radians(la) / 2))
Hh, Ww = (4096, 3072)
y = np.linspace(my(n), my(s), Hh + 1)
y = (y[1:] + y[:-1]) / 2
la = np.degrees(2 * np.arctan(np.exp(y)) - np.pi / 2)
r = (n - la) / (n - s) * H - 0.5
c = (np.arange(Ww) + 0.5) / Ww * W - 0.5
rc = np.meshgrid(r, c, indexing='ij')
R = nd.map_coordinates(np.minimum(F, 11.2), rc, order=1, mode='nearest')
v = np.clip(np.round((R - 1) * 25), 0, 255).astype('u1')
k = np.where(now, 255, 0).astype('f4')
k[nan] = 128
G = nd.map_coordinates(k, rc, order=0, mode='nearest').astype('u1')
fb = nd.map_coordinates(F, rc, order=1, mode='nearest').reshape(Hh // 2, 2, Ww // 2, 2).mean(axis=(1, 3))
alto = np.clip(np.round((fb - 10) * 12.7), 0, 255).astype('u1')   # 0 = 10 m o menos · 254 = 30 m · 255 = más
print('L max', F.max(), 'p50/90/99/99.9', np.percentile(F, [50, 90, 99, 99.9]).round(1))
im = Image.fromarray(np.dstack([v, G, np.zeros_like(v)])); im.save(O + '/inundaciones/capas/niveles.png', optimize=True)
im.save(O + '/inundaciones/capas/niveles.webp', lossless=True, quality=100, method=6, exact=True)   # la misma imagen, más liviana: es la que usa la página
Image.fromarray(alto).save(O + '/inundaciones/capas/niveles-altos.webp', lossless=True, quality=100, method=6, exact=True)
bl = np.load(D + 'edif.npy')
built = np.load(D + 'aux.npz')['built'] & ~hab
g = json.load(open(B + '/ine/barloc.json', encoding='utf-8'))['features']
hg = {r_['code_10093']: r_['value'] or 0 for r_ in json.load(open(B + '/ine/hogares.json', encoding='utf-8'))['body']['data']}
nv = np.round(np.arange(BAJO, 10.001, 0.05), 2)
NV = len(nv)
RG = 30
nf = np.arange(10, RG + 1)
hh = np.zeros((H, W), 'f4')
lab = np.zeros((H, W), 'u2')
bar = []
pol = lambda geo: geo['coordinates'] if geo['type'] == 'MultiPolygon' else [geo['coordinates']]
for i, f in enumerate(g):
    p = f['properties']
    im = Image.new('1', (W, H))
    d = ImageDraw.Draw(im)
    full = 0
    for q in pol(f['geometry']):
        d.polygon([((a[0] - w) / (e - w) * W, (n - a[1]) / (n - s) * H) for a in q[0]], fill=1)
    X = [a[0] for q in pol(f['geometry']) for a in q[0]]
    Y = [a[1] for q in pol(f['geometry']) for a in q[0]]
    x0, x1 = [int(np.clip((a - w) / (e - w) * W, 0, W)) for a in (min(X), max(X) + 0.0001)]
    y0, y1 = [int(np.clip((n - a) / (n - s) * H, 0, H)) for a in (max(Y), min(Y) - 0.0001)]
    if x1 - x0 < 2 or y1 - y0 < 2:
        continue
    sl = np.s_[y0:y1 + 1, x0:x1 + 1]
    m = np.asarray(im)[sl]
    ins = min(X) >= w and max(X) <= e and (min(Y) >= s) and (max(Y) <= n)
    h = float(hg.get(p['claveloc'], 0))
    wt = bl[sl] * m
    if wt.sum() < 0.3 * h:
        wt = wt + (built[sl] & m) * max(h - wt.sum(), 1) / max((built[sl] & m).sum(), 1)
    if not ins:
        aa = sum((abs(sum((a[0] * b_[1] - b_[0] * a[1] for a, b_ in zip(q[0], q[0][1:])))) / 2 for q in pol(f['geometry'])))
        h *= min(1, m.sum() * ((e - w) / W) * ((n - s) / H) / aa)
    if wt.sum() > 0:
        hh[sl] += wt / wt.sum() * h
    fl = F[sl][m]
    wv = (wt / wt.sum() * h)[m] if wt.sum() > 0 else np.zeros(m.sum())
    cur = [round(float(wv[fl <= a].sum())) for a in nv[::2]]
    fic = [round(float(wv[fl <= a].sum())) for a in nf]
    if wv.sum() > 0:
        o_ = np.argsort(fl)
        cw = np.cumsum(wv[o_]) / wv.sum()
        qs = [round(float(fl[o_][min(np.searchsorted(cw, q_), len(o_) - 1)]), 1) for q_ in (0.05, 0.5)]
    else:
        qs = None
    bar.append((p['barlo_desc'], p['dist_desc_'], round(h), cur, f['geometry'], fic, qs))
idx = np.clip(np.ceil((F - BAJO) / 0.05 - 0.0001), 0, NV).astype(int).ravel()
cum = lambda q: np.cumsum(np.bincount(idx, q.ravel(), NV + 1))[:NV]
km = cum(~hab * A)
ho = cum(hh)
ed = cum(bl)
i2 = np.clip(np.ceil(F - 10 - 0.0001), 0, RG - 9).astype(int).ravel()
c2 = lambda q: np.cumsum(np.bincount(i2, q.ravel(), RG - 8))[:RG - 9]
fic = dict(km2=[round(float(a), 1) for a in c2(~hab * A)], hogares=[int(round(a)) for a in c2(hh)], edificios=[int(a) for a in c2(bl)])
print('a 12/20/30 m', [(fic['hogares'][i], fic['km2'][i]) for i in (2, 10, 20)])
out = dict(desde=BAJO, paso=0.05, tope=RG, alto=fic, km2=[round(float(a), 1) for a in km], hogares=[int(round(a)) for a in ho], edificios=[int(a) for a in ed])
for l in (5.5, 6.63, 7.7, 8.05, 8.1, 8.75, 9, 10):
    i = int(round((l - BAJO) / 0.05))
    print(l, 'km2', out['km2'][i], 'hogares', out['hogares'][i], 'edif', out['edificios'][i])
AS = [b for b in bar if b[1].startswith('ASUN')]
de = lambda l: int(round((l - BAJO) / 0.1))
print('Asuncion hogares a 7,1 / 8,1:', sum((b[3][de(7.1)] for b in AS)), sum((b[3][de(8.1)] for b in AS)))
print('mas afectados a 8,1', sorted([(b[3][de(8.1)], b[0], b[1], b[2]) for b in bar], reverse=True)[:16])
json.dump(out, open(O + '/inundaciones/datos/niveles.json', 'w'), separators=(',', ':'))
TILDES = {'Tacumbu': 'Tacumbú', 'Botanico': 'Botánico', 'Encarnacion': 'Encarnación', 'Ita': 'Itá', 'Pyta': 'Pytã', 'Maria': 'María', 'Jose': 'José', 'Lopez': 'López', 'Martin': 'Martín', 'Asuncion': 'Asunción', 'Jardin': 'Jardín', 'Concepcion': 'Concepción', 'Rodriguez': 'Rodríguez', 'Diaz': 'Díaz', 'Gonzalez': 'González', 'Ramon': 'Ramón', 'Joaquin': 'Joaquín', 'Fatima': 'Fátima', 'Republica': 'República', 'America': 'América', 'Cristobal': 'Cristóbal', 'Nicolas': 'Nicolás', 'Tomas': 'Tomás', 'Angel': 'Ángel', 'Jesus': 'Jesús', 'Corazon': 'Corazón', 'Fernandez': 'Fernández', 'Perez': 'Pérez', 'Gimenez': 'Giménez', 'Union': 'Unión', 'Caacupe': 'Caacupé', 'Estacion': 'Estación', 'Cañadon': 'Cañadón', 'Nandu': 'Ñandú', 'Benitez': 'Benítez', 'Ñandejara': 'Ñandejára', 'Candido': 'Cándido', 'Petirossi': 'Pettirossi', 'Ines': 'Inés', 'Ypane': 'Ypané', 'Rio': 'Río', 'Agustin': 'Agustín', 'Sebastian': 'Sebastián', 'Andres': 'Andrés', 'Belen': 'Belén', 'Asis': 'Asís', 'Garcia': 'García', 'Ytororo': 'Ytororó', 'Constitucion': 'Constitución', 'Tapua': 'Tapuá', 'Pirayu': 'Pirayú', 'Aviacion': 'Aviación', 'Peron': 'Perón', 'Capiata': 'Capiatá'}
low = {'DE', 'DEL', 'LA', 'LAS', 'LOS', 'EL', 'Y', 'E'}

def tc(t):
    q = t.split()
    return ' '.join((a.lower() if a in low and i else a if re.fullmatch('[IVX]+|RI|MCAL\\.?', a) else a.capitalize() for i, a in enumerate(q)))

def simp(r_):
    o = [r_[0]]
    for a in r_[1:]:
        if abs(a[0] - o[-1][0]) + abs(a[1] - o[-1][1]) > 0.00012:
            o.append(a)
    return [[round(a[0], 5), round(a[1], 5)] for a in o + [r_[0]]]
fe, cifras = [], {}
for i, (a, b_, h, cur, geo, fic, qs) in enumerate(bar):
    ps = [[simp(q[0])] for q in pol(geo) if len(q[0]) > 3]
    ps = [q for q in ps if len(q[0]) > 3]
    if ps:
        fe.append(dict(type='Feature', id=i, properties=dict(n=' '.join((TILDES.get(p, p) for p in tc(a).split())), d=tc(b_), h=h), geometry=dict(type='MultiPolygon', coordinates=ps)))
        propio = {**({'c': cur} if cur[-1] > 0 else {}), **({'f': fic} if fic[-1] > 0 else {}), **({'q': qs} if qs else {})}
        if propio:
            cifras[str(i)] = propio
linea = lambda x: json.dumps(x, ensure_ascii=False, separators=(',', ':'))

# Contornos para la página (ver comun/contornos.js): simplificados hasta 2 m y en enteros, en cien milésimas de grado,
# cada punto como diferencia del anterior. Cada tramo de borde se simplifica una sola vez, así dos barrios vecinos siguen pegados
TOL, ESC = 2, 100000
MX, MY = 111320 * math.cos(math.radians(25.28)), 111320          # metros por grado, acá

def dp(pts, tol):
    keep = [False] * len(pts)
    keep[0] = keep[-1] = True
    pila = [(0, len(pts) - 1)]
    while pila:
        a, b = pila.pop()
        (x1, y1), (x2, y2) = pts[a], pts[b]
        dx, dy = (x2 - x1) * MX, (y2 - y1) * MY
        lg = math.hypot(dx, dy)
        lejos, k = -1, -1
        for j in range(a + 1, b):
            px, py = (pts[j][0] - x1) * MX, (pts[j][1] - y1) * MY
            dd = abs(dx * py - dy * px) / lg if lg else math.hypot(px, py)
            if dd > lejos:
                lejos, k = dd, j
        if lejos > tol:
            keep[k] = True
            pila += [(a, k), (k, b)]
    return [q for q, k in zip(pts, keep) if k]
usos = collections.defaultdict(set)
for k, f in enumerate(fe):
    for q in f['geometry']['coordinates']:
        for c in q[0]:
            usos[tuple(c)].add(k)
tramos = {}

def contorno(anillo):
    q = [tuple(c) for c in anillo[:-1]]
    L_ = len(q)
    fijo = [j for j in range(L_) if usos[q[j]] != usos[q[j - 1]] or usos[q[j]] != usos[q[(j + 1) % L_]]] or [0, L_ // 2]   # donde cambia el vecino
    r_ = []
    for a, b in zip(fijo, fijo[1:] + [fijo[0] + L_]):
        tr = tuple(q[j % L_] for j in range(a, b + 1))
        if tr[::-1] in tramos:
            r_ += tramos[tr[::-1]][::-1][:-1]
        else:
            r_ += tramos.setdefault(tr, dp(list(tr), TOL))[:-1]
    if len(set(r_)) < 3:
        r_ = q
    o_, x0, y0 = [], 0, 0
    for x, y in r_:
        xi, yi = round(x * ESC), round(y * ESC)
        o_ += [xi - x0, yi - y0]
        x0, y0 = xi, yi
    return o_
bs = [[f['id'], f['properties']['n'], f['properties']['d'], f['properties']['h'], [contorno(q[0]) for q in f['geometry']['coordinates']]] for f in fe]
open(O + '/datos/barrios.json', 'w', encoding='utf-8', newline='\n').write(f'{{"escala":{ESC},"barrios":[\n' + ',\n'.join((linea(b) for b in bs)) + '\n]}\n')
open(O + '/inundaciones/datos/barrios.json', 'w', encoding='utf-8', newline='\n').write('{\n' + ',\n'.join((f'{json.dumps(k)}:{linea(v)}' for k, v in cifras.items())) + '\n}\n')
import os
for f in ('inundaciones/capas/niveles.png', 'inundaciones/capas/niveles.webp', 'inundaciones/capas/niveles-altos.webp', 'datos/barrios.json', 'inundaciones/datos/barrios.json', 'inundaciones/datos/niveles.json'):
    print(f, os.path.getsize(O + '/' + f) // 1024, 'KB')
print(round(time.time() - t0), 's')
