// NOVA HUB · Google Calendar siempre conectado.
// El permiso que Google le da a una página web dura ~1 hora y no se renueva solo: por eso el calendario «se desconectaba».
// Aquí los calendarios se comparten UNA vez (solo lectura) con la cuenta de servicio de este servidor, y esa sí renueva su llave sola.
//   POST /calendario/correo   (token de tu sesión) → correo de la cuenta de servicio, para que la app le comparta tus calendarios.
//   POST /calendario/link     (token de tu sesión) {token, ids, tz, parcial} → comprueba con TU permiso de Google que esos calendarios son tuyos
//                             (o públicos, como los festivos), que el servidor ya los puede leer, y guarda calLinks/{uid}.
//   POST /calendario/eventos  (token de tu sesión) {desde, hasta, ocultos} → tus eventos.
//   POST /calendario/unlink   (token de tu sesión) → el servidor deja de leer tus calendarios.
// Además, cada 15 min pone al día users/{uid}.gcalAgenda (hoy y 3 días), que leen el briefing y los widgets con la app cerrada.
// Tu permiso temporal de Google no se guarda. Nada de esto escribe tus datos en los registros.
import { verifyIdToken } from './widget.mjs';

const API = 'https://www.googleapis.com/calendar/v3/', ORIGIN = 'https://soobroon-beep.github.io', TZ = 'America/Mexico_City';
export const MAX_CALS = 12, DAY = 864e5;
const str = (s, n) => String(s == null ? '' : s).slice(0, n), arr = v => Array.isArray(v) ? v : [];
const zone = tz => { try { new Intl.DateTimeFormat('en-CA', {timeZone: tz}); return tz || TZ; } catch { return TZ; } };

const hits = new Map(); // límite por IP y minuto
function allowed(ip, now = Date.now()) { const h = (hits.get(ip) || []).filter(t => now - t < 60000); if (h.length >= 40) return false; h.push(now); if (hits.size > 5000) hits.clear(); hits.set(ip, h); return true; }

// Eventos de un calendario. Lanza un error con .http si Google no deja leerlo
async function eventsOf(id, desde, hasta, token, fetchFn, max = 2500) {
  const q = new URLSearchParams({timeMin: new Date(desde).toISOString(), timeMax: new Date(hasta).toISOString(), singleEvents: 'true', orderBy: 'startTime', maxResults: String(max),
    fields: 'summary,items(id,status,visibility,summary,location,htmlLink,start,end,attendees(self,responseStatus))'});
  const r = await fetchFn(`${API}calendars/${encodeURIComponent(id)}/events?${q}`, {headers: {authorization: 'Bearer ' + token}});
  if (!r.ok) { const e = new Error('calendar ' + r.status); e.http = r.status; throw e; }
  return r.json();
}
const readAll = (cals, desde, hasta, token, fetchFn) => Promise.all(cals.map(async c => {
  try { const j = await eventsOf(c.id, desde, hasta, token, fetchFn); return {id: c.id, name: c.name || str(j.summary, 80), color: c.color || '', items: arr(j.items)}; }
  catch (e) { return {id: c.id, name: c.name, color: c.color || '', error: e.http || 1}; } // un calendario que falla no tumba a los demás
}));

