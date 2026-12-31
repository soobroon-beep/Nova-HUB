// Minimizar o expandir una nota se queda como la dejaste en todos los dispositivos y nunca pisa lo escrito en ella.
'use strict';
const { test } = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8'), { Cloud, makeDevice } = require('./sync-harness.js');
test('La vista de una nota viaja a los demás dispositivos sin pisar una edición hecha a la vez', async () => {
  const cloud = new Cloud(), a = makeDevice(html, cloud, 'UID'), b = makeDevice(html, cloud, 'UID'), nota = () => cloud.docs['users/UID'].notes.find(n => n.id === 1);
  await a.login(); a.add('notes', { id: 1, title: 'Larga', body: 'texto', updatedAt: 1 }); await a.flush(); await b.login();
  a.edit('notes', 1, { vista: 'abierta' }); await a.flush(); await b.flush();
  assert.strictEqual(nota().vista, 'abierta');
  b.edit('notes', 1, { body: 'editado en la PC', updatedAt: 9 }); a.edit('notes', 1, { vista: 'cerrada' });
  await b.flush(); await a.flush(); await b.flush();
  assert.strictEqual(nota().body, 'editado en la PC');
});
