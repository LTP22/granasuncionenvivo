# Reportes de vecinos

Servicio que recibe cómo está el agua en cada lugar. Quien reporta manda su ubicación, o marca su zona en el mapa, elige hasta dónde llega el agua y suma una foto. **Nada aparece en el mapa hasta que alguien lo analiza y lo autoriza**, para no publicar información falsa.

La idea de reportar con un toque desde la ubicación viene de [mapaemergencia.org](https://mapaemergencia.org).

Corre en [Cloudflare Workers](https://developers.cloudflare.com/workers/) y entra en su plan gratis, que admite 100.000 pedidos por día. Si se pasa de un límite, deja de responder hasta el día siguiente; no cobra. **El límite es de toda la cuenta: si ahí hay otros servicios, lo comparten.** Cada visita al mapa hace un pedido, más uno por foto abierta.

## Qué se guarda

- El lugar, redondeado a unos 50 m en el mismo teléfono, la fecha y hasta dónde llega el agua.
- La foto, achicada en el teléfono y sin los datos ocultos de la cámara (lugar, hora, equipo). El servicio vuelve a sacarlos por las dudas.
- Para el análisis: si se usó la ubicación del teléfono, cuántos minutos antes se sacó la foto y a qué distancia del lugar marcado. No se guarda dónde ni a qué hora exacta se sacó.

No se pide ni se guarda nombre, teléfono, correo ni dirección IP, y no hay ningún texto libre. Cloudflare ve la conexión, como en cualquier página, y la usa para frenar a quien manda más de 6 reportes por minuto.

En el mapa, un reporte se ve durante 7 días. Las fotos se borran solas a los 60 días.

## Activarlo

Hace falta una cuenta gratis de Cloudflare y Node.js. Desde esta carpeta:

```
npx wrangler@4 login
npx wrangler@4 deploy
npx wrangler@4 secret put CLAVE
```

1. `login` abre el navegador para autorizar a tu cuenta.
2. `deploy` crea la base, el depósito de fotos y el servicio, y muestra su dirección, que termina en `workers.dev`.
3. `secret put CLAVE` pide la clave para revisar. Tiene que tener 12 caracteres o más. Queda guardada en Cloudflare, no en el repositorio. Hasta que esté cargada, el mapa no muestra el botón de reportar.

Después hay que poner esa dirección en [`datos/reportes.js`](../datos/reportes.js). Si el mapa cambia de dirección, se agrega la nueva a `ORIGENES`, en `wrangler.toml`, y se repite `deploy`.

Para dejar de recibir reportes: `npx wrangler@4 secret delete CLAVE`.

## Revisar

Entrá a `https://<dirección del servicio>/revisar` con tu clave. Cada reporte muestra la foto y estas comprobaciones:

- Si usó la ubicación del teléfono o marcó el lugar a mano.
- Cuánto antes se sacó la foto y a qué distancia del lugar. Las capturas y las fotos que pasaron por un chat no traen esos datos.
- Si coincide con lo que calcula el mapa para ese punto.
- Si otros reportes cercanos de las mismas 48 horas dicen lo mismo.
- Si la foto es casi igual a la de otro reporte.

Son ayudas, no pruebas: la fecha y la distancia las calcula el teléfono de quien reporta y se pueden falsear. Lo que decide es que la foto muestre lo que dice el reporte. Autorizá solo fotos sin caras, chapas, nombres ni documentos. El cambio tarda hasta 2 minutos en verse en el mapa.

## Probarlo en tu computadora

```
python -m http.server 8794
node reportes/prueba.mjs
```

Con los dos en marcha, entrá a <http://localhost:8794/?reportes=http://localhost:8795>. Guarda todo en memoria y se borra al cerrarlo. La clave de prueba está en `prueba.mjs`.
