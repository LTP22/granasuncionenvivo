"""Arma las dos fotos satelitales del fondo, cortadas en cuadros para que el mapa baje solo lo que muestra.

- antes: CBERS-4A, cámara WPM, del 6 de noviembre de 2026. La banda pancromática, de 2 m, le da el detalle
  a las de color, de 8 m. El color y la posición se ajustan con Sentinel-2 del 13 de noviembre.
- crecida: Sentinel-2 del 13 de diciembre de 2026, de 10 m, con el río en 6,63 m.

CBERS-4A es del INPE de Brasil, con licencia CC BY 4.0. Se lee de la copia abierta en Amazon, solo el recorte del mapa.

Uso: python 12_foto.py <datos> <salida> [antes|crecida]
"""
import json
import math
import os
import sys
import time
import threading
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor

import numpy as np
import rasterio
from PIL import Image
from rasterio.transform import Affine, from_bounds
from rasterio.warp import Resampling, reproject
from rasterio.windows import Window
from scipy import ndimage as nd

O, E, N, S = -57.78, -57.42, -25.06, -25.50
ESCENA = 'CBERS_4A_WPM_20261106_216_145_L4'
URL = f'/vsicurl/https://brazil-eosats.s3.us-west-2.amazonaws.com/CBERS4A/WPM/216/145/{ESCENA}/{ESCENA}_BAND%d.tif'
COL, FIL, ANCHO, ALTO = 28213, 10669, 18232, 24443            # el marco del mapa en la banda de 2 m
T = 512                                                       # lado de cada cuadro, en píxeles
R = 20037508.342789244
CORRER = {0: (1.6, -7.8), 1: (1.2, -4.5), 2: (1.3, -5.2), 3: (2.3, -4.8)}   # m al este y al norte, medidos contra Sentinel-2
GRUPO = 3                                                     # cuadros por lado que procesa cada tarea


