"""Baja los datos públicos que usa el cálculo. No hace falta cuenta ni clave. Ocupa unos 1,7 GB.

- Sentinel-1 (radar), Sentinel-2 (foto) y Copernicus DEM GLO-30 (terreno), de Microsoft Planetary Computer
- Calles y límites, de OpenStreetMap por Overpass
- Barrios y hogares del censo 2022, del INE
- Refugios: los toma de inundaciones/datos/lugares.js, que ya está en este repositorio

Uso: python 01_descargar.py <datos>. Si una parte falla, se puede repetir: no vuelve a bajar lo que ya está.
"""
import io, json, os, re, sys, time
from concurrent.futures import ThreadPoolExecutor

import numpy as np
import requests

D = sys.argv[1]
O, S, E, N = -57.78, -25.50, -57.42, -25.06          # recuadro de trabajo, en grados
FILAS, COLUMNAS = 4800, 3600                         # grilla de unos 10 m
PC = 'https://planetarycomputer.microsoft.com/api'
fallas = []
for carpeta in ('s1', 'ofm', 'ine'):
    os.makedirs(f'{D}/{carpeta}', exist_ok=True)

RADAR = {
    '1113': ['S1C_IW_GRDH_1SDV_20261113T091201_20261113T091226_010316_0149A9_rtc', 'S1C_IW_GRDH_1SDV_20261113T091136_20261113T091201_010316_0149A9_rtc'],
    '1125': ['S1C_IW_GRDH_1SDV_20261125T091201_20261125T091226_010491_014F88_rtc', 'S1C_IW_GRDH_1SDV_20261125T091136_20261125T091201_010491_014F88_rtc'],
    '1207': ['S1C_IW_GRDH_1SDV_20261207T091200_20261207T091225_010666_015558_rtc', 'S1C_IW_GRDH_1SDV_20261207T091135_20261207T091200_010666_015558_rtc'],
    '1219': ['S1C_IW_GRDH_1SDV_20261219T091200_20261219T091225_010841_015B49_rtc', 'S1C_IW_GRDH_1SDV_20261219T091135_20261219T091200_010841_015B49_rtc'],
}
FOTOS = ['2026-11-13', '2026-12-13', '2026-12-16']


def buscar(coleccion, dia=None):
    q = {'collections': [coleccion], 'bbox': [O, S, E, N], 'limit': 60}
    if dia:
        q['datetime'] = f'{dia}T00:00:00Z/{dia}T23:59:59Z'
    r = requests.post(f'{PC}/stac/v1/search', json=q, timeout=30)
    r.raise_for_status()
    return sorted((f['id'] for f in r.json()['features']), reverse=True)      # donde dos escenas se pisan, manda la primera


def recorte(coleccion, escena, bandas, caja):
    """Devuelve las bandas y la máscara de un recorte de 1600 x 1800, o None si la escena no lo cubre."""
    url = f'{PC}/data/v1/item/bbox/' + ','.join(f'{v:.6f}' for v in caja) + '/1800x1600.npy'
    p = [('collection', coleccion), ('item', escena), ('asset_as_band', 'true')] + [('assets', b) for b in bandas]
    for intento in range(4):
        try:
            r = requests.get(url, params=p, timeout=60)
            if r.status_code == 200:
                return np.load(io.BytesIO(r.content))
            if r.status_code in (204, 404):
                return None
        except requests.RequestException:
            pass
        time.sleep(1 + 2 * intento)
    fallas.append(f'{escena} {caja}')


