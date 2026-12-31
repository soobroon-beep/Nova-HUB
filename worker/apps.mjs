// NOVA HUB · sección «Apps»: qué ha avanzado cada una y qué falta.
// Todo sale de lo que Claude, ChatGPT y Gemini guardan en tu Neural Brain (users/{uid}/brains/ias/charlas; lo escribe ias.mjs).
//   POST /apps/novedades  (token de tu sesión de Nova Hub) → tus proyectos: últimos avances, pendientes y días con actividad.
//   POST /apps/pendiente  (token de tu sesión de Nova Hub) {proyecto, t, ok, at} → marca un pendiente como hecho, o deshace esa marca.
// Tu cuenta de Neural Brain se reconoce solo por un enlace que escribió el servidor: el de tu widget de Zelda (widgetLinksIA.hub) o la huella
// de tu correo que ancla brain-sync.js (sync/novahub.mail). El correo que escribe una app nunca basta. Los registros no llevan datos.
import { verifySession } from './widget.mjs';
import { similar, textOf, NB_PID } from './ias.mjs';

const NB = `https://firestore.googleapis.com/v1/projects/${NB_PID}/databases/(default)/documents`, ORIGIN = 'https://soobroon-beep.github.io', TZ = 'America/Mexico_City', DAY = 864e5;
const clip = (s, n) => { s = String(s == null ? '' : s).trim(); return s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s; };
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
const day = ms => new Intl.DateTimeFormat('en-CA', {timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit'}).format(new Date(ms));
const arr = v => Array.isArray(v) ? v : [];
const mismo = (a, b) => norm(a) === norm(b) || similar(a, b) > .6;
export const huella = async email => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('nb-correo:' + String(email).trim().toLowerCase())))].map(b => b.toString(16).padStart(2, '0')).join('');

// Las conversaciones (de la más nueva a la más vieja) → un resumen por proyecto. Lo que se repite en varias cuenta una sola vez, y si en la
// más nueva ya está hecho, no vuelve a salir por una vieja.
export function proyectos(L, now = Date.now()) {
  const P = new Map();
  for (const c of L) { if (!c.sum || !c.proyecto || !c.at) continue; const k = norm(c.proyecto); if (!P.has(k)) P.set(k, {n: clip(c.proyecto, 60), c: []}); P.get(k).c.push(c); }
  return [...P.values()].slice(0, 24).map(({n, c}) => {
    const pend = [], ya = []; let hechos = 0;
    for (const x of c) for (const p of arr(x.pendientes)) {
      if (!p || !p.t) continue;
      if (p.ok) { if (now - (Number(p.okAt) || 0) < 7 * DAY && !ya.some(t => mismo(t, p.t))) hechos++; ya.push(p.t); }
      else if (!pend.some(y => mismo(y.t, p.t)) && !ya.some(t => norm(t) === norm(p.t))) pend.push({t: clip(p.t, 300), at: Number(x.at)});
    }
    const dias = {}; for (const x of c) if (now - x.at < 15 * DAY) { const d = day(x.at); dias[d] = (dias[d] || 0) + 1; }
    return {n, at: Number(c[0].at), nov: c.slice(0, 12).map(x => ({id: x.id, t: clip(x.title, 140), r: clip(x.resumen, 900), d: arr(x.decisiones).slice(0, 5).map(t => clip(t, 220)), ia: String(x.ia || 'otra'), at: Number(x.at)})), pend: pend.slice(0, 25), hechos, dias};
  }).sort((a, b) => b.at - a.at);
}

const hits = new Map();
function allowed(k, now) { const h = (hits.get(k) || []).filter(t => now - t < 60000); if (h.length >= 40) return false; h.push(now); if (hits.size > 5000) hits.clear(); hits.set(k, h); return true; }

