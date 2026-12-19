"""Casco urbano de Nanawa, a partir de sus calles. El intendente lo reportó inundado y el satélite no lo ve entre las casas.

Uso: python 07_nanawa.py <datos>
"""
import sys, json, numpy as np
from scipy import ndimage as nd
from PIL import Image, ImageDraw
D = sys.argv[1] + '/s1/'
px = lambda lo, la: ((lo + 57.78) / 0.36 * 3600, (-25.06 - la) / 0.44 * 4800)
municipio = [g for g in json.load(open(D + 'geo.json', encoding='utf-8')) if g['n'] == 'Nanawa'][0]
im = Image.new('1', (3600, 4800))
for r in municipio['rings']:
    ImageDraw.Draw(im).polygon([px(*q) for q in r], fill=1)
dentro = np.asarray(im)
im = Image.new('1', (3600, 4800))
d = ImageDraw.Draw(im)
for e in json.load(open(sys.argv[1] + '/r4.json', encoding='utf-8'))['elements']:
    d.line([px(g['lon'], g['lat']) for g in e['geometry']], fill=1, width=8)
trama = nd.binary_opening(nd.binary_closing(np.asarray(im) & dentro, iterations=6), iterations=6)
l, n = nd.label(trama)
s = np.bincount(l.ravel())
s[0] = 0
np.save(D + 'nanawa.npy', l == s.argmax())
