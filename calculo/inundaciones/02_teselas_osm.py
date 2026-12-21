"""Baja de OpenFreeMap las teselas vectoriales de OpenStreetMap (zoom 8 a 14) y las guarda en ofm/t.pkl.

Uso: python 02_teselas_osm.py <datos>
"""
import sys, math, requests, gzip, collections, pickle
from concurrent.futures import ThreadPoolExecutor
D = sys.argv[1]
W, S, E, N = (-57.8, -25.52, -57.4, -25.04)
T = 'https://tiles.openfreemap.org/planet/20261214_190122_pt/%d/%d/%d.pbf'

def xy(lo, la, z):
    n = 2 ** z
    return (int((lo + 180) / 360 * n), int((1 - math.asinh(math.tan(math.radians(la))) / math.pi) / 2 * n))
J = []
for z in range(8, 15):
    x0, y0 = xy(W, N, z)
    x1, y1 = xy(E, S, z)
    J += [(z, x, y) for x in range(x0, x1 + 1) for y in range(y0, y1 + 1)]
ss = requests.Session()
ss.mount('https://', requests.adapters.HTTPAdapter(pool_maxsize=10, max_retries=2))

def get(j):
    r = ss.get(T % j, timeout=20)
    return (j, r.content if r.status_code == 200 else None, r.status_code)

def vi(b, i):
    s = v = 0
    while 1:
        c = b[i]
        i += 1
        v |= (c & 127) << s
        s += 7
        if c < 128:
            return (v, i)
out = {}
sz = collections.Counter()
bad = 0
with ThreadPoolExecutor(10) as ex:
    for j, b, c in ex.map(get, J):
        if b is None:
            bad += 1
            continue
        if b[:2] == b'\x1f\x8b':
            b = gzip.decompress(b)
        out[j] = b
        i = 0
        while i < len(b):
            k, i = vi(b, i)
            n, i = vi(b, i)
            s = b[i:i + n]
            i += n
            q, p = vi(s, 0)
            while q != 10:
                if q & 7 == 2:
                    l, p = vi(s, p)
                    p += l
                else:
                    _, p = vi(s, p)
                q, p = vi(s, p)
            l, p = vi(s, p)
            sz[j[0], s[p:p + l].decode()] += n
pickle.dump(out, open(D + '/ofm/t.pkl', 'wb'))
print(len(J), 'teselas', bad, 'fallos', sum(map(len, out.values())) // 1024, 'KB')
for z in (12, 13, 14):
    print(z, {k[1]: v // 1024 for k, v in sz.most_common() if k[0] == z})
