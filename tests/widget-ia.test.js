// Pruebas del widget «Zelda» (worker/widget-ia.mjs) con Firebase e IA simulados.
const test = require('node:test'), assert = require('node:assert');
const PID = 'nova-hub-2a8a0', NBP = 'neural-brain-148a4', BASE = `https://firestore.googleapis.com/v1/projects/${PID}/databases/(default)/documents`, NOW = Date.parse('2026-12-23T19:30:00Z');
const {subtle} = globalThis.crypto, b64 = x => Buffer.from(x).toString('base64url');
const MD = '### Lo que avanzaste\n- **Vortex:** nuevo screener\n### Trading y bots\n* Nova 1 hora mejora\n### Lo que viene\n1. Cita a las 3\n### Una sugerencia para hoy\nTermina el [reel](https://x.com)\n[[accion]]{"tipo":"recordar"}[[/accion]]';
async function setup() {
  const W = await import('../worker/widget-ia.mjs'), V = await import('../worker/widget.mjs'), R = await import('../worker/reminders.mjs');
  const kp = await subtle.generateKey({name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256'}, true, ['sign', 'verify']), kid = 'k' + Math.random(), jwk = {...await subtle.exportKey('jwk', kp.publicKey), kid};
  const token = async (sub = 'NB1', aud = NBP, extra = {}) => { const s = NOW / 1000, u = b64(JSON.stringify({alg: 'RS256', kid})) + '.' + b64(JSON.stringify({aud, iss: 'https://securetoken.google.com/' + aud, sub, iat: s - 10, exp: s + 3000, ...extra})); return u + '.' + b64(await subtle.sign('RSASSA-PKCS1-v1_5', kp.privateKey, Buffer.from(u))); };
  const F = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, R.encode(v)]));
  const db = {lookups: 0, hub: null, links: {}, commits: [], reports: [{kind: 'watch', alert: true, read: false, title: 'ALERTA bot', text: 'x', at: NOW - 5}, {kind: 'watch', alert: true, read: true, title: 'vieja', text: '', at: NOW - 6}, {kind: 'daily', title: 'Tu resumen', text: MD, at: NOW - 9}], proposals: [{status: 'pendiente', at: 1}, {status: 'aprobada', at: 2}], notes: [{text: 'Tatúa martes', createdAt: 1}], events: [{app: 'novahub', title: 'Nota nueva', at: NOW - 99}]};
  const J = (o, s = 200) => new Response(JSON.stringify(o), {status: s}); let prompt = null, answer = '**Hola**, hoy tienes una cita.';
  const fake = async (url, init = {}) => {
    url = String(url); if (url.includes('/jwk/')) return J({keys: [jwk]}); if (url.includes('identitytoolkit')) { assert.strictEqual(init.headers.authorization, 'Bearer AUTH'); assert.ok(url.includes(PID)); db.lookups++; return db.lookupFails ? J({}, 403) : J({users: JSON.parse(init.body).email[0] === 'a@x.mx' ? [{localId: 'HUB1'}] : []}); } assert.strictEqual(init.headers.authorization, 'Bearer AT'); const body = init.body ? JSON.parse(init.body) : null; let m;
    if (url.endsWith(':runQuery')) { const q = body.structuredQuery, col = q.from[0].collectionId; if (col === 'widgetLinksIA') { assert.ok(url.includes(PID)); return J(Object.entries(db.links).filter(([, f]) => f.uid.stringValue === q.where.fieldFilter.value.stringValue).map(([k, fields]) => ({document: {name: 'x/widgetLinksIA/' + k, fields}}))); } assert.ok(url.includes(`/${NBP}/`) && url.includes('/users/NB1'), 'solo su cuenta'); return J(db[col].map((d, i) => ({document: {name: 'x/' + i, fields: F(d)}}))); }
    if ((m = /widgetLinksIA\/(\w+)$/.exec(url))) return db.links[m[1]] ? J({fields: db.links[m[1]]}) : J({}, 404);
    if (url.includes('/users/HUB1?')) { assert.ok(url.includes(PID)); return db.hub ? J({name: 'x/HUB1', fields: F(db.hub)}) : J({}, 500); }
    if (url.endsWith('/brains/_core?mask.fieldPaths=gcal')) return J({name: 'x/_core', fields: F({gcal: db.gcal || null})});
    if (url.endsWith('/brains/_core')) return J({name: 'x/_core', fields: F({owner: 'Ana', learned: {text: 'Perfil'}, gcal: {events: [{when: 'hoy 3 pm', title: 'Cita', endMs: NOW + 1}, {when: 'ayer', title: 'Pasada', endMs: NOW - 1}]}})});
    if (url.endsWith(':commit')) { db.commits.push({url, body}); for (const w of body.writes) { if (w.delete) delete db.links[w.delete.split('/').pop()]; else if (w.update.name.includes('widgetLinksIA/')) db.links[w.update.name.split('/').pop()] = w.update.fields; } return J({}); }
    throw new Error('llamada inesperada ' + url);
  };
  const call = async (path, {auth, body, method = body ? 'POST' : 'GET'} = {}) => { const r = await W.widgetIaRoute(new Request('https://w.dev/widget/ia' + path, {method, headers: {'cf-connecting-ip': String(Math.random()), ...(auth ? {authorization: 'Bearer ' + auth} : {})}, body: body ? JSON.stringify(body) : undefined}), {service: async () => ({base: BASE, H: {authorization: 'Bearer AT'}, pid: PID}), authService: async () => ({authorization: 'Bearer AUTH'}), decode: R.decode, encode: R.encode, env: {}}, fake, NOW, async (e, msgs) => { prompt = msgs; return answer ? {text: answer} : null; }); return {status: r.status, ...await r.json()}; };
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