def mosaico(salida, coleccion, escenas, bandas, columnas):
    destino = f'{D}/s1/{salida}.npy'
    if os.path.exists(destino):
        return
    antes = len(fallas)
    a = np.zeros((len(bandas), FILAS, 1800 * columnas), 'f4')
    ancho, alto = (E - O) / columnas, (N - S) / 3
    partes = [(e, c, f) for e in escenas for c in range(columnas) for f in range(3)]

    def bajar(x):
        e, c, f = x
        return recorte(coleccion, e, bandas, (O + c * ancho, N - (f + 1) * alto, O + (c + 1) * ancho, N - f * alto))

    with ThreadPoolExecutor(6) as ex:
        for (e, c, f), r in zip(partes, ex.map(bajar, partes)):
            if r is None:
                continue
            s = a[:, f * 1600:(f + 1) * 1600, c * 1800:(c + 1) * 1800]
            ok = (r[-1] > 0) & (s[0] == 0) & ((r[0] > 0) | (coleccion != 'sentinel-1-rtc'))
            s[:, ok] = r[:-1][:, ok]
    if len(fallas) == antes:
        np.save(destino, a)
        print(salida, f'{(a[0] != 0).mean():.1%} cubierto', flush=True)


def overpass(salida, consulta):
    destino = f'{D}/{salida}'
    if os.path.exists(destino):
        return
    for intento in range(3):
        for servidor in ('https://overpass-api.de/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter'):
            try:
                r = requests.post(servidor, data={'data': f'[out:json][timeout:45];{consulta}'}, headers={'User-Agent': 'flood-map/1.0'}, timeout=60)
                if r.status_code == 200 and r.text[:1] == '{' and r.json()['elements']:
                    open(destino, 'w', encoding='utf-8').write(r.text)
                    print(salida, len(r.json()['elements']), 'elementos', flush=True)
                    return
            except (requests.RequestException, ValueError):
                pass
            time.sleep(3)
    fallas.append(salida)


def guardar(salida, url, **p):
    if os.path.exists(f'{D}/{salida}'):
        return
    r = requests.get(url, params=p, timeout=90)
    if r.status_code != 200:
        return fallas.append(salida)
    open(f'{D}/{salida}', 'wb').write(r.content)
    print(salida, len(r.content) // 1024, 'KB', flush=True)


# Refugios, con el formato nombre|familias|latitud|longitud
lugares = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'inundaciones', 'datos', 'lugares.js'), encoding='utf-8').read()
open(f'{D}/ref.txt', 'w', encoding='utf-8', newline='\n').write(re.search(r'const REF=`(.*?)`', lugares, re.S).group(1).strip() + '\n')

for dia, escenas in RADAR.items():
    mosaico(dia, 'sentinel-1-rtc', escenas, ['vv', 'vh'], 2)
mosaico('dem', 'cop-dem-glo-30', buscar('cop-dem-glo-30'), ['data'], 1)
for dia in FOTOS:
    mosaico('s2_' + dia.replace('-', ''), 'sentinel-2-l2a', buscar('sentinel-2-l2a', dia), ['B11', 'B03', 'B04', 'B02'], 2)

guardar('ine/barloc.json', 'https://geonode.ine.gov.py/geoserver/ows', service='WFS', version='2.0.0', request='GetFeature', typeNames='geonode:barloc_con_id',
        outputFormat='application/json', srsName='EPSG:4326', bbox='-57.80,-25.52,-57.40,-25.04,EPSG:4326')
guardar('ine/hogares.json', 'https://datosestadisticos.ine.gov.py/api/v1/indicator/1107/data', format='json')

overpass('admin.b', f'rel[boundary=administrative][admin_level~"^(8|9|10)$"]({S},{O},{N},{E});out geom;')
CALLES = {'r1a': '-25.345,-57.66,-25.32,-57.62', 'r1b': '-25.32,-57.685,-25.30,-57.64', 'r1c': '-25.295,-57.69,-25.265,-57.625', 'r1d': '-25.275,-57.62,-25.235,-57.595',
          'r2': '-25.28,-57.60,-25.16,-57.52', 'r3': '-25.46,-57.66,-25.36,-57.54', 'r4': '-25.30,-57.75,-25.22,-57.69'}
for n, caja in CALLES.items():
    overpass(n + '.json', f'way[highway~"^(residential|unclassified|living_street)$"]({caja});out geom qt;')

print('Faltó: ' + '; '.join(fallas) + '. Volvé a ejecutarlo.' if fallas else 'Listo')
sys.exit(bool(fallas))
