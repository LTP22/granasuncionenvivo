"""Prueba a ciegas: calibra con el río a 5,32 m y predice la inundación a 8,07 m.
acierto = parte de lo inundado que detectó; precision = parte de lo marcado que estaba inundado.

Uso: python validar.py <datos>
"""
import sys, numpy as np, time
from scipy import ndimage as nd
D = sys.argv[1] + '/s1/'
H, W = (4800, 3600)
A = 0.00010238 * 4
f = lambda m: m[::2, ::2]
cop = nd.median_filter(np.load(D + 'dem.npy')[0], (5, 3)).astype('f4')
cop = np.repeat(cop, 2, 1)
cs = f(nd.gaussian_filter(cop, 2))
z = np.load(D + 'masks.npz')
s = np.load(D + 'wetseq.npz')
hab = f(z['habit'])
now = f(z['new']) | hab
w5 = f(s['1207']) | hab

def sv(m, k):
    l, _ = nd.label(m, np.ones((3, 3)))
    c = np.bincount(l.ravel())
    c[0] = 0
    return c[l] >= k
yy = np.arange(H // 2)
near = nd.distance_transform_edt(~now) < 75
g = near & ~w5

def base(m, d, p):
    b = sv(m, 300)
    e = b & ~nd.binary_erosion(b)
    ys = []
    zs = []
    for r in range(0, H // 2, 200):
        q = d[r:r + 200][e[r:r + 200]]
        if len(q) > 80:
            ys.append(r + 100)
            zs.append(np.percentile(q, p))
    return (np.polyval(np.polyfit(ys, zs, 1), yy)[:, None].astype('f4'), e)

def conn(pr):
    l, _ = nd.label(pr, np.ones((3, 3)))
    ids = np.unique(l[w5])
    ids = ids[ids > 0]
    k = np.zeros(l.max() + 1, bool)
    k[ids] = 1
    return k[l]
for n, d in (('COP', cs),):
    for p in (50, 60, 65):
        ws, e = base(w5, d, p)
        res = np.clip(d - ws, -2, 3) * e
        for sg in (0, 15, 40, 90):
            L = 5.32 + d - ws
            if sg:
                w = nd.gaussian_filter(e.astype('f4'), sg)
                b = nd.gaussian_filter(res.astype('f4'), sg) / (w + 0.002)
                L = L - b
            pr = conn(L <= 8.07)
            tp = (pr & now & g).sum()
            fp = (pr & ~now & g).sum()
            fn = (~pr & now & g).sum()
            print(n, p, 'sigma m', sg * 20, 'acierto', round(tp / (tp + fn) * 100, 1), 'precision', round(tp / (tp + fp) * 100, 1), 'IoU', round(tp / (tp + fp + fn) * 100, 1), 'area', round((tp + fp) * A, 1), '/', round((tp + fn) * A, 1))