const at = t => Date.parse(t + '-06:00');
test('citas: solo el calendario de tatuajes, y manda la agenda más nueva', async () => {
  const {W} = await setup();
  assert.deepStrictEqual(W.citas(null, null, NOW), {citas: null, citasAt: 0});
  const ev = (title, d, cal = '🔥Tatuajes🔥') => ({title, cal, when: 'x', startMs: at(d), endMs: at(d) + 36e5});
  const core = {at: NOW - 5000, events: [ev('Vieja', '2026-12-24T10:00:00'), ev('Pasada', '2026-12-22T10:00:00'), ev('Dentista', '2026-12-24T11:00:00', 'Personal'), ev('Año nuevo', '2027-01-02T12:00:00')]};
  const hub = {at: NOW - 100, events: [{date: '2026-12-24', start: '12:00', end: '16:00', title: 'Dragón', calName: '🔥Tatuajes🔥'}, {date: '2026-12-24', start: '09:00', title: 'Junta', calName: 'Trabajo'}, {date: '2026-12-25', start: '22:00', end: '01:00', title: 'Noche', calName: 'Tatuajes'}, {date: '2026-12-26', start: '', title: 'Expo', calName: 'Tatuajes'}]};
  const r = W.citas(core, hub, NOW); assert.deepStrictEqual(r.citas.map(c => c.t), ['Dragón', 'Noche', 'Expo', 'Año nuevo']); assert.strictEqual(r.citasAt, NOW - 100);
  assert.strictEqual(r.citas[0].s, at('2026-12-24T12:00:00')); assert.strictEqual(r.citas[1].e, at('2026-12-26T01:00:00')); assert.strictEqual(r.citas[2].all, true);
  assert.deepStrictEqual(W.citas({...core, at: NOW}, hub, NOW).citas.map(c => c.t), ['Vieja', 'Año nuevo']);
});
test('horario: solo su calendario, próximos 3 días, y sin tocar las citas', async () => {
  const {W} = await setup(); assert.strictEqual(W.horario(null, null, null, NOW), null); assert.deepStrictEqual(W.horario({at: 1, events: []}, null, [], NOW), []);
  const ev = (title, d, cal = 'Horario') => ({title, cal, when: 'x', startMs: at(d), endMs: at(d) + 36e5});
  const core = {at: NOW - 5000, events: [ev('Gym viejo', '2026-12-24T11:00:00'), ev('Lejos', '2026-12-28T11:00:00'), ev('Pago', '2026-12-24T12:00:00', '💳Pagos💳'), ev('Koi', '2026-12-24T15:00:00', '🔥Tatuajes🔥')]};
  assert.deepStrictEqual(W.horario(core, null, null, NOW).map(c => c.t), ['Gym viejo']); assert.deepStrictEqual(W.citas(core, null, NOW).citas.map(c => c.t), ['Koi']);
  const hub = {at: NOW, events: [{date: '2026-12-23', start: '12:00', end: '15:00', title: 'Trabajar', calName: 'Horario'}, {date: '2026-12-23', start: '08:30', end: '09:00', title: 'Despertar', calName: 'Horario'}, {date: '2026-12-24', start: '11:00', end: '13:30', title: 'Gym', calName: 'Horario'}, {date: '2026-12-24', start: '09:00', title: 'Junta', calName: 'Personal'}]};
  const r = W.horario(core, hub, null, NOW); assert.deepStrictEqual(r.map(c => c.t), ['Trabajar', 'Gym']); assert.strictEqual(r[1].e, at('2026-12-24T13:30:00'));
});
test('horario: con la copia atrasada repite el mismo día de la semana; si no hay, usa los bloques de Nova Hub', async () => {
  const {W} = await setup(), h = (date, title, start = '11:00', end = '13:30') => ({date, start, end, title, calName: 'Horario'});
  // NOW es miércoles 23; la copia es del miércoles 16 y solo cubre del 16 al 19
  const hub = {at: at('2026-12-16T09:00:00'), events: [h('2026-12-16', 'Gym', '15:00', '17:00'), h('2026-12-16', 'Desayuno', '08:00', '09:00'), h('2026-12-17', 'Bici'), h('2026-12-18', 'Contenido')]};
  let r = W.horario(null, hub, null, NOW); assert.deepStrictEqual(r.map(c => c.t), ['Gym', 'Bici', 'Contenido']); assert.strictEqual(r[0].s, at('2026-12-23T15:00:00')); assert.strictEqual(r[2].s, at('2026-12-25T11:00:00'));
  // un día que la copia sí cubre y quedó vacío se respeta
  r = W.horario(null, {at: NOW, events: [h('2026-12-24', 'Solo jueves')]}, [{title: 'Bloque', start: '10:00', end: '11:00'}], NOW); assert.deepStrictEqual(r.map(c => c.t), ['Solo jueves']);
  // sin calendario «Horario» en la copia: los bloques de Nova Hub, según sus días
  r = W.horario(null, {at: NOW, events: []}, [{title: 'Dibujar', start: '16:00', end: '18:00', repeatDays: [3]}, {title: 'Leer', start: '20:00', end: '21:00'}, {title: 'mala', start: 'x'}], NOW);
  assert.deepStrictEqual(r.map(c => c.t), ['Dibujar', 'Leer', 'Leer', 'Leer']); assert.strictEqual(r[0].s, at('2026-12-23T16:00:00')); assert.strictEqual(W.horario(null, null, [{title: 'Leer', start: '20:00', end: '21:00'}], NOW).length, 3);
});
test('briefing: solo con el mismo correo verificado; si falla, el resumen sale igual', async () => {
  const {db, call, token, key, id} = await setup(), mail = {email: 'A@x.mx', email_verified: true};
  await call('/link', {auth: await token('NB1', NBP, {email: 'a@x.mx', email_verified: false}), body: {id}}); assert.strictEqual(db.lookups, 0);
  let r = await call('', {auth: key}); assert.strictEqual(r.hub, false); assert.strictEqual(r.brief, null); assert.strictEqual(r.citas, null); assert.strictEqual(r.msgs.length, 4);
  db.lookupFails = true; assert.strictEqual((await call('/link', {auth: await token('NB1', NBP, mail), body: {id}})).ok, true); db.lookupFails = false;
  assert.strictEqual((await call('/link', {auth: await token('NB1', NBP, mail), body: {id}})).ok, true, 'volver a conectar agrega Nova Hub');
  r = await call('', {auth: key}); assert.strictEqual(r.status, 200); assert.strictEqual(r.hub, true); assert.strictEqual(r.brief, null, 'Nova Hub caído'); assert.strictEqual(r.msgs.length, 4);
  db.hub = {gcalAgenda: {at: NOW, events: [{date: '2026-12-23', start: '18:00', end: '20:00', title: 'Koi', calName: 'Tatuajes'}]}, briefings: [{date: '2026-12-22', id: 1, sections: {noticias: [{titulo: 'Vieja', resumen: ''}]}}, {date: '2026-12-23', id: 2, weather: {ok: true, desc: 'Nublado', minC: 12, maxC: 21}, sections: {climaTip: 'Lleva suéter.', noticias: [{titulo: '**Nota**', resumen: 'Detalle'}], ia: {puntos: [{titulo: 'Modelo', resumen: 'x'}], aplicar: [{proyecto: 'VORTEX', avance: 'Modelo', idea: 'Úsalo'}]}, tatuaje: {titulo: 'Tigre', idea: 'y'}, orizaba: [{titulo: 'Feria', cuando: 'Sáb', donde: 'Centro'}]}}]};
  r = await call('', {auth: key}); assert.strictEqual(r.citas[0].t, 'Koi'); assert.deepStrictEqual(r.horario, []); assert.strictEqual(r.brief.f, '2026-12-23');
  assert.deepStrictEqual(r.brief.items.map(x => x.k), ['clima', 'mundo', 'ia', 'app', 'tatuaje', 'evento']); assert.deepStrictEqual(r.brief.items[1], {k: 'mundo', t: 'Nota', d: 'Detalle'}); assert.strictEqual(r.brief.items[3].p, 'VORTEX'); assert.strictEqual(r.brief.items[5].d, 'Sáb · Centro');
});
