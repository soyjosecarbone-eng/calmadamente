/* ==========================================================
   CONFIGURACIÓN · edita solo este archivo para cambiar enlaces
   ========================================================== */
const CONFIG = {
  precio: '15 USD',
  // Dónde se envían las reservas (la función de Cloudflare). No lo cambies.
  endpointReserva: '/api/reserva',
  // Enlaces de pago. Si los dejas vacíos, la página dice que enviarás el enlace por WhatsApp o correo.
  enlacesPago: {
    'PayPal': '',                       // ej.: https://www.paypal.com/ncp/payment/XXXX  o  https://paypal.me/tuusuario/15
    'Tarjeta de crédito o débito': '',  // ej.: enlace de pago de Stripe, Systeme.io o similar
    'Binance (USDT)': '',
    'Bolívares (tasa BCV)': ''
  },
  // Tu número de WhatsApp con código de país, solo dígitos (ej.: 584121234567).
  // Si el servidor no recibe la reserva, la persona te la envía por WhatsApp con el mensaje ya escrito.
  whatsapp: '',
  // Contacto de respaldo que se muestra si falla el envío (WhatsApp o correo)
  contactoRespaldo: ''
};
