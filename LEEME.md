# Tu mapa en calma · Calmadamente

Calculadora «Tu mapa en calma» (IM-01) con la reserva de la consulta exprés.
Publicada en Cloudflare Workers con despliegue automático: cada cambio en este repositorio se publica solo.

- Edita `config.js` para cambiar el WhatsApp y los enlaces de pago.
- `worker.js` recibe las reservas en `/api/reserva`:
  1. Las guarda en Workers KV (`calmadamente-reservas`). Se ven en Cloudflare → Storage & databases → Workers KV.
  2. Crea el contacto en Systeme.io con la etiqueta `IM01-reserva`, si existe el secreto `SYSTEME_API_KEY`.
  3. Opcional: las reenvía a `WEBHOOK_URL`.