export async function appsRoute(req, {service, decode, encode}, fetchFn = fetch, now = Date.now()) {
  const path = new URL(req.url).pathname.replace(/\/$/, ''), origin = req.headers.get('origin') || '', local = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
  const cors = {'access-control-allow-origin': local ? origin : ORIGIN, 'access-control-allow-headers': 'content-type, authorization', 'access-control-allow-methods': 'POST, OPTIONS', 'access-control-max-age': '86400', vary: 'origin'};
  const json = (o, status = 200) => new Response(JSON.stringify(o), {status, headers: {...cors, 'content-type': 'application/json', 'cache-control': 'no-store'}});
  if (req.method === 'OPTIONS') return new Response(null, {status: 204, headers: cors});
  if (!['/apps/novedades', '/apps/pendiente'].includes(path)) return json({error: 'No existe'}, 404); if (req.method !== 'POST') return json({error: 'Método no permitido'}, 405);
  if (!allowed(req.headers.get('cf-connecting-ip') || 'x', now)) return json({error: 'Demasiadas consultas; espera un minuto'}, 429);
  const raw = await req.text(); if (raw.length > 4000) return json({error: 'Demasiado grande'}, 413); let body; try { body = JSON.parse(raw || '{}') || {}; } catch { return json({error: 'JSON inválido'}, 400); }
  const bearer = (/^Bearer (.+)$/.exec(req.headers.get('authorization') || '') || [])[1] || '', sv = await service(); if (!sv) return json({error: 'Servidor sin configurar'}, 503);
  const {base, H, pid} = sv, who = bearer && await verifySession(bearer, pid, fetchFn, now), uid = who && who.sub; if (!uid) return json({error: 'Sesión no válida: vuelve a iniciar sesión'}, 401);
  const flat = d => { const o = {}; for (const [k, v] of Object.entries(d.fields || {})) o[k] = decode(v); o.id = String(d.name || '').split('/').pop(); return o; };
  const query = async (root, q) => { const r = await fetchFn(`${root}:runQuery`, {method: 'POST', headers: H, body: JSON.stringify({structuredQuery: q})}); if (!r.ok) throw new Error('lectura ' + r.status); return arr(await r.json()).map(x => x.document).filter(Boolean).map(flat); };
  const eq = (col, f, v, limit) => ({from: [{collectionId: col}], where: {fieldFilter: {field: {fieldPath: f}, op: 'EQUAL', value: {stringValue: v}}}, limit});

  let nb = '';
  try {
    const l = (await query(base, eq('widgetLinksIA', 'hub', uid, 20))).filter(x => /^[\w-]+$/.test(x.uid || '')).sort((a, b) => (Number(b.at) || 0) - (Number(a.at) || 0)); nb = l.length ? l[0].uid : '';
    if (!nb && who.email && who.email_verified === true) {
      const mail = await huella(who.email);
      for (const u of await query(NB, eq('users', 'email', String(who.email), 5))) { const r = await fetchFn(`${NB}/users/${u.id}/sync/novahub?mask.fieldPaths=mail`, {headers: H}); if (r.ok && flat(await r.json()).mail === mail) { nb = u.id; break; } }
    }
  } catch { return json({error: 'La nube no respondió'}, 502); }
  if (!nb) return json({ok: true, linked: false, proyectos: []});

  const root = `${NB}/users/${nb}/brains/ias`;
  let L; try { L = await query(root, {select: {fields: ['title', 'proyecto', 'resumen', 'decisiones', 'pendientes', 'at', 'ia', 'sum'].map(fieldPath => ({fieldPath}))}, from: [{collectionId: 'charlas'}], orderBy: [{field: {fieldPath: 'at'}, direction: 'DESCENDING'}], limit: 250}); } catch { return json({error: 'La nube no respondió'}, 502); }
  if (path === '/apps/novedades') return json({ok: true, linked: true, at: now, proyectos: proyectos(L, now)});

  // Marcar o desmarcar: el mismo pendiente puede estar en varias conversaciones del proyecto
  const t = String(body.t || '').trim().slice(0, 400), pq = norm(body.proyecto), hecho = body.ok !== false, sello = Number(body.at) || 0; if (!t || !pq || (!hecho && !sello)) return json({error: 'Falta el pendiente'}, 400);
  const writes = [];
  for (const c of L) {
    if (norm(c.proyecto) !== pq) continue; let hit = false;
    const p = arr(c.pendientes).map(x => { if (!x || !x.t) return x; const va = hecho ? !x.ok && mismo(t, clip(x.t, 300)) : x.ok && Number(x.okAt) === sello && mismo(t, clip(x.t, 300)); if (!va) return x; hit = true; return hecho ? {...x, ok: true, okAt: now} : {t: x.t, ok: false}; });
    if (hit) { const f = {pendientes: p, estado: p.some(x => x && !x.ok) ? 'abierta' : 'terminada', text: textOf({...c, pendientes: p}), sync: now}; writes.push({update: {name: `projects/${NB_PID}/databases/(default)/documents/users/${nb}/brains/ias/charlas/${c.id}`, fields: Object.fromEntries(Object.entries(f).map(([k, v]) => [k, encode(v)]))}, updateMask: {fieldPaths: Object.keys(f)}, currentDocument: {exists: true}}); }
  }
  if (!writes.length) return json({error: 'Ese pendiente ya cambió; actualiza la lista'}, 409);
  const r = await fetchFn(`${NB}:commit`, {method: 'POST', headers: H, body: JSON.stringify({writes})}); if (!r.ok) return json({error: 'No se pudo guardar; inténtalo otra vez'}, 502);
  return json({ok: true, at: now, n: writes.length});
}
