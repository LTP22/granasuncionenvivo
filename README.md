# Gran Asunción en Vivo

Sitio con información en vivo sobre Asunción y su área metropolitana, ordenado en secciones. La primera es **Inundaciones**; las próximas se suman al lado, cada una en su carpeta.

**Ver el mapa de las inundaciones: <https://ltp22.github.io/granasuncionenvivo/inundaciones/>**

## Inundaciones

Mapa interactivo de la crecida del río Paraguay en Asunción y las ciudades vecinas, en diciembre de 2026. Una regla sube o baja el río, y el mapa muestra hasta dónde llegaría el agua.

> **No es un mapa oficial.** Es una estimación con un error de alrededor de 1 m de altura. Sirve para comparar barrios y niveles, no para decidir sobre una casa. Para evacuar o volver, seguí a la Municipalidad, la Secretaría de Emergencia Nacional y Meteorología.
>
> Emergencias: 911 Policía, 132 Bomberos, 141 SEME.

## Qué se puede hacer

- Mover el río entre 2 y 30 m, y compararlo con el nivel normal: 3,06 m, el promedio desde 1904. Pasados los 10 m, la página avisa que el nivel es improbable: el récord es de 9,01 m, en 1983.
- Buscar un barrio y ver con qué nivel llega el agua a las primeras casas y a la mitad.
- Buscar una calle o tocar cualquier punto y ver con qué nivel se inundaría.
- Cambiar el mapa por una foto satelital de antes de la crecida o del 13 de diciembre, con el botón *Capas*.
- Ver tu ubicación. Se usa en el momento: la página no la guarda ni la manda a ningún lado.
- Recorrer las crecidas históricas, año por año desde 1904. El mapa muestra hasta dónde llegaría hoy ese nivel, no lo que pasó entonces: la ciudad era otra.
- Ver los datos en pantalla completa, en cuatro apartados con enlace propio:
  - *Novedades* (`#novedades`): noticias y lugares afectados con su fuente, y reportes de vecinos.
  - *Gráficos* (`#graficos`): nivel del río, máximo de cada año y registro diario para descargar en CSV.
  - *Barrios* (`#barrios`): hogares alcanzados en cada barrio según el nivel del río.
  - *Emergencias* (`#emergencias`): teléfonos, refugios, atención de salud y puntos de donación.
- Reportar cómo está tu zona con tu ubicación y una foto, sin datos personales. Nada se publica hasta que una persona analiza el reporte y lo autoriza.
- Ver la crecida día por día desde noviembre, y los edificios en 3D.
- Elegir entre tema claro, oscuro o automático.

En el teléfono, el panel de abajo se arrastra con el dedo para ver más mapa o más datos.

El nivel del río se actualiza solo, todos los días. Las novedades y los lugares afectados son del 20 de diciembre de 2026; las zonas vistas por satélite y los refugios, del 19. Los puntos de ayuda salen del portal municipal, al 20 de diciembre, y pueden cambiar.

## Cómo abrirlo

Es un sitio estático, sin compilación ni claves. Necesita un servidor web, porque el navegador no carga los datos si abrís el archivo con doble clic:

```
python -m http.server 8000
```

Después entrá a <http://localhost:8000>, que lleva a la sección de inundaciones. La biblioteca del mapa y las letras se bajan de internet.

### Archivos grandes desde jsDelivr

