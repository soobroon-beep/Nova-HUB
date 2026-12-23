// Pruebas del widget «Zelda» (worker/widget-ia.mjs) con Firebase e IA simulados.
const test = require('node:test'), assert = require('node:assert');
const PID = 'nova-hub-2a8a0', NBP = 'neural-brain-148a4', BASE = `https://firestore.googleapis.com/v1/projects/${PID}/databases/(default)/documents`, NOW = Date.parse('2026-12-23T19:30:00Z');
const {subtle} = globalThis.crypto, b64 = x => Buffer.from(x).toString('base64url');
const MD = '### Lo que avanzaste\n- **Vortex:** nuevo screener\n### Trading y bots\n* Nova 1 hora mejora\n### Lo que viene\n1. Cita a las 3\n### Una sugerencia para hoy\nTermina el [reel](https://x.com)\n[[accion]]{"tipo":"recordar"}[[/accion]]';
async function setup() {
  const W = await import('../worker/widget-ia.mjs'), V = await import('../worker/widget.mjs'), R = await import('../worker/reminders.mjs');
  const kp = await subtle.generateKey({name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256'}, true, ['sign', 'verify']), kid = 'k' + Math.random(), jwk = {...await subtle.exportKey('jwk', kp.publicKey), kid};
  const token = async (sub = 'NB1', aud = NBP) => { const s = NOW / 1000, u = b64(JSON.stringify({alg: 'RS256', kid})) + '.' + b64(JSON.stringify({aud, iss: 'https://securetoken.google.com/' + aud, sub, iat: s - 10, exp: s + 3000})); return u + '.' + b64(await subtle.sign('RSASSA-PKCS1-v1_5', kp.privateKey, Buffer.from(u))); };
  const F = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, R.encode(v)]));
  const db = {links: {}, commits: [], reports: [{kind: 'watch', alert: true, read: false, title: 'ALERTA bot', text: 'x', at: NOW - 5}, {kind: 'watch', alert: true, read: true, title: 'vieja', text: '', at: NOW - 6}, {kind: 'daily', title: 'Tu resumen', text: MD, at: NOW - 9}], proposals: [{status: 'pendiente', at: 1}, {status: 'aprobada', at: 2}], notes: [{text: 'Tatúa martes', createdAt: 1}], events: [{app: 'novahub', title: 'Nota nueva', at: NOW - 99}]};
  const J = (o, s = 200) => new Response(JSON.stringify(o), {status: s}); let prompt = null, answer = '**Hola**, hoy tienes una cita.';
  const fake = async (url, init = {}) => {
    url = String(url); if (url.includes('/jwk/')) return J({keys: [jwk]}); assert.strictEqual(init.headers.authorization, 'Bearer AT'); const body = init.body ? JSON.parse(init.body) : null; let m;
    if (url.endsWith(':runQuery')) { const q = body.structuredQuery, col = q.from[0].collectionId; if (col === 'widgetLinksIA') { assert.ok(url.includes(PID)); return J(Object.entries(db.links).filter(([, f]) => f.uid.stringValue === q.where.fieldFilter.value.stringValue).map(([k, fields]) => ({document: {name: 'x/widgetLinksIA/' + k, fields}}))); } assert.ok(url.includes(`/${NBP}/`) && url.includes('/users/NB1'), 'solo su cuenta'); return J(db[col].map((d, i) => ({document: {name: 'x/' + i, fields: F(d)}}))); }
    if ((m = /widgetLinksIA\/(\w+)$/.exec(url))) return db.links[m[1]] ? J({fields: db.links[m[1]]}) : J({}, 404);
    if (url.endsWith('/brains/_core')) return J({name: 'x/_core', fields: F({owner: 'Ana', learned: {text: 'Perfil'}, gcal: {events: [{when: 'hoy 3 pm', title: 'Cita', endMs: NOW + 1}, {when: 'ayer', title: 'Pasada', endMs: NOW - 1}]}})});
    if (url.endsWith(':commit')) { db.commits.push({url, body}); for (const w of body.writes) { if (w.delete) delete db.links[w.delete.split('/').pop()]; else if (w.update.name.includes('widgetLinksIA/')) db.links[w.update.name.split('/').pop()] = w.update.fields; } return J({}); }
    throw new Error('llamada inesperada ' + url);
  };
  const call = async (path, {auth, body, method = body ? 'POST' : 'GET'} = {}) => { const r = await W.widgetIaRoute(new Request('https://w.dev/widget/ia' + path, {method, headers: {'cf-connecting-ip': String(Math.random()), ...(auth ? {authorization: 'Bearer ' + auth} : {})}, body: body ? JSON.stringify(body) : undefined}), {service: async () => ({base: BASE, H: {authorization: 'Bearer AT'}, pid: PID}), decode: R.decode, encode: R.encode, env: {}}, fake, NOW, async (e, msgs) => { prompt = msgs; return answer ? {text: answer} : null; }); return {status: r.status, ...await r.json()}; };
  const key = [...crypto.getRandomValues(new Uint8Array(32))].map(b => b.toString(16).padStart(2, '0')).join('');
  return {W, db, call, token, key, id: await V.fingerprint(key), prompt: () => prompt, mute: () => { answer = ''; }};
}
test('sin conectar no se ve nada, y solo tu sesión de Mi IA conecta', async () => {
  const {db, call, token, key, id} = await setup();
  assert.deepStrictEqual(await call('', {auth: key}), {status: 200, linked: false}); assert.strictEqual((await call('')).status, 401);
  assert.strictEqual((await call('/ask', {auth: key, body: {text: 'hola'}})).status, 403);
  assert.strictEqual((await call('/link', {auth: await token('NB1', PID), body: {id}})).status, 401, 'un token de otra app no sirve');
  assert.strictEqual((await call('/link', {auth: await token(), body: {id: '../x'}})).status, 400);
  assert.strictEqual((await call('/link', {auth: await token(), body: {id}})).ok, true); assert.ok(!JSON.stringify(db.commits).includes(key), 'la llave nunca se guarda');
  assert.strictEqual((await call('/link', {auth: await token('OTRO'), body: {id}})).status, 409);
  await call('/unlink', {auth: await token(), body: {}}); assert.deepStrictEqual(await call('', {auth: key}), {status: 200, linked: false});
});
test('resumen: la sugerencia primero, sin markdown ni acciones', async () => {
  const {call, token, key, id} = await setup(); await call('/link', {auth: await token(), body: {id}}); const r = await call('', {auth: key});
  assert.deepStrictEqual(r.msgs, [{k: 'idea', t: 'Termina el reel'}, {k: 'avance', t: 'Vortex: nuevo screener'}, {k: 'bots', t: 'Nova 1 hora mejora'}, {k: 'viene', t: 'Cita a las 3'}]);
  assert.deepStrictEqual(r.avisos, [{t: 'ALERTA bot', at: NOW - 5}]); assert.strictEqual(r.mejoras, 1); assert.strictEqual(r.at, NOW - 9);
});
test('Zelda contesta con tus datos y la charla queda en Mi IA', async () => {
  const {db, call, token, key, id, prompt, mute} = await setup(); await call('/link', {auth: await token(), body: {id}});
  const r = await call('/ask', {auth: key, body: {text: ' ¿Qué tengo hoy? '}}); assert.deepStrictEqual(r, {status: 200, ok: true, reply: 'Hola, hoy tienes una cita.'});
  const s = prompt()[0].content; assert.match(s, /Tatúa martes/); assert.match(s, /hoy 3 pm/); assert.ok(!/Pasada/.test(s)); assert.strictEqual(prompt()[1].content, '¿Qué tengo hoy?');
  const c = db.commits.at(-1); assert.ok(c.url.includes(NBP)); assert.strictEqual(c.body.writes.length, 3); assert.ok(c.body.writes.every(w => w.update.name.includes('/users/NB1/brains/_core/'))); assert.ok(!c.body.writes.some(w => w.delete));
  const n = db.commits.length; mute(); assert.strictEqual((await call('/ask', {auth: key, body: {text: 'x'}})).status, 503); assert.strictEqual(db.commits.length, n);
  assert.strictEqual((await call('/ask', {auth: key, body: {text: ' '}})).status, 400);
});
