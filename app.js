/* Lógica de la calculadora y de la reserva. Necesita config.js y datos.js cargados antes. */
{
function sumaDigitos(n){ return String(n).split('').reduce((a,d)=>a+Number(d),0); }
function calcular(d,m,a){
  const digitos = (String(d).padStart(2,'0') + String(m).padStart(2,'0') + a).split('').map(Number);
  const suma = digitos.reduce((x,y)=>x+y,0);
  const rutaArc = [suma]; let arc = suma; while(arc>22){ arc = sumaDigitos(arc); rutaArc.push(arc); }
  const rutaNum = [suma]; let num = suma; while(num>9 && ![10,11,22].includes(num)){ num = sumaDigitos(num); rutaNum.push(num); }
  const par = PAREJAS.find(p => ROM[p.rom] === arc);
  return {digitos, suma, arc, num, rutaArc, rutaNum, par};
}
function esc(t){ return String(t).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }
function pasos(ruta){ return ruta.map((v,i)=> i===0 ? String(v) : String(ruta[i-1]).split('').join(' + ') + ' = ' + v).join(' → '); }
function cartaSVG(p){
  const tam = p.arc.length > 12 ? 17 : 21;
  const ajuste = p.arc.length > 15 ? ' textLength="196" lengthAdjust="spacingAndGlyphs"' : '';
  return '<svg viewBox="0 0 300 390" role="img" aria-label="Carta '+esc(p.rom)+', '+esc(p.arc)+'">'
    + '<rect x="3" y="3" width="294" height="384" rx="8" fill="#FBF3DC" stroke="#3E4B48" stroke-width="2"></rect>'
    + '<rect x="11" y="11" width="278" height="368" rx="3" fill="none" stroke="#3E4B48" stroke-width="1"></rect>'
    + '<path d="M150 0l4 4-4 4-4-4zM150 382l4 4-4 4-4-4z" fill="#3E4B48"></path>'
    + '<path d="M78 35H122M178 35H222" stroke="#C4A55A" stroke-width="1.4"></path>'
    + '<circle cx="122" cy="35" r="2.6" fill="#C4A55A"></circle><circle cx="178" cy="35" r="2.6" fill="#C4A55A"></circle>'
    + '<text x="150" y="45" text-anchor="middle" font-family="Crimson Pro, Georgia, serif" font-size="30" fill="#3E4B48">'+esc(p.rom)+'</text>'
    + '<g fill="none" stroke="#1C1813" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">'+p.svg+'</g>'
    + '<path d="M11 334H289" stroke="#3E4B48" stroke-width="1"></path>'
    + '<path d="M24 357H46M254 357H276" stroke="#C4A55A" stroke-width="1.4"></path>'
    + '<circle cx="46" cy="357" r="2.4" fill="#C4A55A"></circle><circle cx="254" cy="357" r="2.4" fill="#C4A55A"></circle>'
    + '<text x="150" y="364" text-anchor="middle" font-family="Crimson Pro, Georgia, serif" font-weight="600" font-size="'+tam+'" letter-spacing="3" fill="#3E4B48"'+ajuste+'>'+esc(p.arc.toUpperCase())+'</text>'
    + '</svg>';
}
const $ = id => document.getElementById(id);
const may = t => t.charAt(0).toUpperCase() + t.slice(1);
function lineasProceso(r, fecha){
  const p = r.par;
  return [
    esc(fecha),
    r.digitos.join(' + ') + ' = ' + r.suma,
    'Tu carta: ' + esc(pasos(r.rutaArc)) + ' → <strong>' + esc(p.rom) + ' · ' + esc(p.arc) + '</strong>',
    'Tu número: ' + esc(pasos(r.rutaNum)) + ' → <strong>' + (r.num===22 ? '22/4' : r.num) + '</strong>'
  ];
}

/* Revelación paso a paso: la suma se escribe dígito a dígito, luego la carta, el número y los paneles uno a uno. */
let corrida = 0, ultimo = null;
const espera = ms => new Promise(res => setTimeout(res, ms));
function mostrarTodo(){
  if(!ultimo) return;
  $('res-proceso').innerHTML = lineasProceso(ultimo.r, ultimo.fecha).map(l => '<p>' + l + '</p>').join('');
  document.querySelectorAll('.revelar').forEach(b => { b.hidden = false; });
  $('saltar').hidden = true;
}
async function revelar(r, nombre, fecha){
  const id = ++corrida; ultimo = {r, fecha};
  pintar(r, nombre, fecha, false);
  if(window.matchMedia('(prefers-reduced-motion: reduce)').matches){ mostrarTodo(); return; }
  const vivo = () => id === corrida;
  const bloques = Array.from(document.querySelectorAll('.revelar'));
  bloques.forEach(b => { b.hidden = true; b.classList.remove('aparece'); });
  const proc = $('res-proceso'); proc.innerHTML = '';
  $('saltar').hidden = false;
  const L = lineasProceso(r, fecha);
  const p1 = document.createElement('p'); p1.className = 'aparece'; p1.innerHTML = L[0]; proc.appendChild(p1);
  await espera(600); if(!vivo()) return;
  const p2 = document.createElement('p'); proc.appendChild(p2);
  for(let i = 0; i < r.digitos.length; i++){
    const s = document.createElement('span'); s.className = 'digito'; s.textContent = (i ? ' + ' : '') + r.digitos[i]; p2.appendChild(s);
    await espera(280); if(!vivo()) return;
  }
  const tot = document.createElement('span'); tot.className = 'pop'; tot.textContent = ' = ' + r.suma; p2.appendChild(tot);
  await espera(800); if(!vivo()) return;
  for(const linea of [L[2], L[3]]){
    const p = document.createElement('p'); p.className = 'aparece'; p.innerHTML = linea; proc.appendChild(p);
    await espera(1000); if(!vivo()) return;
  }
  for(const b of bloques){
    b.hidden = false; b.classList.remove('aparece'); void b.offsetWidth; b.classList.add('aparece');
    if(b.id === 'b-arcano'){ const c = $('res-carta-svg'); c.classList.remove('gira'); void c.offsetWidth; c.classList.add('gira'); }
    b.scrollIntoView({behavior:'smooth', block:'nearest'});
    await espera(b.id === 'b-arcano' ? 1400 : 1000); if(!vivo()) return;
  }
  $('saltar').hidden = true;
}

function pintar(r, nombre, fecha, esEjemplo){
  const p = r.par, g = GOB[r.num], t = TAROT[r.arc];
  $('res-saludo').textContent = esEjemplo ? 'Así se ve un mapa' : (nombre ? nombre + ', este es tu mapa' : 'Este es tu mapa');
  $('res-ejemplo').hidden = !esEjemplo;
  $('res-ejemplo').textContent = 'Ejemplo: ' + fecha;
  $('res-proceso').innerHTML = lineasProceso(r, fecha).map(l => '<p>' + l + '</p>').join('');
  $('res-num-circ').textContent = r.num;
  $('res-num-titulo').textContent = 'Tu número gobernante: el ' + (r.num===22 ? '22/4' : r.num);
  $('res-num-arq').textContent = g.n;
  $('res-num-p').textContent = g.p; $('res-num-luz').textContent = g.m; $('res-num-sombra').textContent = g.c; $('res-num-d').textContent = g.d;
  $('res-carta-svg').innerHTML = cartaSVG(p);
  $('res-arc-titulo').textContent = 'Tu arcano mayor: ' + p.rom + ' · ' + p.arc;
  if(p.open){ $('res-arc-apertura').textContent = p.open; $('res-arc-apertura').hidden = false; } else { $('res-arc-apertura').hidden = true; }
  $('res-arc-etapa').textContent = p.p1;
  $('res-arc-luz').textContent = may(t.l) + '.'; $('res-arc-sombra').textContent = may(t.s) + '.'; $('res-arc-consejo').textContent = t.c;
  $('res-par-titulo').textContent = 'Lo que los une: «' + p.title + '»';
  $('res-par-texto').textContent = p.p3;
  $('res-q1').textContent = p.q1; $('res-q2').textContent = p.q2; $('res-q3').textContent = p.q3;
  $('res-resumen').textContent = p.res;
}

const dia = $('dia'), mes = $('mes'), anio = $('anio');
for(let i=1;i<=31;i++) dia.add(new Option(String(i), String(i)));
MESES.forEach((n,i)=> mes.add(new Option(n, String(i+1))));
for(let y=2012;y>=1930;y--) anio.add(new Option(String(y), String(y)));

pintar(calcular(12,7,2003), '', '12/07/2003', true);

$('formulario').addEventListener('submit', ev => {
  ev.preventDefault();
  const err = $('error'); err.hidden = true;
  const d = Number(dia.value), m = Number(mes.value), a = Number(anio.value);
  const nombre = $('nombre').value.trim();
  if(!nombre){ err.textContent = 'Escribe tu nombre para personalizar tu mapa.'; err.hidden = false; return; }
  if(!d || !m || !a){ err.textContent = 'Elige el día, el mes y el año de tu nacimiento.'; err.hidden = false; return; }
  const f = new Date(a, m-1, d);
  if(f.getFullYear()!==a || f.getMonth()!==m-1 || f.getDate()!==d){ err.textContent = 'Esa fecha no existe. Revisa el día y el mes.'; err.hidden = false; return; }
  const fecha = String(d).padStart(2,'0') + '/' + String(m).padStart(2,'0') + '/' + a;
  $('resultado').scrollIntoView({behavior:'smooth', block:'start'});
  revelar(calcular(d,m,a), nombre, fecha);
});
$('saltar').addEventListener('click', () => { corrida++; mostrarTodo(); });
/* Reserva de la consulta */
$('agendar').addEventListener('click', ev => {
  ev.preventDefault();
  const nombre = $('nombre').value.trim();
  if(nombre && !$('r-nombre').value) $('r-nombre').value = nombre;
  $('r-hola').textContent = nombre ? nombre + ', qué bueno que estás aquí' : 'qué bueno que estás aquí';
  $('reserva').hidden = false; $('reserva-form-cont').hidden = false; $('reserva-ok').hidden = true;
  $('reserva').scrollIntoView({behavior:'smooth', block:'start'});
  setTimeout(() => $('r-motivo').focus({preventScroll:true}), 500);
});
document.querySelectorAll('.tema').forEach(b => b.addEventListener('click', () => {
  const activo = b.getAttribute('aria-pressed') === 'true';
  const elegidos = document.querySelectorAll('.tema[aria-pressed="true"]').length;
  if(!activo && elegidos >= 2){ const e = $('r-error'); e.textContent = 'Puedes elegir hasta dos temas. Quita uno para elegir otro.'; e.hidden = false; return; }
  $('r-error').hidden = true;
  b.setAttribute('aria-pressed', activo ? 'false' : 'true');
}));
$('form-reserva').addEventListener('submit', async ev => {
  ev.preventDefault();
  const e = $('r-error'); e.hidden = true;
  const falla = t => { e.textContent = t; e.hidden = false; };
  const motivo = $('r-motivo').value.trim(), nombre = $('r-nombre').value.trim(), correo = $('r-correo').value.trim(), whatsapp = $('r-whatsapp').value.trim();
  const contacto = correo + (whatsapp ? ' · WhatsApp ' + whatsapp : '');
  const temas = Array.from(document.querySelectorAll('.tema[aria-pressed="true"]')).map(b => b.textContent);
  const pago = document.querySelector('input[name="pago"]:checked');
  if(motivo.length < 10) return falla('Cuéntame un poco más de tu consulta: con una o dos frases es suficiente.');
  if(!nombre) return falla('Escribe tu nombre.');
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(correo)) return falla('Escribe un correo válido: ahí te llega la confirmación de tu consulta.');
  if(whatsapp && whatsapp.replace(/\D/g,'').length < 7) return falla('Revisa tu número de WhatsApp o déjalo vacío.');
  if(!temas.length) return falla('Elige al menos un tema de tu consulta.');
  if(!pago) return falla('Elige cómo quieres pagar.');

  /* Envío al servidor (Cloudflare Pages Function: /api/reserva) */
  const boton = $('r-enviar'); boton.disabled = true; const textoBoton = boton.textContent; boton.textContent = 'Enviando…';
  const params = new URLSearchParams(location.search);
  const datos = {
    nombre, correo, whatsapp, motivo, temas, pago: pago.value,
    mapa: ultimo ? {fecha: ultimo.fecha, numero: ultimo.r.num, arcano: ultimo.r.par.rom + ' · ' + ultimo.r.par.arc} : null,
    utm: {source: params.get('utm_source') || '', medium: params.get('utm_medium') || '', campaign: params.get('utm_campaign') || ''},
    web: ''
  };
  let enviada = false;
  try{
    const res = await fetch(CONFIG.endpointReserva, {method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(datos)});
    const json = await res.json().catch(() => ({}));
    enviada = res.ok && json.ok === true;
  }catch(err){ enviada = false; }
  boton.disabled = false; boton.textContent = textoBoton;
  const numWa = String(CONFIG.whatsapp || '').replace(/\D/g, '');
  if(!enviada && !numWa){
    return falla('No pudimos enviar tu reserva. Revisa tu conexión e inténtalo de nuevo' + (CONFIG.contactoRespaldo ? ', o escríbeme a ' + CONFIG.contactoRespaldo : '') + '.');
  }
  /* Respaldo: si el servidor no respondió, la reserva se envía por WhatsApp con el mensaje ya escrito */
  const btnWa = $('ok-whatsapp');
  if(!enviada){
    const msj = 'Hola, quiero reservar la consulta exprés (' + CONFIG.precio + ').\n'
      + 'Nombre: ' + nombre + '\nContacto: ' + contacto + '\nTemas: ' + temas.join(', ')
      + '\nPago: ' + pago.value + '\nMi consulta: ' + motivo
      + (datos.mapa ? '\nMi mapa: ' + datos.mapa.fecha + ' · número ' + datos.mapa.numero + ' · ' + datos.mapa.arcano : '');
    btnWa.href = 'https://wa.me/' + numWa + '?text=' + encodeURIComponent(msj);
    btnWa.hidden = false;
  } else { btnWa.hidden = true; }

  $('ok-nombre').textContent = nombre;
  $('ok-temas').textContent = temas.join(' · ');
  $('ok-motivo').textContent = motivo;
  $('ok-contacto').textContent = contacto;
  $('ok-pago').textContent = pago.value + ' · ' + CONFIG.precio;
  const enlace = CONFIG.enlacesPago[pago.value] || '';
  const sig = {
    'PayPal': enlace ? 'Pulsa el botón para pagar con PayPal. Al confirmarse el pago, elegimos el día y la hora.' : 'Te envío el enlace de PayPal por WhatsApp o correo. Al confirmarse el pago, elegimos el día y la hora.',
    'Tarjeta de crédito o débito': enlace ? 'Pulsa el botón para pagar con tarjeta en una página segura. Al confirmarse, elegimos el día y la hora.' : 'Te envío el enlace de pago con tarjeta por WhatsApp o correo. Al confirmarse, elegimos el día y la hora.',
    'Binance (USDT)':'Te envío por WhatsApp o correo los datos para pagar en USDT. Al confirmarse, elegimos el día y la hora.',
    'Bolívares (tasa BCV)':'Te envío el monto en bolívares al cambio BCV del día y los datos de pago móvil o transferencia. Al confirmarse, elegimos el día y la hora.'
  };
  $('ok-siguiente').textContent = enviada ? sig[pago.value] : 'Último paso: pulsa el botón y envíame tu reserva por WhatsApp. El mensaje ya va escrito.';
  const btnPagar = $('ok-pagar');
  if(enlace){ btnPagar.href = enlace; btnPagar.hidden = false; } else { btnPagar.hidden = true; }
  $('reserva-form-cont').hidden = true; $('reserva-ok').hidden = false;
  $('reserva').scrollIntoView({behavior:'smooth', block:'start'});
});
$('r-volver').addEventListener('click', () => { $('reserva-ok').hidden = true; $('reserva-form-cont').hidden = false; });
}
