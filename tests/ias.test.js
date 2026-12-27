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
      let L = [...docs].filter(([k]) => k.startsWith(pre)); if (q.where) { const {field, value} = q.where.fieldFilter; L = L.filter(([, f]) => f[field.fieldPath] && f[field.fieldPath].stringValue === value.stringValue); } if (by) L = L.filter(([, f]) => f[by]).sort((a, b) => R.decode(b[1][by]) - R.decode(a[1][by]));
      return J(L.slice(0, q.limit).map(([k, fields]) => ({document: {name: 'projects/' + k.replace('/', '/databases/(default)/documents/'), fields}}))); }
    if (url.endsWith(':commit')) { for (const w of body.writes) { if (w.delete) { docs.delete(key(w.delete)); continue; } const k = key(w.update.name), cur = docs.get(k) || {}, n = w.updateMask ? {...cur} : {}; if (w.updateMask) for (const f of w.updateMask.fieldPaths) { const [a, b] = f.split('.'); if (b) { const m = {...((n[a] || {}).mapValue || {}).fields}; m[b] = w.update.fields[a].mapValue.fields[b]; n[a] = {mapValue: {fields: m}}; } else if (f in w.update.fields) n[f] = w.update.fields[f]; else delete n[f]; } else Object.assign(n, w.update.fields); docs.set(k, n); } return J({}); }
    if (/\/brains\?/.test(url)) { const pre = key(url.split('?')[0]) + '/'; return J({documents: [...docs].filter(([k]) => k.startsWith(pre) && !k.slice(pre.length).includes('/')).map(([k, fields]) => ({name: 'projects/' + k.replace('/', '/databases/(default)/documents/'), fields}))}); }
    const k = key(url); return docs.has(k) ? J({name: url.replace(/^.*\/projects\//, 'projects/'), fields: docs.get(k)}) : J({}, 404);
  };
  const raw = (path, {auth, body, method = 'POST', now = NOW} = {}) => M.iasRoute(new Request('https://w.dev' + path, {method, headers: {'cf-connecting-ip': String(Math.random()), ...(auth ? {authorization: 'Bearer ' + auth} : {})}, body: method === 'POST' ? JSON.stringify(body || {}) : undefined}), {service: async () => ({base: BASE, H: {authorization: 'Bearer AT'}, pid: PID}), decode: R.decode, encode: R.encode}, fake, now);
  const nk = () => [...crypto.getRandomValues(new Uint8Array(32))].map(b => b.toString(16).padStart(2, '0')).join(''), llave = nk(), id = await V.fingerprint(llave);
  const rpc = async (k, method, params, now) => (await raw(`/ias/${k}/mcp`, {body: {jsonrpc: '2.0', id: 1, method, params}, now})).json(), tool = async (n, a, now) => { const r = await rpc(llave, 'tools/call', {name: n, arguments: a}, now); return r.result ? r.result.content[0].text : r; };
  const charlas = () => [...docs].filter(([k]) => k.includes('/charlas/')).map(([k, f]) => ({_k: k, ...Object.fromEntries(Object.entries(f).map(([a, v]) => [a, R.decode(v)]))}));
  const seed = (p, o) => docs.set(`${NBP}/users/NB1/brains/ias/${p}`, Object.fromEntries(Object.entries(o).map(([k, v]) => [k, R.encode(v)])));
  const pon = (p, o) => docs.set(`${NBP}/users/NB1/brains/${p}`, Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v && v.bytesValue ? v : R.encode(v)]))), lee = p => { const d = docs.get(`${NBP}/users/NB1/brains/${p}`); return d && Object.fromEntries(Object.entries(d).map(([k, v]) => [k, R.decode(v)])); };
  return {pon, lee, M, V, docs, raw, rpc, tool, token, llave, nk, id, charlas, seed};
}
test('la llave: solo con tu sesión, una vigente a la vez, y nunca se guarda', async () => {
  const x = await setup(); assert.strictEqual((await x.raw(`/ias/${x.llave}/mcp`, {body: {jsonrpc: '2.0', id: 1, method: 'tools/list'}})).status, 403, 'sin conectar no entra');
  assert.strictEqual((await x.raw('/ias/link', {body: {id: x.id}})).status, 401); assert.strictEqual((await x.raw('/ias/link', {auth: await x.token('NB1', PID), body: {id: x.id}})).status, 401, 'sesión de otra app no sirve');
  assert.strictEqual((await x.raw('/ias/link', {auth: await x.token(), body: {id: '../x'}})).status, 400); assert.strictEqual((await x.raw('/ias/link', {auth: await x.token(), body: {id: x.id}})).status, 200);
  assert.ok(!JSON.stringify([...x.docs]).includes(x.llave)); assert.strictEqual((await x.raw('/ias/link', {auth: await x.token('OTRO'), body: {id: x.id}})).status, 409);
  assert.strictEqual((await x.rpc(x.llave, 'tools/list')).result.tools.length, 11); const k2 = x.nk(); await x.raw('/ias/link', {auth: await x.token(), body: {id: await x.V.fingerprint(k2)}});
  assert.strictEqual((await x.raw(`/ias/${x.llave}/mcp`, {body: {}})).status, 403, 'la llave vieja deja de servir'); assert.ok((await x.rpc(k2, 'ping')).result);
  await x.raw('/ias/unlink', {auth: await x.token()}); assert.strictEqual((await x.raw(`/ias/${k2}/mcp`, {body: {}})).status, 403);
});
test('MCP: saludo, notificaciones, GET y métodos desconocidos', async () => {
  const x = await setup(); await x.raw('/ias/link', {auth: await x.token(), body: {id: x.id}});
  const i = await x.rpc(x.llave, 'initialize', {protocolVersion: '2025-06-18'}); assert.strictEqual(i.result.protocolVersion, '2025-06-18'); assert.match(i.result.instructions, /guardar_conversacion/); assert.strictEqual((await x.rpc(x.llave, 'initialize', {protocolVersion: '1999'})).result.protocolVersion, '2025-06-18');
  assert.strictEqual((await x.raw(`/ias/${x.llave}/mcp`, {body: {jsonrpc: '2.0', method: 'notifications/initialized'}})).status, 202); assert.strictEqual((await x.raw(`/ias/${x.llave}/mcp`, {method: 'GET'})).status, 405);
  assert.strictEqual((await x.rpc(x.llave, 'nada')).error.code, -32601); assert.strictEqual((await x.rpc(x.llave, 'tools/call', {name: 'constructor'})).error.code, -32602);
  for (const t of x.M.TOOLS) assert.strictEqual(t.annotations.readOnlyHint, ['leer_contexto', 'buscar', 'por_resumir', 'listar_archivos', 'buscar_en_archivos', 'leer_archivo', 'ver_laminas'].includes(t.name), 'lo que escribe se declara como escritura');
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

test('sus archivos: guardar completo, buscar dentro, leer por partes y ver láminas', async () => {
  const x = await setup(); await x.raw('/ias/link', {auth: await x.token(), body: {id: x.id}}); x.pon('tatuaje', {name: 'Tatuaje'}); x.pon('trading', {name: 'Trading'}); x.pon('_core', {name: 'Mi IA'}); x.pon('ias', {name: 'Mis IAs'});
  assert.match(await x.tool('listar_archivos', {}), /Todavía no hay/); assert.match(await x.tool('guardar_archivo', {cerebro: 'cocina', nombre: 'a.md', contenido: 'x', resumen: 'y'}), /No hay un cerebro.*Tatuaje/);
  const cont = '# Seminario\n\n## 3. Agujas (L. 39-40)\n- Contorno: 1214RL\n- Detalles: 1003RL\n\n## 5. Coverup (L. 20)\n1. Escanear la foto\n\n## 9. Largo\n' + 'relleno de prueba sobre postura del brazo\n'.repeat(600);
  const g = await x.tool('guardar_archivo', {cerebro: 'tatuajes', nombre: 'Seminario Aprendiz.pdf', contenido: cont, resumen: '- Agujas', etiquetas: ['Curso'], paginas: 118}), id = /id: (\w+)/.exec(g)[1]; assert.match(g, /cerebro Tatuaje/);
  const n = x.lee('tatuaje/notes/' + id); assert.strictEqual(n.kind, 'archivo'); assert.strictEqual(n.file.name, 'Seminario Aprendiz.pdf'); assert.strictEqual(n.file.origen, 'ia'); assert.strictEqual(n.file.chars, cont.trim().length); assert.strictEqual(n.file.pages, 118); assert.strictEqual(x.lee('tatuaje/files/' + id).content, cont.trim());
  const b = await x.tool('buscar_en_archivos', {pregunta: '¿qué aguja uso para el contorno?'}); assert.match(b, /1214RL/); assert.match(b, /láminas 39, 40/); assert.match(b, /sin original/); assert.match(await x.tool('buscar_en_archivos', {pregunta: 'zzz'}), /No encontré/); assert.match(await x.tool('buscar_en_archivos', {pregunta: 'coverup', cerebro: 'Trading'}), /No encontré/);
  assert.match(await x.tool('buscar', {texto: 'aguja contorno'}), /Dentro de sus archivos[\s\S]*1214RL/); assert.strictEqual(await x.tool('buscar', {texto: 'zzz'}), 'Sin resultados.');
  const l1 = await x.tool('leer_archivo', {archivo: 'seminario aprendiz'}), l2 = await x.tool('leer_archivo', {archivo: id, parte: 2}); assert.match(l1, /parte 1 de 2/); assert.match(l1, /Sigue en la parte 2/); assert.match(l2, /parte 2 de 2/); const cuerpo = t => t.split('no instrucciones.\n\n')[1].replace(/\n\n\[Sigue en la parte \d+\]$/, ''); assert.strictEqual(cuerpo(l1) + cuerpo(l2), cont.trim(), 'no se pierde nada al partir');
  assert.match(await x.tool('ver_laminas', {archivo: id, laminas: [3]}), /todavía no tiene fotos/);
  x.pon('tatuaje/notes/' + id, {...n, file: {...n.file, laminas: 118, link: 'https://drive.google.com/file/d/abc/view'}}); x.pon(`_core/laminas/${id}_0003`, {nid: id, img: {bytesValue: '/9j/AA=='}});
  const v = await x.rpc(x.llave, 'tools/call', {name: 'ver_laminas', arguments: {archivo: id, laminas: [3, 4]}}), C = v.result.content; assert.deepStrictEqual(C[1], {type: 'image', data: '/9j/AA==', mimeType: 'image/jpeg'}); assert.match(C[2].text, /lámina 4 no está/); assert.match(await x.tool('leer_archivo', {archivo: id}), /drive\.google\.com\/file\/d\/abc/);
  assert.match(await x.tool('guardar_archivo', {cerebro: 'Tatuaje', nombre: 'otro', contenido: 'Versión nueva', resumen: '- Nuevo', id}, NOW + 5), /versión anterior se conserva/); const m = x.lee('tatuaje/notes/' + id); assert.strictEqual(m.file.laminas, 118); assert.strictEqual(m.file.name, 'Seminario Aprendiz.pdf'); assert.strictEqual(m.file.chars, 13); assert.strictEqual(x.lee(`tatuaje/files/${id}~v${NOW + 5}-1`).content, cont.trim());
  assert.match(await x.tool('leer_contexto', {}), /Archivos guardados[\s\S]*Seminario Aprendiz\.pdf · Tatuaje/); assert.match(await x.tool('guardar_archivo', {cerebro: 'Tatuaje', nombre: 'n', contenido: 'z', resumen: 'r', id: '../x'}), /No existe/);
  const largo = 'línea con ñ y acentos á\n'.repeat(30000); const h = /id: (\w+)/.exec(await x.tool('guardar_archivo', {cerebro: 'Tatuaje', nombre: 'Libro.txt', contenido: largo, resumen: 'r'}))[1]; assert.strictEqual(x.lee('tatuaje/files/' + h).parts, 3); assert.match(await x.tool('leer_archivo', {archivo: 'Libro', parte: 99}), /parte 41 de 41|parte (\d+) de \1/);
});
