// Pruebas del calendario siempre conectado (worker/calendario.mjs) con Google y Firebase simulados.
const test = require('node:test'), assert = require('node:assert');
const PID = 'nova-hub-2a8a0', BASE = `https://firestore.googleapis.com/v1/projects/${PID}/databases/(default)/documents`, NOW = Date.parse('2026-12-28T14:22:00Z'), H = 36e5;
const {subtle} = globalThis.crypto, b64 = x => Buffer.from(x).toString('base64url');
const LIST = [{id: 'tat', summary: 'x', summaryOverride: '🔥Tatuajes🔥', accessRole: 'owner', backgroundColor: '#f00'}, {id: 'hor', summary: 'Horario', accessRole: 'owner'}, {id: 'fest', summary: 'Festivos', accessRole: 'reader'}, {id: 'amigo', summary: 'De un amigo', accessRole: 'reader'}];

async function setup() {
  const C = await import('../worker/calendario.mjs'), R = await import('../worker/reminders.mjs');
  const kp = await subtle.generateKey({name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256'}, true, ['sign', 'verify']);
  const kid = 'k' + Math.random(), jwk = {...await subtle.exportKey('jwk', kp.publicKey), kid};
  const token = async (sub = 'U1', over = {}) => { const s = NOW / 1000, u = b64(JSON.stringify({alg: 'RS256', kid})) + '.' + b64(JSON.stringify({aud: PID, iss: 'https://securetoken.google.com/' + PID, sub, iat: s - 10, exp: s + 3000, ...over})); return u + '.' + b64(await subtle.sign('RSASSA-PKCS1-v1_5', kp.privateKey, Buffer.from(u))); };
  const db = {docs: {'users/U1': {notes: R.encode([{id: 1}])}}, shared: new Set(['tat', 'hor', 'fest', 'amigo']), down: new Set(), writes: [], now: NOW,
    ev: {tat: [{id: 't1', summary: 'Dragón', start: {dateTime: '2026-12-28T16:00:00-06:00'}, end: {dateTime: '2026-12-28T20:00:00-06:00'}}], hor: [{id: 'h1', summary: 'Gym', start: {dateTime: '2026-12-29T07:00:00-06:00'}, end: {dateTime: '2026-12-29T08:00:00-06:00'}}], fest: [{id: 'f1', summary: 'Año Nuevo', start: {date: '2026-12-31'}, end: {date: '2027-01-02'}}]}};
  const J = (o, s = 200) => new Response(JSON.stringify(o), {status: s});
  const fake = async (url, init = {}) => {
    url = String(url); const auth = (init.headers || {}).authorization; let m;
    if (url.includes('/jwk/')) return J({keys: [jwk]});
    if (url.includes('/calendarList')) return auth === 'Bearer DE-VICTOR' ? J({items: LIST}) : J({}, 401);
    if ((m = /calendar\/ical\/(\w+)\/public/.exec(url))) return new Response(null, {status: m[1] === 'fest' ? 200 : 404});
    if ((m = /calendars\/(\w+)\/events/.exec(url))) { assert.strictEqual(auth, 'Bearer SA'); return db.down.has(m[1]) ? J({}, 500) : db.shared.has(m[1]) ? J({summary: 'x', items: db.ev[m[1]] || []}) : J({}, 404); }
    assert.ok(url.startsWith(BASE)); assert.strictEqual(auth, 'Bearer FS');
    const u = new URL(url), doc = u.pathname.split('/documents/')[1];
    if (init.method === 'DELETE') { delete db.docs[doc]; return J({}); }
    if (init.method === 'PATCH') { const f = JSON.parse(init.body).fields; assert.deepStrictEqual(u.searchParams.getAll('updateMask.fieldPaths').sort(), Object.keys(f).sort()); db.writes.push([doc, Object.keys(f)]); db.docs[doc] = {...db.docs[doc], ...f}; return J({}); }
    if (doc === 'calLinks') return J({documents: Object.entries(db.docs).filter(([k]) => k.startsWith('calLinks/')).map(([k, fields]) => ({name: 'x/' + k, fields}))});
    return db.docs[doc] ? J({fields: db.docs[doc]}) : J({}, 404);
  };
  const deps = {service: async () => ({pid: PID, base: BASE, H: {authorization: 'Bearer FS'}}), google: async () => ({mail: 'robot@sa', token: 'SA'}), decode: R.decode, encode: R.encode};
  const call = async (path, body = {}, auth) => { const r = await C.calendarioRoute(new Request('https://w.dev/calendario/' + path, {method: 'POST', headers: {'cf-connecting-ip': String(Math.random()), authorization: 'Bearer ' + (auth || await token())}, body: JSON.stringify(body)}), deps, fake, db.now); return {status: r.status, ...await r.json()}; };
  return {C, R, db, call, token, tick: () => C.calendarioTick(deps, fake, db.now), link: ids => call('link', {token: 'DE-VICTOR', ids: ids || ['tat', 'hor', 'fest'], tz: 'America/Mexico_City'})};
}

test('se conecta una vez y sigue funcionando días después, sin el permiso de una hora', async () => {
  const {db, call, link, token} = await setup();
  assert.deepStrictEqual(await call('eventos'), {status: 200, linked: false});
  assert.strictEqual((await call('correo')).mail, 'robot@sa');
  const l = await link(); assert.strictEqual(l.ok, true); assert.deepStrictEqual(l.fuera, []); assert.ok(l.cals.includes('🔥Tatuajes🔥'));
  assert.ok(!JSON.stringify(db.docs).includes('DE-VICTOR'), 'el permiso temporal no se guarda');
  db.now += 40 * 24 * H; const s = db.now / 1000, t = await token('U1', {iat: s - 10, exp: s + 3000}), e = await call('eventos', {}, t);
  assert.strictEqual(e.linked, true); assert.deepStrictEqual(e.cals.find(c => c.id === 'tat').items[0].summary, 'Dragón');
});

test('nadie más puede leer tu calendario', async () => {
  const {call, link, token, db} = await setup(); await link();
  for (const bad of ['x.y.z', await token('U1', {aud: 'otro'}), await token('U1', {exp: NOW / 1000 - 100})]) for (const p of ['eventos', 'link', 'unlink', 'correo']) assert.strictEqual((await call(p, {}, bad)).status, 401);
  assert.deepStrictEqual(await call('eventos', {}, await token('U2')), {status: 200, linked: false});
  assert.strictEqual((await call('link', {token: 'FALSO', ids: ['tat']}, await token('U2'))).status, 403, 'sin permiso de Google sobre ese calendario no se conecta');
  assert.ok(!db.docs['calLinks/U2']);
  const l = await link(['tat', 'amigo', 'no-es-mio']); assert.deepStrictEqual(l.cals, ['🔥Tatuajes🔥']); assert.deepStrictEqual(l.fuera, [{id: 'amigo', name: 'De un amigo', propio: false}]);
});

test('si Google aún no aplica el permiso, no se guarda y avisa cuál falta', async () => {
  const {call, link, db} = await setup(); db.shared.clear();
  const l = await link(['tat']); assert.strictEqual(l.ok, false); assert.strictEqual(l.fuera[0].propio, true); assert.ok(!db.docs['calLinks/U1']);
  assert.strictEqual((await call('eventos')).linked, false);
  db.shared.add('fest'); const all = {token: 'DE-VICTOR', ids: ['tat', 'hor', 'fest']};
  assert.strictEqual((await call('link', {...all, parcial: true})).ok, false, 'solo con los festivos no cuenta como conectado');
  db.shared.add('tat'); assert.strictEqual((await call('link', all)).ok, false, 'falta uno tuyo: la app reintenta');
  const p = await call('link', {...all, parcial: true}); assert.strictEqual(p.ok, true); assert.strictEqual(p.fuera[0].name, 'Horario');
});

test('un calendario que falla no tumba a los demás, y si Google se cae es un error pasajero', async () => {
  const {call, link, db} = await setup(); await link(); db.shared.delete('hor');
  let e = await call('eventos'); assert.strictEqual(e.cals.find(c => c.id === 'hor').error, 404); assert.strictEqual(e.cals.find(c => c.id === 'tat').items.length, 1);
  db.shared.add('hor'); ['tat', 'hor', 'fest'].forEach(x => db.down.add(x)); assert.strictEqual((await call('eventos')).status, 502);
});

test('con la app cerrada, la agenda del briefing y los widgets se pone al día sola', async () => {
  const {R, link, db, tick, call} = await setup(); await link();
  assert.strictEqual(await tick(), 1); const g = () => R.decode(db.docs['users/U1'].gcalAgenda);
  assert.deepStrictEqual(g().events, [{date: '2026-12-28', start: '16:00', end: '20:00', title: 'Dragón', calName: '🔥Tatuajes🔥'}, {date: '2026-12-29', start: '07:00', end: '08:00', title: 'Gym', calName: 'Horario'}, {date: '2026-12-31', start: '', end: '', title: 'Año Nuevo', calName: 'Festivos'}]);
  assert.deepStrictEqual(R.decode(db.docs['users/U1'].notes), [{id: 1}]); assert.ok(db.writes.filter(w => w[0] === 'users/U1').every(w => w[1].join() === 'gcalAgenda'), 'no toca nada más');
  assert.strictEqual(await tick(), 0, 'sin cambios no escribe');
  db.ev.tat = []; db.down.add('tat'); assert.strictEqual(await tick(), 0); assert.strictEqual(g().events[0].title, 'Dragón', 'un fallo no borra la cita');
  db.down.clear(); assert.strictEqual(await tick(), 1); assert.strictEqual(g().events[0].title, 'Gym');
  await call('eventos', {ocultos: ['g_h1']}); await tick(); assert.ok(!g().events.some(e => e.title === 'Gym'), 'lo oculto en la app tampoco sale en los widgets');
  await call('unlink'); assert.strictEqual(await tick(), 0); assert.strictEqual((await call('eventos')).linked, false);
});
