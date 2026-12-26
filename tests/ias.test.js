// Pruebas de «Mis IAs» (worker/ias.mjs) con Firebase simulado: llave, permisos y herramientas MCP.
const test = require('node:test'), assert = require('node:assert');
const PID = 'nova-hub-2a8a0', NBP = 'neural-brain-148a4', BASE = `https://firestore.googleapis.com/v1/projects/${PID}/databases/(default)/documents`, NOW = Date.parse('2026-12-26T06:00:00Z');
const {subtle} = globalThis.crypto, b64 = x => Buffer.from(x).toString('base64url');
async function setup() {
  const M = await import('../worker/ias.mjs'), V = await import('../worker/widget.mjs'), R = await import('../worker/reminders.mjs');
  const kp = await subtle.generateKey({name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256'}, true, ['sign', 'verify']), kid = 'k' + Math.random(), jwk = {...await subtle.exportKey('jwk', kp.publicKey), kid};
  const token = async (sub = 'NB1', aud = NBP) => { const s = NOW / 1000, u = b64(JSON.stringify({alg: 'RS256', kid})) + '.' + b64(JSON.stringify({aud, iss: 'https://securetoken.google.com/' + aud, sub, iat: s - 10, exp: s + 3000})); return u + '.' + b64(await subtle.sign('RSASSA-PKCS1-v1_5', kp.privateKey, Buffer.from(u))); };
  const docs = new Map(), J = (o, s = 200) => new Response(JSON.stringify(o), {status: s}), key = n => n.replace(/^.*\/projects\//, '').replace(/^projects\//, '').replace('/databases/(default)/documents', '');
  const fake = async (url, init = {}) => {
    url = String(url); if (url.includes('/jwk/')) return J({keys: [jwk]}); assert.strictEqual(init.headers.authorization, 'Bearer AT'); const body = init.body && JSON.parse(init.body);
    if (url.endsWith(':runQuery')) { const q = body.structuredQuery, pre = key(url.replace(':runQuery', '')) + '/' + q.from[0].collectionId + '/', by = q.orderBy && q.orderBy[0].field.fieldPath;
      let L = [...docs].filter(([k]) => k.startsWith(pre)); if (q.where) L = L.filter(([, f]) => f.uid.stringValue === q.where.fieldFilter.value.stringValue); if (by) L = L.filter(([, f]) => f[by]).sort((a, b) => R.decode(b[1][by]) - R.decode(a[1][by]));
      return J(L.slice(0, q.limit).map(([k, fields]) => ({document: {name: 'projects/' + k.replace('/', '/databases/(default)/documents/'), fields}}))); }
    if (url.endsWith(':commit')) { for (const w of body.writes) { if (w.delete) { docs.delete(key(w.delete)); continue; } const k = key(w.update.name), cur = docs.get(k) || {}, n = w.updateMask ? {...cur} : {}; if (w.updateMask) for (const f of w.updateMask.fieldPaths) { if (f in w.update.fields) n[f] = w.update.fields[f]; else delete n[f]; } else Object.assign(n, w.update.fields); docs.set(k, n); } return J({}); }
    const k = key(url); return docs.has(k) ? J({name: url.replace(/^.*\/projects\//, 'projects/'), fields: docs.get(k)}) : J({}, 404);
  };
  const raw = (path, {auth, body, method = 'POST', now = NOW} = {}) => M.iasRoute(new Request('https://w.dev' + path, {method, headers: {'cf-connecting-ip': String(Math.random()), ...(auth ? {authorization: 'Bearer ' + auth} : {})}, body: method === 'POST' ? JSON.stringify(body || {}) : undefined}), {service: async () => ({base: BASE, H: {authorization: 'Bearer AT'}, pid: PID}), decode: R.decode, encode: R.encode}, fake, now);
  const nk = () => [...crypto.getRandomValues(new Uint8Array(32))].map(b => b.toString(16).padStart(2, '0')).join(''), llave = nk(), id = await V.fingerprint(llave);
  const rpc = async (k, method, params, now) => (await raw(`/ias/${k}/mcp`, {body: {jsonrpc: '2.0', id: 1, method, params}, now})).json(), tool = async (n, a, now) => { const r = await rpc(llave, 'tools/call', {name: n, arguments: a}, now); return r.result ? r.result.content[0].text : r; };
  const charlas = () => [...docs].filter(([k]) => k.includes('/charlas/')).map(([k, f]) => ({_k: k, ...Object.fromEntries(Object.entries(f).map(([a, v]) => [a, R.decode(v)]))}));
  const seed = (p, o) => docs.set(`${NBP}/users/NB1/brains/ias/${p}`, Object.fromEntries(Object.entries(o).map(([k, v]) => [k, R.encode(v)])));
  return {M, V, docs, raw, rpc, tool, token, llave, nk, id, charlas, seed};
}
test('la llave: solo con tu sesión, una vigente a la vez, y nunca se guarda', async () => {
  const x = await setup(); assert.strictEqual((await x.raw(`/ias/${x.llave}/mcp`, {body: {jsonrpc: '2.0', id: 1, method: 'tools/list'}})).status, 403, 'sin conectar no entra');
  assert.strictEqual((await x.raw('/ias/link', {body: {id: x.id}})).status, 401); assert.strictEqual((await x.raw('/ias/link', {auth: await x.token('NB1', PID), body: {id: x.id}})).status, 401, 'sesión de otra app no sirve');
  assert.strictEqual((await x.raw('/ias/link', {auth: await x.token(), body: {id: '../x'}})).status, 400); assert.strictEqual((await x.raw('/ias/link', {auth: await x.token(), body: {id: x.id}})).status, 200);
  assert.ok(!JSON.stringify([...x.docs]).includes(x.llave)); assert.strictEqual((await x.raw('/ias/link', {auth: await x.token('OTRO'), body: {id: x.id}})).status, 409);
  assert.strictEqual((await x.rpc(x.llave, 'tools/list')).result.tools.length, 6); const k2 = x.nk(); await x.raw('/ias/link', {auth: await x.token(), body: {id: await x.V.fingerprint(k2)}});
  assert.strictEqual((await x.raw(`/ias/${x.llave}/mcp`, {body: {}})).status, 403, 'la llave vieja deja de servir'); assert.ok((await x.rpc(k2, 'ping')).result);
  await x.raw('/ias/unlink', {auth: await x.token()}); assert.strictEqual((await x.raw(`/ias/${k2}/mcp`, {body: {}})).status, 403);
});
test('MCP: saludo, notificaciones, GET y métodos desconocidos', async () => {
  const x = await setup(); await x.raw('/ias/link', {auth: await x.token(), body: {id: x.id}});
  const i = await x.rpc(x.llave, 'initialize', {protocolVersion: '2025-06-18'}); assert.strictEqual(i.result.protocolVersion, '2025-06-18'); assert.match(i.result.instructions, /guardar_conversacion/); assert.strictEqual((await x.rpc(x.llave, 'initialize', {protocolVersion: '1999'})).result.protocolVersion, '2025-06-18');
  assert.strictEqual((await x.raw(`/ias/${x.llave}/mcp`, {body: {jsonrpc: '2.0', method: 'notifications/initialized'}})).status, 202); assert.strictEqual((await x.raw(`/ias/${x.llave}/mcp`, {method: 'GET'})).status, 405);
  assert.strictEqual((await x.rpc(x.llave, 'nada')).error.code, -32601); assert.strictEqual((await x.rpc(x.llave, 'tools/call', {name: 'constructor'})).error.code, -32602);
  for (const t of x.M.TOOLS) assert.strictEqual(t.annotations.readOnlyHint, ['leer_contexto', 'buscar', 'por_resumir'].includes(t.name), 'lo que escribe se declara como escritura');
});
test('guardar, seguir la misma conversación, leer, buscar y cerrar pendientes', async () => {
  const x = await setup(); await x.raw('/ias/link', {auth: await x.token(), body: {id: x.id}});
  const r = await x.tool('guardar_conversacion', {ia: 'claude', proyecto: 'Vortex', titulo: 'Simulador', resumen: 'Se hizo el simulador. contraseña: hola1234', decisiones: ['Gratis para todos'], pendientes: ['Probar en iPad', 'Publicar en main']}); const id = /id: (\S+)/.exec(r)[1];
  let L = x.charlas(); assert.strictEqual(L.length, 1); assert.ok(L[0]._k.startsWith(NBP + '/users/NB1/brains/ias/charlas/')); assert.ok(!/hola1234/.test(JSON.stringify(L))); assert.strictEqual(L[0].estado, 'abierta'); assert.strictEqual(L[0].app, 'ias');
  assert.match(await x.tool('cerrar_pendientes', {pendientes: ['probar en ipad', 'algo inventado']}, NOW + 1000), /1 de 2.*algo inventado/s);
  await x.tool('guardar_conversacion', {ia: 'claude', id, titulo: 'Simulador listo', resumen: 'Ya casi', pendientes: ['Probar en iPad', 'Publicar en main']}, NOW + 2000);
  L = x.charlas(); assert.strictEqual(L.length, 1, 'el mismo id actualiza'); assert.strictEqual(L[0].proyecto, 'Vortex'); assert.strictEqual(L[0].pendientes[0].ok, true, 'lo ya hecho no revive'); assert.strictEqual(L[0].creada, NOW);
  await x.tool('guardar_conversacion', {ia: 'ChatGPT', id: 'no-existe', proyecto: 'InkBot', titulo: 'Reels', resumen: 'Ideas', terminado: true}, NOW + 3000); assert.strictEqual(x.charlas().length, 2); assert.strictEqual(x.charlas()[1].estado, 'terminada');
  const c = await x.tool('leer_contexto', {}); assert.match(c, /\*\*Vortex\*\*.*Claude/); assert.match(c, /Sin terminar: Publicar en main/); assert.ok(!/Sin terminar: Probar/.test(c)); assert.match(c, /InkBot/); assert.ok(!/InkBot/.test(await x.tool('leer_contexto', {proyecto: 'vortex'})));
  assert.match(await x.tool('buscar', {texto: 'reels'}), /ChatGPT/); assert.strictEqual(await x.tool('buscar', {texto: 'zzzz'}), 'Sin resultados.'); assert.match(await x.tool('guardar_conversacion', {ia: 'claude', titulo: 'x'}), /Falta el resumen/);
});
test('lo importado: cualquier IA conectada lo puede resumir', async () => {
  const x = await setup(); await x.raw('/ias/link', {auth: await x.token(), body: {id: x.id}});
  x.seed('charlas/gpt-1', {ia: 'chatgpt', title: 'Vieja', resumen: 'Pidió algo', at: NOW - 9e9, sum: 0, cola: NOW - 9e9, src: 'archivo'}); x.seed('textos/gpt-1', {t: 'Él: hazme un bot'});
  assert.match(await x.tool('por_resumir', {}), /gpt-1[\s\S]*hazme un bot/); assert.match(await x.tool('guardar_resumenes', {resumenes: [{id: 'gpt-1', proyecto: 'Bots', titulo: 'Bot nuevo', resumen: 'Pidió un bot', pendientes: ['Terminar el bot']}, {id: 'falso', resumen: 'x'}]}), /Guardados 1/);
  const c = x.charlas()[0]; assert.strictEqual(c.at, NOW - 9e9, 'conserva su fecha'); assert.strictEqual(c.sum, 1); assert.strictEqual(c.cola, undefined); assert.strictEqual(c.ia, 'chatgpt'); assert.strictEqual(c.src, 'archivo'); assert.match(await x.tool('por_resumir', {}), /No queda ninguna/);
});
test('nunca se guardan llaves, contraseñas ni tarjetas', async () => {
  const {M} = await setup(); for (const s of ['sk-proj-abcdefghijklmnop1234', 'ghp_abcdefghijklmnopqrst', 'AIzaSyA2DWrIlysRhhzQoBwDWGN', 'password: Secreta99', 'mi tarjeta 4111 1111 1111 1111', 'a'.repeat(64), '-----BEGIN PRIVATE KEY-----\nabc\n-----END PRIVATE KEY-----']) assert.match(M.tapar(s), /ocult/, s);
  assert.strictEqual(M.tapar('BTC a 98500 el 25/12/2026, SL 2 %'), 'BTC a 98500 el 25/12/2026, SL 2 %');
});
