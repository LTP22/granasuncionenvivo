"""Agua de siempre y agua nueva, con radar y fotos Sentinel-2. Marca también lo bajo y conectado al río
que el satélite no ve (est) y lo que está hasta 1 m más arriba (risk).

Uso: python 04_agua.py <datos>
"""
import sys, json, numpy as np
from scipy import ndimage as nd
from PIL import Image, ImageDraw
D = sys.argv[1] + '/s1/'
A = 0.00010238
H, WW = (4800, 3600)

def wet(d, bl=0.2):
    s = (np.load(D + f's2_{d}.npy') - 1000) / 10000.0
    mn = (s[1] - s[0]) / (s[1] + s[0] + 1e-06)
    return (mn > 0.05) & (s[1] < bl) & (s[3] < 0.16) & (s[0] > -0.09) & (s[0] < 0.08)
now = np.load(D + '1219db.npy').astype('f4')
pre = np.load(D + '1113db.npy').astype('f4')
dem = nd.median_filter(np.load(D + 'dem.npy')[0], (5, 5))
dem = np.repeat(dem, 2, 1)
sw = lambda x: (x[0] < -14.5) & (x[1] < -20.5)
n = sw(now)
p = sw(pre)
s13n = wet('20261113')
s13 = wet('20261213')
s16 = wet('20261216') & (dem < 61)
habit = nd.binary_closing(p | s13n, iterations=1)
habit |= False
obs = n | s13 | s16

def sieve(m, k):
    l, c = nd.label(m, np.ones((3, 3)))
    z = np.bincount(l.ravel())
    z[0] = 0
    return z[l] >= k
habit = sieve(habit, 12)
obs = sieve(nd.binary_opening(obs | habit), 15) | habit
main = sieve(n, 3000)
ed = main & ~nd.binary_erosion(main, iterations=1)
ys = []
zs = []
for r in range(0, H, 400):
    e = ed[r:r + 400]
    if e.sum() > 200:
        v = dem[r:r + 400][e]
        ys.append(r + 200)
        zs.append(np.percentile(v, 80))
c = np.polyfit(ys, zs, 1)
wse = np.polyval(c, np.arange(H))[:, None]
print('cota p80', np.round(zs, 1), 'ajuste', np.round(np.polyval(c, [0, 2400, 4799]), 2))
high = obs & (dem > wse + 6)
obs &= ~(high & ~habit)
print('descartado por altura km2', high.sum() * A)
river = sieve(obs, 3000)

def fill(dz):
    low = dem <= wse + dz
    l, _ = nd.label(low, np.ones((3, 3)))
    ids = np.unique(l[river & low])
    ids = ids[ids > 0]
    k = np.zeros(l.max() + 1, bool)
    k[ids] = 1
    return k[l]
new = obs & ~habit
est = fill(0) & ~obs
est = sieve(nd.binary_opening(est, iterations=1), 40)
risk = fill(1.0) & ~obs & ~est
risk = sieve(nd.binary_opening(risk, iterations=1), 60)
np.savez_compressed(D + 'masks.npz', habit=habit, new=new, est=est, risk=risk)
for k, m in dict(habit=habit, new=new, est=est, risk=risk).items():
    print(k, round(m.sum() * A, 1), 'km2')
v = np.full((H, WW, 3), 238, 'u1')
v[risk] = (250, 225, 140)
v[est] = (245, 160, 90)
v[new] = (220, 40, 50)
v[habit] = (40, 90, 150)
im = Image.fromarray(v)
im.resize((1200, 1600), Image.LANCZOS).save(D + 'm_all.png')
im.crop((900, 2100, 2500, 3500)).save(D + 'm_asu.png')
els = json.load(open(sys.argv[1] + '/admin.b', encoding='utf-8'))['elements']
px = lambda lo, la: ((lo + 57.78) / 0.36 * WW, (-25.06 - la) / 0.44 * H)
res = []
geo = []
for e in els:
    segs = [[(g['lon'], g['lat']) for g in m['geometry'] if g] for m in e['members'] if m['type'] == 'way' and m['role'] in ('outer', '') and m.get('geometry')]
    rings = []
    while segs:
        r = segs.pop(0)
        go = True
        while r[0] != r[-1] and go:
            go = False
            for i, s in enumerate(segs):
                if s[0] == r[-1]:
                    r = r + s[1:]
                elif s[-1] == r[-1]:
                    r = r + s[::-1][1:]
                elif s[-1] == r[0]:
                    r = s + r[1:]
                elif s[0] == r[0]:
                    r = s[::-1] + r[1:]
                else:
                    continue
                segs.pop(i)
                go = True
                break
        rings.append(r)
    im = Image.new('1', (WW, H))
    dr = ImageDraw.Draw(im)
    [dr.polygon([px(*q) for q in r], fill=1) for r in rings if len(r) > 3]
    m = np.asarray(im)
    land = (m & ~habit).sum()
    if land < 500:
        continue
    t = e['tags']
    a = [(m & x).sum() / land * 100 for x in (new, est, risk)]
    clos = all((r[0] == r[-1] for r in rings))
    geo.append(dict(n=t.get('name'), l=t['admin_level'], c=t.get('is_in:city', ''), rings=rings, area=round(land * A, 2), p=[round(float(x), 1) for x in a]))
    res.append((t['admin_level'], t.get('is_in:city', ''), t.get('name'), round(land * A, 2), *[round(float(x), 1) for x in a], clos))
json.dump(geo, open(D + 'geo.json', 'w', encoding='utf-8'), ensure_ascii=False)
for r in sorted(res, key=lambda r: -(r[4] + r[5])):
    if r[4] + r[5] > 2 or r[6] > 4:
        print(*r, sep=' | ')
