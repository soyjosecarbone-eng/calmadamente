/**
 * Cloudflare Worker · Tu mapa en calma (Calmadamente)
 * - Sirve la página (archivos estáticos).
 * - POST /api/reserva: recibe la reserva de la consulta exprés y
 *     1. la guarda en Workers KV (enlace RESERVAS), siempre que exista;
 *     2. crea o actualiza el contacto en Systeme.io y le pone la etiqueta
 *        SYSTEME_TAG (por defecto «IM01-reserva»), si existe el secreto SYSTEME_API_KEY;
 *     3. la reenvía a WEBHOOK_URL, si existe (Make, Zapier, n8n…).
 */

const TEMAS_VALIDOS = [
  'Emprendimiento', 'Decisiones de vida', 'Relación sentimental', 'Saber del ex',
  'Vida profesional', 'Autodescubrimiento', 'Crecimiento espiritual (dones)',
  'Sociedades mercantiles y empresas'
];
const PAGOS_VALIDOS = ['PayPal', 'Tarjeta de crédito o débito', 'Binance (USDT)', 'Bolívares (tasa BCV)'];
const SYSTEME = 'https://api.systeme.io/api';

const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
  });

const texto = (v, max) => String(v ?? '').trim().slice(0, max);
const esCorreo = c => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(c);

/* ---------- Systeme.io ---------- */
async function systeme(env, method, path, body) {
  const r = await fetch(SYSTEME + path, {
    method,
    headers: {
      'X-API-Key': env.SYSTEME_API_KEY,
      'Content-Type': method === 'PATCH' ? 'application/merge-patch+json' : 'application/json',
      'Accept': 'application/json'
    },
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await r.json().catch(() => ({}));
  return { ok: r.ok, status: r.status, data };
}

async function idEtiqueta(env, nombre) {
  const lista = await systeme(env, 'GET', '/tags?limit=100&query=' + encodeURIComponent(nombre));
  const existente = (lista.data.items || []).find(t => t.name === nombre);
  if (existente) return existente.id;
  const nueva = await systeme(env, 'POST', '/tags', { name: nombre });
  if (!nueva.ok) throw new Error('etiqueta ' + nueva.status + ' ' + JSON.stringify(nueva.data).slice(0, 300));
  return nueva.data.id;
}

async function enviarASysteme(env, r) {
  const campos = [{ slug: 'first_name', value: r.nombre }];
  if (r.whatsapp) campos.push({ slug: 'phone_number', value: r.whatsapp });

  // 1. Crear el contacto; si ya existe, buscarlo por correo
  let id;
  const creado = await systeme(env, 'POST', '/contacts', { email: r.correo, locale: 'es', fields: campos });
  if (creado.ok) {
    id = creado.data.id;
  } else {
    const buscado = await systeme(env, 'GET', '/contacts?limit=10&email=' + encodeURIComponent(r.correo));
    const c = (buscado.data.items || []).find(x => (x.email || '').toLowerCase() === r.correo.toLowerCase());
    if (!c) throw new Error('contacto ' + creado.status + ' ' + JSON.stringify(creado.data).slice(0, 300));
    id = c.id;
  }

  // 2. Ponerle la etiqueta (dispara las automatizaciones de Systeme.io)
  const tagId = await idEtiqueta(env, env.SYSTEME_TAG || 'IM01-reserva');
  const t = await systeme(env, 'POST', `/contacts/${id}/tags`, { tagId });
  if (!t.ok && t.status !== 422) throw new Error('etiquetar ' + t.status + ' ' + JSON.stringify(t.data).slice(0, 300));
  return id;
}

/* ---------- Reserva ---------- */
async function guardarReserva(request, env, ctx) {
  let d;
  try { d = await request.json(); } catch { return json({ ok: false, error: 'Formato no válido' }, 400); }

  // Trampa anti-bots: el campo «web» debe llegar vacío
  if (d.web) return json({ ok: true });

  const reserva = {
    id: crypto.randomUUID(),
    fecha: new Date().toISOString(),
    nombre: texto(d.nombre, 80),
    correo: texto(d.correo, 120).toLowerCase(),
    whatsapp: texto(d.whatsapp, 40),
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
  if (!esCorreo(reserva.correo)) return json({ ok: false, error: 'Falta un correo válido' }, 422);
  if (!reserva.temas.length) return json({ ok: false, error: 'Falta el tema' }, 422);
  if (!reserva.pago) return json({ ok: false, error: 'Falta la forma de pago' }, 422);

  console.log('RESERVA', JSON.stringify(reserva));
  let guardada = false;
  let estadoSysteme = 'sin clave';

  // 1. Base de datos de Cloudflare (no se pierde ninguna)
  if (env.RESERVAS) {
    try {
      await env.RESERVAS.put(`reserva:${reserva.fecha}:${reserva.id}`, JSON.stringify(reserva));
      guardada = true;
    } catch (e) { console.error('KV falló', e); }
  }

  // 2. Systeme.io
  if (env.SYSTEME_API_KEY) {
    try {
      const contactoId = await enviarASysteme(env, reserva);
      console.log('Systeme.io OK, contacto', contactoId);
      estadoSysteme = 'ok';
      guardada = true;
    } catch (e) { estadoSysteme = 'error: ' + e.message; console.error('Systeme.io falló:', e.message); }
  }

  // 3. Webhook opcional (en segundo plano)
  if (env.WEBHOOK_URL) {
    const envio = fetch(env.WEBHOOK_URL, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(reserva)
    }).catch(e => console.error('Webhook falló', e));
    if (ctx) ctx.waitUntil(envio);
  }

  // Si había destino y ninguno funcionó, la página ofrece el respaldo por WhatsApp
  if ((env.RESERVAS || env.SYSTEME_API_KEY) && !guardada) {
    return json({ ok: false, error: 'No se pudo guardar' }, 502);
  }
  return json({ ok: true, id: reserva.id, systeme: estadoSysteme });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname === '/api/reserva') {
      if (request.method !== 'POST') return json({ ok: false, error: 'Método no permitido' }, 405);
      return guardarReserva(request, env, ctx);
    }
    return env.ASSETS.fetch(request);
  }
};
