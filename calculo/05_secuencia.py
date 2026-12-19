"""Agua en cada pasada de radar y altura de su borde. Comprueba que lo mojado a un nivel siga mojado después.
Las pasadas del 30/11 y del 12/12 se descartaron: son de otra órbita y no coinciden con el resto.

Uso: python 05_secuencia.py <datos>
"""
import sys, numpy as np
from scipy import ndimage as nd
D = sys.argv[1] + '/s1/'
H, W = (4800, 3600)
A = 0.00010238
cop = np.repeat(nd.median_filter(np.load(D + 'dem.npy')[0], (3, 3)), 2, 1).astype('f4')
cs = nd.gaussian_filter(cop, 2)
z = np.load(D + 'masks.npz')
hab = z['habit']
new = z['new']

def sv(m, k):
    l, _ = nd.label(m, np.ones((3, 3)))
    s = np.bincount(l.ravel())
    s[0] = 0
    return s[l] >= k
M = {}
for d, l in (('1113', 1.92), ('1125', 2.55), ('1207', 5.32), ('1219', 8.07)):
    a = np.load(D + d + 'db.npy').astype('f4')
    ok = np.isfinite(a[0])
    m = (a[0] < -14.5) & (a[1] < -20.5) & ok
    m = sv(m, 15)
    M[d] = m
    b = sv(m, 3000)
    e = b & ~nd.binary_erosion(b, iterations=1) & nd.binary_erosion(ok, iterations=3)
    o = []
    for r0, r1 in ((0, 1200), (1200, 2400), (2400, 3600), (3600, 4800)):
        q = cs[r0:r1][e[r0:r1]]
        o.append(np.percentile(q, [50, 80]).round(2).tolist())
    print(d, l, 'km2', round(m.sum() * A, 1), 'en cobertura', ok.mean().round(2), 'cota borde p50/p80 por franja N-S', o)
np.savez_compressed(D + 'wetseq.npz', **M)
k = ['1113', '1125', '1207', '1219']
for a, b in zip(k, k[1:]):
    ok = np.isfinite(np.load(D + b + 'db.npy')[0])
    print(a, '->', b, 'sigue mojado %', round((M[a] & M[b]).sum() / (M[a] & ok).sum() * 100, 1))
