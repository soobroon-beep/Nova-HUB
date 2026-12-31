// NOVA HUB · Widget de la pantalla de inicio → Bandeja de entrada.
// El widget no puede iniciar sesión con Google, así que se conecta UNA vez desde la app:
//   1) GET  /widget/new     → da al widget una llave al azar (se queda solo en el widget) y su huella SHA-256 (id).
//   2) El widget abre NOVA HUB con ?action=widget&id=<huella>. La app, con tu sesión, confirma y llama:
//      POST /widget/link    (Authorization: token de tu sesión) → guarda widgetLinks/{huella} = tu cuenta.
//   3) POST /widget/inbox   (Authorization: llave del widget) {text, id} → agrega el texto a users/{uid}.inbox.
//   GET /widget/status → {linked, count}.   POST /widget/unlink (token de tu sesión) → desconecta todos tus widgets.
// La llave solo sirve para AGREGAR a la Bandeja y saber cuántas cosas hay: no lee tus notas ni nada más.
// Widget «Mis pendientes»: si al conectar aceptas el permiso de lectura (link con read:true), su llave también puede pedir
//   GET /widget/resumen → recordatorios de hoy y mañana, tareas sin hacer, hábitos que faltan y cuántas cosas hay en la Bandeja (nunca notas ni diario).
//   GET /widget/quien   → huella de tu correo, para que el servidor de Nova Agents compruebe que el widget es tuyo.
// En Firestore solo se guarda la huella, nunca la llave.

export const MAX_TEXT = 4000, MAX_LINKS = 10;
const ORIGIN = 'https://soobroon-beep.github.io';
const JWKS = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
const enc = new TextEncoder();
const b64uBytes = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
export const fingerprint = async key => hex(await crypto.subtle.digest('SHA-256', enc.encode(key)));

