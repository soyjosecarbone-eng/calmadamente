# Tu mapa en calma · Calmadamente

Calculadora «Tu mapa en calma» (IM-01) con la reserva de la consulta exprés.
Publicada en Cloudflare Workers con despliegue automático: cada cambio en este repositorio se publica solo.

- Edita `config.js` para cambiar el WhatsApp y los enlaces de pago.
- `worker.js` recibe las reservas en `/api/reserva`. Para guardarlas, añade la variable `WEBHOOK_URL` (Make, Zapier, Systeme.io…) en Settings → Variables and Secrets del Worker, o un espacio KV con el nombre `RESERVAS`.
