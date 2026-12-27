// Pruebas del widget (worker/widget.mjs) con Firebase simulado: conectar, guardar en la Bandeja, no duplicar y permisos.
const test = require('node:test'), assert = require('node:assert');
const PID = 'nova-hub-2a8a0', BASE = `https://firestore.googleapis.com/v1/projects/${PID}/databases/(default)/documents`, NOW = Date.parse('2026-12-15T23:00:00Z');
const {subtle} = globalThis.crypto, b64 = x => Buffer.from(x).toString('base64url');

async function setup(inbox = []) {
  const W = await import('../worker/widget.mjs'), R = await import('../worker/reminders.mjs');
  const kp = await subtle.generateKey({name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256'}, true, ['sign', 'verify']);
  const kid = 'k' + Math.random(), jwk = {...await subtle.exportKey('jwk', kp.publicKey), kid};
  const token = async (over = {}) => { const s = NOW / 1000, u = b64(JSON.stringify({alg: 'RS256', kid})) + '.' + b64(JSON.stringify({aud: PID, iss: 'https://securetoken.google.com/' + PID, sub: 'U1', iat: s - 10, exp: s + 3000, ...over})); return u + '.' + b64(await subtle.sign('RSASSA-PKCS1-v1_5', kp.privateKey, Buffer.from(u))); };
  const db = {links: {}, users: {U1: {inbox: R.encode(inbox), notes: R.encode([{id: 1, title: 'no tocar'}])}}, commits: [], abort: 0};
  const J = (o, s = 200) => new Response(JSON.stringify(o), {status: s});
  const fake = async (url, init = {}) => {
    url = String(url); if (url.includes('/jwk/')) return J({keys: [jwk]});
    assert.strictEqual(init.headers.authorization, 'Bearer AT');
    let m; const body = init.body ? JSON.parse(init.body) : null;
    if (url.endsWith(':runQuery')) { const uid = body.structuredQuery.where.fieldFilter.value.stringValue; return J(Object.entries(db.links).filter(([, f]) => f.uid.stringValue === uid).map(([k, fields]) => ({document: {name: 'x/widgetLinks/' + k, fields}}))); }
    if ((m = /widgetLinks\/(\w+)$/.exec(url))) return db.links[m[1]] ? J({fields: db.links[m[1]]}) : J({}, 404);
    if (url.endsWith(':beginTransaction')) return J({transaction: 'TX'});
    if (url.endsWith(':rollback')) return J({});
    if ((m = /users\/(\w+)\?(.*)/.exec(url))) { assert.match(m[2], /mask\.fieldPaths=inbox/); const F = [...m[2].matchAll(/fieldPaths=(\w+)/g)].map(x => x[1]); return J({fields: Object.fromEntries(F.filter(k => db.users[m[1]][k]).map(k => [k, db.users[m[1]][k]]))}); }
    if (url.endsWith(':commit')) {
      if (db.abort-- > 0) return J({error: {status: 'ABORTED'}}, 409); db.commits.push(body);
      for (const w of body.writes) { if (w.delete) { delete db.links[w.delete.split('/').pop()]; continue; } const [col, id] = w.update.name.split('/').slice(-2); if (col === 'widgetLinks') db.links[id] = w.update.fields; else Object.assign(db.users[id], w.update.fields); }
      return J({});
    }
    throw new Error('llamada inesperada ' + url);
  };
  const call = async (path, {auth, body, method = body ? 'POST' : 'GET'} = {}) => { const r = await W.widgetRoute(new Request('https://w.dev/widget/' + path, {method, headers: {'cf-connecting-ip': String(Math.random()), ...(auth ? {authorization: 'Bearer ' + auth} : {})}, body: body ? JSON.stringify(body) : undefined}), {service: async () => ({base: BASE, H: {authorization: 'Bearer AT'}, pid: PID}), decode: R.decode, encode: R.encode}, fake, NOW); return {status: r.status, ...await r.json()}; };
  return {db, call, token, R};
}

test('conectar y guardar: cae arriba en la Bandeja y no toca nada más', async () => {
  const {db, call, token, R} = await setup([{id: 5, text: 'viejo', source: 'cortex', createdAt: 'x'}]), w = await call('new');
  assert.match(w.key, /^[0-9a-f]{64}$/); assert.notStrictEqual(w.key, w.id);
  assert.deepStrictEqual(await call('status', {auth: w.key}), {status: 200, linked: false, count: 0});
  assert.strictEqual((await call('inbox', {auth: w.key, body: {text: 'hola'}})).status, 403, 'sin conectar no guarda');
  assert.strictEqual((await call('link', {auth: await token(), body: {id: w.id}})).ok, true);
  assert.ok(!JSON.stringify(db.commits).includes(w.key), 'la llave nunca se guarda');
  assert.deepStrictEqual(await call('status', {auth: w.key}), {status: 200, linked: true, count: 1});
  db.abort = 1; // choque con la app: reintenta
  assert.deepStrictEqual(await call('inbox', {auth: w.key, body: {text: '  Idea: dragón neo japonés  ', id: NOW - 50}}), {status: 200, ok: true, count: 2});
  const list = R.decode(db.users.U1.inbox);
  assert.deepStrictEqual(list[0], {id: NOW - 50, text: 'Idea: dragón neo japonés', source: 'widget', createdAt: '2026-12-15T23:00:00.000Z'}); assert.strictEqual(list[1].text, 'viejo');
  assert.deepStrictEqual(db.commits.at(-1).writes[0].updateMask.fieldPaths.sort(), ['_at', '_deviceId', 'inbox']);
  assert.strictEqual((await call('inbox', {auth: w.key, body: {text: 'Idea: dragón neo japonés', id: NOW - 50}})).count, 2, 'reintentar no duplica');
  assert.strictEqual((await call('inbox', {auth: w.key, body: {text: '   '}})).status, 400);
});

test('solo tu sesión puede conectar o desconectar', async () => {
  const {db, call, token} = await setup(), w = await call('new'), good = await token();
  for (const bad of ['x.y.z', await token({aud: 'otro'}), await token({exp: NOW / 1000 - 100}), good.slice(0, -8) + 'AAAAAAAA']) assert.strictEqual((await call('link', {auth: bad, body: {id: w.id}})).status, 401);
  assert.strictEqual((await call('link', {auth: good, body: {id: '../users/U1'}})).status, 400);
  await call('link', {auth: good, body: {id: w.id}});
  assert.strictEqual((await call('link', {auth: await token({sub: 'U2'}), body: {id: w.id}})).status, 409, 'otra cuenta no puede tomar tu widget');
  for (let i = 0; i < 12; i++) await call('link', {auth: good, body: {id: (await call('new')).id}});
  assert.ok(Object.keys(db.links).length <= 10, 'se conservan los últimos 10');
  await call('unlink', {auth: good, body: {}}); assert.deepStrictEqual(db.links, {});
  assert.strictEqual((await call('inbox', {auth: w.key, body: {text: 'x'}})).status, 403);
});

test('«Mis pendientes»: solo lee con permiso, y nunca notas ni diario', async () => {
  const {db, call, token, R} = await setup([{id: 5, text: 'x'}]), w = await call('new'), old = await call('new');
  Object.assign(db.users.U1, {diary: R.encode([{id: 1, content: 'privado'}]), tz: R.encode('America/Mexico_City'),
    reminders: R.encode([{id: 1, title: 'Comprar tinta', datetime: '2026-12-15T18:00'}, {id: 2, title: 'Pasado', datetime: '2026-12-14T10:00'}, {id: 3, title: 'Mañana', datetime: '2026-12-16T09:00'}, null, {id: 4}]),
    projects: R.encode([{id: 1, name: 'Vortex', tasks: [{title: 'a', done: true}, {title: 'b', done: false}, {title: 'c'}]}, {id: 2, name: 'Viejo', status: 'done', tasks: [{title: 'z'}]}, {id: 3, name: 'Koi', due: '2026-12-20', tasks: [{text: 'boceto'}]}, {id: 4, name: 'Vacío'}]),
    habits: R.encode([{id: 1, name: 'Leer', logs: ['2026-12-15']}, {id: 2, name: 'Agua', logs: ['2026-12-14']}, {id: 3, name: 'Correr'}])});
  assert.deepStrictEqual(await call('resumen', {auth: w.key}), {status: 200, linked: false, read: false});
  const good = await token({email: 'Yo@X.com', email_verified: true});
  await call('link', {auth: good, body: {id: old.id}});
  assert.deepStrictEqual(await call('resumen', {auth: old.key}), {status: 200, linked: true, read: false}, 'el widget de captura sigue sin poder leer');
  await call('link', {auth: good, body: {id: w.id, read: true}});
  const r = await call('resumen', {auth: w.key});
  assert.deepStrictEqual(r.rec, [{t: 'Comprar tinta', f: '2026-12-15T18:00'}, {t: 'Mañana', f: '2026-12-16T09:00'}]);
  assert.strictEqual(r.tareas, 3); assert.deepStrictEqual(r.proy.map(p => [p.n, p.c, p.t]), [['Koi', 1, 'boceto'], ['Vortex', 2, 'b']]);
  assert.deepStrictEqual(r.hab, ['Agua', 'Correr']); assert.strictEqual(r.habTotal, 3); assert.strictEqual(r.bandeja, 1);
  assert.ok(!/no tocar|privado/.test(JSON.stringify(r)));
  assert.match((await call('quien', {auth: w.key})).mail, /^[0-9a-f]{64}$/); assert.ok(!('mail' in await call('quien', {auth: old.key})));
  assert.strictEqual((await call('resumen', {auth: w.key, body: {}})).status, 405);
});
