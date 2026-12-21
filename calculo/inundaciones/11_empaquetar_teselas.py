"""Recorta las teselas a las capas que usa el mapa y las empaqueta en JSON.

Uso: python 11_empaquetar_teselas.py <datos> <carpeta del sitio>/datos/teselas
"""
import sys, pickle, gzip, base64, json, collections, math
D, O = (sys.argv[1], sys.argv[2])
T = pickle.load(open(D + '/ofm/t.pkl', 'rb'))
KEEP = {'water': {'class'}, 'waterway': {'class', 'name'}, 'water_name': {'class', 'name'}, 'landcover': {'class'}, 'landuse': {'class'}, 'transportation': {'class', 'brunnel', 'ramp'}, 'building': {'render_height'}, 'transportation_name': {'class', 'name'}, 'place': {'class', 'name', 'rank'}, 'aeroway': {'class'}, 'boundary': {'admin_level'}, 'park': {'class'}}

def vi(b, i):
    s = v = 0
    while 1:
        c = b[i]
        i += 1
        v |= (c & 127) << s
        s += 7
        if c < 128:
            return (v, i)

def ev(n):
    o = bytearray()
    while n > 127:
        o.append(n & 127 | 128)
        n >>= 7
    o.append(n)
    return bytes(o)

def fs(b):
    i = 0
    while i < len(b):
        k, i = vi(b, i)
        t = k & 7
        if t == 2:
            n, i = vi(b, i)
            yield (k >> 3, 2, b[i:i + n])
            i += n
        elif t == 0:
            n, i = vi(b, i)
            yield (k >> 3, 0, n)
        elif t == 1:
            yield (k >> 3, 1, b[i:i + 8])
            i += 8
        else:
            yield (k >> 3, 5, b[i:i + 4])
            i += 4
L = lambda f, d: ev(f << 3 | 2) + ev(len(d)) + d

def pk(b):
    i = 0
    o = []
    while i < len(b):
        v, i = vi(b, i)
        o.append(v)
    return o

def layer(b, z):
    nm = None
    ks = []
    vs = []
    ft = []
    ext = 4096
    ver = 2
    for f, t, v in fs(b):
        if f == 1:
            nm = v.decode()
        elif f == 2:
            ft.append(v)
        elif f == 3:
            ks.append(v.decode())
        elif f == 4:
            vs.append(v)
        elif f == 5:
            ext = v
    if nm not in KEEP:
        return None
    if nm == 'building' and z < 14:
        return None
    kp = KEEP[nm]
    nk = {}
    nv = {}
    out = b''
    c = 0
    for q in ft:
        g = b''
        ty = 1
        tg = []
        for f, t, v in fs(q):
            if f == 2:
                tg = pk(v)
            elif f == 3:
                ty = v
            elif f == 4:
                g = v
        p = [(ks[tg[i]], vs[tg[i + 1]]) for i in range(0, len(tg), 2) if ks[tg[i]] in kp]
        e = b''.join((ev(nk.setdefault(k, len(nk))) + ev(nv.setdefault(v, len(nv))) for k, v in p))
        out += L(2, (L(2, e) if e else b'') + ev(24) + ev(ty) + L(4, g))
        c += 1
    if not c:
        return None
    return (nm, L(3, L(1, nm.encode()) + out + b''.join((L(3, k.encode()) for k in nk)) + b''.join((L(4, v) for v in nv)) + ev(40) + ev(ext) + ev(120) + ev(2)), c)
sz = collections.Counter()
packs = collections.defaultdict(list)
for (z, x, y), b in sorted(T.items()):
    o = b''
    for f, t, v in fs(b):
        if f == 3:
            r = layer(v, z)
            if r:
                o += r[1]
                sz[z, r[0]] += len(r[1])
    g = gzip.compress(o, 9, mtime=0)
    k = 'base' if z < 13 else 'z13' if z == 13 else f'z14-{x // 3}-{y // 3}'
    packs[k].append(f'["{z}/{x}/{y}","{base64.b64encode(g).decode()}"]')
import os
os.makedirs(O, exist_ok=True)
tot = 0
for k, r in packs.items():
    s = '[\n' + ',\n'.join(r) + '\n]\n'
    open(f'{O}/{k}.json', 'w', newline='\n').write(s)
    tot += len(s)
    print(k, len(r), len(s) // 1024, 'KB')
print('total KB', tot // 1024)
print({k: v // 1024 for k, v in sz.most_common(12)})
