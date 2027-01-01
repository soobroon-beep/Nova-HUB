/* ════════════════════════════════════════════════════════════════════
   NOVA HUB · Calendario y horario (vistas Día, Semana y Mes)
   Solo pinta: los datos siguen siendo state.events, state.routines y gcal.events,
   y se crean y editan con los mismos formularios (eventModal, blockModal).
   Regla suya: el tatuaje manda. Si una cita se encima con su horario, esa parte
   del horario sale en pausa.
   ════════════════════════════════════════════════════════════════════ */
(() => {
  const VIEWS = [['dia', 'Día', 'wb_twilight'], ['semana', 'Semana', 'view_week'], ['mes', 'Mes', 'calendar_view_month']];
  const TURNOS = [
    {k: 'am', n: 'Rutina matutina', ic: 'wb_twilight', a: 0, b: 12, def: ['08:00', '09:00']},
    {k: 'pm', n: 'Rutina de la tarde', ic: 'sunny', a: 12, b: 19, def: ['16:00', '17:00']},
    {k: 'no', n: 'Rutina nocturna', ic: 'bedtime', a: 19, b: 24, def: ['21:00', '22:00']}
  ];
  // Color del cielo según la hora
  const CIELO = [[0, '#080d22'], [4.8, '#141b45'], [6, '#5a4a86'], [6.9, '#f0906a'], [7.9, '#f6cf8b'], [9.2, '#7cc4f0'], [12.5, '#3f97e4'], [15.8, '#5a9fe0'], [17.4, '#f2b65c'], [18.5, '#ee7550'], [19.6, '#84448c'], [21, '#232a68'], [24, '#0a1029']];
  const CARMESI = '#dc143c', HORA_PX = 46;
  const ls = {get: (k, d) => { try { return localStorage.getItem(k) ?? d; } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} }};
  const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const ms = n => `<span class="material-symbols-outlined" aria-hidden="true">${n}</span>`;
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const fmt = (d, o) => d.toLocaleDateString('es-MX', o);
  const parse = ds => new Date(ds + 'T12:00:00');
  const add = (d, n) => { const r = new Date(d); r.setDate(r.getDate() + n); return r; };
  const monday = d => add(d, -((d.getDay() + 6) % 7));
  const hoy = () => localDateStr(new Date());
  const ahora = () => { const n = new Date(); return n.getHours() * 60 + n.getMinutes(); };
  const dur = m => m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`;
  const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
  const color = c => /^(#[0-9a-f]{3,8}|var\(--[\w-]+\)|rgba?\([\d.,\s%]+\)|hsla?\([\d.,\s%a-z]+\))$/i.test(c || '') ? c : 'var(--np-tint)';
  const estrecho = matchMedia('(max-width:760px)');

  let view = VIEWS.some(v => v[0] === ls.get('nh.cal.view')) ? ls.get('nh.cal.view') : 'dia';
  let rutinas = ls.get('nh.cal.rutinas', '1') === '1';
  let elegido = null;      // null = seguir el día de hoy
  let foco = null;         // minuto al que llevó el sol o la luna (null = la hora de verdad)
  let arrastre = null, pendiente = false, vuelta = 0, tocado = 0;
  let last = '', scrolled = '', abiertos = {};
  const cursor = () => elegido || hoy();
  function elegir(ds) { elegido = !ds || ds === hoy() ? null : ds; state.calSelectedDay = cursor(); abiertos = {}; soltar(); }
  function soltar() { cancelAnimationFrame(vuelta); foco = null; arrastre = null; }

  /* ── Datos de un día ── */
  function items(ds) {
    const d = parse(ds), out = [];
    gcal.forDate(ds).forEach(e => {
      const tattoo = gcal.isTattoo(e), horario = !tattoo && e.google && /horario|rutina/i.test(e.calName || '');
      out.push({kind: tattoo ? 'tattoo' : horario ? 'rutina' : 'evento', src: e.google ? 'google' : 'evento', id: e.id, title: e.title || 'Sin título', start: e.start || '', end: e.end || '',
        color: tattoo ? CARMESI : color(e.color), cal: e.calName || '', loc: e.location || '', ds});
    });
    (state.routines || []).filter(b => blockRepeatsToday(b, d.getDay())).forEach(b =>
      out.push({kind: 'rutina', src: 'bloque', id: b.id, title: b.title || 'Sin título', start: b.start || '', end: b.end || '', color: color(b.color), ds}));
    out.forEach(i => {
      if (!i.start) return;
      i.s = timeToMin(i.start); i.e = i.end ? timeToMin(i.end) : i.s + 60;
      if (i.e <= i.s) i.e = i.end && i.e < i.s ? 1440 : i.s + 30;   // cruza la medianoche o dura cero
      i.e = Math.min(1440, i.e);
    });
    const citas = out.filter(i => i.kind === 'tattoo' && i.start);
    out.forEach(i => { i.pausa = i.kind === 'rutina' && !!i.start && citas.some(c => c.s < i.e && i.s < c.e); });
    return out.sort((a, b) => (a.s ?? -1) - (b.s ?? -1) || a.title.localeCompare(b.title, 'es'));
  }
  const rango = i => i.start ? i.start + (i.end ? ` – ${i.end}` : '') : 'Todo el día';
  const peso = {tattoo: 0, evento: 1, rutina: 2};
  const attrs = i => `data-it="${i.src}" data-id="${esc(i.id)}" data-ds="${i.ds}"`;
  const icono = i => i.kind === 'tattoo' ? ms('ink_pen') : '';

  /* ── Cabecera ── */
  function titulo() {
    const d = parse(cursor());
    if (view === 'mes') return cap(fmt(d, {month: 'long', year: 'numeric'}));
    if (view === 'semana') { const a = monday(d), b = add(a, 6); return `${fmt(a, {day: 'numeric', month: 'short'})} – ${fmt(b, {day: 'numeric', month: 'short', year: 'numeric'})}`; }
    return '';
  }
  function cabecera() {
    const t = titulo(), paso = {dia: 'Día', semana: 'Semana', mes: 'Mes'}[view];
    return `<header class="np-vhead nc-head">
      <h1 class="np-vtitle">Calendario</h1>
      <div class="np-vh-r"><button class="btn btn-ghost btn-sm" type="button" id="newBlockBtn">+ Bloque</button><button class="btn btn-primary btn-sm" type="button" id="newEventBtnView">+ Evento</button></div>
    </header>
    <div class="nc-bar">
      <div class="np-seg" role="group" aria-label="Vista del calendario">${VIEWS.map(([k, n, ic]) => `<button type="button" class="np-seg-b${k === view ? ' on' : ''}" data-v="${k}" aria-pressed="${k === view}">${ms(ic)}${n}</button>`).join('')}</div>
      ${t ? `<b class="nc-periodo">${esc(t)}</b>` : ''}
      <div class="nc-nav">
        <button type="button" class="np-icon-btn" data-paso="-1" aria-label="${paso} anterior">${ms('chevron_left')}</button>
        <button type="button" class="np-mini nc-hoy" data-paso="0"${elegido ? '' : ' disabled'}>Hoy</button>
        <button type="button" class="np-icon-btn" data-paso="1" aria-label="${paso} siguiente">${ms('chevron_right')}</button>
      </div>
    </div>`;
  }

  /* ── Día: el cielo ── */
  const hx = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  function tono(h) {
    let i = 1; while (i < CIELO.length - 1 && CIELO[i][0] < h) i++;
    const [h0, a] = CIELO[i - 1], [h1, b] = CIELO[i], k = Math.max(0, Math.min(1, (h - h0) / (h1 - h0))), A = hx(a), B = hx(b);
    return `rgb(${A.map((v, j) => Math.round(v + (B[j] - v) * k)).join(',')})`;
  }
  function gradiente(dir, h0, h1) {
    const st = [[h0, tono(h0)], ...CIELO.filter(c => c[0] > h0 && c[0] < h1).map(c => [c[0], c[1]]), [h1, tono(h1)]];
    return `linear-gradient(${dir},${st.map(([h, c]) => `${c} ${((h - h0) / (h1 - h0) * 100).toFixed(1)}%`).join(',')})`;
  }
  function chip(ic, k, it, extra, cls) {
    return `<button type="button" class="nc-chip ${cls || ''}" ${attrs(it)}><i style="--c:${it.color}">${ms(ic)}</i><span><small>${k}</small><b>${esc(it.title)}</b><em>${extra}</em></span></button>`;
  }
  const las = h => h.startsWith('01') ? 'la ' + h : 'las ' + h;
  const hm = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  // Hora en la que está parado el cielo: la que él eligió, la de verdad, o la del primer pendiente si es otro día
  const minuto = (ds, its) => foco ?? (ds === hoy() ? ahora() : its.find(i => i.start && !i.pausa)?.s ?? 720);
  const activos = (its, m) => its.filter(i => i.start && !i.pausa && i.s <= m && m < i.e).sort((a, b) => peso[a.kind] - peso[b.kind] || b.s - a.s);
  function chips(ds, its) {
    const con = its.filter(i => i.start), vivos = con.filter(i => !i.pausa), esHoy = ds === hoy(), n = ahora(), ic = (i, otro) => i.kind === 'tattoo' ? 'ink_pen' : otro;
    if (foco === null && !esHoy) { const p = vivos[0]; return p ? chip(ic(p, 'schedule'), 'Empieza con', p, rango(p)) : '<p class="nc-libre">Nada con hora este día.</p>'; }
    const m = foco ?? n, act = activos(its, m), cur = act[0], sig = vivos.filter(i => i.s > m).sort((a, b) => a.s - b.s || peso[a.kind] - peso[b.kind])[0];
    if (foco === null) {
      if (!cur && !sig) return `<p class="nc-libre">${con.length ? 'Ya no queda nada por hoy.' : 'Tienes el día libre.'}</p>`;
      return (cur ? chip(ic(cur, 'play_arrow'), 'Ahora', cur, `Quedan ${dur(cur.e - n)}`, 'on') : '') + (sig ? chip(ic(sig, 'schedule'), 'Sigue', sig, `${sig.start} · en ${dur(sig.s - n)}`) : '');
    }
    const k = esHoy && cur && cur.e <= n ? `Ya pasó · ${hm(Math.round(m))}` : `A ${las(hm(Math.round(m)))}`;
    return (cur ? chip(ic(cur, 'event'), k, cur, rango(cur) + (act.length > 1 ? ` · y ${act.length - 1} más` : ''), 'on')
      : `<div class="nc-chip nc-hueco"><i>${ms(m >= 390 && m < 1110 ? 'sunny' : 'bedtime')}</i><span><small>${k}</small><b>Libre</b><em>${sig ? `Hasta ${las(sig.start)}` : 'Lo que queda del día'}</em></span></div>`)
      + (sig ? chip(ic(sig, 'schedule'), 'Después', sig, rango(sig)) : '');
  }
  function cielo(ds, its) {
    const d = parse(ds), esHoy = ds === hoy(), n = ahora(), con = its.filter(i => i.start), X = m => Math.max(0, Math.min(100, m / 14.4));
    const cuenta = [[its.filter(i => i.kind === 'tattoo').length, 'cita', 'citas'], [its.filter(i => i.kind === 'evento').length, 'evento', 'eventos'], [its.filter(i => i.kind === 'rutina').length, 'bloque', 'bloques']].filter(c => c[0]).map(c => plural(...c)).join(' · ');
    const seg = i => `<button type="button" class="nc-seg k-${i.kind}${i.pausa ? ' pausa' : ''}${esHoy && i.e <= n ? ' ido' : ''}" ${attrs(i)} style="left:${X(i.s).toFixed(2)}%;width:${(X(i.e) - X(i.s)).toFixed(2)}%;--c:${i.color}" title="${esc(`${rango(i)} · ${i.title}`)}" aria-label="${esc(`${rango(i)}, ${i.title}`)}">${i.kind === 'rutina' ? '' : `<span>${esc(i.title)}</span>`}</button>`;
    const horas = [3, 6, 9, 12, 15, 18, 21].map(x => `<span style="left:${X(x * 60).toFixed(2)}%">${x}:00</span>`).join('');
    return `<section class="nc-cielo${ls.get('nh.cal.astro') ? '' : ' nuevo'}" data-ahora="${esHoy ? n : ''}" aria-label="${esc(cap(fmt(d, {weekday: 'long', day: 'numeric', month: 'long'})))}">
      ${NovaCielo.FONDO}
      <div class="nc-c-top">
        <div class="nc-fecha"><span>${esHoy ? 'Hoy' : ds === localDateStr(add(new Date(), 1)) ? 'Mañana' : ds === localDateStr(add(new Date(), -1)) ? 'Ayer' : d.getFullYear()}</span><h2>${cap(fmt(d, {weekday: 'long'}))} ${d.getDate()}</h2><p>${cap(fmt(d, {month: 'long'}))}${cuenta ? ` · ${cuenta}` : ''}</p></div>
        <div class="nc-chips">${chips(ds, its)}</div>
      </div>
      <div class="nc-linea">
        <div class="nc-carril ev">${con.filter(i => i.kind !== 'rutina').map(seg).join('')}</div>
        <div class="nc-carril ru">${con.filter(i => i.kind === 'rutina').map(seg).join('')}</div>
        ${esHoy ? `<i class="nc-marca" style="left:${X(n).toFixed(2)}%" hidden></i>` : ''}
        <div class="nc-astro" role="slider" tabindex="0" aria-label="Recorrer el día" aria-valuemin="0" aria-valuemax="1439">${NovaCielo.ASTRO}</div>
        <div class="nc-horas" aria-hidden="true">${horas}</div>
      </div>
    </section>`;
  }

  /* ── Recorrer el día: el sol o la luna se agarra y el cielo, los avisos y las filas lo siguen ── */
  function pintaHora(v, its, mover) {
    const c = v.querySelector('.nc-cielo'); if (!c) return;
    const ds = cursor(); its = its || items(ds);
    const m = minuto(ds, its), act = foco === null ? [] : activos(its, Math.round(m)), a = c.querySelector('.nc-astro');
    NovaCielo.aplicar(c, m);
    c.classList.toggle('lejos-de-ahora', foco !== null);
    const marca = c.querySelector('.nc-marca'); if (marca) marca.hidden = foco === null;
    a.setAttribute('aria-valuenow', Math.round(m)); a.setAttribute('aria-valuetext', `${hm(Math.round(m))}${act[0] ? `, ${act[0].title}` : ''}`);
    c.querySelector('.nc-hora').textContent = hm(Math.round(m));
    c.classList.toggle('al-borde', m > 990);
    if (!mover) { marcar(v, act); return; }
    const caja = c.querySelector('.nc-chips'), html = chips(ds, its), quien = [...act.map(i => i.id), html.match(/Después[\s\S]*/)?.[0].length].join('|');
    if (caja.dataset.html !== html) {
      const cambia = caja.dataset.quien !== undefined && caja.dataset.quien !== quien;
      caja.innerHTML = html; caja.dataset.html = html; caja.dataset.quien = quien;
      if (cambia) { if (arrastre) haptic('tap'); if (!quieto.matches) [...caja.children].forEach((x, i) => x.animate([{opacity: .25, transform: 'translateY(5px) scale(.985)'}, {opacity: 1, transform: 'none'}], {duration: 260, delay: i * 40, easing: 'cubic-bezier(.2,.8,.2,1)'})); }
    }
    marcar(v, act);
  }
  const quieto = matchMedia('(prefers-reduced-motion:reduce)');
  function marcar(v, act) {
    const ids = new Set(act.map(i => i.src + i.id));
    v.querySelectorAll('.nc-linea [data-it],.nc-turnos [data-it]').forEach(b => b.classList.toggle('foco', ids.has(b.dataset.it + b.dataset.id)));
  }
  function irA(v, m, its) { foco = Math.max(0, Math.min(1439, m)); tocado = Date.now(); pintaHora(v, its, true); }
  // Al soltar regresa a la hora de verdad (otro día: a lo primero que tiene), recorriendo el cielo y no de golpe
  function volver(v) {
    cancelAnimationFrame(vuelta); if (foco === null) return;
    const de = foco, its = items(cursor()); foco = null; const a = minuto(cursor(), its); foco = de;
    const t0 = performance.now(), largo = quieto.matches ? 0 : Math.min(1300, 450 + Math.abs(a - de) * 1.1);
    const cuadro = t => {
      const k = largo ? Math.max(0, Math.min(1, (t - t0) / largo)) : 1;
      if (!v.isConnected) return;
      if (k >= 1) { foco = null; last = ''; pendiente = false; render(); return; }
      foco = de + (a - de) * (k < .5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2); pintaHora(v, its, true); vuelta = requestAnimationFrame(cuadro);
    };
    vuelta = requestAnimationFrame(cuadro);
  }
  function agarrar(v) {
    let cuadro = 0;
    const minutoEn = x => Math.round((x - arrastre.dx - arrastre.r.left) / arrastre.r.width * 288) * 5;
    v.addEventListener('pointerdown', e => {
      const c = e.target.closest('.nc-cuerpo'); if (!c || e.button) return;
      cancelAnimationFrame(vuelta); e.preventDefault(); c.setPointerCapture(e.pointerId);
      const r = v.querySelector('.nc-linea').getBoundingClientRect(), its = items(cursor());
      arrastre = {id: e.pointerId, r, dx: e.clientX - (r.left + minuto(cursor(), its) / 1440 * r.width), its, x0: e.clientX, movio: false};
      v.querySelector('.nc-cielo').classList.add('agarrado'); haptic('select');
    });
    v.addEventListener('pointermove', e => {
      if (!arrastre || e.pointerId !== arrastre.id) return;
      if (!arrastre.movio) { if (Math.abs(e.clientX - arrastre.x0) < 3) return; arrastre.movio = true; ls.set('nh.cal.astro', '1'); v.querySelector('.nc-cielo').classList.remove('nuevo'); }
      arrastre.x = e.clientX;
      if (!cuadro) cuadro = requestAnimationFrame(() => { cuadro = 0; if (arrastre?.x !== undefined) irA(v, minutoEn(arrastre.x), arrastre.its); });
    });
    const fin = e => {
      if (!arrastre || e.pointerId !== arrastre.id) return;
      cancelAnimationFrame(cuadro); cuadro = 0;
      if (arrastre.movio && e.type === 'pointerup') irA(v, minutoEn(e.clientX), arrastre.its);
      const a = v.querySelector('.nc-astro'); if (a === document.activeElement) a.blur();   // el aro de foco es solo para el teclado
      arrastre = null; v.querySelector('.nc-cielo')?.classList.remove('agarrado');
      if (foco !== null) volver(v); else if (pendiente) render();
      pendiente = false;
    };
    v.addEventListener('pointerup', fin); v.addEventListener('pointercancel', fin); v.addEventListener('lostpointercapture', fin);
    v.addEventListener('keydown', e => {
      if (!e.target.classList?.contains('nc-astro')) return;
      const m = Math.round(minuto(cursor(), items(cursor()))), a = {ArrowLeft: m - 15, ArrowDown: m - 15, ArrowRight: m + 15, ArrowUp: m + 15, PageDown: m - 60, PageUp: m + 60, Home: 0, End: 1439}[e.key];
      if (e.key === 'Escape' && foco !== null) { e.preventDefault(); volver(v); }
      if (a === undefined) return; e.preventDefault(); cancelAnimationFrame(vuelta); irA(v, a);
    });
    v.addEventListener('focusout', e => { if (e.target.classList?.contains('nc-astro') && !arrastre && e.target.isConnected) volver(v); });
  }

  /* ── Día: los tres turnos ── */
  function fila(i, esHoy) {
    const n = ahora(), on = esHoy && i.start && !i.pausa && i.s <= n && n < i.e, ido = esHoy && i.start && i.e <= n;
    const nota = i.pausa ? 'En pausa por tu cita' : i.kind === 'tattoo' ? 'Cita de tatuaje' : i.kind === 'evento' ? 'Evento' : '';
    return `<button type="button" class="nc-it k-${i.kind}${on ? ' on' : ''}${ido ? ' ido' : ''}${i.pausa ? ' pausa' : ''}" ${attrs(i)} style="--c:${i.color}">
      <span class="nc-it-h"><b>${i.start || 'Todo'}</b><small>${i.start ? i.end || '' : 'el día'}</small></span>
      <span class="nc-it-t"><b>${icono(i)}${esc(i.title)}</b>${on ? `<small>Ahora · quedan ${dur(i.e - n)}</small><i class="nc-prog"><i style="width:${Math.round((n - i.s) / (i.e - i.s) * 100)}%"></i></i>` : nota ? `<small>${nota}</small>` : ''}</span>
    </button>`;
  }
  function turnos(ds, its) {
    const esHoy = ds === hoy(), n = ahora() / 60;
    return `<div class="nc-turnos">${TURNOS.map(t => {
      const l = its.filter(i => i.start && i.s >= t.a * 60 && i.s < t.b * 60), ya = esHoy && n >= t.b, aqui = esHoy && n >= t.a && n < t.b;
      const open = !estrecho.matches || (abiertos[t.k] ?? !(ya && l.length && l.every(i => i.e <= n * 60)));
      return `<details class="nc-turno t-${t.k}${aqui ? ' aqui' : ''}" data-t="${t.k}"${open ? ' open' : ''}>
        <summary><span class="nc-t-ic">${ms(t.ic)}</span><span class="nc-t-n"><b>${t.n}</b><small>${l.length ? `${plural(l.length, 'actividad', 'actividades')} · <span>${l[0].start} – ${l.reduce((a, i) => i.e > a.e ? i : a, l[0]).end || l[l.length - 1].start}</span>` : 'Libre'}</small></span>${ms('expand_more')}</summary>
        <div class="nc-t-l">${l.map(i => fila(i, esHoy)).join('')}
          <button type="button" class="nc-mas" data-bloque="${t.k}">${ms('add')}Agregar a esta rutina</button></div>
      </details>`;
    }).join('')}</div>`;
  }
  function tira(ds) {
    const a = monday(parse(ds));
    return `<div class="nc-tira" role="group" aria-label="Días de la semana">${Array.from({length: 7}, (_, k) => {
      const d = add(a, k), s = localDateStr(d), its = items(s).filter(i => i.kind !== 'rutina');
      return `<button type="button" data-dia="${s}" class="${s === ds ? 'sel' : ''}${s === hoy() ? ' hoy' : ''}" aria-pressed="${s === ds}" aria-label="${esc(fmt(d, {weekday: 'long', day: 'numeric', month: 'long'}))}"><small>${fmt(d, {weekday: 'short'}).replace('.', '')}</small><b>${d.getDate()}</b><i>${puntos(its)}</i></button>`;
    }).join('')}</div>`;
  }
  const puntos = its => its.slice(0, 3).map(i => `<u class="k-${i.kind}" style="--c:${i.color}"></u>`).join('');
  function celdas(ds) {
    const d = parse(ds), ini = monday(new Date(d.getFullYear(), d.getMonth(), 1, 12)), fin = new Date(d.getFullYear(), d.getMonth() + 1, 0, 12);
    const n = Math.ceil((Math.round((fin - ini) / 864e5) + 1) / 7) * 7;
    return Array.from({length: n}, (_, k) => { const x = add(ini, k), s = localDateStr(x); return {d: x, s, fuera: x.getMonth() !== d.getMonth(), its: items(s).filter(i => i.kind !== 'rutina')}; });
  }
  const DIAS = ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'];
  function lateral(ds) {
    const d = parse(ds), prox = [];
    for (let k = 0; k < 60 && prox.length < 5; k++) { const s = localDateStr(add(new Date(), k)); items(s).filter(i => i.kind !== 'rutina' && !(k === 0 && i.start && i.e <= ahora())).forEach(i => prox.length < 5 && prox.push({...i, k})); }
    const cuando = i => i.k === 0 ? 'Hoy' : i.k === 1 ? 'Mañana' : cap(fmt(parse(i.ds), i.k < 7 ? {weekday: 'long'} : {weekday: 'short', day: 'numeric', month: 'short'}).replace('.', ''));
    return `<aside class="nc-lado">
      <section class="np-card nc-mini"><h3>${cap(fmt(d, {month: 'long', year: 'numeric'}))}</h3>
        <div class="nc-mini-g">${DIAS.map(x => `<small>${x[0].toUpperCase()}</small>`).join('')}${celdas(ds).map(c => `<button type="button" data-dia="${c.s}" class="${c.fuera ? 'fuera ' : ''}${c.s === ds ? 'sel ' : ''}${c.s === hoy() ? 'hoy' : ''}" aria-label="${esc(fmt(c.d, {day: 'numeric', month: 'long'}))}${c.its.length ? `, ${plural(c.its.length, 'evento', 'eventos')}` : ''}">${c.d.getDate()}<i>${puntos(c.its)}</i></button>`).join('')}</div>
      </section>
      <section class="np-card nc-prox"><h3>Lo que viene</h3>
        ${prox.length ? prox.map(i => `<button type="button" class="k-${i.kind}" ${attrs(i)} style="--c:${i.color}"><i></i><span><b>${esc(i.title)}</b><small>${cuando(i)}${i.start ? ` · ${i.start}` : ''}</small></span>${icono(i)}</button>`).join('') : '<p class="np-muted">No tienes citas ni eventos en los próximos 60 días.</p>'}
      </section>
    </aside>`;
  }
  function vistaDia() {
    const ds = cursor(), its = items(ds), libre = its.filter(i => !i.start);
    return `${tira(ds)}<div class="nc-dia"><div class="nc-principal">${cielo(ds, its)}
      ${libre.length ? `<div class="nc-todo">${libre.map(i => `<button type="button" class="k-${i.kind}" ${attrs(i)} style="--c:${i.color}">${icono(i) || ms('event')}<b>${esc(i.title)}</b><small>Todo el día</small></button>`).join('')}</div>` : ''}
      ${turnos(ds, its)}</div>${lateral(ds)}</div>`;
  }

  /* ── Semana ── */
  function carriles(l) {   // reparte lo que se encima en columnas para que nada tape a nada
    let grupo = [], fin = -1;
    const cierra = () => { const n = Math.max(1, ...grupo.map(i => i.col + 1)); grupo.forEach(i => { i.cols = n; }); grupo = []; };
    l.sort((a, b) => a.s - b.s || peso[a.kind] - peso[b.kind]).forEach(i => {
      if (i.s >= fin) { cierra(); fin = -1; }
      const usados = grupo.filter(g => g.e > i.s).map(g => g.col); i.col = 0; while (usados.includes(i.col)) i.col++;
      grupo.push(i); fin = Math.max(fin, i.e);
    });
    cierra(); return l;
  }
  function resumen(dias) {
    const c = dias.flatMap(d => d.its).filter(i => i.kind === 'tattoo'), m = c.reduce((a, i) => a + (i.start ? i.e - i.s : 0), 0), e = dias.flatMap(d => d.its).filter(i => i.kind === 'evento').length;
    return `<div class="nc-res"><span class="k-tattoo">${ms('ink_pen')}${c.length ? `${plural(c.length, 'cita', 'citas')} de tatuaje${m ? ` · ${dur(m)}` : ''}` : 'Sin citas de tatuaje'}</span><span>${ms('event')}${plural(e, 'evento', 'eventos')}</span>
      <button type="button" class="nc-tog${rutinas ? ' on' : ''}" data-rut aria-pressed="${rutinas}">${ms(rutinas ? 'visibility' : 'visibility_off')}Horario</button></div>`;
  }
  function vistaSemana() {
    const a = monday(parse(cursor())), dias = Array.from({length: 7}, (_, k) => { const d = add(a, k), ds = localDateStr(d); return {d, ds, its: items(ds), hoy: ds === hoy()}; });
    if (estrecho.matches) return resumen(dias) + `<div class="nc-lista">${dias.map(({d, ds, its, hoy: h}) => {
      const con = its.filter(i => i.start), ev = its.filter(i => i.kind !== 'rutina'), X = m => m / 14.4;
      return `<article class="${h ? 'hoy' : ''}"><button type="button" class="nc-l-d" data-dia="${ds}" aria-label="Abrir ${esc(fmt(d, {weekday: 'long', day: 'numeric'}))}"><small>${fmt(d, {weekday: 'short'}).replace('.', '')}</small><b>${d.getDate()}</b></button>
        <div class="nc-l-c">${ev.map(i => `<button type="button" class="nc-pill k-${i.kind}" ${attrs(i)} style="--c:${i.color}">${icono(i)}<b>${esc(i.title)}</b><small>${i.start || 'Todo el día'}</small></button>`).join('') || '<p>Sin citas ni eventos</p>'}
        ${rutinas && con.length ? `<button type="button" class="nc-cinta" data-dia="${ds}" aria-label="${plural(con.length, 'actividad', 'actividades')} con hora" style="--cielo:${gradiente('90deg', 0, 24)}">${con.map(i => `<i class="k-${i.kind}" style="left:${X(i.s).toFixed(1)}%;width:${(X(i.e) - X(i.s)).toFixed(1)}%;--c:${i.color}"></i>`).join('')}</button>` : ''}</div></article>`;
    }).join('')}</div>`;
    const vis = dias.flatMap(d => d.its).filter(i => i.start && (rutinas || i.kind !== 'rutina'));
    const h0 = Math.min(7, ...vis.map(i => Math.floor(i.s / 60))), h1 = Math.max(22, ...vis.map(i => Math.ceil(i.e / 60))), Y = m => (m / 60 - h0) * HORA_PX;
    const bloque = i => {
      const alto = Math.max(20, Y(i.e) - Y(i.s) - 3), w = 100 / i.cols;
      return `<button type="button" class="nc-b k-${i.kind}${alto < 34 ? ' bajo' : ''}" ${attrs(i)} style="top:${Y(i.s).toFixed(1)}px;height:${alto.toFixed(1)}px;left:calc(${(i.col * w).toFixed(2)}% + 3px);width:calc(${w.toFixed(2)}% - 6px);--c:${i.color}" title="${esc(`${rango(i)} · ${i.title}`)}"><b>${icono(i)}${esc(i.title)}</b><small>${rango(i)}</small></button>`;
    };
    const col = ({ds, its, hoy: h}) => {
      const ev = carriles(its.filter(i => i.start && i.kind !== 'rutina')), ru = rutinas ? its.filter(i => i.start && i.kind === 'rutina') : [];
      const tapa = i => ev.some(c => c.s < i.e && i.s < c.e), n = ahora();
      return `<div class="nc-col${h ? ' hoy' : ''}" data-col="${ds}">${carriles(ru.filter(i => !tapa(i))).map(bloque).join('')}${ev.map(bloque).join('')}
        ${ru.filter(tapa).map(i => `<button type="button" class="nc-asoma" ${attrs(i)} style="top:${Y(i.s).toFixed(1)}px;height:${(Y(i.e) - Y(i.s) - 3).toFixed(1)}px;--c:${i.color}" title="${esc(`${rango(i)} · ${i.title}${i.pausa ? ' (en pausa por tu cita)' : ''}`)}" aria-label="${esc(i.title)}"></button>`).join('')}
        ${h && n >= h0 * 60 && n <= h1 * 60 ? `<i class="nc-ya" style="top:${Y(n).toFixed(1)}px"></i>` : ''}</div>`;
    };
    const libres = dias.some(d => d.its.some(i => !i.start));
    return resumen(dias) + `<div class="np-card nc-sem" style="--hh:${HORA_PX}px">
      <div class="nc-sem-h"><span></span>${dias.map(x => `<button type="button" data-dia="${x.ds}" class="${x.hoy ? 'hoy' : ''}"><small>${fmt(x.d, {weekday: 'short'}).replace('.', '')}</small><b>${x.d.getDate()}</b></button>`).join('')}</div>
      ${libres ? `<div class="nc-sem-l"><small>Todo el día</small>${dias.map(x => `<div>${x.its.filter(i => !i.start).map(i => `<button type="button" class="nc-pill k-${i.kind}" ${attrs(i)} style="--c:${i.color}" title="${esc(i.title)}">${icono(i)}<b>${esc(i.title)}</b></button>`).join('')}</div>`).join('')}</div>` : ''}
      <div class="nc-sem-b"><div class="nc-sem-g" style="height:${(h1 - h0) * HORA_PX}px" data-h0="${h0}">
        <div class="nc-reloj" style="--cielo:${gradiente('180deg', h0, h1)}">${Array.from({length: h1 - h0 - 1}, (_, k) => `<span style="top:${(k + 1) * HORA_PX}px">${h0 + k + 1}:00</span>`).join('')}</div>
        ${dias.map(col).join('')}</div></div>
    </div>`;
  }

  /* ── Mes ── */
  function vistaMes() {
    const ds = cursor(), cs = celdas(ds), sel = items(ds).filter(i => i.kind !== 'rutina');
    return `<div class="np-card nc-mes" style="--filas:${cs.length / 7}"><div class="nc-mes-h">${DIAS.map(d => `<small>${d}</small>`).join('')}</div>
      <div class="nc-mes-g">${cs.map(c => `<div class="nc-cel${c.fuera ? ' fuera' : ''}${c.s === hoy() ? ' hoy' : ''}${c.s === ds ? ' sel' : ''}${c.its.some(i => i.kind === 'tattoo') ? ' cita' : ''}" data-cel="${c.s}">
        <button type="button" class="nc-cel-n" data-dia="${c.s}" aria-label="${esc(fmt(c.d, {weekday: 'long', day: 'numeric', month: 'long'}))}${c.its.length ? `, ${plural(c.its.length, 'evento', 'eventos')}` : ''}">${c.d.getDate()}</button>
        <i class="nc-cel-p">${puntos(c.its)}</i>
        <div class="nc-cel-l">${c.its.slice(0, 3).map(i => `<button type="button" class="nc-pill k-${i.kind}" ${attrs(i)} style="--c:${i.color}" title="${esc(`${rango(i)} · ${i.title}`)}">${i.start ? `<small>${i.start}</small>` : ''}<b>${esc(i.title)}</b></button>`).join('')}${c.its.length > 3 ? `<button type="button" class="nc-otros" data-dia="${c.s}">${c.its.length - 3} más</button>` : ''}</div>
      </div>`).join('')}</div></div>
      <section class="nc-mes-d"><h3>${cap(fmt(parse(ds), {weekday: 'long', day: 'numeric', month: 'long'}))}</h3>${sel.map(i => fila(i, ds === hoy())).join('') || '<p class="np-muted">Sin citas ni eventos.</p>'}<button type="button" class="np-mini" data-abrir="${ds}">${ms('wb_twilight')}Ver el día completo</button></section>`;
  }

  /* ── Pintar ── */
  // La vista se repinta cada minuto: con el retraso del reloj, el cielo sigue su animación donde iba en vez de empezar otra vez
  const alHilo = v => v.querySelector('.nc-cielo')?.style.setProperty('--ya', -(performance.now() / 1000).toFixed(2) + 's');
  function render() {
    const ct = document.getElementById('content'); if (!ct) return;
    if (arrastre) { if (ct.querySelector(':scope > .nc-view')) { pendiente = true; return; } soltar(); }   // mientras arrastra no se cambia nada bajo el dedo
    const viva = ct.querySelector(':scope > .nc-view'), html = cabecera() + (view === 'dia' ? vistaDia() : view === 'semana' ? vistaSemana() : vistaMes());
    if (viva && html === last) return;
    state.calSelectedDay = cursor(); last = html;
    if (viva) {
      const y = ct.scrollTop, x = viva.querySelector('.nc-sem-b')?.scrollTop, foco = clave(document.activeElement);
      viva.innerHTML = html; ct.scrollTop = y;
      const b = viva.querySelector('.nc-sem-b'); if (b && x !== undefined) b.scrollTop = x;
      if (foco) viva.querySelector(foco)?.focus({preventScroll: true});
      alHilo(viva); pintaHora(viva);
    } else {
      ct.style.padding = '28px'; scrolled = ''; ct.replaceChildren();
      const v = document.createElement('div'); v.className = 'np-view nc-view'; v.id = 'calView'; v.innerHTML = html; alHilo(v); pintaHora(v); agarrar(v);
      v.addEventListener('click', click);
      v.addEventListener('touchstart', e => { toque = !e.target.closest('.nc-astro') && e.target.closest('.nc-tira,.nc-cielo,.nc-mes-g') ? {x: e.touches[0].clientX, y: e.touches[0].clientY} : null; }, {passive: true});
      v.addEventListener('touchend', e => {
        if (!toque) return; const dx = e.changedTouches[0].clientX - toque.x, dy = e.changedTouches[0].clientY - toque.y, tira = e.target.closest('.nc-tira'); toque = null;
        if (Math.abs(dx) < 55 || Math.abs(dy) > 40) return;
        if (tira) { elegir(localDateStr(add(parse(cursor()), dx < 0 ? 7 : -7))); render(); } else mover(dx < 0 ? 1 : -1);
      }, {passive: true});
      ct.append(v);
    }
    const cuerpo = ct.querySelector('.nc-sem-b');
    if (cuerpo && scrolled !== 'semana') { const h0 = +cuerpo.firstElementChild.dataset.h0; cuerpo.scrollTop = (Math.max(h0, Math.min(18, new Date().getHours() - 2)) - h0) * HORA_PX; }
    scrolled = view;
  }
  let toque = null;
  const clave = el => { if (!el || !el.closest?.('.nc-view')) return ''; if (el.classList.contains('nc-astro')) return el.matches(':focus-visible') ? '.nc-astro' : ''; for (const a of ['v', 'paso', 'dia', 'rut']) if (a in el.dataset) return `[data-${a}="${el.dataset[a]}"]`; return ''; };
  function mover(n) {
    if (!n) elegir(null);
    else if (view === 'mes') { const d = parse(cursor()), t = new Date(d.getFullYear(), d.getMonth() + n, 1, 12), h = new Date(); elegir(t.getMonth() === h.getMonth() && t.getFullYear() === h.getFullYear() ? null : localDateStr(t)); }
    else elegir(localDateStr(add(parse(cursor()), view === 'semana' ? n * 7 : n)));
    render();
  }
  function ver(v) {
    view = v; soltar(); ls.set('nh.cal.view', v); scrolled = '';
    const el = document.querySelector('.nc-view'); render();
    if (el && !matchMedia('(prefers-reduced-motion:reduce)').matches) [...el.children].slice(2).forEach(c => c.animate([{opacity: 0, transform: 'translateY(8px)'}, {opacity: 1, transform: 'none'}], {duration: 280, easing: 'cubic-bezier(.2,.8,.2,1)'}));
  }
  function nuevoEvento(ds, h) {
    _openNewEventOn(ds);
    if (h !== undefined) { document.getElementById('evStart').value = String(h).padStart(2, '0') + ':00'; document.getElementById('evEnd').value = h >= 23 ? '23:59' : String(h + 1).padStart(2, '0') + ':00'; }
  }
  function nuevoBloque([a, b]) {
    document.getElementById('blockModalTitle').textContent = '⏳ Nuevo Bloque de Horario';
    document.getElementById('blockId').value = ''; document.getElementById('blockTitle').value = '';
    document.getElementById('blockStart').value = a; document.getElementById('blockEnd').value = b;
    document.getElementById('blockColor').value = 'var(--accent)'; setBlockDayPills(null); openModal('blockModal');
  }
  function detalle(id) {   // Google es de solo lectura: se ve, se abre allá o se oculta aquí
    const e = gcal.events.find(x => x.id === id); if (!e) return;
    const i = items(e.date).find(x => x.id === id), box = document.getElementById('calDetailBox');
    box.innerHTML = `<div class="nc-det k-${i.kind}" style="--c:${i.color}"><i>${ms(i.kind === 'tattoo' ? 'ink_pen' : i.kind === 'rutina' ? 'schedule' : 'event')}</i><div><small>${i.kind === 'tattoo' ? 'Cita de tatuaje' : esc(i.cal || 'Google Calendar')}</small><h3>${esc(i.title)}</h3></div></div>
      <p class="nc-det-f">${ms('schedule')}${cap(fmt(parse(e.date), {weekday: 'long', day: 'numeric', month: 'long'}))} · ${rango(i)}</p>${i.loc ? `<p class="nc-det-f">${ms('location_on')}${esc(i.loc)}</p>` : ''}
      <p class="np-muted">Viene de tu Google Calendar. Para cambiarlo, ábrelo allá.</p>
      <div class="modal-btns"><button type="button" class="btn btn-ghost" data-ocultar>Ocultar aquí</button><button type="button" class="btn btn-ghost" data-cerrar>Cerrar</button>${/^https:\/\//.test(e.link || '') ? `<a class="btn btn-primary" target="_blank" rel="noopener noreferrer" href="${esc(e.link)}">Abrir en Google</a>` : ''}</div>`;
    box.querySelector('[data-cerrar]').onclick = () => closeModal('calDetailModal');
    box.querySelector('[data-ocultar]').onclick = () => { closeModal('calDetailModal'); gcal.confirmHide(id); };
    openModal('calDetailModal');
  }
  function click(ev) {
    const t = ev.target, q = s => t.closest(s); let b;
    if ((b = q('[data-it]'))) { const {it, id} = b.dataset; it === 'google' ? detalle(id) : it === 'evento' ? _editEvent(id) : _editBlockFromWeek(id); }
    else if ((b = q('[data-v]'))) ver(b.dataset.v);
    else if ((b = q('[data-paso]'))) mover(+b.dataset.paso);
    else if ((b = q('[data-rut]'))) { rutinas = !rutinas; ls.set('nh.cal.rutinas', rutinas ? '1' : '0'); render(); }
    else if ((b = q('[data-bloque]'))) nuevoBloque(TURNOS.find(x => x.k === b.dataset.bloque).def);
    else if ((b = q('[data-abrir]'))) ver('dia');
    else if (q('#newBlockBtn')) nuevoBloque(['09:00', '10:00']);
    else if (q('#newEventBtnView')) nuevoEvento(cursor());
    else if ((b = q('[data-dia]'))) { elegir(b.dataset.dia); if (view === 'semana' || (view === 'mes' && !estrecho.matches)) ver('dia'); else render(); }
    else if ((b = q('[data-cel]'))) { if (estrecho.matches) { elegir(b.dataset.cel); render(); } else nuevoEvento(b.dataset.cel); }
    else if ((b = q('[data-col]'))) nuevoEvento(b.dataset.col, Math.floor((ev.clientY - b.getBoundingClientRect().top) / HORA_PX) + +b.parentElement.dataset.h0);
    else if ((b = q('summary'))) { if (estrecho.matches) abiertos[b.parentElement.dataset.t] = !b.parentElement.open; else ev.preventDefault(); }
  }
  const refrescar = () => {
    const v = document.querySelector('.nc-view'); if (document.hidden || !v) return;
    if (foco === null || arrastre) render(); else if (Date.now() - tocado > 20000) volver(v);   // lo movió con el teclado y ahí lo dejó
  };
  setInterval(refrescar, 30000);                                   // el sol, «Ahora» y «Sigue» avanzan solos
  document.addEventListener('visibilitychange', refrescar);
  estrecho.addEventListener?.('change', refrescar);
  window.NovaCal = {render, items};
})();
