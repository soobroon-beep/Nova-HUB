// Candados del inicio de sesión: evitan que regrese la falla del 28 dic 2026 (en el celular salía la foto de la cuenta,
// pero sin sesión, y el botón de entrar no hacía nada). También comprueba que lo escrito mientras tanto no se pierde.
'use strict';
const { test } = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8');
const html = read('index.html'), sw = read('sw.js'), src = read('scripts/firebase-bundle.mjs');
const { Cloud, makeDevice } = require('./sync-harness.js');

test('Firebase se carga desde la app y queda guardado para abrir sin internet', () => {
  assert.ok(!/gstatic\.com\/firebasejs/.test(html), 'index.html no debe depender de gstatic.com');
  const url = html.match(/import\('\.\/(vendor\/firebase-[\d.]+\.js\?v=\d+)'/)[1];
  assert.ok(sw.includes("'./" + url + "'"), 'sw.js debe guardar exactamente ' + url);
  assert.ok(fs.existsSync(path.join(root, url.split('?')[0])));
});
test('Restaurar la sesión no espera la ventana de Google', () => {
  assert.ok(!/\bgetAuth\(/.test(html));
  assert.ok(!/popupRedirectResolver\s*:/.test(src));
  assert.ok(/reloadAndSetCurrentUserOrClear/.test(read('vendor/' + html.match(/vendor\/(firebase-[\d.]+\.js)/)[1])), 'el paquete debe traer la sesión inmediata');
});
test('La app nunca deja de esperar a Firebase', () => {
  assert.ok(!/waitAttempts/.test(html));
  assert.ok(/addEventListener\('nova-fb-ready', start\)/.test(html) && /dispatchEvent\(new Event\('nova-fb-ready'\)\)/.test(html));
});
test('Lo creado y editado mientras no hay sesión se une con la nube al recuperarla', async () => {
  const cloud = new Cloud(), uid = 'UID', a = makeDevice(html, cloud, uid), b = makeDevice(html, cloud, uid);
  await a.login();
  a.add('events', { id: 1, title: 'Cita', date: '2026-12-30' }); a.add('notes', { id: 2, title: 'Nota', content: 'x', updatedAt: 1 }); await a.flush();
  const cel = a.restart();                                   // se abre la app y la sesión no se recupera
  cel.add('events', { id: 3, title: 'Evento sin sesión', date: '2026-12-31' });
  cel.edit('notes', 2, { content: 'editada sin sesión', updatedAt: 5 });
  await b.login(); b.add('events', { id: 4, title: 'Desde la PC', date: '2027-01-02' }); await b.flush();
  await cel.login(); await cel.flush(); await b.flush();     // vuelve la sesión
  const doc = cloud.docs['users/' + uid];
  assert.deepStrictEqual(doc.events.map(e => e.id).filter(i => typeof i === 'number').sort(), [1, 3, 4]);
  assert.strictEqual(doc.notes.find(n => n.id === 2).content, 'editada sin sesión');
});