def bajar(d):
    """Guarda en <datos>/wpm el recorte de las cuatro bandas que se usan. Si ya está, no baja nada."""
    os.makedirs(d, exist_ok=True)
    opciones = dict(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR', GDAL_HTTP_TIMEOUT=60, GDAL_HTTP_MAX_RETRY=6, GDAL_HTTP_RETRY_DELAY=2)
    hilo = threading.local()
    for b in (3, 2, 1, 0):
        if os.path.exists(f'{d}/{b}.json'):
            continue
        k = 1 if b == 0 else 4
        c0, f0 = ((v // k - 16) // 256 * 256 for v in (COL, FIL))
        c1, f1 = (COL + ANCHO) // k + 16, (FIL + ALTO) // k + 16
        with rasterio.Env(**opciones), rasterio.open(URL % b) as s:
            t = s.transform * Affine.translation(c0, f0)
        m = np.lib.format.open_memmap(f'{d}/{b}.npy', 'w+', 'u2', (f1 - f0, c1 - c0))

        def leer(y):
            with rasterio.Env(**opciones):
                if getattr(hilo, 'b', None) != b:
                    hilo.b, hilo.s = b, rasterio.open(URL % b)
                return y, hilo.s.read(1, window=Window(c0, y, c1 - c0, min(256, f1 - y)))
        with ThreadPoolExecutor(4) as ex:
            for y, a in ex.map(leer, range(f0, f1, 256)):
                m[y - f0:y - f0 + len(a)] = a
        m.flush()
        json.dump(list(t)[:6], open(f'{d}/{b}.json', 'w'))


def marco(z, x, y, n=1, m=0):
    """Transformación de n x n cuadros en Web Mercator, con m píxeles de margen."""
    p = 2 * R / 2 ** z / T
    return Affine(p, 0, -R + x * T * p - m * p, 0, -p, R - y * T * p + m * p)


def cuadros(z):
    f = lambda la: (1 - math.asinh(math.tan(math.radians(la))) / math.pi) / 2 * 2 ** z
    g = lambda lo: (lo + 180) / 360 * 2 ** z
    return int(g(O)), int(g(E)), int(f(N)), int(f(S))


def tono(r):
    """De reflectancia a color de pantalla: aclara las sombras sin quemar los techos."""
    r = np.clip(r - np.array([.016, .024, .026], 'f4')[:, None, None], 0, None)
    v = 1 - np.exp(-r * np.array([5.1, 5.2, 5.9], 'f4')[:, None, None])
    g = v.mean(0)
    return np.clip(g + (v - g) * .98, 0, 1) ** .82


def guardar(a, d, z, x, y, q):
    if not a.any():
        return 0
    os.makedirs(f'{d}/{z}/{x}', exist_ok=True)
    hay = a.any(2)                                             # en el borde del marco, lo vacío queda transparente
    im = Image.fromarray(a if hay.mean() > .999 else np.dstack([a, hay * np.uint8(255)]))
    im.save(f'{d}/{z}/{x}/{y}.webp', quality=q, method=6)
    return os.path.getsize(f'{d}/{z}/{x}/{y}.webp')


def fuera(t, h, w):
    """Máscara de lo que cae fuera del marco de los datos."""
    lo = (t.c + (np.arange(w) + .5) * t.a) / R * 180
    la = np.degrees(np.arctan(np.sinh((t.f + (np.arange(h) + .5) * t.e) / R * math.pi)))
    return ~((lo >= O) & (lo <= E))[None] | ~((la >= S) & (la <= N))[:, None]


def a_bytes(im, vacio):
    """De 0-1 a 8 bits. El cero queda reservado para lo vacío."""
    im = (im.transpose(1, 2, 0) * 254 + 1.5).astype('u1')
    im[vacio] = 0
    return im


def calibrar(d, s2):
    """Recta por banda que lleva los valores de CBERS a la reflectancia de Sentinel-2."""
    H, W = 4800, 3600
    destino, r = from_bounds(O, S, E, N, W, H), {}
    for b, i in ((1, 3), (2, 1), (3, 2)):
        a = np.zeros((H, W), 'f4')
        reproject(np.load(f'{d}/{b}.npy').astype('f4'), a, src_transform=Affine(*json.load(open(f'{d}/{b}.json'))), src_crs='EPSG:32721',
                  dst_transform=destino, dst_crs='EPSG:4326', resampling=Resampling.average, num_threads=4)
        x, y = a[::5, ::5], (s2[i, ::5, ::5] - 1000) / 1e4
        p = [2, 10, 25, 50, 75, 90, 97]
        r[b] = np.polyfit(np.percentile(x[x > 0], p), np.percentile(y[x > 0], p), 1).tolist()
    return r


def grupo_antes(a):
    d, sal, z, gx, gy, n, recta, q = a
    M = 24
    t, lado = marco(z, gx, gy, n, M), n * T + 2 * M

    def llevar(b, modo):
        s = Affine(*json.load(open(f'{d}/{b}.json')))
        s = Affine.translation(*CORRER[b]) * s
        m, o = np.load(f'{d}/{b}.npy', mmap_mode='r'), np.zeros((lado, lado), 'f4')
        e, n_ = rasterio.warp.transform('EPSG:3857', 'EPSG:32721', [t.c, t.c + lado * t.a] * 2, [t.f, t.f, t.f + lado * t.e, t.f + lado * t.e])
        i = [(~s) * p for p in zip(e, n_)]
        c0, f0 = max(0, int(min(p[0] for p in i)) - 8), max(0, int(min(p[1] for p in i)) - 8)
        c1, f1 = int(max(p[0] for p in i)) + 8, int(max(p[1] for p in i)) + 8
        if c1 <= c0 or f1 <= f0 or c0 >= m.shape[1] or f0 >= m.shape[0]:
            return None
        reproject(np.asarray(m[f0:f1, c0:c1], 'f4'), o, src_transform=s * Affine.translation(c0, f0), src_crs='EPSG:32721', dst_transform=t, dst_crs='EPSG:3857', resampling=modo)
        return o
    pan = llevar(0, Resampling.cubic)
    if pan is None:
        return 0, None
    color = np.stack([np.polyval(recta[str(b)], llevar(b, Resampling.cubic_spline)) for b in (3, 2, 1)])
    base = nd.gaussian_filter(pan, 2.3)                        # lo que la cámara de 8 m ya vio
    fino = pan / np.maximum(base, 1)
    fino += .35 * (fino - nd.gaussian_filter(fino, 1.1))       # un poco de nitidez
    im = tono(color * np.clip(fino, .45, 1.9))
    im = a_bytes(im[:, M:-M, M:-M], (fuera(t, lado, lado) | (pan <= 0))[M:-M, M:-M])
    peso = sum(guardar(im[j * T:j * T + T, i * T:i * T + T], sal, z, gx + i, gy + j, q) for j in range(n) for i in range(n))
    return peso, (gx, gy, im.reshape(n * T // 2, 2, n * T // 2, 2, 3).mean((1, 3)).astype('u1'))


def piramide(im, sal, z, x0, y0, q, zmin):
    """Guarda los niveles de menos detalle a partir de una imagen que empieza en el cuadro x0, y0."""
    peso = 0
    while True:
        h, w = im.shape[0] // T, im.shape[1] // T
        with ThreadPoolExecutor(5) as ex:
            peso += sum(ex.map(lambda p: guardar(im[p[0] * T:p[0] * T + T, p[1] * T:p[1] * T + T], sal, z, x0 + p[1], y0 + p[0], q), [(j, i) for j in range(h) for i in range(w)]))
        if z == zmin:
            return peso
        im = np.pad(im, (((y0 % 2) * T, ((y0 + h) % 2) * T), ((x0 % 2) * T, ((x0 + w) % 2) * T), (0, 0)))
        im = im.reshape(im.shape[0] // 2, 2, im.shape[1] // 2, 2, 3).mean((1, 3)).astype('u1')
        z, x0, y0 = z - 1, x0 // 2, y0 // 2


def antes(datos, salida, q=58, z=15, solo=None):
    d, sal = datos + '/wpm', salida + '/capas/foto-antes'
    bajar(d)
    recta = {str(k): v for k, v in calibrar(d, np.load(datos + '/s1/s2_20261113.npy', mmap_mode='r')).items()}
    print('rectas', recta, flush=True)
    xa, xb, ya, yb = cuadros(z)
    xa, ya = xa // 2 * 2, ya // 2 * 2                          # para que el nivel siguiente empiece en un cuadro entero
    tareas = [(d, sal, z, x, y, GRUPO, recta, q) for x in range(xa, xb + 1, GRUPO) for y in range(ya, yb + 1, GRUPO)]
    if solo:
        tareas = [t for t in tareas if t[3] <= solo[0] < t[3] + GRUPO and t[4] <= solo[1] < t[4] + GRUPO]
    nx, ny = (math.ceil((xb + 1 - xa) / GRUPO) * GRUPO + 1) // 2, (math.ceil((yb + 1 - ya) / GRUPO) * GRUPO + 1) // 2
    media, peso = np.zeros((ny * T, nx * T, 3), 'u1'), 0
    with ProcessPoolExecutor(5) as ex:
        for p, r in ex.map(grupo_antes, tareas):
            peso += p
            if r:
                x, y, im = r
                fx, fy = (x - xa) * T // 2, (y - ya) * T // 2
                media[fy:fy + len(im), fx:fx + im.shape[1]] = im
    if not solo:
        peso += piramide(media, sal, z - 1, xa // 2, ya // 2, q + 6, 9)
    print('antes', round(peso / 1e6, 1), 'MB', flush=True)


def crecida(datos, salida, q=78, z=13):
    s = np.load(datos + '/s1/s2_20261213.npy', mmap_mode='r')
    xa, xb, ya, yb = cuadros(z)
    t, h, w = marco(z, xa, ya), (yb + 1 - ya) * T, (xb + 1 - xa) * T
    o = np.zeros((3, h, w), 'f4')
    for k, i in enumerate((2, 1, 3)):
        reproject(np.asarray(s[i], 'f4'), o[k], src_transform=from_bounds(O, S, E, N, s.shape[2], s.shape[1]), src_crs='EPSG:4326',
                  dst_transform=t, dst_crs='EPSG:3857', resampling=Resampling.cubic, num_threads=4)
    o = (o - 1000) / 1e4
    o += .6 * (o - np.stack([nd.gaussian_filter(c, 1.2) for c in o]))
    im = tono(o)
    print('crecida', round(piramide(a_bytes(im, fuera(t, h, w)), salida + '/capas/foto-crecida', z, xa, ya, q, 9) / 1e6, 1), 'MB', flush=True)


if __name__ == '__main__':
    t0, cual = time.time(), sys.argv[3] if len(sys.argv) > 3 else ''
    if cual != 'antes':
        crecida(sys.argv[1], sys.argv[2])
    if cual != 'crecida':
        antes(sys.argv[1], sys.argv[2], solo=tuple(map(int, sys.argv[4].split(','))) if len(sys.argv) > 4 else None)
    print(round(time.time() - t0), 's')