// Lo mismo que comparte la app en gcalAgenda: hoy y los próximos 3 días, en la zona del usuario
export function agenda(cals, tz, now = Date.now(), ocultos = []) {
  tz = zone(tz); const hid = new Set(ocultos);
  const day = ms => new Intl.DateTimeFormat('en-CA', {timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit'}).format(new Date(ms));
  const hm = ms => new Intl.DateTimeFormat('en-GB', {timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23'}).format(new Date(ms));
  const hoy = Date.parse(day(now) + 'T12:00:00Z'), days = [0, 1, 2, 3].map(i => new Date(hoy + i * DAY).toISOString().slice(0, 10)), out = [];
  for (const c of cals) for (const ev of arr(c.items)) {
    if (!ev || ev.status === 'cancelled' || !ev.start) continue;
    if (arr(ev.attendees).some(a => a.self && a.responseStatus === 'declined')) continue;
    const add = (date, start, end, id) => { if (days.includes(date) && !hid.has(id)) out.push({date, start, end, title: str(ev.summary || (ev.visibility === 'private' ? 'Evento privado' : '(Sin título)'), 120), calName: str(c.name, 60)}); };
    if (ev.start.date) { const fin = (ev.end && ev.end.date) || ''; for (const d of days) if (d >= ev.start.date && (d < fin || d === ev.start.date)) add(d, '', '', `g_${ev.id}_${d}`); continue; }
    const s = Date.parse(ev.start.dateTime), e = Date.parse((ev.end && ev.end.dateTime) || ev.start.dateTime); if (!s) continue;
    add(day(s), hm(s), day(s) === day(e) ? hm(e) : '23:59', 'g_' + ev.id);
  }
  return out.sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start)).slice(0, 60);
}

// service() → {base, H, pid} de Firestore · google() → {mail, token} de la cuenta de servicio con permiso de leer calendarios
export async function calendarioRoute(req, {service, google, decode, encode}, fetchFn = fetch, now = Date.now()) {
  const path = new URL(req.url).pathname, origin = req.headers.get('origin') || '', local = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
  const cors = {'access-control-allow-origin': local ? origin : ORIGIN, 'access-control-allow-headers': 'content-type, authorization', 'access-control-allow-methods': 'POST, OPTIONS', 'access-control-max-age': '86400', vary: 'origin'};
  const json = (o, status = 200) => new Response(JSON.stringify(o), {status, headers: {...cors, 'content-type': 'application/json', 'cache-control': 'no-store'}});
  if (req.method === 'OPTIONS') return new Response(null, {status: 204, headers: cors});
  if (!['/calendario/correo', '/calendario/link', '/calendario/eventos', '/calendario/unlink'].includes(path)) return json({error: 'No existe'}, 404);
  if (req.method !== 'POST') return json({error: 'Usa POST'}, 405);
  if (!allowed(req.headers.get('cf-connecting-ip') || 'x')) return json({error: 'Demasiados intentos seguidos; espera un minuto'}, 429);
  const raw = await req.text(); if (raw.length > 60000) return json({error: 'Demasiado largo'}, 413);
  let body; try { body = JSON.parse(raw || '{}') || {}; } catch { return json({error: 'JSON inválido'}, 400); }
  const sv = await service(); if (!sv) return json({error: 'Servidor sin configurar'}, 503);
  const {base, H, pid} = sv, bearer = (/^Bearer (.+)$/.exec(req.headers.get('authorization') || '') || [])[1] || '';
  const uid = await verifyIdToken(bearer, pid, fetchFn, now); if (!uid) return json({error: 'Sesión no válida: vuelve a iniciar sesión'}, 401);
  const url = `${base}/calLinks/${uid}`;
  const save = o => fetchFn(`${url}?${Object.keys(o).map(k => 'updateMask.fieldPaths=' + k).join('&')}`, {method: 'PATCH', headers: H, body: JSON.stringify({fields: Object.fromEntries(Object.entries(o).map(([k, v]) => [k, encode(v)]))})});

  if (path === '/calendario/unlink') { const r = await fetchFn(url, {method: 'DELETE', headers: H}); return r.ok || r.status === 404 ? json({ok: true}) : json({error: 'No se pudo desconectar'}, 502); }
  if (path === '/calendario/correo') return json({mail: (await google()).mail});

  if (path === '/calendario/link') {
    const ids = new Set(arr(body.ids).slice(0, MAX_CALS).map(String)); if (!ids.size || !body.token) return json({error: 'Faltan calendarios'}, 400);
    const l = await fetchFn(`${API}users/me/calendarList?minAccessRole=reader&maxResults=250`, {headers: {authorization: 'Bearer ' + String(body.token)}});
    if (!l.ok) return json({error: 'Google no dio permiso al calendario'}, 403);
    const mine = arr((await l.json()).items).filter(c => c && ids.has(c.id)), {token} = await google(), cals = [], fuera = [];
    await Promise.all(mine.map(async c => {
      const name = str(c.summaryOverride || c.summary, 80);
      try {
        // Uno que no es tuyo solo se queda fijo si es público: si te quitan el acceso, este servidor tampoco debe seguir leyéndolo
        if (c.accessRole !== 'owner' && !(await fetchFn(`https://calendar.google.com/calendar/ical/${encodeURIComponent(c.id)}/public/basic.ics`, {method: 'HEAD'})).ok) throw new Error('ajeno');
        await eventsOf(c.id, now, now + DAY, token, fetchFn, 1);
        cals.push({id: c.id, name, color: str(c.backgroundColor, 20)});
      } catch { fuera.push({id: c.id, name, propio: c.accessRole === 'owner'}); }
    }));
    // Si falta alguno tuyo no se guarda (Google tarda unos segundos en aplicar el permiso y la app reintenta). Con parcial:true, el
    // último intento, basta con que se pueda leer al menos uno tuyo: nunca se queda «conectado» solo con los festivos
    const propios = mine.filter(c => c.accessRole === 'owner').length, faltan = fuera.filter(c => c.propio).length;
    if (!cals.length || (faltan && !(body.parcial === true && faltan < propios))) return json({ok: false, fuera});
    cals.sort((a, b) => a.name.localeCompare(b.name));
    if (!(await save({at: now, cals, tz: zone(str(body.tz, 60)), agendaAt: 0})).ok) return json({error: 'No se pudo guardar la conexión'}, 502);
    return json({ok: true, cals: cals.map(c => c.name), fuera});
  }

  /* ── /calendario/eventos ── */
  const g = await fetchFn(url, {headers: H}); if (g.status === 404) return json({linked: false}); if (!g.ok) return json({error: 'La nube no respondió'}, 502);
  const f = (await g.json()).fields || {}, cals = arr(decode(f.cals)), old = arr(decode(f.ocultos)); if (!cals.length) return json({linked: false});
  const desde = Math.max(Number(body.desde) || now - DAY, now - 62 * DAY), hasta = Math.min(Number(body.hasta) || now + 90 * DAY, now + 370 * DAY); if (!(hasta > desde)) return json({error: 'Fechas no válidas'}, 400);
  const ocultos = [...new Set([...old, ...arr(body.ocultos).map(x => str(x, 200))])].slice(-500); // lo que ocultas en Nova Hub tampoco sale en el briefing ni en los widgets
  if (ocultos.some(x => !old.includes(x))) await save({ocultos, agendaAt: 0});
  const out = await readAll(cals, desde, hasta, (await google()).token, fetchFn);
  if (out.every(c => c.error) && !out.some(c => c.error === 403 || c.error === 404)) return json({error: 'Google no respondió'}, 502);
  return json({linked: true, cals: out});
}

// Ronda del servidor: pone al día gcalAgenda con la app cerrada. Solo escribe ese campo, y solo si cambió o pasó de día
export async function calendarioTick({service, google, decode, encode}, fetchFn = fetch, now = Date.now(), limit = 2) {
  const {base, H} = await service(), r = await fetchFn(`${base}/calLinks?pageSize=100`, {headers: H}); if (!r.ok) throw new Error('calLinks ' + r.status);
  const links = arr((await r.json()).documents).map(d => { const o = {uid: d.name.split('/').pop()}; for (const [k, v] of Object.entries(d.fields || {})) o[k] = decode(v); return o; })
    .filter(l => arr(l.cals).length).sort((a, b) => (a.agendaAt || 0) - (b.agendaAt || 0)).slice(0, limit);
  if (!links.length) return 0;
  const {token} = await google(); let n = 0;
  const patch = (doc, o) => fetchFn(`${base}/${doc}?${Object.keys(o).map(k => 'updateMask.fieldPaths=' + k).join('&')}&currentDocument.exists=true`, {method: 'PATCH', headers: H, body: JSON.stringify({fields: Object.fromEntries(Object.entries(o).map(([k, v]) => [k, encode(v)]))})});
  for (const l of links) {
    const out = await readAll(l.cals, now - 2 * DAY, now + 5 * DAY, token, fetchFn), bien = !out.some(c => c.error);
    let sig = l.sig || '';
    if (bien) { // si un calendario no contestó, se deja la agenda anterior: nunca se borra una cita por un fallo
      const events = agenda(out, l.tz, now, arr(l.ocultos)), hoy = new Intl.DateTimeFormat('en-CA', {timeZone: zone(l.tz)}).format(new Date(now));
      const s = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(hoy + JSON.stringify(events))))].map(b => b.toString(16).padStart(2, '0')).join('');
      if (s !== sig) { const p = await patch('users/' + l.uid, {gcalAgenda: {at: now, events}}); if (p.ok) { sig = s; n++; } }
    }
    await patch('calLinks/' + l.uid, {agendaAt: now, sig});
  }
  return n;
}