En la página publicada, los archivos grandes que casi no cambian (la capa de niveles, los barrios, las calles, el mapa base y las fotos) salen de [jsDelivr](https://www.jsdelivr.com), que copia este repositorio y los sirve gratis desde cerca de cada visitante. Así GitHub Pages solo entrega la página y lo que cambia todos los días. Si jsDelivr no responde, el mapa usa los archivos de GitHub Pages.

jsDelivr los toma de una etiqueta del repositorio, `datos-3`, que no cambia. Si se rehace el cálculo, hay que crear una etiqueta nueva sobre el commit con los archivos nuevos y poner su nombre en `CDN`, en `comun/config.js`:

```
git tag datos-4
git push origin datos-4
```

## Cómo está armado el código

No hay compilación: cada página carga módulos de JavaScript (`import`/`export`) que el navegador lee tal cual. Lo que sirve para más de una sección está en `comun/` y `datos/`; lo de cada sección, en su carpeta.

| Carpeta | Qué tiene |
|---|---|
| `comun/` | Lo del sitio: tema claro u oscuro, tarjetas y apartados (`sitio.js`), el mapa base con sus capas, globos y barrios (`mapa.js`), el buscador, la hoja del teléfono, los reportes de vecinos, la carga de archivos desde jsDelivr y el estilo (`base.css`) |
| `datos/` | Datos que usa todo el sitio: el mapa base, las calles y los contornos de los barrios |
| `inundaciones/` | La sección: su página, su estilo, sus módulos (`inicio.js` arma todo), sus datos (`datos/`) y sus capas (`capas/`) |
| `calculo/inundaciones/` | Los programas que calculan los datos de la sección |

Una sección nueva es una carpeta con su `index.html`, que carga `comun/base.css`, su propio estilo y su módulo de entrada. Ese módulo usa lo de `comun/`: `crearMapa`, `iniciarTarjetas`, `iniciarApartados`, `iniciarHoja` e `iniciarReportes`, que reciben lo propio de la sección. Sus reportes de vecinos se habilitan agregándola en `supabase/functions/reportes/secciones.js`.

### La versión de los archivos

Los navegadores guardan los `.js` y los `.css`. Cada página los pide con `?v=N`, y los módulos se piden entre sí a través de un mapa de importación (`<script type="importmap">`) que les agrega ese número. Antes de publicar un cambio en cualquier `.js` o `.css`, se sube la versión y se rehacen los mapas:

```
node herramientas/version.mjs
```

`node herramientas/version.mjs --revisar` solo comprueba que los mapas estén al día. El nivel diario del río (`inundaciones/datos/nivel.js`) va sin número, para que llegue apenas cambia.

## Cómo se calcula

1. **Hasta 8,07 m** se usa agua observada: cuatro pasadas del radar Sentinel-1, con el río en 1,92, 2,55, 5,32 y 8,07 m, y dos fotos de Sentinel-2, con 6,63 y 7,30 m. Entre una y otra, el agua avanza primero por lo más bajo.
2. **Entre las casas** el satélite no ve el agua, así que se estima con la altura del terreno, corregida porque los techos la elevan. El ajuste se controló con los barrios que ya reportaron agua y con los refugios ocupados, que tienen que quedar secos.
3. **Por encima de 8,07 m** todo es estimación: 1 m más de río equivale a 1 m más de agua en toda la zona, siempre que el agua tenga por dónde llegar.
4. **Los hogares** son los del censo 2022 de cada barrio, repartidos según los edificios de OpenStreetMap.

### Qué tan confiable es

Se calibró el método solo con el río a 5,32 m y se le pidió predecir la inundación de 8,07 m. Detectó el 68 % de lo que se inundó, y el 58 % de lo que marcó estaba de verdad inundado. La prueba está en [`calculo/inundaciones/validar.py`](calculo/inundaciones/validar.py).

No tiene en cuenta la lluvia, los raudales, los desagües, las bombas, las defensas ni la corriente del río. De 10 a 30 m el agua se desparramaría por el Chaco mucho antes de subir tanto, así que esos niveles solo sirven para comparar qué tan alto está cada lugar.

## Archivos

| Ruta | Contenido |
|---|---|
| `index.html` | Portada. Por ahora lleva a la sección de inundaciones, y los enlaces de antes (`/#barrios`) siguen andando |
| `inundaciones/index.html`, `inundaciones/estilo.css`, `inundaciones/*.js` | La página de la sección |
| `inundaciones/capas/niveles.webp`, `inundaciones/capas/niveles.png` | Nivel del río con el que se inunda cada punto, hasta 11 m, y si el satélite lo vio con agua. La página usa el WebP, que es la misma imagen pero pesa menos |
| `inundaciones/capas/niveles-altos.webp` | Niveles improbables, de 10 a 30 m, a la mitad de resolución. La página lo baja recién cuando alguien sube el río cerca de 10 m |
| `inundaciones/capas/foto-antes/` | Foto del 6 de noviembre, de CBERS-4A, con 2 m por píxel, cortada en cuadros |
| `inundaciones/capas/foto-crecida/` | Foto del 13 de diciembre, de Sentinel-2, con 10 m por píxel, cortada en cuadros. Donde el suelo estaba seco y sin cambios, suma el detalle de 2 m de la foto del 6 de noviembre |
| `datos/barrios.json` | Contornos de los barrios, simplificados hasta 2 m y en un formato corto que lee `comun/contornos.js`, con sus hogares |
| `inundaciones/datos/barrios.json` | Parte de cada barrio alcanzada en cada nivel |
| `inundaciones/datos/niveles.json` | Totales por nivel |
| `inundaciones/datos/nivel.js` | Nivel diario del río. Se escribe solo |
| `inundaciones/datos/lugares.js` | Reportes y novedades con su fuente, refugios y último pronóstico |
| `inundaciones/datos/ayuda.js` | Atención de salud, puntos de donación y organizaciones |
| `inundaciones/datos/historia.js` | Nivel normal y máximo de cada año desde 1904 |
| `datos/calles.json` | Calles para el buscador. Se bajan cuando alguien va a buscar |
| `datos/teselas/` | Recorte de OpenStreetMap para el fondo, una tesela por archivo (`z/x/y.pbf`, comprimida con gzip), así se baja solo lo que se ve |
| `comun/config.js`, `supabase/`, `revisar.html`, `reportes/` | Reportes de vecinos: dirección del servicio, su código, la página para revisarlos y una prueba local. [Cómo se revisan y qué se guarda](reportes/README.md) |
| `calculo/inundaciones/` | Programas que calculan hasta dónde llega el agua |
| `herramientas/version.mjs` | Sube la versión de los archivos y arma los mapas de importación |
| `.github/workflows/nivel.yml` | Tarea que actualiza el nivel del río |

## Cómo se actualiza el nivel

Una tarea de GitHub Actions lee la serie de [SIAGUAPY](https://siaguapy.mades.gov.py/historico-datos/12/asuncion) cuatro veces por día, a partir de las 8:23 de Asunción, y la completa con la tabla diaria de [Meteorología](https://www.meteorologia.gov.py/nivel-rio/indexconvencional.php), que a veces publica antes. Si hay un dato nuevo y es creíble, lo guarda en `inundaciones/datos/nivel.js` y publica la página. Si ninguna de las dos responde o el valor es raro, queda el dato anterior y la página muestra de qué día es. GitHub avisa por correo cuando pasan 2 días sin un dato nuevo.

Para forzar una actualización: pestaña *Actions*, *Nivel del río*, *Run workflow*. En tu computadora: `python calculo/inundaciones/actualizar_nivel.py`.

El pronóstico se carga a mano en `PRONOSTICO`, al final de `inundaciones/datos/lugares.js`, y deja de mostrarse cuando pasa su fecha.

## Rehacer el cálculo

Hace falta Python 3.10 o más nuevo, unos 4 GB de disco y 8 GB de memoria.

```
pip install -r calculo/inundaciones/requirements.txt
python calculo/inundaciones/01_descargar.py descargas
python calculo/inundaciones/02_teselas_osm.py descargas
python calculo/inundaciones/03_filtrar_radar.py descargas 1113
python calculo/inundaciones/03_filtrar_radar.py descargas 1125
python calculo/inundaciones/03_filtrar_radar.py descargas 1207
python calculo/inundaciones/03_filtrar_radar.py descargas 1219
python calculo/inundaciones/04_agua.py descargas
python calculo/inundaciones/05_secuencia.py descargas
python calculo/inundaciones/06_urbano.py descargas
python calculo/inundaciones/07_nanawa.py descargas
python calculo/inundaciones/08_edificios.py descargas
python calculo/inundaciones/09_niveles.py descargas
python calculo/inundaciones/10_exportar.py descargas .
python calculo/inundaciones/11_empaquetar_teselas.py descargas datos/teselas
python calculo/inundaciones/12_foto.py descargas .
python calculo/inundaciones/13_historia.py descargas/historia
```

`02` y `11` arman el mapa base, que usa todo el sitio. El último arma las crecidas históricas. Baja unas 1.300 páginas de Meteorología, de a tres por segundo, y tarda cerca de 8 minutos. Alcanza con correrlo una vez por año.

OpenStreetMap cambia todos los días, así que el resultado puede variar un poco.

## Aportes

Si tu cuadra aparece seca y está bajo agua, o al revés, mandá un reporte con el botón *Reportar* del mapa. Para errores de la página o ideas, abrí un *issue*. Los reportes son lo que más ayuda a corregir la estimación.

## Licencia y créditos

El código está bajo la [licencia MIT](LICENSE): podés usarlo, cambiarlo y compartirlo, siempre que conserves el aviso de autoría.

Los datos son de terceros y tienen sus propias condiciones. Están en [CREDITOS.md](CREDITOS.md).
