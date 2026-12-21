"""Deja la inundación estimada solo donde hay barrio o donde alrededor se vio agua.

Uso: python 06_urbano.py <datos>
"""
import sys, json, numpy as np
from scipy import ndimage as nd
from PIL import Image, ImageDraw
D = sys.argv[1]
H, W = (4800, 3600)
A = 0.00010238
z = np.load(D + '/s1/masks.npz')
habit, new, est, risk = (z[k] for k in ('habit', 'new', 'est', 'risk'))
im = Image.new('1', (W, H))
d = ImageDraw.Draw(im)
px = lambda p: ((p['lon'] + 57.78) / 0.36 * W, (-25.06 - p['lat']) / 0.44 * H)
for f in ('r1a', 'r1b', 'r1c', 'r1d', 'r2', 'r3', 'r4'):
    for e in json.load(open(f'{D}/{f}.json', encoding='utf-8'))['elements']:
        q = [px(p) for p in e['geometry'] if p]
        if len(q) > 1:
            d.line(q, fill=1, width=1)
st = np.asarray(im).astype('f4')
built = nd.uniform_filter(st, 31) > 0.02
G = json.load(open(D + '/s1/geo.json', encoding='utf-8'))
im = Image.new('1', (W, H))
dr = ImageDraw.Draw(im)
[dr.polygon([((q[0] + 57.78) / 0.36 * W, (-25.06 - q[1]) / 0.44 * H) for q in r], fill=1) for g in G if g['n'] == 'Asunción' and g['l'] == '8' for r in g['rings']]
built |= np.asarray(im)
f = lambda m: nd.uniform_filter(m.astype('f4'), 61)
wet = f(new)
low = f(new | est)
low2 = f(new | est | risk)
e2 = est & (built | (wet / np.maximum(low, 0.0001) > 0.35))
r2 = risk & (built | (wet / np.maximum(low2, 0.0001) > 0.25))

def sv(m, k):
    l, _ = nd.label(m, np.ones((3, 3)))
    s = np.bincount(l.ravel())
    s[0] = 0
    return s[l] >= k
e2 = sv(e2, 40)
r2 = sv(r2, 60)
print('est', round(est.sum() * A, 1), '->', round(e2.sum() * A, 1), 'risk', round(risk.sum() * A, 1), '->', round(r2.sum() * A, 1))
np.savez_compressed(D + '/s1/urbano.npz', habit=habit, new=new, est=e2, risk=r2)
geo = json.load(open(D + '/s1/geo.json', encoding='utf-8'))
P = lambda q: ((q[0] + 57.78) / 0.36 * W, (-25.06 - q[1]) / 0.44 * H)
out = []
for g in geo:
    im = Image.new('1', (W, H))
    dr = ImageDraw.Draw(im)
    [dr.polygon([P(q) for q in r], fill=1) for r in g['rings'] if len(r) > 3]
    m = np.asarray(im)
    n = max((m & ~habit).sum(), 1)
    g['p'] = [round(float((m & x).sum() / n * 100), 1) for x in (new, e2, r2)]
    if g['l'] == '8':
        out.append((g['n'], round((m & new).sum() * A, 1), round((m & e2).sum() * A, 1)))
    if g['n'] in ('Santa Ana', 'Ricardo Brugada', 'Tacumbú', 'Tablada Nueva'):
        print(g['n'], g['p'])
json.dump(geo, open(D + '/s1/geo.json', 'w', encoding='utf-8'), ensure_ascii=False)
for o in sorted(out, key=lambda o: -o[1] - o[2])[:11]:
    print(o)
