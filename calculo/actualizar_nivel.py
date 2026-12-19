"""Lee el nivel diario del río en Asunción y actualiza datos/nivel.js.

La fuente es SIAGUAPY, del Ministerio del Ambiente, que publica la serie para reutilizarla:
https://siaguapy.mades.gov.py/historico-datos/12/asuncion

Antes de guardar revisa los datos. Si algo no cierra, deja el archivo como estaba. Solo termina con error
si hace 2 días o más que no entra un dato nuevo. No necesita instalar nada.

Uso: python calculo/actualizar_nivel.py
"""
import datetime as dt
import json
import os
import re
import sys
import time
import urllib.request

URL = 'https://siaguapy.mades.gov.py/historico-datos/12/data'
DESDE = dt.date(2026, 11, 1)
MINIMO, MAXIMO = -2, 11          # m; los extremos registrados son -1,61 y 9,01
SALTO = 1                        # m por día; en los últimos cinco años no pasó de 0,50
ARCHIVO = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'datos', 'nivel.js')


def bajar():
    for intento in range(3):
        try:
            q = urllib.request.Request(URL, headers={'User-Agent': 'flood-map/1.0', 'Accept': 'application/json'})
            with urllib.request.urlopen(q, timeout=40) as r:
                return json.load(r)
        except (OSError, ValueError) as e:
            error = e
            time.sleep(5 * (intento + 1))
    raise ValueError(f'no se pudo leer SIAGUAPY: {error}')


def revisar(crudo, hoy):
    """Devuelve {fecha: nivel} desde DESDE, o ValueError si los datos no son creíbles."""
    serie = {}
    for ms, v in crudo['series_data']:
        dia = dt.datetime.fromtimestamp(ms / 1000, dt.timezone.utc).date()
        if v is None or dia < DESDE:
            continue
        v = round(float(v), 2)
        if not MINIMO <= v <= MAXIMO:
            raise ValueError(f'nivel fuera de rango: {v} m el {dia}')
        if dia > hoy:
            raise ValueError(f'fecha futura: {dia}')
        serie[dia] = v
    if not serie:
        raise ValueError('la serie vino vacía')
    dias = sorted(serie)
    for a, b in zip(dias, dias[1:]):
        if abs(serie[b] - serie[a]) > SALTO * (b - a).days:
            raise ValueError(f'salto poco creíble: {serie[a]} m el {a} y {serie[b]} m el {b}')
    return serie


def leer_archivo():
    """Devuelve la serie guardada, {} si todavía no hay."""
    if not os.path.exists(ARCHIVO):
        return {}
    t = open(ARCHIVO, encoding='utf-8').read()
    d = json.loads(re.search(r'const NIVEL=(\{.*?\});', t, re.S).group(1))
    base = dt.date.fromisoformat(d['desde'])
    return {base + dt.timedelta(i): v for i, v in enumerate(d['valores']) if v is not None}


def escribir(serie):
    base, n = min(serie), (max(serie) - min(serie)).days + 1
    valores = [serie.get(base + dt.timedelta(i)) for i in range(n)]          # un día sin dato queda en null
    d = json.dumps({'desde': base.isoformat(), 'valores': valores}, separators=(',', ':'))
    with open(ARCHIVO, 'w', encoding='utf-8', newline='\n') as f:
        f.write('// Nivel del río en Asunción, un valor por día, en metros (SIAGUAPY, MADES).\n'
                '// Lo escribe calculo/actualizar_nivel.py. No hace falta editarlo a mano.\n'
                f'const NIVEL={d};\n')


def main():
    hoy = dt.datetime.now(dt.timezone(dt.timedelta(hours=-3))).date()
    antes = leer_archivo()
    try:
        serie = revisar(bajar(), hoy)
        if antes and max(serie) < max(antes):
            raise ValueError(f'la serie termina el {max(serie)}, antes que la guardada')
    except (ValueError, KeyError, TypeError) as e:
        print(f'::warning::Se deja el nivel como estaba: {e}')
        serie = antes
    if not serie:
        sys.exit('No hay ningún dato para mostrar')
    u = max(serie)
    texto = f'{serie[u]:.2f} m el {u.day}/{u.month}'.replace('.', ',')
    if serie != antes:
        escribir(serie)
        if os.environ.get('GITHUB_OUTPUT'):
            with open(os.environ['GITHUB_OUTPUT'], 'a', encoding='utf-8') as f:
                f.write(f'mensaje=Actualiza el nivel del río: {texto}\n')
    print(('Actualizado: ' if serie != antes else 'Sin cambios: ') + texto)
    if (hoy - u).days >= 2:
        sys.exit(f'Hace {(hoy - u).days} días que no entra un dato nuevo')


if __name__ == '__main__':
    main()
