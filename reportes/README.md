# Reportes de vecinos

Servicio que recibe los reportes de vecinos de las secciones del sitio. Hoy lo usa Inundaciones: quien reporta manda su ubicación, o marca su zona en el mapa, elige hasta dónde llega el agua y suma una foto. **Nada aparece en el sitio hasta que alguien lo analiza y lo autoriza**, para no publicar información falsa.

La idea de reportar con un toque desde la ubicación viene de [mapaemergencia.org](https://mapaemergencia.org).

## Dónde corre

En [Supabase](https://supabase.com), en una organización propia con su plan gratis. Los límites del plan son de cada organización: si está aparte, no comparte nada con otros proyectos.

- El código está en [`supabase/functions/reportes/`](../supabase/functions/reportes/), y la tabla y los dos lugares para fotos, en [`supabase/migrations/`](../supabase/migrations/). Lo común a todas las secciones está en `servicio.js`; lo que pregunta cada una, en `secciones.js`.
- Las visitas no usan el servicio. La lista de reportes autorizados de cada sección es un archivo público, `publico/<sección>/reportes.json`, que se rehace cada vez que alguien autoriza o borra uno. Ese archivo y las fotos salen de la caché de Supabase.
- El servicio solo trabaja cuando llega un reporte o cuando alguien revisa.

El plan gratis trae 1 GB para fotos, 5 GB por mes de descargas comunes y 5 GB más desde la caché, y 500.000 usos del servicio por mes. Si se pasa, Supabase lo restringe pero no cobra. Para una crecida con mucho tráfico, se puede pasar esa organización al plan Pro, de 25 dólares por mes, y volver al gratis cuando baje.

Un proyecto gratis se pausa después de una semana sin uso. Se reactiva desde el panel de Supabase. Mientras está pausado, el mapa funciona igual, pero sin reportes.

## Qué se guarda

- El lugar, redondeado a unos 50 m en el mismo teléfono, la fecha, la sección y lo que ella pregunta. En Inundaciones, hasta dónde llega el agua.
- La foto, achicada en el teléfono y sin los datos ocultos de la cámara (lugar, hora, equipo). El servicio vuelve a sacarlos por las dudas.
- Para el análisis: si se usó la ubicación del teléfono, cuántos minutos antes se sacó la foto y a qué distancia del lugar marcado. No se guarda dónde ni a qué hora exacta se sacó. Estos datos no se publican.

No se pide ni se guarda nombre, teléfono, correo ni dirección IP, y no hay ningún texto libre. El servicio mira la conexión solo en su memoria, para frenar a quien manda más de 6 reportes por minuto, y la olvida enseguida.

Las fotos sin revisar quedan en un lugar privado; solo pasan al público al autorizarlas. En el sitio, un reporte se ve durante 7 días y se borra con su foto al día 8. Uno que nadie revisó se borra a los 3 días.

Para cuidar el espacio, entran como mucho 150 reportes cada 10 minutos entre todos, y pueden esperar revisión hasta 1.000. Estos límites son para todas las secciones juntas, porque comparten el plan.

## Activarlo

1. En [supabase.com](https://supabase.com), creá una organización nueva con el plan gratis, y adentro un proyecto en la región de São Paulo. Guardá la contraseña de la base en un lugar seguro.
2. En el proyecto, abrí *SQL Editor*, pegá el contenido de [`supabase/migrations/20261221000000_reportes.sql`](../supabase/migrations/20261221000000_reportes.sql) y tocá *Run*.
3. Con Node.js instalado, desde la carpeta del repositorio:

   ```
   npx supabase login
   npx supabase functions deploy reportes --project-ref <referencia> --no-verify-jwt
   ```

   `login` abre el navegador para autorizar a tu cuenta. La referencia es lo que va antes de `.supabase.co` en la dirección del proyecto. `--no-verify-jwt` deja que el mapa mande reportes sin cuenta: el servicio comprueba todo por su cuenta.
4. En *Edge Functions*, *Secrets*, agregá `CLAVE` con la clave para revisar, de 12 caracteres o más. Queda en Supabase, no en el repositorio. Hasta que esté cargada, no se reciben reportes.
5. Poné la dirección del proyecto, `https://<referencia>.supabase.co`, en [`comun/config.js`](../comun/config.js), en lugar de las comillas vacías al final de `SERVICIO`.

El servicio acepta reportes solo desde `https://granasuncionenvivo.online` y `https://ltp22.github.io`. Si el sitio se abre desde otra dirección, cargá en el secreto `ORIGENES` la lista completa, separada por comas.

Para dejar de recibir reportes, vaciá la dirección de `SERVICIO` en `comun/config.js` y borrá el secreto `CLAVE`.

## Revisar

Entrá a [revisar.html](https://ltp22.github.io/granasuncionenvivo/revisar.html) con tu clave. La revisión es una sola para todas las secciones. Cada reporte muestra la foto, su sección y estas comprobaciones:

- Si usó la ubicación del teléfono o marcó el lugar a mano.
- Cuánto antes se sacó la foto y a qué distancia del lugar. Las capturas y las fotos que pasaron por un chat no traen esos datos.
- En Inundaciones, si coincide con lo que calcula el mapa para ese punto.
- Si otros reportes cercanos de la misma sección y de las mismas 48 horas dicen lo mismo.
- Si la foto es casi igual a la de otro reporte.

Son ayudas, no pruebas: la fecha y la distancia las calcula el teléfono de quien reporta y se pueden falsear. Lo que decide es que la foto muestre lo que dice el reporte. Autorizá solo fotos sin caras, chapas, nombres ni documentos. El cambio tarda hasta 2 minutos en verse en el mapa.

A unos 10 segundos por reporte, 1.000 reportes son casi 3 horas de revisión. Si hay más gente para revisar, cada una entra con la misma clave.

## Sumar una sección

La tabla, los lugares para fotos y la revisión ya sirven para cualquier sección. Para que una nueva reciba reportes:

1. Agregala en [`secciones.js`](../supabase/functions/reportes/secciones.js), con los campos que pregunta y sus valores posibles. Su nombre va en minúsculas y sin acentos, y arma sus direcciones.
2. En su módulo de entrada, llamá a `iniciarReportes` de [`comun/reportes.js`](../comun/reportes.js) con el nombre de la sección y cómo se ven sus campos, como hace [`inundaciones/vecinos.js`](../inundaciones/vecinos.js). Eso arma el formulario, manda los reportes a `<proyecto>/functions/v1/reportes/<sección>` y lee los autorizados de `<proyecto>/storage/v1/object/public/publico/<sección>/`.
3. En [`revisar.html`](../revisar.html), sumala a `SECCIONES`, con cómo se titula un reporte y qué comprobaciones propias tiene. Sin eso se puede revisar igual, con las comunes.
4. Volvé a publicar el servicio con `npx supabase functions deploy reportes --project-ref <referencia> --no-verify-jwt`.

## Probarlo en tu computadora

```
python -m http.server 8794
node reportes/prueba.mjs
```

[`prueba.mjs`](prueba.mjs) corre el mismo servicio e imita las direcciones de Supabase, pero guarda todo en memoria y lo borra al cerrarse. Con los dos en marcha:

- Mapa: <http://localhost:8794/inundaciones/?reportes=http://localhost:8795>
- Revisión: <http://localhost:8794/revisar.html?reportes=http://localhost:8795>, con la clave de prueba que está en `prueba.mjs`.
