# Créditos de los datos

La licencia MIT cubre el código. Estos datos conservan las condiciones de quien los publica.

| Datos | Fuente | Condiciones |
|---|---|---|
| Calles, edificios y agua de siempre: `datos/teselas/`, `datos/calles.json` | © [colaboradores de OpenStreetMap](https://www.openstreetmap.org/copyright) | [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/): citar, y compartir las bases derivadas con la misma licencia |
| Formato de las teselas | [OpenFreeMap](https://openfreemap.org) y [OpenMapTiles](https://openmaptiles.org) | Citar a OpenMapTiles ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) para el esquema) |
| Agua y foto de la crecida: `inundaciones/capas/niveles.webp`, `inundaciones/capas/niveles.png`, `inundaciones/capas/niveles-altos.webp`, `inundaciones/capas/foto-crecida/` | Contiene datos modificados de Copernicus Sentinel 2026, obtenidos por [Microsoft Planetary Computer](https://planetarycomputer.microsoft.com) | [Condiciones de Copernicus Sentinel](https://sentinels.copernicus.eu/documents/247904/690755/Sentinel_Data_Legal_Notice): uso libre con cita |
| Foto de antes de la crecida: `inundaciones/capas/foto-antes/`. También da el detalle fino de las zonas secas en `inundaciones/capas/foto-crecida/` | CBERS-4A, cámara WPM, 6 de noviembre de 2026, del [Instituto Nacional de Pesquisas Espaciais (INPE)](https://www.gov.br/inpe/) de Brasil, por la [copia abierta en Amazon](https://registry.opendata.aws/amazonia/). Se combinaron sus bandas y se ajustaron el color y la posición con Sentinel-2 | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.es) |
| Altura del terreno, usada en la capa de niveles | Copernicus DEM GLO-30, © DLR e.V. 2010-2014 y © Airbus Defence and Space GmbH 2014-2018, provisto bajo COPERNICUS por la Unión Europea y la ESA. Todos los derechos reservados | Uso libre con cita |
| Barrios y hogares del censo 2022: `datos/barrios.json`, `inundaciones/datos/barrios.json` | [Instituto Nacional de Estadística](https://portalgeoestad.ine.gov.py/) | Se cita la fuente. Antes de reutilizarlos, confirmá las condiciones con el INE |
| Nivel diario del río, en `inundaciones/datos/nivel.js` | [SIAGUAPY, Ministerio del Ambiente y Desarrollo Sostenible](https://siaguapy.mades.gov.py/historico-datos/12/asuncion) y [Dirección de Meteorología e Hidrología](https://www.meteorologia.gov.py/nivel-rio/indexconvencional.php) | De acceso público; el sitio de SIAGUAPY [declara bienvenida la reutilización](https://siaguapy.mades.gov.py/robots.txt) |
| Nivel normal y máximos desde 1904, en `inundaciones/datos/historia.js` | [Dirección de Meteorología e Hidrología](https://www.meteorologia.gov.py/nivel-rio/vermas_convencional.php?code=2000086218), serie diaria del puerto de Asunción | De acceso público. Se cita la fuente |
| Pronóstico del río, en `inundaciones/datos/lugares.js` | [Dirección de Meteorología e Hidrología](https://www.meteorologia.gov.py/), citada por La Nación | Se cita la fuente |
| Refugios, en `inundaciones/datos/lugares.js`, y puntos de salud y donación, en `inundaciones/datos/ayuda.js` | [Portal Municipal de Emergencia](https://emergencia.asuncion.gov.py/) | Se cita la fuente. Antes de reutilizarlos, confirmá las condiciones con la Municipalidad |
| Reportes, en `inundaciones/datos/lugares.js` | El medio que figura en cada uno, con su enlace | Resumidos con palabras propias |
| Reportes de vecinos, en el servicio de `supabase/` | Cada persona que reporta, sin nombre | Acepta que su foto se publique en este mapa. No están en el repositorio ni bajo la licencia MIT |

La capa de niveles y los barrios (`datos/barrios.json`, `inundaciones/datos/barrios.json`) usan edificios de OpenStreetMap para repartir los hogares y corregir la altura, así que también llevan su cita.

El mapa usa [MapLibre GL JS](https://maplibre.org) (BSD de 3 cláusulas) y la letra [Barlow](https://fonts.google.com/specimen/Barlow) (OFL 1.1). Ninguna de las dos está copiada en este repositorio.
