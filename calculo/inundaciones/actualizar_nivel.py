"""Lee el nivel diario del río en Asunción y actualiza inundaciones/datos/nivel.js.

Usa dos fuentes:
- SIAGUAPY, del Ministerio del Ambiente, que publica la serie completa para reutilizarla:
  https://siaguapy.mades.gov.py/historico-datos/12/asuncion
- La tabla de la Dirección de Meteorología e Hidrología, que trae solo el último día pero suele salir antes:
  https://www.meteorologia.gov.py/nivel-rio/indexconvencional.php
Si las dos tienen el mismo día, vale SIAGUAPY.

Antes de guardar revisa los datos. Si algo no cierra, deja el archivo como estaba. Solo termina con error
si hace 2 días o más que no entra un dato nuevo. No necesita instalar nada.

Uso: python calculo/inundaciones/actualizar_nivel.py
"""
import datetime as dt
import json
import os
import re
import sys
import time
import urllib.request

URL = 'https://siaguapy.mades.gov.py/historico-datos/12/data'
URL_DMH = 'https://www.meteorologia.gov.py/nivel-rio/indexconvencional.php'
DESDE = dt.date(2025, 11, 1)         # doce meses antes de la crecida, para el gráfico
MINIMO, MAXIMO = -2, 11          # m; los extremos registrados son -1,61 y 9,01
SALTO = 1                        # m por día; en los últimos cinco años no pasó de 0,50
ARCHIVO = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'inundaciones', 'datos', 'nivel.js')


def pedir(url, leer, nombre):
    for intento in range(3):
        try:
            q = urllib.request.Request(url, headers={'User-Agent': 'flood-map/1.0'})
            with urllib.request.urlopen(q, timeout=40) as r:
                return leer(r.read())
        except (OSError, ValueError) as e:
            error = e
            time.sleep(5 * (intento + 1))
    raise ValueError(f'no se pudo leer {nombre}: {error}')


def bajar():
    return pedir(URL, json.loads, 'SIAGUAPY')


def bajar_dmh():
    return pedir(URL_DMH, lambda b: b.decode('utf-8', 'replace'), 'Meteorología')


def leer_dmh(pagina):
    """Devuelve (fecha, nivel) de la fila de Asunción, o ValueError si la tabla cambió."""
    for fila in re.findall(r'<tr.*?</tr>', pagina, re.S):
        celdas = [re.sub(r'<[^>]+>', '', c).strip() for c in re.findall(r'<td.*?</td>', fila, re.S)]
        if len(celdas) > 2 and re.fullmatch(r'Asunci.{1,8}n', celdas[0]):
            f, n = re.fullmatch(r'(\d\d)-(\d\d)-(\d{4})', celdas[1]), re.fullmatch(r'(-?\d+\.\d+) m', celdas[2])
            if f and n:
                return dt.date(int(f[3]), int(f[2]), int(f[1])), float(n[1])
    raise ValueError('no está la fila de Asunción en la tabla de Meteorología')


def leer_siaguapy(crudo):
    """Devuelve {fecha: nivel} desde DESDE."""
    serie = {}
    for ms, v in crudo['series_data']:
        dia = dt.datetime.fromtimestamp(ms / 1000, dt.timezone.utc).date()
        if v is None or dia < DESDE:
            continue
        serie[dia] = round(float(v), 2)
    if not serie:
        raise ValueError('la serie de SIAGUAPY vino vacía')
    return serie


def revisar(serie, hoy):
    """Devuelve la misma serie, o ValueError si los datos no son creíbles."""
    dias = sorted(serie)
    for dia in dias:
        if not MINIMO <= serie[dia] <= MAXIMO:
            raise ValueError(f'nivel fuera de rango: {serie[dia]} m el {dia}')
        if dia > hoy:
            raise ValueError(f'fecha futura: {dia}')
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
        f.write('// Nivel del río en Asunción, un valor por día, en metros (SIAGUAPY, MADES, y Meteorología, DMH).\n'
                '// Lo escribe calculo/inundaciones/actualizar_nivel.py. No hace falta editarlo a mano.\n'
                f'export const NIVEL={d};\n')


def main():
    hoy = dt.datetime.now(dt.timezone(dt.timedelta(hours=-3))).date()
    antes = leer_archivo()
    serie = antes
    try:
        serie = revisar({**antes, **leer_siaguapy(bajar())}, hoy)       # lo que falta en SIAGUAPY queda como estaba
    except (ValueError, KeyError, TypeError) as e:
        print(f'::warning::SIAGUAPY no se usó: {e}')
    try:
        dia, nivel = leer_dmh(bajar_dmh())
        if not serie or dia > max(serie):
            serie = revisar({**serie, dia: nivel}, hoy)
    except ValueError as e:
        print(f'::warning::Meteorología no se usó: {e}')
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
