/**
 * Cloudflare Worker · sirve la página y atiende POST /api/reserva
 * Recibe la reserva de la consulta exprés y:
 *   1. la guarda en Workers KV (si existe el enlace RESERVAS), y/o
 *   2. la reenvía a un webhook (si existe la variable WEBHOOK_URL):
 *      Systeme.io, Make, Zapier, n8n, Google Apps Script, etc.
 * Si no hay ninguno configurado, la reserva solo queda en los registros (logs) de Cloudflare.
 */

const TEMAS_VALIDOS = [
  'Emprendimiento', 'Decisiones de vida', 'Relación sentimental', 'Saber del ex',
  'Vida profesional', 'Autodescubrimiento', 'Crecimiento espiritual (dones)',
  'Sociedades mercantiles y empresas'
];
const PAGOS_VALIDOS = ['PayPal', 'Tarjeta de crédito o débito', 'Binance (USDT)', 'Bolívares (tasa BCV)'];

const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
  });

const texto = (v, max) => String(v ?? '').trim().slice(0, max);

async function guardarReserva(request, env) {
  let d;
  try { d = await request.json(); } catch { return json({ ok: false, error: 'Formato no válido' }, 400); }

  // Trampa anti-bots: el campo «web» debe llegar vacío
  if (d.web) return json({ ok: true });

  const reserva = {
    id: crypto.randomUUID(),
    fecha: new Date().toISOString(),
    nombre: texto(d.nombre, 80),
    contacto: texto(d.contacto, 120),
    motivo: texto(d.motivo, 2000),
    temas: Array.isArray(d.temas) ? d.temas.filter(t => TEMAS_VALIDOS.includes(t)).slice(0, 2) : [],
    pago: PAGOS_VALIDOS.includes(d.pago) ? d.pago : '',
    precio: '15 USD',
    mapa: d.mapa && typeof d.mapa === 'object' ? {
      fecha: texto(d.mapa.fecha, 12), numero: texto(d.mapa.numero, 4), arcano: texto(d.mapa.arcano, 60)
    } : null,
    utm: d.utm && typeof d.utm === 'object' ? {
      source: texto(d.utm.source, 60), medium: texto(d.utm.medium, 60), campaign: texto(d.utm.campaign, 60)
    } : null,
    pais: request.cf?.country || ''
  };

  if (reserva.motivo.length < 10) return json({ ok: false, error: 'Falta el motivo' }, 422);
  if (!reserva.nombre) return json({ ok: false, error: 'Falta el nombre' }, 422);
  if (reserva.contacto.length < 6) return json({ ok: false, error: 'Falta el contacto' }, 422);
  if (!reserva.temas.length) return json({ ok: false, error: 'Falta el tema' }, 422);
  if (!reserva.pago) return json({ ok: false, error: 'Falta la forma de pago' }, 422);

  let guardada = false;

  if (env.RESERVAS) {
    await env.RESERVAS.put(`reserva:${reserva.fecha}:${reserva.id}`, JSON.stringify(reserva));
    guardada = true;
  }

  if (env.WEBHOOK_URL) {
    try {
      const r = await fetch(env.WEBHOOK_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(reserva)
      });
      if (r.ok) guardada = true;
      else console.error('Webhook respondió', r.status);
    } catch (e) {
      console.error('Webhook falló', e);
    }
  }

  console.log('RESERVA', JSON.stringify(reserva));

  // Si hay destino configurado y ninguno funcionó, avisa a la persona para que reintente
  if ((env.RESERVAS || env.WEBHOOK_URL) && !guardada) {
    return json({ ok: false, error: 'No se pudo guardar' }, 502);
  }
  return json({ ok: true, id: reserva.id });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/api/reserva') {
      if (request.method !== 'POST') return json({ ok: false, error: 'Método no permitido' }, 405);
      return guardarReserva(request, env);
    }
    return env.ASSETS.fetch(request);
  }
};
