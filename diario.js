/* ════════════════════════════════════════════════════════════════════
   NOVA HUB · Diario
   · Arriba escribes: eliges cómo te sientes (la escena toma el color de ese ánimo), con una pregunta por si no sabes por dónde empezar.
     Lo que vas escribiendo se guarda como borrador en este dispositivo hasta que tocas Guardar.
   · Tu ola de ánimo (30 días), tu mapa por semanas, un recuerdo de una fecha como hoy y todas tus entradas.
   · Con la vista privada (state.settings.diaryLocked) los textos salen borrosos; tocar uno enseña solo ese.
   · Mismos datos de siempre: state.diary = {id: fecha en ms, mood: emoji, content}. Al editar se agrega updatedAt.
   ════════════════════════════════════════════════════════════════════ */
(() => {
  'use strict';
  const DIA = 864e5, BORR = 'nh_diario_borrador';
  const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const ms = n => `<span class="material-symbols-outlined" aria-hidden="true">${n}</span>`;
  const plural = (n, a, b) => `${n} ${n === 1 ? a : b}`;
  const MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'], DS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const mas = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const May = t => t[0].toUpperCase() + t.slice(1);
  const quieto = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
  const zumba = k => { try { haptic(k); } catch (e) {} };

  /* ── Ánimos: el emoji es lo que se guarda (como siempre); la cara se dibuja aquí ── */
  const ojos = {
    punto: '<ellipse cx="17" cy="21" rx="2.7" ry="3.5"/><ellipse cx="31" cy="21" rx="2.7" ry="3.5"/>',
    feliz: '<path d="M13 22.5q4-6 8 0M27 22.5q4-6 8 0"/>', cerrado: '<path d="M13 20q4 5 8 0M27 20q4 5 8 0"/>',
    estrella: '<path class="ll" d="m17 14.6 1.9 4 4.3.6-3.1 3 .7 4.3-3.8-2-3.8 2 .7-4.3-3.1-3 4.3-.6zM31 14.6l1.9 4 4.3.6-3.1 3 .7 4.3-3.8-2-3.8 2 .7-4.3-3.1-3 4.3-.6z"/>'
  };
  const ANIMOS = {
    '🤩': {n: 'Emocionado', v: 3, c: '#ff5c9a', o: 'estrella', b: '<path class="ll" d="M14 29h20c0 6-4.500 10-10 10s-10-4-10-10z"/>'},
    '😊': {n: 'Feliz', v: 2, c: '#ffb02e', o: 'feliz', b: '<path class="ll" d="M15 28h18c0 5-4 9-9 9s-9-4-9-9z"/>'},
    '😌': {n: 'En calma', v: 1, c: '#2cc5a0', o: 'cerrado', b: '<path d="M18 31q6 5 12 0"/>'},
    '😐': {n: 'Normal', v: 0, c: '#93a4bd', o: 'punto', b: '<path d="M17.500 32h13"/>'},
    '😔': {n: 'Bajoneado', v: -1, c: '#8b7cf6', o: 'cerrado', b: '<path d="M18.500 34q5.500-4 11 0"/>'},
    '😢': {n: 'Triste', v: -2, c: '#4a90ff', o: 'punto', b: '<path d="M17 35q7-6.500 14 0"/><path class="gota" d="M33.500 25c2 3 3 4.300 3 5.800a3 3 0 0 1-6 0c0-1.500 1-2.800 3-5.800z"/>'},
    '😡': {n: 'Enojado', v: -2.6, c: '#f0384f', o: 'punto', b: '<path d="M17 34q7-5 14 0M12 14.500l8 3.500M36 14.500l-8 3.500"/>'},
    '🙏': {n: 'Agradecido', v: 2, c: '#c77dff', o: 'cerrado', b: '<path d="M16 29q8 8 16 0"/>'}
  };
  const ELEGIR = ['🤩', '😊', '😌', '😐', '😔', '😢', '😡'];
  const de = m => ANIMOS[m] || (m === 'good' ? ANIMOS['😊'] : {n: '', v: 0, c: '#93a4bd', o: 'punto', b: '<path d="M18 31q6 3 12 0"/>'});
  const cara = m => { const a = de(m); return `<svg class="dr-cara" viewBox="0 0 48 48" style="--c:${a.c}" aria-hidden="true"><circle cx="24" cy="24" r="22"/><ellipse class="brillo" cx="17" cy="11" rx="9" ry="4.500"/><g class="ojos">${ojos[a.o]}</g>${a.b}</svg>`; };
  const PREG = ['¿Qué fue lo mejor de hoy?', '¿Qué te sacó una sonrisa?', '¿Qué aprendiste hoy?', '¿Qué te gustaría soltar antes de dormir?', '¿De qué te sientes orgulloso?', '¿Quién te hizo bien hoy?', '¿Qué te inspiró?', '¿Qué harías diferente?', '¿Qué te preocupa y qué depende de ti?', '¿Qué quieres recordar de este día?', '¿Cómo está tu energía?', '¿Qué agradeces hoy?'];

  const fecha = e => +e.id > 1e12 ? new Date(+e.id) : new Date((e.date || ymd(new Date())) + 'T12:00');
  const lista = () => (state.diary || []).filter(Boolean).map(e => ({e, d: fecha(e)})).sort((a, b) => b.d - a.d);
  const privado = () => !!state.settings.diaryLocked;
  const dia = d => { const n = Math.round((mas(new Date(), 0) - mas(d, 0)) / DIA); return n === 0 ? 'Hoy' : n === 1 ? 'Ayer' : n < 7 && n > 0 ? May(DS[d.getDay()]) : `${May(DS[d.getDay()]).slice(0, 3)} ${d.getDate()} de ${MES[d.getMonth()]}`; };
  const hora = d => d.toLocaleTimeString('es-MX', {hour: 'numeric', minute: '2-digit'});
  const borrador = () => { try { return JSON.parse(localStorage.getItem(BORR)) || {}; } catch (e) { return {}; } };
  const guardaB = b => { try { b.t ? localStorage.setItem(BORR, JSON.stringify(b)) : localStorage.removeItem(BORR); } catch (e) {} };

  let animo = '😊', preg = 0, filtro = '', busca = '', cuantas = 30, vistos = new Set(), abiertas = new Set(), ro = null;
  const raiz = () => document.querySelector('#content>.dr');

  function render() {
    const c = document.getElementById('content'); if (!c) return;
    if (raiz()) return refresca();   // ya está abierto: se pone al día sin tocar lo que estás escribiendo
    const b = borrador(); animo = b.m && ANIMOS[b.m] ? b.m : '😊'; preg = Math.floor(mas(new Date(), 0) / DIA) % PREG.length; filtro = busca = ''; cuantas = 30; vistos = new Set();
    c.style.padding = '';
    c.innerHTML = `<div class="np-view dr">
      <div class="np-vhead"><div class="np-vtitle">Diario</div><div class="np-vh-r"><button type="button" class="btn btn-ghost" data-ojo></button></div></div>
      <section class="dr-hoy">
        <div class="dr-escena" aria-hidden="true"><i class="au a"></i><i class="au b"></i><i class="au c"></i>${Array.from({length: 9}, (_, i) => `<u style="--x:${[12, 27, 41, 58, 70, 84, 19, 50, 92][i]}%;--n:${i}"></u>`).join('')}<div class="dr-orbe"></div><b></b></div>
        <form class="dr-form"><div class="dr-preg"><h2></h2><button type="button" data-preg aria-label="Otra pregunta" title="Otra pregunta">${ms('cached')}</button></div>
          <div class="dr-animos" role="radiogroup" aria-label="¿Cómo te sientes?">${ELEGIR.map(m => `<button type="button" role="radio" data-m="${m}">${cara(m)}<span>${de(m).n}</span></button>`).join('')}</div>
          <div class="dr-caja"><textarea id="diaryBody" data-dictation="text" rows="4" placeholder="Escribe lo que quieras, aquí nadie te corrige…" aria-label="Tu entrada de hoy">${esc(b.t || '')}</textarea></div>
          <div class="dr-pie"><small></small><button type="submit" class="btn btn-primary" id="saveDiaryBtn">Guardar</button></div></form>
      </section>
      <div class="dr-dos"><section class="np-card dr-ola"><header><h3>Tu ola de ánimo</h3><p></p></header><div class="dr-graf"></div></section><section class="np-card dr-mapa"><header><h3>Tus semanas</h3><p></p></header><div class="dr-celdas"></div></section></div>
      <div class="dr-rec"></div>
      <section class="dr-ent"><header><h3>Tus entradas</h3><div class="dr-filtros"></div><label class="dr-busca">${ms('search')}<input type="search" placeholder="Buscar" aria-label="Buscar en tu diario"></label></header><div class="dr-lista"></div></section></div>`;
    const r = raiz(), f = r.querySelector('form'), t = f.querySelector('textarea');
    r.addEventListener('click', toca);
    f.addEventListener('submit', e => { e.preventDefault(); guarda(t); });
    t.addEventListener('input', () => { guardaB({t: t.value, m: animo}); pie(); });
    t.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); guarda(t); } });
    r.querySelector('.dr-busca input').addEventListener('input', e => { busca = e.target.value.trim().toLowerCase(); entradas(); });
    ponAnimo(animo, true); pregunta(); pie(); refresca(true);
    ro?.disconnect(); let w = 0; ro = new ResizeObserver(() => { const g = raiz()?.querySelector('.dr-graf'); if (!g) return ro.disconnect(); if (g.clientWidth !== w) { w = g.clientWidth; ola(); mapa(); entradas(); } }); ro.observe(r);
  }
  function refresca(entra) {
    const r = raiz(); if (!r) return;
    r.querySelector('[data-ojo]').innerHTML = privado() ? ms('visibility') + 'Mostrar textos' : ms('visibility_off') + 'Ocultar textos';
    r.querySelector('.dr-dos').hidden = lista().length < 2;
    ola(entra); mapa(); recuerdo(); entradas();
  }
  function ponAnimo(m, callado) {
    animo = m; const r = raiz(), a = de(m); r.querySelector('.dr-hoy').style.setProperty('--m', a.c);
    const o = r.querySelector('.dr-orbe'); o.innerHTML = cara(m); r.querySelector('.dr-escena>b').textContent = a.n;
    if (!callado && !quieto()) o.firstChild.animate([{transform: 'scale(.7) rotate(-14deg)'}, {transform: 'scale(1.1) rotate(5deg)', offset: .55}, {transform: 'none'}], {duration: 520, easing: 'cubic-bezier(.3,1.3,.5,1)'});
    r.querySelectorAll('.dr-animos button').forEach(b => { const s = b.dataset.m === m; b.classList.toggle('on', s); b.setAttribute('aria-checked', s); });
  }
  const pregunta = () => { raiz().querySelector('.dr-preg h2').textContent = PREG[preg]; };
  function pie() { const t = document.getElementById('diaryBody')?.value.trim() || '', n = t ? t.split(/\s+/).length : 0; raiz().querySelector('.dr-pie small').textContent = n ? `${plural(n, 'palabra', 'palabras')}, borrador guardado aquí` : ''; }
  function guarda(t) {
    const x = t.value.trim(); if (!x) { toast('Escribe algo primero'); t.focus(); return; }
    window.NovaDictation?.cancelWithin(t);
    state.diary.push({id: Date.now(), mood: animo, content: x}); save(); t.value = ''; guardaB({}); pie(); zumba('success'); refresca(); toast('Entrada guardada');
  }

  /* ── Ola: un punto por día escrito (el último ánimo de ese día) ── */
  const porDia = () => { const M = new Map(); lista().forEach(x => { const k = ymd(x.d); if (!M.has(k)) M.set(k, x); }); return M; };
  function ola(entra) {
    const g = raiz()?.querySelector('.dr-graf'); if (!g || !g.clientWidth) return; const M = porDia(), W = g.clientWidth, H = 178, n = W < 430 ? 14 : 30, h = new Date(), P = [];
    for (let i = 0; i < n; i++) { const d = mas(h, i - n + 1), x = M.get(ymd(d)); if (x) P.push({x: 20 + i * (W - 40) / (n - 1), y: 74 - de(x.e.mood).v * 17, m: x.e.mood, d, id: x.e.id}); }
    let racha = 0; for (let i = M.has(ymd(h)) ? 0 : 1; M.has(ymd(mas(h, -i))); i++) racha++;
    const mes = lista().filter(x => x.d.getMonth() === h.getMonth() && x.d.getFullYear() === h.getFullYear()).length, C = {}; P.forEach(p => { C[p.m] = (C[p.m] || 0) + 1; });
    const mas_ = Object.entries(C).sort((a, b) => b[1] - a[1])[0];
    raiz().querySelector('.dr-ola p').textContent = [racha > 1 && `${racha} días seguidos`, mes && `${plural(mes, 'entrada', 'entradas')} este mes`, mas_ && P.length > 2 && de(mas_[0]).n && `lo que más se repite: ${de(mas_[0]).n.toLowerCase()}`].filter(Boolean).join(', ') || 'Escribe unos días y aquí se dibuja sola';
    const dias = Array.from({length: n}, (_, i) => mas(h, i - n + 1)), cada = n === 14 ? 3 : 5, eje = dias.map((d, i) => (n - 1 - i) % cada ? '' : `<span style="left:${(20 + i * (W - 40) / (n - 1)).toFixed(1)}px">${i === n - 1 ? 'Hoy' : d.getDate() === 1 || i < cada ? d.getDate() + ' ' + MES[d.getMonth()].slice(0, 3) : d.getDate()}</span>`).join('');
    let L = ''; P.forEach((p, i) => { if (!i) { L = `M${p.x.toFixed(1)} ${p.y}`; return; } const q = P[i - 1], k = (p.x - q.x) * .45; L += `C${(q.x + k).toFixed(1)} ${q.y} ${(p.x - k).toFixed(1)} ${p.y} ${p.x.toFixed(1)} ${p.y}`; });
    const x0 = P[0]?.x || 0, x1 = P.at(-1)?.x || 1, stops = P.map(p => `<stop offset="${((p.x - x0) / Math.max(1, x1 - x0) * 100).toFixed(1)}%" stop-color="${de(p.m).c}"/>`).join('');
    g.classList.toggle('entra', !!entra && !quieto());
    g.innerHTML = `<svg width="${W}" height="${H - 28}" aria-hidden="true"><defs><linearGradient id="drL" gradientUnits="userSpaceOnUse" x1="${x0}" x2="${Math.max(x1, x0 + 1)}" y1="0" y2="0">${stops}</linearGradient><linearGradient id="drV" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#fff" stop-opacity=".34"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><mask id="drM"><rect width="100%" height="100%" fill="url(#drV)"/></mask></defs>
      <path class="cero" d="M8 74H${W - 8}"/>${P.length > 1 ? `<path d="${L}V${H - 28}H${x0}Z" fill="url(#drL)" mask="url(#drM)"/><path class="linea" d="${L}" stroke="url(#drL)" pathLength="100"/>` : ''}</svg>
      ${P.map((p, i) => `<button type="button" class="dr-pt" data-ir="${esc(p.id)}" style="left:${p.x.toFixed(1)}px;top:${p.y}px;--n:${i}" aria-label="${esc(dia(p.d))}: ${esc(de(p.m).n)}" title="${esc(dia(p.d))}: ${esc(de(p.m).n)}">${cara(p.m)}</button>`).join('')}<div class="dr-eje">${eje}</div>`;
  }
  function mapa() {
    const c = raiz()?.querySelector('.dr-celdas'); if (!c) return; const M = porDia(), W = c.clientWidth, sem = Math.max(8, Math.min(26, Math.floor((W + 5) / 21))), h = new Date(), ini = mas(h, -((h.getDay() + 6) % 7) - (sem - 1) * 7);
    let s = '', n = 0; for (let i = 0; i < sem * 7; i++) { const d = mas(ini, i), x = M.get(ymd(d)); if (x) n++; s += d > h ? '<i class="f"></i>' : x ? `<button type="button" data-ir="${esc(x.e.id)}" style="--c:${de(x.e.mood).c}" title="${esc(dia(d))}: ${esc(de(x.e.mood).n)}" aria-label="${esc(dia(d))}: ${esc(de(x.e.mood).n)}"></button>` : '<i></i>'; }
    c.style.setProperty('--sem', sem); c.innerHTML = s; raiz().querySelector('.dr-mapa p').textContent = `${plural(n, 'día escrito', 'días escritos')} en ${sem} semanas`;
  }

  /* ── Recuerdo: la misma fecha hace un año, seis meses, tres, uno o una semana ── */
  function recuerdo() {
    const r = raiz().querySelector('.dr-rec'), M = porDia(), h = new Date();
    const mesAtras = k => { const d = new Date(h.getFullYear(), h.getMonth() - k, h.getDate()); return d.getDate() === h.getDate() ? d : null; };
    const x = [['Hace un año', mesAtras(12)], ['Hace seis meses', mesAtras(6)], ['Hace tres meses', mesAtras(3)], ['Hace un mes', mesAtras(1)], ['Hace una semana', mas(h, -7)]].map(([t, d]) => [t, d && M.get(ymd(d))]).find(x => x[1]);
    if (!x) { r.innerHTML = ''; return; } const e = x[1].e, a = de(e.mood), tapa = privado() && !vistos.has(String(e.id));
    r.innerHTML = `<article class="dr-recu" style="--m:${a.c}">${cara(e.mood)}<div><small>${x[0]}${a.n ? ` te sentías ${a.n.toLowerCase()}` : ''}</small><p class="dr-txt${tapa ? ' tapa' : ''}" data-ver="${esc(e.id)}">${esc(e.content)}</p></div></article>`;
  }

  /* ── Entradas ── */
  const texto = t => esc(t).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  function entradas() {
    const r = raiz(); if (!r) return; const T = lista(), usados = [...new Set(T.map(x => x.e.mood))].filter(m => de(m).n);
    if (filtro && !usados.includes(filtro)) filtro = '';
    r.querySelector('.dr-filtros').innerHTML = usados.length > 1 ? usados.map(m => `<button type="button" data-f="${esc(m)}" class="${filtro === m ? 'on' : ''}" aria-pressed="${filtro === m}" title="${de(m).n}" aria-label="Ver solo: ${de(m).n}">${cara(m)}</button>`).join('') : '';
    r.querySelector('.dr-busca').hidden = T.length < 5;
    const F = T.filter(x => (!filtro || x.e.mood === filtro) && (!busca || String(x.e.content || '').toLowerCase().includes(busca))), L = r.querySelector('.dr-lista');
    if (!F.length) { L.innerHTML = `<div class="dr-nada">${cara(T.length ? '😐' : '😌')}<b>${T.length ? 'No encontré entradas así' : 'Tu diario empieza hoy'}</b><span>${T.length ? 'Prueba con otra palabra o quita el filtro.' : 'Escribe la primera arriba. Con dos líneas basta.'}</span></div>`; return; }
    let mes = '', H = '';
    F.slice(0, cuantas).forEach(({e, d}) => {
      const k = d.getFullYear() + '-' + d.getMonth(), a = de(e.mood), id = String(e.id), tapa = privado() && !vistos.has(id);
      if (k !== mes) { H += `${mes ? '</div>' : ''}<h4>${May(MES[d.getMonth()])}${d.getFullYear() !== new Date().getFullYear() ? ' ' + d.getFullYear() : ''}</h4><div class="dr-grupo">`; mes = k; }
      H += `<article class="dr-e${abiertas.has(id) ? ' abierta' : ''}" data-id="${esc(id)}" style="--m:${a.c}"><header>${cara(e.mood)}<div><b>${esc(dia(d))}</b><small>${+e.id > 1e12 ? hora(d) : ''}${a.n ? `${+e.id > 1e12 ? ', ' : ''}${a.n.toLowerCase()}` : ''}</small></div><button type="button" data-ed aria-label="Editar entrada" title="Editar">${ms('edit')}</button><button type="button" data-del aria-label="Eliminar entrada" title="Eliminar">${ms('delete')}</button></header><p class="dr-txt${tapa ? ' tapa' : ''}" data-ver="${esc(id)}">${texto(e.content)}</p></article>`;
    });
    L.innerHTML = H + '</div>' + (F.length > cuantas ? `<button type="button" class="np-mini dr-mas" data-mas>Ver más entradas</button>` : '');
    L.querySelectorAll('.dr-e').forEach(x => { const p = x.querySelector('.dr-txt'); if (p.scrollHeight > p.clientHeight + 4 || x.classList.contains('abierta')) { const b = document.createElement('button'); b.type = 'button'; b.dataset.abre = ''; b.className = 'dr-abre'; const o = x.classList.contains('abierta'); b.setAttribute('aria-expanded', o); b.setAttribute('aria-label', o ? 'Minimizar' : 'Leer completa'); b.innerHTML = ms('expand_more'); x.append(b); } });
    acomoda();
  }
  const acomoda = () => raiz()?.querySelectorAll('.dr-grupo').forEach(g => NovaMosaico(g, 310, 12));
  function irA(id) {
    if (filtro || busca) { filtro = busca = ''; raiz().querySelector('.dr-busca input').value = ''; }
    cuantas = Math.max(cuantas, lista().findIndex(x => String(x.e.id) === id) + 1); entradas();
    const x = [...raiz().querySelectorAll('.dr-e')].find(e => e.dataset.id === id); if (!x) return;
    x.scrollIntoView({block: 'center', behavior: quieto() ? 'auto' : 'smooth'}); x.classList.add('brilla'); setTimeout(() => x.classList.remove('brilla'), 1900);
  }
  function edita(id) {
    const e = (state.diary || []).find(x => String(x.id) === id); if (!e) return; let m = e.mood;
    NovaPro.sheet({title: 'Editar entrada', icon: 'edit', cls: 'dr-hoja', html: `<div class="dr-animos chicos" role="radiogroup" aria-label="Ánimo">${(ELEGIR.includes(m) || !ANIMOS[m] ? ELEGIR : [...ELEGIR, m]).map(k => `<button type="button" role="radio" data-m="${k}" aria-checked="${k === m}" class="${k === m ? 'on' : ''}">${cara(k)}<span>${de(k).n}</span></button>`).join('')}</div><textarea class="np-input" data-dictation="text" rows="9" aria-label="Texto de la entrada">${esc(e.content)}</textarea><div class="np-sh-foot"><button type="button" class="btn btn-ghost" data-no>Cancelar</button><button type="button" class="btn btn-primary" data-si>Guardar</button></div>`, onMount: api => {
      const B = api.body, t = B.querySelector('textarea');
      B.querySelectorAll('[data-m]').forEach(b => b.addEventListener('click', () => { m = b.dataset.m; B.querySelectorAll('[data-m]').forEach(x => { const s = x === b; x.classList.toggle('on', s); x.setAttribute('aria-checked', s); }); }));
      B.querySelector('[data-no]').addEventListener('click', () => api.close());
      B.querySelector('[data-si]').addEventListener('click', () => { const x = t.value.trim(); if (!x) { toast('No puede quedar vacía'); return; } const o = (state.diary || []).find(y => String(y.id) === id); if (o) { Object.assign(o, {mood: m, content: x, updatedAt: new Date().toISOString()}); save(); } api.close(); refresca(); toast('Entrada actualizada'); });
    }});
  }
  function toca(ev) {
    const q = s => ev.target.closest(s), art = q('.dr-e'), id = art?.dataset.id; let b;
    if ((b = q('.dr-animos [data-m]'))) { ponAnimo(b.dataset.m); zumba('tap'); const t = document.getElementById('diaryBody'); if (t.value.trim()) guardaB({t: t.value, m: animo}); }
    else if (q('[data-preg]')) { preg = (preg + 1) % PREG.length; pregunta(); if (!quieto()) q('[data-preg]').firstChild.animate([{transform: 'none'}, {transform: 'rotate(-180deg)'}], {duration: 380, easing: 'ease-out'}); }
    else if (q('[data-ojo]')) { state.settings.diaryLocked = !privado(); vistos = new Set(); save(); refresca(); }
    else if ((b = q('[data-f]'))) { filtro = filtro === b.dataset.f ? '' : b.dataset.f; entradas(); }
    else if ((b = q('[data-ir]'))) irA(b.dataset.ir);
    else if (q('[data-mas]')) { cuantas += 30; entradas(); }
    else if (q('[data-ed]')) edita(id);
    else if (q('[data-del]')) { const e = state.diary.find(x => String(x.id) === id); if (e && confirm('¿Eliminar esta entrada de tu diario? Queda 30 días en la papelera.')) { addToTrash('diary', e); state.diary = state.diary.filter(x => x !== e); save(); refresca(); toast('Movida a la papelera'); } }
    else if (q('[data-abre]')) { abiertas.has(id) ? abiertas.delete(id) : abiertas.add(id); entradas(); }
    else if ((b = q('.dr-txt.tapa'))) { vistos.add(b.dataset.ver); raiz().querySelectorAll('.dr-txt').forEach(x => { if (x.dataset.ver === b.dataset.ver) x.classList.remove('tapa'); }); }
  }
  window.NovaDiario = {render, refresca, cara, de, porDia};
  setTimeout(() => { if (document.querySelector('#sidebar .nav-item.active')?.dataset.view === 'diary') render(); }, 0);
})();
