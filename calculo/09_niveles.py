"""Nivel del río, en metros, al que se inunda cada punto. Es el corazón del mapa.

- Hasta 8,07 m usa el agua observada. Entre dos observaciones reparte los puntos por orden de altura.
- Entre las casas, donde el satélite no ve agua, usa el terreno: en tejido plano toma el percentil 10 de altura
  en unos 210 m, menos 0,4 m, porque los techos elevan el relieve.
- Por encima, 1 m de río equivale a 1 m de terreno, y el agua tiene que llegar por un camino continuo.
- Los refugios ocupados el 19/12 tienen que quedar secos a 8,07 m.

Uso: python 09_niveles.py <datos>
"""
import sys, json, math, numpy as np, time
from scipy import ndimage as nd
from skimage.morphology import reconstruction
from PIL import Image, ImageDraw
t0 = time.time()
D = sys.argv[1] + '/s1/'
H, W = (4800, 3600)
A = 0.00010238
z = np.load(D + 'masks.npz')
hab = z['habit']
new = z['new']
r = np.load(D + 'urbano.npz')
est = r['est'] | r['risk'] & False
s = np.load(D + 'wetseq.npz')
cop = np.repeat(nd.median_filter(np.load(D + 'dem.npy')[0], (5, 3)), 2, 1).astype('f4')
cs = nd.gaussian_filter(cop, 2)
now = new | hab

def sv(m, k):
    l, _ = nd.label(m, np.ones((3, 3)))
    c = np.bincount(l.ravel())
    c[0] = 0
    return c[l] >= k
b = sv(now, 1200)
e = b & ~nd.binary_erosion(b)
ys = []
zs = []
for r0 in range(0, H, 400):
    q = cs[r0:r0 + 400][e[r0:r0 + 400]]
    if len(q) > 200:
        ys.append(r0 + 200)
        zs.append(np.percentile(q, 60))
c = np.polyfit(ys, zs, 1)
ws = np.polyval(c, np.arange(H))[:, None].astype('f4')
print('cota agua N,S', np.polyval(c, [0, H]).round(2))
L = 8.07 + cs - ws
im = Image.new('1', (W, H))
d = ImageDraw.Draw(im)
for f in ('r1a', 'r1b', 'r1c', 'r1d', 'r2', 'r3', 'r4'):
    for q in json.load(open(f'{sys.argv[1]}/{f}.json', encoding='utf-8'))['elements']:
        p = [((g['lon'] + 57.78) / 0.36 * W, (-25.06 - g['lat']) / 0.44 * H) for g in q['geometry'] if g]
        if len(p) > 1:
            d.line(p, fill=1)
built = nd.uniform_filter(np.asarray(im).astype('f4'), 31) > 0.02
trama = built | (nd.uniform_filter(np.load(D + 'edif.npy'), 31) * 961 > 25)
q = np.repeat(np.load(D + 'dem.npy')[0].astype('f4'), 2, 1)[1::3, 1::3]
zz = lambda a: np.pad(nd.zoom(nd.gaussian_filter(a, 1), 3, order=1), ((0, 0), (0, 0)))[:H, :W]
p10 = nd.percentile_filter(q, 10, size=7)
rel = nd.percentile_filter(q, 90, size=7) - p10
w = np.clip(1 - (zz(rel) - 4) / 4, 0, 1) * np.clip(nd.gaussian_filter(trama.astype('f4'), 6), 0, 1)
L = L * (1 - w) + w * np.minimum(L, 8.07 + zz(p10) - 0.4 - ws)
falso = new & ~hab & (nd.gaussian_filter(L, 3) > 14)
print('agua falsa en terreno alto (pistas, techos lisos) km2', round(falso.sum() * A, 2))
new &= ~falso
now = new | hab
S2 = lambda d: (lambda s: ((s[1] - s[0]) / (s[1] + s[0] + 1e-06) > 0.05) & (s[1] < 0.2) & (s[3] < 0.16) & (s[0] > -0.09) & (s[0] < 0.08))((np.load(D + f's2_{d}.npy') - 1000) / 10000.0)
lo = np.full((H, W), 1.0, 'f4')
up = np.full((H, W), 8.07, 'f4')
w2 = s['1125']
w5 = s['1207']
lo[:] = 5.32
up[S2('20261216')] = 7.3
up[S2('20261213')] = 6.63
lo[w5] = 2.55
up[w5] = 5.32
lo[w5 & w2] = 1.92
up[w5 & w2] = 2.55
Lo = np.clip(L, lo + 0.02, up)
for a_ in np.unique(lo):
    for b_ in np.unique(up):
        m = now & ~hab & (lo == a_) & (up == b_)
        if b_ > a_ and m.sum() > 50:
            r_ = np.argsort(np.argsort(nd.gaussian_filter(L, 3)[m], kind='stable'), kind='stable')
            Lo[m] = a_ + (b_ - a_) * (r_ + 1) / len(r_)
