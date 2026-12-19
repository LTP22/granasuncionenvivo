"""Filtro de Lee y paso a decibeles de una pasada de Sentinel-1.

Uso: python 03_filtrar_radar.py <datos> <MMDD>, una vez por fecha: 1113, 1125, 1207 y 1219
"""
import sys, numpy as np
from scipy import ndimage as nd
D = sys.argv[1] + '/s1/'
d = sys.argv[2]

def lee(a, k=5, L=4.4):
    m = nd.uniform_filter(a, k)
    v = nd.uniform_filter(a * a, k) - m * m
    cu = 1 / L
    w = np.clip((v - m * m * cu) / (v * (1 + cu) + 1e-12), 0, 1)
    return m + w * (a - m)
a = np.load(D + d + '.npy')
ok = np.isfinite(a[0]) & (a[0] > 0)
a = np.where(np.isfinite(a), a, 0).astype('f4')
db = np.stack([10 * np.log10(np.clip(lee(b), 1e-05, None)) for b in a])
db[:, ~ok] = np.nan
np.save(D + d + 'db.npy', db.astype('f2'))
w = (db[0] < -14.5) & (db[1] < -20.5)
lat = np.linspace(0, 4800, 7).astype(int)
print(d, 'cobertura', ok.mean().round(3), 'agua km2', round(w.sum() * 0.00010238, 1), 'cob. por franja', [ok[lat[i]:lat[i + 1]].mean().round(2) for i in range(6)])
