/* ════════════════════════════════════════════════════════════════════
   NOVA HUB · Recordatorios
   · Radar: un reloj de 24 horas con tus recordatorios. El ángulo es la hora; el anillo, qué tan lejos está el día.
   · A un lado, el que sigue (o el que toques) con su cuenta regresiva.
   · Captura rápida, tira de 7 días y la lista por cercanía.
   · Mismos datos de siempre: state.reminders. «Hecho» agrega r.hecho (fecha) y marca notified para que ya no avise.
     Posponer cambia datetime y vuelve a poner notified:false, así el servidor de avisos lo manda a la hora nueva.
   ════════════════════════════════════════════════════════════════════ */
(() => {
  'use strict';
  const DIA = 864e5, VUELTA = 9;   // segundos por vuelta del radar
  const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const ms = n => `<span class="material-symbols-outlined" aria-hidden="true">${n}</span>`;
  const plural = (n, a, b) => `${n} ${n === 1 ? a : b}`;
  const DS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'], MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const p2 = n => String(n).padStart(2, '0'), ymd = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`, loc = d => `${ymd(d)}T${p2(d.getHours())}:${p2(d.getMinutes())}`;
  const mas = (d, n, h = 0, m = 0) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, h, m);
  const color = c => /^(#[0-9a-f]{3,8}|var\(--[\w-]+\)|(rgb|hsl)a?\([\d\s.,%/]+\))$/i.test(String(c || '').trim()) ? String(c).trim() : '#7c6af7';
  const zumba = k => { try { haptic(k); } catch (e) {} };
  const quieto = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
  const hora = d => d.toLocaleTimeString('es-MX', {hour: 'numeric', minute: '2-digit'}).replace(/\s/g, ' ');
  const lejos = d => Math.round((mas(d, 0) - mas(new Date(), 0)) / DIA);
  const dia = d => { const n = lejos(d); return n === 0 ? 'Hoy' : n === 1 ? 'Mañana' : n === -1 ? 'Ayer' : n > 1 && n < 7 ? DS[d.getDay()] : `${DS[d.getDay()].slice(0, 3)} ${d.getDate()} ${MES[d.getMonth()]}${d.getFullYear() !== new Date().getFullYear() ? ' ' + d.getFullYear() : ''}`; };
  function falta(d) { const s = Math.round((d - Date.now()) / 1000), a = Math.abs(s), m = Math.round(a / 60), h = Math.floor(m / 60), t = m < 1 ? 'un momento' : m < 60 ? `${m} min` : h < 24 ? `${h} h${m % 60 && h < 6 ? ` ${m % 60} min` : ''}` : plural(Math.max(1, Math.abs(lejos(d))), 'día', 'días'); return s >= 0 ? `en ${t}` : `hace ${t}`; }

  const todos = () => (state.reminders || []).filter(r => r && r.datetime).map(r => ({r, d: new Date(r.datetime)})).filter(x => !isNaN(x.d));
  const busca = id => (state.reminders || []).find(r => String(r.id) === String(id));
  let sel = '', diaSel = '', cuando = 1, reloj = 0, ro = null, saliendo = new Set();
  const raiz = () => document.querySelector('#content>.rc');

  const CUANDO = () => { const h = new Date(), L = [['En 1 hora', new Date(Date.now() + 36e5)]]; if (h.getHours() < 19) L.push(['Hoy, 8 p.m.', mas(h, 0, 20)]); L.push(['Mañana, 9 a.m.', mas(h, 1, 9)]); const s = (6 - h.getDay() + 7) % 7; if (s > 1) L.push(['Sábado, 10 a.m.', mas(h, s, 10)]); return L; };

  function render() {
    const c = document.getElementById('content'); if (!c) return;
    if (raiz()) return refresca();
    c.style.padding = ''; sel = diaSel = ''; cuando = Math.max(0, CUANDO().findIndex(x => /^Mañana/.test(x[0])));
    c.innerHTML = `<div class="np-view rc">
      <div class="np-vhead"><div class="np-vtitle">Recordatorios</div><div class="np-vh-r"><button type="button" class="btn btn-primary" id="newReminderBtn">+ Nuevo</button></div></div>
      <section class="rc-top"><div class="rc-radar"><div class="rc-disco"><i class="aro"></i><i class="aro"></i><i class="aro"></i><i class="aro"></i><i class="barre"></i><i class="ahora"></i><span class="h0">12 a.m.</span><span class="h6">6 a.m.</span><span class="h12">12 p.m.</span><span class="h18">6 p.m.</span><div class="rc-campana">${ms('notifications')}</div><div class="rc-puntos"></div></div></div><div class="rc-sigue" aria-live="polite"></div></section>
      <form class="rc-nuevo"><label>${ms('add_alert')}<input data-dictation="line" placeholder="¿Qué te recuerdo?" aria-label="¿Qué te recuerdo?" enterkeyhint="done" autocomplete="off"></label><div class="rc-cuando"></div><button type="submit" class="btn btn-primary">Guardar</button></form>
      <div class="rc-tira"></div><div class="rc-lista"></div></div>`;
    const r = raiz(); r.addEventListener('click', toca); r.querySelector('form').addEventListener('submit', crea);
    refresca(); if (!quieto()) r.classList.add('entra');
    ro?.disconnect(); let w = 0; ro = new ResizeObserver(() => { if (!r.isConnected) return ro.disconnect(); if (r.clientWidth !== w) { w = r.clientWidth; acomoda(); } }); ro.observe(r);
    clearInterval(reloj); reloj = setInterval(late, 1000);
  }
  let ultimoMin = 0;
  function late() {
    const r = raiz(); if (!r) { clearInterval(reloj); return; } if (document.hidden) return;
    cuenta(); const m = Math.floor(Date.now() / 6e4); if (m !== ultimoMin) { ultimoMin = m; if (!saliendo.size) refresca(); }
  }

  /* ── Radar ── */
  const ANILLO = n => n <= 0 ? .4 : n === 1 ? .62 : n < 7 ? .82 : .99;
  function radar(F) {
    const h = new Date(), ang = d => (d.getHours() * 60 + d.getMinutes()) / 4;
    raiz().querySelector('.rc-disco').style.setProperty('--ahora', ang(h) + 'deg');
    raiz().querySelector('.rc-puntos').innerHTML = F.slice(0, 26).map(({r, d}) => { const a = ang(d), R = ANILLO(lejos(d)) * 50, t = (a - 90) * Math.PI / 180; return `<button type="button" data-punto="${esc(r.id)}" class="${String(r.id) === sel ? 'on' : ''}" style="left:${(50 + R * Math.cos(t)).toFixed(2)}%;top:${(50 + R * Math.sin(t)).toFixed(2)}%;--c:${color(r.color)};--e:${(a / 360 * VUELTA - VUELTA).toFixed(2)}s" title="${esc(r.title)}, ${dia(d).toLowerCase()} ${hora(d)}" aria-label="${esc(r.title)}, ${dia(d).toLowerCase()} ${hora(d)}"></button>`; }).join('');
  }
  function sigue(F) {
    const c = raiz().querySelector('.rc-sigue'), x = F.find(x => String(x.r.id) === sel) || F[0];
    raiz().querySelector('.rc-top').style.setProperty('--c', x ? color(x.r.color) : 'var(--np-tint)');
    if (!x) { c.dataset.id = ''; c.innerHTML = `<small>Todo tranquilo</small><h2>No tienes nada por venir</h2><p>Escribe abajo lo que no quieras olvidar y te aviso a la hora.</p>`; return; }
    const {r, d} = x, k = r.id + r.datetime + r.title + (r.desc || '') + (F[0] === x); if (c.dataset.id === k) return; c.dataset.id = k;
    c.innerHTML = `<small>${F[0] === x ? 'Sigue' : 'Elegido'}</small><h2>${esc(r.title)}</h2><p>${dia(d)}, ${hora(d)}${r.desc ? `<br>${esc(r.desc)}` : ''}</p><div class="rc-cuenta" data-t="${+d}" role="timer"></div><div class="rc-acc"><button type="button" class="btn btn-primary" data-hecho="${esc(r.id)}">${ms('check')}Hecho</button><button type="button" class="btn btn-ghost" data-pos="${esc(r.id)}">${ms('snooze')}Posponer</button></div>`;
    if (!quieto()) [...c.children].forEach((e, i) => e.animate([{opacity: 0, transform: 'translateY(10px)'}, {opacity: 1, transform: 'none'}], {duration: 380, delay: i * 45, fill: 'backwards', easing: 'cubic-bezier(.2,.8,.2,1)'}));
    cuenta();
  }
  function cuenta() {
    const c = raiz()?.querySelector('.rc-cuenta'); if (!c) return; const s = Math.max(0, Math.floor((+c.dataset.t - Date.now()) / 1000)), d = Math.floor(s / 86400), V = d ? [[d, d === 1 ? 'día' : 'días'], [Math.floor(s / 3600) % 24, 'h'], [Math.floor(s / 60) % 60, 'min']] : [[Math.floor(s / 3600), 'h'], [Math.floor(s / 60) % 60, 'min'], [s % 60, 's']];
    if (c.children.length !== 3) c.innerHTML = '<span><b></b><small></small></span>'.repeat(3);
    V.forEach(([n, u], i) => { const b = c.children[i].firstChild, t = i || !d ? p2(n) : String(n); if (b.textContent !== t) { b.textContent = t; if (!quieto()) b.animate([{transform: 'translateY(-35%)', opacity: .2}, {transform: 'none', opacity: 1}], {duration: 260, easing: 'ease-out'}); } c.children[i].lastChild.textContent = u; });
  }

  /* ── Tira y lista ── */
  function tira(F) {
    const h = new Date(); raiz().querySelector('.rc-tira').innerHTML = Array.from({length: 7}, (_, i) => { const d = mas(h, i), k = ymd(d), L = F.filter(x => ymd(x.d) === k); return `<button type="button" data-dia="${k}" class="${diaSel === k ? 'on' : ''}" aria-pressed="${diaSel === k}" aria-label="${DS[d.getDay()]} ${d.getDate()}: ${plural(L.length, 'recordatorio', 'recordatorios')}"><small>${i ? DS[d.getDay()].slice(0, 3) : 'Hoy'}</small><b>${d.getDate()}</b><i>${L.slice(0, 4).map(x => `<u style="background:${color(x.r.color)}"></u>`).join('')}</i></button>`; }).join('');
  }
  const fila = ({r, d}, tipo) => `<article class="rc-r ${tipo}" data-id="${esc(r.id)}" style="--c:${color(r.color)}"><button type="button" class="rc-chk" data-hecho="${esc(r.id)}" aria-pressed="${!!r.hecho}" aria-label="${r.hecho ? 'Marcar como no hecho' : 'Marcar como hecho'}">${ms('check')}</button><div class="rc-x"><b>${esc(r.title)}</b>${r.desc ? `<p>${esc(r.desc)}</p>` : ''}<small><span>${tipo === 'hoy' ? '' : dia(d) + ', '}${hora(d)}</span>${r.hecho ? '' : `<em>${falta(d)}</em>`}${(r.tags || []).map(t => `<i>${esc(t)}</i>`).join('')}</small></div><div class="rc-b">${r.hecho ? '' : `<button type="button" data-pos="${esc(r.id)}" aria-label="Posponer" title="Posponer">${ms('snooze')}</button>`}<button type="button" data-ed="${esc(r.id)}" aria-label="Editar" title="Editar">${ms('edit')}</button><button type="button" data-del="${esc(r.id)}" aria-label="Eliminar" title="Eliminar">${ms('delete')}</button></div></article>`;
  function refresca() {
    const r = raiz(); if (!r) return; const T = todos(), ya = Date.now(), F = T.filter(x => !x.r.hecho && x.d >= ya).sort((a, b) => a.d - b.d), V = T.filter(x => !x.r.hecho && x.d < ya).sort((a, b) => b.d - a.d), H = T.filter(x => x.r.hecho).sort((a, b) => String(b.r.hecho).localeCompare(String(a.r.hecho)));
    if (sel && !F.some(x => String(x.r.id) === sel)) sel = '';
    radar(F); sigue(F); tira(F);
    const C = CUANDO(); cuando = Math.min(cuando, C.length - 1); r.querySelector('.rc-cuando').innerHTML = C.map((x, i) => `<button type="button" data-c="${i}" class="${i === cuando ? 'on' : ''}" aria-pressed="${i === cuando}">${x[0]}</button>`).join('') + `<button type="button" data-elige>${ms('calendar_month')}Elegir</button>`;
    const L = r.querySelector('.rc-lista'), abierto = L.querySelector('details')?.open, g = (t, X, tipo, extra = '') => X.length ? `<section><header><h3>${t}</h3><span>${X.length}</span>${extra}</header><div class="rc-g">${X.map(x => fila(x, tipo)).join('')}</div></section>` : '';
    const n = x => lejos(x.d);
    const cols = (h, vacio) => h ? `<div class="rc-cols">${h}</div>` : vacio;
    L.innerHTML = diaSel
      ? cols(g(dia(new Date(diaSel + 'T12:00')), F.filter(x => ymd(x.d) === diaSel), 'hoy'), `<div class="rc-nada">${ms('event_available')}<b>Ese día está libre</b></div>`)
      : cols(g('Ya pasaron', V, 'paso', V.length > 1 ? '<button type="button" class="np-mini" data-todos>Marcar todos como hechos</button>' : '') + g('Hoy', F.filter(x => n(x) <= 0), 'hoy') + g('Mañana', F.filter(x => n(x) === 1), 'hoy') + g('Esta semana', F.filter(x => n(x) > 1 && n(x) < 7), '') + g('Más adelante', F.filter(x => n(x) >= 7), ''),
        `<div class="rc-nada">${ms('notifications_active')}<b>Sin recordatorios pendientes</b></div>`)
        + (H.length ? `<details${abierto ? ' open' : ''}><summary>${ms('expand_more')}Hechos<span>${H.length}</span></summary><div class="rc-g">${H.slice(0, 40).map(x => fila(x, 'listo')).join('')}</div></details>` : '');
    acomoda(); L.querySelector('details')?.addEventListener('toggle', acomoda);
  }

  // Cada grupo es una columna, como una agenda; si solo hay un grupo, sus tarjetas usan todo el ancho
  const acomoda = () => { const r = raiz(); if (!r) return; const C = r.querySelector('.rc-cols'), solo = C?.children.length === 1; r.querySelectorAll('.rc-g').forEach(g => { if (solo || g.closest('details')) NovaMosaico(g, 330, 10); else g.style.cssText = ''; }); if (C) { if (solo) C.style.cssText = ''; else NovaMosaico(C, Math.max(330, Math.floor((C.clientWidth + 18) / C.children.length) - 19), 18); } };

  /* ── Acciones ── */
  const guarda = r => { r.updatedAt = new Date().toISOString(); save(); try { updateStats(); } catch (e) {} };
  function hecho(id) {
    const r = busca(id); if (!r) return; const el = [...raiz().querySelectorAll('.rc-r')].find(x => x.dataset.id === String(id));
    if (r.hecho) { delete r.hecho; r.notified = new Date(r.datetime) <= new Date(); guarda(r); refresca(); return; }
    r.hecho = new Date().toISOString(); r.notified = true; guarda(r); zumba('success');
    if (el && !quieto()) { saliendo.add(id); el.classList.add('sale'); setTimeout(() => { saliendo.delete(id); refresca(); }, 520); } else refresca();
  }
  function mueve(id, d) { const r = busca(id); if (!r) return; r.datetime = loc(d); r.notified = d <= new Date(); delete r.hecho; guarda(r); zumba('tap'); refresca(); toast(`Te aviso ${dia(d).toLowerCase()}, ${hora(d)}`); }
  function pospone(id) {
    const r = busca(id); if (!r) return; const h = new Date(), O = [['10 minutos', 'timer', new Date(Date.now() + 6e5)], ['1 hora', 'schedule', new Date(Date.now() + 36e5)], ...(h.getHours() < 19 ? [['Hoy en la noche', 'bedtime', mas(h, 0, 20)]] : []), ['Mañana en la mañana', 'wb_sunny', mas(h, 1, 9)], ['En una semana', 'date_range', mas(h, 7, 9)]];
    NovaPro.sheet({title: 'Posponer', icon: 'snooze', html: `<p class="np-muted" style="margin:0 0 10px">${esc(r.title)}</p><div class="rc-ops">${O.map((o, i) => `<button type="button" data-o="${i}">${ms(o[1])}<b>${o[0]}</b><small>${dia(o[2])}, ${hora(o[2])}</small></button>`).join('')}<button type="button" data-otra>${ms('calendar_month')}<b>Elegir fecha y hora</b></button></div>`, onMount: api => {
      api.body.querySelectorAll('[data-o]').forEach(b => b.addEventListener('click', () => { api.close(); mueve(id, O[+b.dataset.o][2]); }));
      api.body.querySelector('[data-otra]').addEventListener('click', () => { api.close(); edita(id); });
    }});
  }
  const $v = (id, v) => { const e = document.getElementById(id); if (e) e.value = v; };
  function abre(r, t) {
    document.getElementById('remModalTitle').textContent = r ? 'Editar recordatorio' : 'Nuevo recordatorio';
    $v('remId', r ? r.id : ''); $v('remTitle', r ? r.title : t || ''); $v('remDesc', r?.desc || ''); $v('remDateTime', r ? String(r.datetime).slice(0, 16) : loc(CUANDO()[cuando][1])); $v('remColor', r?.color || '#7c6af7'); $v('remTags', (r?.tags || []).join(', '));
    openModal('reminderModal');
  }
  const edita = id => { const r = busca(id); if (r) abre(r); };
  function crea(e) {
    e.preventDefault(); const i = e.target.querySelector('input'), t = i.value.trim(); if (!t) { i.focus(); return; }
    window.NovaDictation?.cancelWithin(i); const d = CUANDO()[cuando][1], id = Date.now();
    state.reminders.push({id, title: t, desc: '', datetime: loc(d), color: '#7c6af7', tags: [], notified: false, createdAt: new Date().toISOString()}); save(); i.value = ''; sel = String(id); diaSel = ''; zumba('success'); refresca(); try { updateStats(); } catch (_) {} toast(`Te aviso ${dia(d).toLowerCase()}, ${hora(d)}`);
  }
  function toca(e) {
    const q = s => e.target.closest(s); let b;
    if ((b = q('[data-hecho]'))) hecho(b.dataset.hecho);
    else if ((b = q('[data-pos]'))) pospone(b.dataset.pos);
    else if ((b = q('[data-ed]'))) edita(b.dataset.ed);
    else if ((b = q('[data-del]'))) { const r = busca(b.dataset.del); if (r && confirm('¿Eliminar este recordatorio? Queda 30 días en la papelera.')) { addToTrash('reminder', r); state.reminders = state.reminders.filter(x => x !== r); save(); refresca(); toast('Movido a la papelera'); } }
    else if ((b = q('[data-punto]'))) { sel = sel === b.dataset.punto ? '' : b.dataset.punto; zumba('tap'); refresca(); }
    else if ((b = q('[data-dia]'))) { diaSel = diaSel === b.dataset.dia ? '' : b.dataset.dia; refresca(); }
    else if ((b = q('[data-c]'))) { cuando = +b.dataset.c; raiz().querySelectorAll('[data-c]').forEach(x => { const s = x === b; x.classList.toggle('on', s); x.setAttribute('aria-pressed', s); }); }
    else if (q('[data-elige]')) { const i = raiz().querySelector('.rc-nuevo input'); abre(null, i.value.trim()); i.value = ''; }
    else if (q('#newReminderBtn')) abre(null);
    else if (q('[data-todos]')) { const V = todos().filter(x => !x.r.hecho && x.d < Date.now()); if (!confirm(`¿Marcar ${V.length} recordatorios como hechos? Los sigues viendo en «Hechos».`)) return; const t = new Date().toISOString(); V.forEach(({r}) => { r.hecho = t; r.notified = true; r.updatedAt = t; }); save(); refresca(); }
    else if ((b = q('.rc-x'))) edita(b.closest('.rc-r').dataset.id);
  }
  window.NovaRecordatorios = {render, refresca};
  setTimeout(() => { if (document.querySelector('#sidebar .nav-item.active')?.dataset.view === 'reminders') render(); }, 0);
})();