/* ── Resumen de pendientes (solo lectura) ── */
const cut = (s, n) => { s = String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s; };
const arr = v => Array.isArray(v) ? v.filter(x => x && typeof x === 'object') : [];
export function resumen(u, now = Date.now()) {
  let tz = typeof u.tz === 'string' && u.tz ? u.tz : 'America/Mexico_City';
  const day = ms => new Intl.DateTimeFormat('en-CA', {timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit'}).format(new Date(ms));
  try { day(now); } catch { tz = 'America/Mexico_City'; }
  const hoy = day(now), man = day(now + 864e5);
  // Las fechas de los recordatorios van sin zona («2026-12-23T18:00» = hora local)
  const rec = arr(u.reminders).filter(r => !r.hecho && typeof r.datetime === 'string' && (r.datetime.slice(0, 10) === hoy || r.datetime.slice(0, 10) === man))
    .sort((a, b) => a.datetime < b.datetime ? -1 : 1).slice(0, 12).map(r => ({t: cut(r.title || 'Recordatorio', 90), f: r.datetime.slice(0, 16)}));
  const proy = arr(u.projects).filter(p => (p.status || 'active') === 'active').map(p => {
    const left = arr(p.tasks).filter(t => !t.done && String(t.title || t.text || '').trim());
    return {n: cut(p.name || 'Proyecto', 60), c: left.length, t: left.length ? cut(left[0].title || left[0].text, 90) : '', due: typeof p.due === 'string' ? p.due.slice(0, 10) : '', up: Date.parse(p.updatedAt || p.createdAt || '') || 0};
  }).filter(p => p.c).sort((a, b) => (a.due || '9') < (b.due || '9') ? -1 : (a.due || '9') > (b.due || '9') ? 1 : b.up - a.up);
  const hab = arr(u.habits), hecho = h => (Array.isArray(h.logs) ? h.logs : []).some(l => String(typeof l === 'string' ? l : (l && (l.date || l.day)) || '').slice(0, 10) === hoy);
  return {hoy, rec, tareas: proy.reduce((a, p) => a + p.c, 0), proy: proy.slice(0, 12).map(({up, ...p}) => p), hab: hab.filter(h => !hecho(h)).slice(0, 12).map(h => cut(h.name || 'Hábito', 60)), habTotal: hab.length, habFaltan: hab.filter(h => !hecho(h)).length, bandeja: arr(u.inbox).length};
}

const hits = new Map(); // límite por IP y minuto
function allowed(ip, now = Date.now()) { const h = (hits.get(ip) || []).filter(t => now - t < 60000); if (h.length >= 40) return false; h.push(now); if (hits.size > 5000) hits.clear(); hits.set(ip, h); return true; }

// Comprueba el token de sesión de Firebase (firma de Google, proyecto y vigencia) y devuelve el uid, o null
let jwksCache = null;
export const verifyIdToken = async (...a) => { const c = await verifySession(...a); return c ? c.sub : null; };
export async function verifySession(token, pid, fetchFn = fetch, now = Date.now()) {
  try {
    const [h, p, s] = String(token || '').split('.'); if (!s) return null;
    const head = JSON.parse(new TextDecoder().decode(b64uBytes(h))), c = JSON.parse(new TextDecoder().decode(b64uBytes(p))), sec = now / 1000;
    if (head.alg !== 'RS256' || c.aud !== pid || c.iss !== 'https://securetoken.google.com/' + pid || !c.sub || typeof c.sub !== 'string' || c.sub.includes('/')) return null;
    if (!(c.exp > sec - 30) || !(c.iat < sec + 300)) return null;
    let jwk = jwksCache && now - jwksCache.at < 3600000 ? jwksCache.keys.find(k => k.kid === head.kid) : null;
    if (!jwk) { const r = await fetchFn(JWKS); if (!r.ok) return null; jwksCache = {at: now, keys: (await r.json()).keys || []}; jwk = jwksCache.keys.find(k => k.kid === head.kid); }
    if (!jwk) return null;
    const key = await crypto.subtle.importKey('jwk', {kty: jwk.kty, n: jwk.n, e: jwk.e, alg: 'RS256', ext: true}, {name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256'}, false, ['verify']);
    return await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64uBytes(s), enc.encode(h + '.' + p)) ? c : null;
  } catch { return null; }
}

// service() → {base, H, pid}; decode/encode: valores tipados de Firestore (vienen de reminders.mjs)
export async function widgetRoute(req, {service, decode, encode}, fetchFn = fetch, now = Date.now()) {
  const path = new URL(req.url).pathname, origin = req.headers.get('origin') || '';
  const local = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
  const cors = {'access-control-allow-origin': local ? origin : ORIGIN, 'access-control-allow-headers': 'content-type, authorization', 'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-max-age': '86400', vary: 'origin'};
  const json = (o, status = 200) => new Response(JSON.stringify(o), {status, headers: {...cors, 'content-type': 'application/json', 'cache-control': 'no-store'}});
  if (req.method === 'OPTIONS') return new Response(null, {status: 204, headers: cors});
  if (!allowed(req.headers.get('cf-connecting-ip') || 'x')) return json({error: 'Demasiados intentos seguidos; espera un minuto'}, 429);
  if (path === '/widget/new' && req.method === 'GET') { const key = hex(crypto.getRandomValues(new Uint8Array(32))); return json({key, id: await fingerprint(key)}); }

  const bearer = (/^Bearer (.+)$/.exec(req.headers.get('authorization') || '') || [])[1] || '';
  if (!bearer) return json({error: 'Falta autorización'}, 401);
  let body = {};
  if (req.method === 'POST') { const raw = await req.text(); if (raw.length > 20000) return json({error: 'Texto demasiado largo'}, 413); try { body = JSON.parse(raw || '{}') || {}; } catch { return json({error: 'JSON inválido'}, 400); } }
  const sv = await service(); if (!sv) return json({error: 'Servidor sin configurar'}, 503);
  const {base, H, pid} = sv, root = base.replace(/\/documents$/, ''), docName = p => `projects/${pid}/databases/(default)/documents/${p}`;
  const call = async (url, init = {}) => { const r = await fetchFn(url, {...init, headers: H}); const j = await r.json().catch(() => ({})); return {ok: r.ok, status: r.status, j}; };

  /* ── Desde la app, con tu sesión ── */
  if (path === '/widget/link' || path === '/widget/unlink') {
    if (req.method !== 'POST') return json({error: 'Usa POST'}, 405);
    const who = await verifySession(bearer, pid, fetchFn, now), uid = who && who.sub; if (!uid) return json({error: 'Sesión no válida: vuelve a iniciar sesión'}, 401);
    const link = path === '/widget/link', id = String(body.id || ''); if (link && !/^[0-9a-f]{64}$/.test(id)) return json({error: 'Código de widget no válido'}, 400);
    const q = await call(`${root}/documents:runQuery`, {method: 'POST', body: JSON.stringify({structuredQuery: {from: [{collectionId: 'widgetLinks'}], where: {fieldFilter: {field: {fieldPath: 'uid'}, op: 'EQUAL', value: {stringValue: uid}}}, limit: 50}})});
    if (!q.ok) return json({error: 'No se pudo leer la conexión'}, 502);
    const mine = (Array.isArray(q.j) ? q.j : []).map(x => x.document).filter(Boolean).map(d => ({name: d.name, at: decode((d.fields || {}).at) || 0})).filter(d => !link || !d.name.endsWith('/' + id)).sort((a, b) => b.at - a.at);
    const writes = mine.slice(link ? MAX_LINKS - 1 : 0).map(d => ({delete: d.name})); // se conservan los últimos widgets conectados
    if (link) {
      const cur = await call(`${base}/widgetLinks/${id}`); // una huella ya conectada a otra cuenta no se puede tomar
      if (!cur.ok && cur.status !== 404) return json({error: 'No se pudo leer la conexión'}, 502);
      if (cur.ok && decode((cur.j.fields || {}).uid) !== uid) return json({error: 'Ese widget ya está conectado a otra cuenta'}, 409);
      writes.unshift({update: {name: docName('widgetLinks/' + id), fields: {uid: encode(uid), at: encode(now), ...(body.read === true ? {read: encode(true), ...(who.email && who.email_verified === true ? {mail: encode(await fingerprint(String(who.email).toLowerCase()))} : {})} : {})}}, ...(cur.ok ? {} : {currentDocument: {exists: false}})});
    }
    if (writes.length) { const c = await call(`${root}/documents:commit`, {method: 'POST', body: JSON.stringify({writes})}); if (!c.ok) return json({error: 'No se pudo guardar la conexión'}, 502); }
    return json({ok: true});
  }

  /* ── Desde el widget, con su llave ── */
  if (!['/widget/status', '/widget/inbox', '/widget/resumen', '/widget/quien'].includes(path)) return json({error: 'No existe'}, 404);
  if (req.method !== (path === '/widget/inbox' ? 'POST' : 'GET')) return json({error: 'Método no permitido'}, 405);
  if (!/^[0-9a-f]{64}$/.test(bearer)) return json({error: 'Llave no válida'}, 401);
  const l = await call(`${base}/widgetLinks/${await fingerprint(bearer)}`);
  if (!l.ok && l.status !== 404) return json({error: 'La nube no respondió'}, 502);
  const uid = l.ok ? decode((l.j.fields || {}).uid) : null;
  if (path === '/widget/resumen' || path === '/widget/quien') { // solo llaves con permiso de lectura
    const read = !!uid && decode((l.j.fields || {}).read) === true;
    if (!read) return json({linked: !!uid, read: false});
    if (path === '/widget/quien') return json({linked: true, read: true, mail: decode((l.j.fields || {}).mail) || ''});
    const g = await call(`${base}/users/${uid}?` + ['reminders', 'projects', 'habits', 'inbox', 'tz'].map(f => 'mask.fieldPaths=' + f).join('&')); if (!g.ok) return json({error: 'La nube no respondió'}, 502);
    const u = {}; for (const [k, v] of Object.entries(g.j.fields || {})) u[k] = decode(v);
    return json({linked: true, read: true, ...resumen(u, now)});
  }
  if (path === '/widget/status') {
    if (!uid) return json({linked: false, count: 0});
    const g = await call(`${base}/users/${uid}?mask.fieldPaths=inbox`); if (!g.ok) return json({error: 'La nube no respondió'}, 502);
    return json({linked: true, count: (decode((g.j.fields || {}).inbox) || []).length});
  }
  if (!uid) return json({error: 'Widget sin conectar', linked: false}, 403);
  const text = String(body.text || '').trim().slice(0, MAX_TEXT); if (!text) return json({error: 'Texto vacío'}, 400);
  const id = Number.isSafeInteger(body.id) && Math.abs(body.id - now) < 864e5 ? body.id : now; // mismo id al reintentar = no se duplica
  const name = docName('users/' + uid);
  for (let attempt = 0; attempt < 4; attempt++) {
    const tr = await call(`${root}/documents:beginTransaction`, {method: 'POST', body: '{}'}); if (!tr.ok) break;
    const g = await call(`https://firestore.googleapis.com/v1/${name}?transaction=${encodeURIComponent(tr.j.transaction)}&mask.fieldPaths=inbox`); if (!g.ok) break;
    const prev = (((g.j.fields || {}).inbox || {}).arrayValue || {}).values || []; // valores tal cual: no se reescribe lo que ya había
    if (prev.some(v => (decode(v) || {}).id === id)) { await call(`${root}/documents:rollback`, {method: 'POST', body: JSON.stringify({transaction: tr.j.transaction})}); return json({ok: true, count: prev.length}); }
    const values = [encode({id, text, source: 'widget', createdAt: new Date(now).toISOString()}), ...prev];
    // _deviceId/_at: así la app abierta en el mismo celular no lo confunde con su propio guardado y lo muestra al momento
    const fields = {inbox: {arrayValue: {values}}, _at: encode(now), _deviceId: encode('widget')};
    const c = await call(`${root}/documents:commit`, {method: 'POST', body: JSON.stringify({transaction: tr.j.transaction, writes: [{update: {name, fields}, updateMask: {fieldPaths: Object.keys(fields)}, currentDocument: {exists: true}}]})});
    if (c.ok) return json({ok: true, count: values.length});
    if (!/ABORTED|contention/i.test(JSON.stringify(c.j))) { console.error('widget', c.status, JSON.stringify(c.j).slice(0, 200)); break; }
  }
  return json({error: 'No se pudo guardar en la Bandeja'}, 502);
}
