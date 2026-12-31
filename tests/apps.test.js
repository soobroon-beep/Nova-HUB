// Pruebas de la sección «Apps» (worker/apps.mjs) con Firebase simulado.
const test = require('node:test'), assert = require('node:assert');
const PID = 'nova-hub-2a8a0', NBP = 'neural-brain-148a4', BASE = `https://firestore.googleapis.com/v1/projects/${PID}/databases/(default)/documents`, NOW = Date.parse('2026-12-30T19:30:00Z'), H = 36e5;
const {subtle} = globalThis.crypto, b64 = x => Buffer.from(x).toString('base64url');
async function setup() {
  const A = await import('../worker/apps.mjs'), R = await import('../worker/reminders.mjs');
  const kp = await subtle.generateKey({name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256'}, true, ['sign', 'verify']), kid = 'k' + Math.random(), jwk = {...await subtle.exportKey('jwk', kp.publicKey), kid};
  const token = async (sub, extra = {}, aud = PID) => { const s = NOW / 1000, u = b64(JSON.stringify({alg: 'RS256', kid})) + '.' + b64(JSON.stringify({aud, iss: 'https://securetoken.google.com/' + aud, sub, iat: s - 10, exp: s + 3000, ...extra})); return u + '.' + Buffer.from(await subtle.sign('RSASSA-PKCS1-v1_5', kp.privateKey, Buffer.from(u))).toString('base64url'); };
  const F = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, R.encode(v)])), J = (o, s = 200) => new Response(JSON.stringify(o), {status: s});
  const db = {links: [{id: 'w1', uid: 'NB1', hub: 'HUB1', at: 5}], users: [], sync: {}, commits: [], leidos: [], charlas: {
    a: {proyecto: 'Nova Hub', title: 'Calendario', resumen: 'Nuevo', ia: 'claude', sum: 1, at: NOW - H, decisiones: ['Va'], pendientes: [{t: 'Revisar el calendario en su Pixel', ok: false}, {t: 'Publicar en main', ok: true, okAt: NOW - H}]},
    b: {proyecto: 'nova hub', title: 'Widget', resumen: 'Viejo', ia: 'claude', sum: 1, at: NOW - 30 * H, decisiones: [], pendientes: [{t: 'Revisar el calendario en su Pixel', ok: false}, {t: 'publicar en main', ok: false}, {t: 'Conectar el widget', ok: false}]},
    c: {proyecto: 'InkBot', title: 'Stencil', resumen: 'x', ia: 'chatgpt', sum: 1, at: NOW - 20 * H, pendientes: [{t: 'Conectar el widget', ok: false}]},
    d: {proyecto: '', title: 'Suelta', resumen: 'x', ia: 'gemini', sum: 1, at: NOW}, e: {proyecto: 'InkBot', title: 'Importada sin resumir', resumen: 'x', ia: 'claude', at: NOW}}};
  const fake = async (url, init = {}) => {
    url = String(url); if (url.includes('/jwk/')) return J({keys: [jwk]}); const body = init.body ? JSON.parse(init.body) : null;
    if (url === BASE + ':runQuery') { const f = body.structuredQuery.where.fieldFilter; assert.strictEqual(f.field.fieldPath, 'hub'); return J(db.links.filter(l => l.hub === f.value.stringValue).map(l => ({document: {name: 'x/' + l.id, fields: F(l)}}))); }
    if (url.endsWith('/documents:runQuery')) { assert.ok(url.includes(NBP)); return J(db.users.filter(u => u.email === body.structuredQuery.where.fieldFilter.value.stringValue).map(u => ({document: {name: 'x/' + u.id, fields: F({email: u.email})}}))); }
    let m; if ((m = /users\/(\w+)\/sync\/novahub\?/.exec(url))) return db.sync[m[1]] ? J({name: 'x/novahub', fields: F(db.sync[m[1]])}) : J({}, 404);
    if ((m = /users\/(\w+)\/brains\/ias:runQuery$/.exec(url))) { db.leidos.push(m[1]); return J(Object.entries(db.charlas).sort((x, y) => y[1].at - x[1].at).map(([id, c]) => ({document: {name: 'x/' + id, fields: F(c)}}))); }
    if (url.endsWith(':commit')) { assert.ok(url.includes(NBP)); db.commits.push(body.writes); for (const w of body.writes) { const id = w.update.name.split('/').pop(); assert.ok(!w.delete); for (const k of w.updateMask.fieldPaths) db.charlas[id][k] = R.decode(w.update.fields[k]); } return J({}); }
    throw new Error('llamada inesperada ' + url);
  };
  const call = async (path, auth, body = {}, method = 'POST') => { const r = await A.appsRoute(new Request('https://w.dev/apps' + path, {method, headers: {'cf-connecting-ip': String(Math.random()), origin: 'https://otro.com', ...(auth ? {authorization: 'Bearer ' + auth} : {})}, ...(method === 'POST' ? {body: JSON.stringify(body)} : {})}), {service: async () => ({base: BASE, H: {}, pid: PID}), decode: R.decode, encode: R.encode}, fake, NOW); assert.strictEqual(r.headers.get('access-control-allow-origin'), 'https://soobroon-beep.github.io'); return {status: r.status, ...await r.json()}; };
  return {A, db, call, token};
}
test('sin tu sesión de Nova Hub no se ve nada', async () => {
  const {db, call, token} = await setup();
  assert.strictEqual((await call('/novedades')).status, 401); assert.strictEqual((await call('/novedades', 'x.y.z')).status, 401);
  assert.strictEqual((await call('/novedades', await token('HUB1', {}, NBP))).status, 401, 'un token de otra app no sirve');
  assert.strictEqual((await call('/otra', await token('HUB1'))).status, 404); assert.strictEqual((await call('/novedades', null, {}, 'GET')).status, 405);
  assert.deepStrictEqual(await call('/novedades', await token('AJENO')), {status: 200, ok: true, linked: false, proyectos: []}); assert.deepStrictEqual(db.leidos, []);
});
test('avances por proyecto, sin repetir pendientes ni revivir lo ya hecho', async () => {
  const {call, token} = await setup(), r = await call('/novedades', await token('HUB1')); assert.strictEqual(r.linked, true);
  assert.deepStrictEqual(r.proyectos.map(p => p.n), ['Nova Hub', 'InkBot']); const [n, i] = r.proyectos;
  assert.deepStrictEqual(n.nov.map(x => x.t), ['Calendario', 'Widget']); assert.deepStrictEqual(n.pend.map(p => p.t), ['Revisar el calendario en su Pixel', 'Conectar el widget']); assert.strictEqual(n.hechos, 1);
  assert.deepStrictEqual(n.dias, {'2026-12-30': 1, '2026-12-29': 1}); assert.deepStrictEqual(i.nov.map(x => x.t), ['Stencil']);
});
test('el correo de otra persona no abre su cuenta', async () => {
  const {A, db, call, token} = await setup(); db.links = []; db.users = [{id: 'FALSO', email: 'yo@x.com'}, {id: 'NB1', email: 'yo@x.com'}]; db.sync = {FALSO: {mail: 'otra'}, NB1: {mail: await A.huella('YO@x.com ')}};
  assert.strictEqual((await call('/novedades', await token('HUB1', {email: 'yo@x.com', email_verified: false}))).linked, false);
  assert.strictEqual((await call('/novedades', await token('HUB1', {email: 'yo@x.com', email_verified: true}))).linked, true); assert.deepStrictEqual(db.leidos, ['NB1']);
  db.sync = {}; assert.strictEqual((await call('/novedades', await token('HUB1', {email: 'yo@x.com', email_verified: true}))).linked, false);
});
test('marcar hecho cierra todas las copias del mismo proyecto y se puede deshacer', async () => {
  const {db, call, token} = await setup(), k = await token('HUB1'), antes = JSON.stringify(db.charlas.c);
  const r = await call('/pendiente', k, {proyecto: 'Nova Hub', t: 'Revisar el calendario en su Pixel', ok: true}); assert.strictEqual(r.n, 2);
  assert.ok(db.charlas.a.pendientes[0].ok && db.charlas.b.pendientes[0].ok); assert.strictEqual(db.charlas.a.estado, 'terminada'); assert.strictEqual(db.charlas.b.estado, 'abierta'); assert.match(db.charlas.a.text, /Ya hecho: Revisar/); assert.strictEqual(db.charlas.a.title, 'Calendario');
  assert.strictEqual((await call('/pendiente', k, {proyecto: 'Nova Hub', t: 'Conectar el widget', ok: true})).n, 1); assert.strictEqual(JSON.stringify(db.charlas.c), antes, 'otro proyecto no se toca');
  assert.strictEqual((await call('/pendiente', k, {proyecto: 'Nova Hub', t: 'Revisar el calendario en su Pixel', ok: false, at: r.at})).n, 2); assert.ok(!db.charlas.a.pendientes[0].ok); assert.ok(db.charlas.a.pendientes[1].ok, 'lo que ya estaba hecho sigue hecho');
  assert.strictEqual((await call('/pendiente', k, {proyecto: 'Nova Hub', t: 'No existe esto', ok: true})).status, 409); assert.strictEqual((await call('/pendiente', k, {proyecto: '', t: 'x'})).status, 400);
});