Lo[hab] = 1.0
seen = ~now & ~est & ~built
dist = nd.distance_transform_edt(~now).astype('f4') * 10
k = 0.5
soft = 8.09 + k * np.logaddexp(0, (L - 8.07) / k) + np.minimum(dist / 100 * 0.06, 0.9)
Ld = np.where(seen, soft, L)
Ld = np.where(est, np.minimum(Ld, 8.05), Ld)
Ld = np.where(built & ~now, np.maximum(Ld, 5.5), Ld)
F = np.where(now, Lo, Ld).astype('f4')
F = nd.median_filter(F, 5)
F[hab] = 1.0
seco = (~hab).astype('f4')
orilla = nd.gaussian_filter(F * seco, 1.2) / np.maximum(nd.gaussian_filter(seco, 1.2), 0.001)
F = np.where(hab, 1.0, np.where(orilla > 11, orilla, nd.gaussian_filter(F, 1.2))).astype('f4')
sd = np.where(hab, F, 60).astype('f4')
F = np.maximum(F, 0)
F = reconstruction(np.maximum(sd, F), F, method='erosion').astype('f4')
np.save(D + 'L.npy', F)
np.savez_compressed(D + 'aux.npz', built=built, est=est)
q_ = 30
yy, xx = np.mgrid[-q_:q_ + 1, -q_:q_ + 1]
kk = np.clip((q_ - np.hypot(yy, xx)) / 12, 0, 1)
for r in open(sys.argv[1] + '/ref.txt', encoding='utf-8').read().strip().split('\n'):
    n_, f_, la, ln = r.split('|')
    if int(f_) > 0:
        y, x = (int((-25.06 - float(la)) / 0.44 * H), int((float(ln) + 57.78) / 0.36 * W))
        if F[y, x] < 8.2 and (not now[y, x]):
            s_ = np.s_[y - q_:y + q_ + 1, x - q_:x + q_ + 1]
            d_ = 8.25 - F[y, x]
            print('refugio', n_, 'sube', round(float(d_), 2))
            F[s_] = np.where(now[s_], F[s_], F[s_] + d_ * kk * np.clip((L[s_] - L[y, x] + 0.8) / 0.6, 0, 1))
nan = np.load(D + 'nanawa.npy') & ~hab
F[nan] = np.minimum(F[nan], 7.7)
np.save(D + 'L.npy', F)
p = F <= 8.07
print('a 8,07 m: total', round(p.sum() * A, 1), 'obs', round(now.sum() * A, 1), 'IoU con obs+prob', round((p & (now | est)).sum() / (p | now | est).sum(), 3))
for l in (1.92, 2.55, 3.5, 4.5, 5.32, 6, 6.63, 7.3, 7.7, 8, 8.07, 8.2, 8.4, 8.75, 9.01, 9.5, 10):
    print(l, round(((F <= l) & ~hab).sum() * A, 1), end=' | ')
print()
P = dict(SantaAna=(-25.3184, -57.6523), PieCerroLambare=(-25.3325, -57.644), Cateura=(-25.3262, -57.648), BSur=(-25.3112, -57.6655), BNorte=(-25.2395, -57.5835), Chacarita=(-25.2785, -57.629), BcoSMiguel=(-25.2593, -57.6118), Sajonia=(-25.2935, -57.6672), Tacumbu=(-25.2997, -57.6559), Nanawa=(-25.2763, -57.7104), Chacoi=(-25.2475, -57.6473), Heroes=(-25.2225, -57.612), Remanso=(-25.1868, -57.5487), Piquete=(-25.113, -57.4835), Caacupemi=(-25.2241, -57.5672), StellaMaris=(-25.2762, -57.644), Centro=(-25.2822, -57.635), Guasu=(-25.40496, -57.57193))
for n, (la, lo_) in P.items():
    y = int((-25.06 - la) / 0.44 * H)
    x = int((lo_ + 57.78) / 0.36 * W)
    q = F[y - 12:y + 13, x - 12:x + 13]
    print(n, 'p10/50/90', np.percentile(q, [10, 50, 90]).round(2), 'alt', round(float(cop[y, x]), 1))
ref = [r.split('|') for r in open(sys.argv[1] + '/ref.txt', encoding='utf-8').read().strip().split('\n')]
P = [(r[0], int((-25.06 - float(r[2])) / 0.44 * H), int((float(r[3]) + 57.78) / 0.36 * W)) for r in ref if int(r[1]) > 0]
v = np.array([F[y, x] for _, y, x in P])
print('refugios ocupados', len(v), '<=8.07:', [(P[i][0], round(float(v[i]), 1)) for i in np.where(v <= 8.07)[0]], '<=9.01:', int((v <= 9.01).sum()))
u = built & ~now
print('urbano km2 a 8.07', round((u & (F <= 8.07)).sum() * A, 1), 'a 8.75', round((u & (F <= 8.75)).sum() * A, 1), 'a 9.01', round((u & (F <= 9.01)).sum() * A, 1))
a = np.array([(F <= x).sum() for x in np.arange(2, 10.01, 0.1)]) * A
dd = np.diff(a)
print('km2 por cada 10 cm', dd.round(1).tolist())
print(round(time.time() - t0), 's')
