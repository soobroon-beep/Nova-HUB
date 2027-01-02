// El día de un hábito es el día LOCAL: lo marcado después de las 6 p. m. en México cuenta para hoy, no para mañana.
process.env.TZ = 'America/Mexico_City';
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const lee = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const html = lee('index.html'), pro = lee('nova-pro.js');
const Real = Date;
const enHora = iso => class extends Real { constructor(...a) { a.length ? super(...a) : super(iso); } static now() { return +new Real(iso); } };
const corta = (s, a, b) => { const i = s.indexOf(a); assert.ok(i >= 0, a); return s.slice(i, s.indexOf(b, i) + b.length); };
const utiles = D => new Function('Date', corta(html, 'const localDateStr', '\n};') + "const pad = n => String(n).padStart(2, '0');" + corta(pro, 'const ymd =', '\n') + corta(pro, 'const habitKey =', '\n') + corta(pro, 'const utcKey =', '\n') + corta(pro, 'function streaks', '\n  }') + 'return {localDateStr, habitKey, streaks}')(D);

test('A cualquier hora del día la clave es la de hoy, en toda la app', () => {
  for (const h of ['00:05', '05:59', '12:00', '17:59', '18:00', '20:30', '23:59']) {
    const D = enHora(`2027-01-02T${h}:00-06:00`), u = utiles(D);
    assert.equal(u.localDateStr(new D()), '2027-01-02', h); assert.equal(u.habitKey(new D()), '2027-01-02', h);
  }
});
test('La racha no se rompe ni se infla de noche, y respeta lo ya guardado', () => {
  const logs = ['2026-12-28', '2026-12-30', '2026-12-31', '2027-01-01'], S = new Set(logs), copia = [...logs];
  for (const h of ['09:00', '20:30', '23:59']) {
    const u = utiles(enHora(`2027-01-02T${h}:00-06:00`));
    assert.deepEqual(u.streaks(k => S.has(k), S), {cur: 3, best: 3}, h);
    const T = new Set([...logs, '2027-01-02']); assert.deepEqual(u.streaks(k => T.has(k), T), {cur: 4, best: 4}, h);
  }
  assert.deepEqual(logs, copia);
});
test('Ningún lugar que lee o marca hábitos vuelve a usar la fecha UTC', () => {
  for (const f of ['index.html', 'nova-pro.js', 'dashboard-vivo.js', 'pixel.js', 'menu-cel.js']) for (const [i, l] of lee(f).split('\n').entries())
    if (/\blogs\b/.test(l)) assert.ok(!/toISOString\(\)\.(split|slice)/.test(l), `${f}:${i + 1}`);
  assert.ok(/isoDay = \(\) => localDateStr/.test(html)); assert.ok(/habitKey = ymd;/.test(pro));
});
