# Reportes de vecinos

Servicio que recibe las fotos que la gente manda desde el mapa. Cada reporte queda en espera hasta que alguien lo revisa: nada se publica solo.

Corre en [Cloudflare Workers](https://developers.cloudflare.com/workers/) y entra en su plan gratis, que admite 100.000 pedidos por día. Si se pasa de un límite, deja de responder hasta el día siguiente; no cobra.

## Qué se guarda

- La foto, achicada en el teléfono y sin los datos ocultos de la cámara (lugar, hora, equipo). El servicio vuelve a sacarlos por las dudas.
- El lugar, redondeado a unos 10 m, la fecha, hasta dónde llega el agua y una referencia corta.

No se guarda nombre, teléfono, correo ni dirección IP. Cloudflare ve la conexión, como en cualquier página, y la usa para frenar a quien manda más de 6 reportes por minuto. La referencia se rechaza si tiene un teléfono, un documento, un correo o un enlace.

En el mapa, un reporte se ve durante 30 días. Para borrarlo del todo, junto con su foto, está el botón *Borrar* de la página de revisión.

## Activarlo

Hace falta una cuenta gratis de Cloudflare y Node.js. Desde esta carpeta:

```
npx wrangler@4 login
npx wrangler@4 deploy
npx wrangler@4 secret put CLAVE
```

1. `login` abre el navegador para autorizar a tu cuenta.
2. `deploy` crea la base, el depósito de fotos y el servicio, y muestra su dirección, que termina en `workers.dev`.
3. `secret put CLAVE` pide la clave para revisar. Tiene que tener 12 caracteres o más. Queda guardada en Cloudflare, no en el repositorio.

Después hay que poner esa dirección en [`datos/reportes.js`](../datos/reportes.js). Mientras esté vacía, la página no muestra nada de reportes. Si el mapa cambia de dirección, se agrega la nueva a `ORIGENES`, en `wrangler.toml`, y se repite `deploy`.

## Revisar

Entrá a `https://<dirección del servicio>/revisar` con tu clave. Publicá solo fotos sin caras, chapas, nombres ni documentos. El cambio tarda hasta 2 minutos en verse en el mapa.

## Probarlo en tu computadora

```
python -m http.server 8794
node reportes/prueba.mjs
```

Con los dos en marcha, entrá a <http://localhost:8794/?reportes=http://localhost:8795>. Guarda todo en memoria y se borra al cerrarlo. La clave de prueba está en `prueba.mjs`.
