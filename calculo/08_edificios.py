"""Centro de cada edificio de OpenStreetMap, contado en la grilla de cálculo.

Uso: python 08_edificios.py <datos>
"""
import sys, pickle, time, numpy as np
t0 = time.time()
B = sys.argv[1]
H, W = (4800, 3600)
w, e, n, s = (-57.78, -57.42, -25.06, -25.5)

def vi(b, i):
    s = v = 0
    while 1:
        c = b[i]
        i += 1
        v |= (c & 127) << s
        s += 7
        if c < 128:
            return (v, i)

def fs(b):
    i = 0
    while i < len(b):
        k, i = vi(b, i)
        t = k & 7
        if t == 2:
            n_, i = vi(b, i)
            yield (k >> 3, b[i:i + n_])
            i += n_
        elif t == 0:
            n_, i = vi(b, i)
            yield (k >> 3, n_)
        else:
            i += 8 if t == 1 else 4
pt = []
for (zz, x, yy), b in pickle.load(open(B + '/ofm/t.pkl', 'rb')).items():
    if zz != 14:
        continue
    for f, l in fs(b):
        if f != 3:
            continue
        L = list(fs(l))
        if dict(((a, b_) for a, b_ in L if a == 1)).get(1) != b'building':
            continue
        for a, ft in L:
            if a != 2:
                continue
            g = next((q for p, q in fs(ft) if p == 4), b'')
            i = 0
            X = Y = 0
            xs = []
            ys = []
            first = True
            while i < len(g):
                c_, i = vi(g, i)
                op = c_ & 7
                if op == 7:
                    if first:
                        cx, cy = ((min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2)
                        if 0 <= cx < 4096 and 0 <= cy < 4096:
                            pt.append((x + cx / 4096, yy + cy / 4096))
                    xs = []
                    ys = []
                    continue
                for _ in range(c_ >> 3):
                    dx, i = vi(g, i)
                    dy, i = vi(g, i)
                    X += dx >> 1 ^ -(dx & 1)
                    Y += dy >> 1 ^ -(dy & 1)
                    xs.append(X)
                    ys.append(Y)
P = np.array(pt)
lo = P[:, 0] / 2 ** 14 * 360 - 180
lat = np.degrees(np.arctan(np.sinh(np.pi * (1 - 2 * P[:, 1] / 2 ** 14))))
ok = (lo > w) & (lo < e) & (lat < n) & (lat > s)
px = ((lo[ok] - w) / (e - w) * W).astype(int)
py = ((n - lat[ok]) / (n - s) * H).astype(int)
print('edificios', ok.sum(), round(time.time() - t0), 's')
bl = np.zeros((H, W), 'f4')
np.add.at(bl, (py, px), 1)
np.save(B + '/s1/edif.npy', bl)
