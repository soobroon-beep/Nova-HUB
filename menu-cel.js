/* NOVA HUB · Menú del celular: todas las secciones juntas, sin barra inferior.
   · Se abre con el botón «Menú» o deslizando el dedo a la derecha; la pantalla sigue al dedo.
   · Todo depende de un solo número, k (0 cerrado · 1 abierto). Con el dedo se pinta directo; al soltar
     se calcula un resorte que arranca con la velocidad del dedo y corre en la tarjeta gráfica (WAAPI).
   · Solo navega con los botones del sidebar de siempre: no guarda ni cambia datos. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id), root = document.documentElement, main = $('main'), side = $('sidebar'), ct = $('content'), plus = $('tbPlus'), av = $('avatarEl');
  if (!main || !side || !ct || typeof DOCK_META === 'undefined' || !main.animate) return;   // si algo falta, se queda la barra de antes
  const cel = matchMedia('(max-width:900px)'), quieto = matchMedia('(prefers-reduced-motion:reduce)');
  const COHETE = 'M9.19 6.35c-2.04 2.29-3.44 5.58-3.57 5.89L2 10.69l4.05-4.05c.47-.47 1.15-.68 1.81-.55l1.33.26zM11.17 17s3.74-1.55 5.89-3.7c5.4-5.4 4.5-9.62 4.21-10.57-.95-.3-5.17-1.19-10.57 4.21C8.55 9.09 7 12.83 7 12.83L11.17 17zm6.48-2.19c-2.29 2.04-5.58 3.44-5.89 3.57L13.31 22l4.05-4.05c.47-.47.68-1.15.55-1.81l-.26-1.33zM9 18c0 .83-.34 1.58-.88 2.12C6.94 21.3 2 22 2 22s.7-4.94 1.88-6.12C4.42 15.34 5.17 15 6 15c1.66 0 3 1.34 3 3zm4-9c0-1.1.9-2 2-2s2 .9 2 2-.9 2-2 2-2-.9-2-2z';
  const SOL = 'M6.76 4.84l-1.8-1.79-1.41 1.41 1.79 1.79 1.42-1.41zM4 10.5H1v2h3v-2zm9-9.95h-2V3.5h2V.55zm7.45 3.91l-1.41-1.41-1.79 1.79 1.41 1.41 1.79-1.79zm-3.21 13.7l1.79 1.8 1.41-1.41-1.8-1.79-1.4 1.4zM20 10.5v2h3v-2h-3zm-8-5c-3.31 0-6 2.69-6 6s2.69 6 6 6 6-2.69 6-6-2.69-6-6-6zm-1 16.95h2V19.5h-2v2.95zm-7.45-3.91l1.41 1.41 1.79-1.8-1.41-1.41-1.79 1.8z';
  const LUNA = 'M12 3a9 9 0 1 0 9 9c0-.46-.04-.92-.1-1.36a5.389 5.389 0 0 1-4.4 2.26 5.403 5.403 0 0 1-3.14-9.8c-.44-.06-.9-.1-1.36-.1z';
  const GRUPOS = [   // los mismos grupos que la barra lateral de PC (lateral.js)
    ['Hoy', 1, {dashboard: 'Inicio', inbox: 'Bandeja', calendar: 'Calendario', reminders: 'Recordatorios', briefing: 'Briefing'}],
    ['Mis cosas', 2, {notes: 'Notas', projects: 'Proyectos', diary: 'Diario'}],
    ['Mi avance', 3, {habits: 'Hábitos', goals: 'Metas', review: 'Revisión'}],
    ['Extras', 4, {apps: 'Apps', relax: 'Relax'}]];
  const svg = p => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${p}"/></svg>`;
  const fila = (v, n, c) => `<button type="button" class="mc-f" data-v="${v}" style="--c:${c}">${svg(v === 'projects' ? COHETE : DOCK_META[v].p)}<span>${n}</span><em></em></button>`;
  const crea = (tag, id, cls, html) => { const e = document.createElement(tag); if (id) e.id = id; if (cls) e.className = cls; if (tag === 'button') e.type = 'button'; e.innerHTML = html; return e; };

  const menu = crea('nav', 'menuCel', '', `<div class="mc-in"><i class="mc-pil" aria-hidden="true"></i>
    <button type="button" class="mc-yo" aria-label="Tu cuenta"><span class="mc-foto" aria-hidden="true"></span><span class="mc-quien"><b></b><small><i></i><span></span></small></span></button>
    ${GRUPOS.map(([g, c, f]) => `<section class="mc-g"><h2>${g}</h2>${Object.entries(f).map(([v, n]) => fila(v, n, `var(--mc-c${c})`)).join('')}</section>`).join('')}
    <div class="mc-pie">${fila('settings', 'Ajustes', 'var(--mc-dato)')}<button type="button" class="mc-o" data-tema></button><span class="mc-o" id="mcZelda"></span></div></div>`);
  menu.setAttribute('aria-label', 'Todas las secciones');
  const boton = crea('button', 'mcBoton', '', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h10"/></svg><span>Menú</span>');
  boton.setAttribute('aria-label', 'Abrir el menú'); boton.setAttribute('aria-expanded', 'false'); boton.setAttribute('aria-controls', 'menuCel');
  const tapa = crea('button', '', 'mc-tapa', ''); tapa.setAttribute('aria-label', 'Cerrar el menú');
  main.before(menu);   // detrás de la pantalla y dentro de #appShell: así recibe los toques
  plus.before(boton); main.append(tapa);
  const dentro = menu.firstElementChild, pil = menu.querySelector('.mc-pil'), filas = [...menu.querySelectorAll('.mc-f')], tema = menu.querySelector('[data-tema]');
  const escalon = [menu.querySelector('.mc-yo'), ...menu.querySelectorAll('.mc-g h2,.mc-f,.mc-o')].sort((a, b) => a.compareDocumentPosition(b) & 4 ? -1 : 1);

  /* ── datos que se enseñan: solo lectura ── */
  let turno = 0;   // en qué escalón va la marca azul
  const vista = () => side.querySelector('.nav-item.active')?.dataset.view || 'dashboard';
  const pon = (n, t) => { if (n.textContent !== t) n.textContent = t; };
  function conteos() {
    const r = {}, n = (k, v) => { if (v) r[k] = String(v); };
    try {
      const fin = new Date(); fin.setHours(23, 59, 59, 999);
      n('inbox', (state.inbox || []).length);
      n('reminders', (state.reminders || []).filter(x => !x.hecho && x.datetime && new Date(x.datetime) <= fin && (!x.notified || new Date(x.datetime) >= new Date())).length);
      n('projects', (state.projects || []).filter(p => (p.status || 'active') === 'active').length);
      const h = state.habits || [], hoy = localDateStr(new Date());   // la misma fecha con la que Hábitos guarda cada día
      if (h.length) r.habits = `${h.filter(x => (x.logs || []).includes(hoy)).length} de ${h.length}`;
      const c = gcal.tattooFor(localDateStr(new Date())).filter(e => !gcal.isTattooDone(e.id)).length; if (c) r.calendar = c === 1 ? '1 cita' : `${c} citas`;
    } catch (_) {}
    return r;
  }
  function marca(v, suave) {
    let f = null; filas.forEach(b => { const on = b.dataset.v === v; if (on) f = b; b.classList.toggle('activa', on); on ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'); });
    if (!f) { pil.style.opacity = 0; return; }
    turno = escalon.indexOf(f);
    pil.classList.toggle('ya', !!suave && !quieto.matches);
    Object.assign(pil.style, {opacity: 1, width: f.offsetWidth + 'px', height: f.offsetHeight + 'px', transform: `translate3d(${f.offsetLeft}px,${f.offsetTop}px,0)`});
  }
  function datos() {
    const c = conteos(); filas.forEach(b => pon(b.lastElementChild, c[b.dataset.v] || ''));
    pon(menu.querySelector('.mc-quien b'), state.settings.username || 'Víctor');
    pon(menu.querySelector('.mc-quien small span'), ($('syncLabel')?.textContent || '').trim());
    menu.querySelector('.mc-quien i').className = ($('syncDot')?.className || '').replace('sync-dot', '').trim();
    if (av) { const k = av.cloneNode(true); ['id', 'type', 'aria-label', 'aria-expanded', 'aria-controls', 'role', 'tabindex'].forEach(a => k.removeAttribute(a)); const s = document.createElement('span'); for (const a of k.attributes) s.setAttribute(a.name, a.value); s.innerHTML = k.innerHTML; menu.querySelector('.mc-foto').replaceChildren(s); }
    pintaTema();
  }
  function pintaTema() { const claro = root.dataset.theme === 'light'; tema.innerHTML = svg(claro ? LUNA : SOL); tema.setAttribute('aria-label', claro ? 'Cambiar a modo oscuro' : 'Cambiar a modo claro'); }

  /* ── movimiento ── */
  const ESC = .12, RADIO = 34;
  let gestos = 0, k = 0, abierto = false, viva = false, largo = 292, corre = null, zel = null, guardia = null;
  const lim = (x, a, b) => Math.max(a, Math.min(b, x));
  const paso = (i, q) => `${((q - 1) * (18 + i * 4.5)).toFixed(2)}px 0`;   // las filas entran una tras otra
  const piezas = () => [   // [elemento, propiedades según k]
    [main, q => ({transform: `translate3d(${(largo * q).toFixed(2)}px,0,0) scale(${(1 - ESC * q).toFixed(4)})`})],
    [dentro, q => ({opacity: lim(.1 + q * 1.1, 0, 1).toFixed(3)})],
    [boton, q => ({scale: (1 - lim(q, 0, 1) * .3).toFixed(3), opacity: lim(1 - q * 2.6, 0, 1).toFixed(3)})],
    [plus, q => ({scale: (1 - lim(q, 0, 1) * .3).toFixed(3), opacity: plus.classList.contains('gone') ? 0 : lim(1 - q * 2.6, 0, 1).toFixed(3)})],
    ...(zel ? [[zel, q => ({opacity: lim(1 - q * 2, 0, 1).toFixed(3)})]] : []),
    [pil, q => ({translate: paso(turno, q)})],
    ...escalon.map((e, i) => [e, q => ({translate: paso(i, q)})])];
  let P = [];
  const pinta = q => { k = q; for (const [e, f] of P) Object.assign(e.style, f(q)); main.style.borderRadius = (RADIO * Math.min(1, q * 2.5)).toFixed(1) + 'px'; };
  function despierta() {
    if (viva) return; viva = true;
    zel = document.querySelector('.px-layer'); largo = Math.round(Math.min(innerWidth * .72, 320));
    menu.style.setProperty('--mc-ancho', largo - 6 + 'px');
    datos(); root.classList.add('mc-viva'); marca(vista()); P = piezas();
  }
  function duerme() {
    viva = false; root.classList.remove('mc-viva'); k = 0; ct.inert = $('topbar').inert = false;
    for (const [e] of P) for (const p of ['transform', 'opacity', 'scale', 'translate']) e.style[p] = '';
    main.style.borderRadius = ''; P = [];
  }
  const para = () => { if (!corre) return 0; const c = corre, i = lim((performance.now() - c.t0) / 1000 * 60, 0, c.q.length - 1), a = Math.floor(i), b = Math.min(c.q.length - 1, a + 1), v = (c.q[b] - c.q[a]) * 60; corre = null; pinta(c.q[a] + (c.q[b] - c.q[a]) * (i - a)); c.an.forEach(x => x.cancel()); return v; };
  function resorte(a, v) {   // de k a «a», arrancando con velocidad v (k por segundo)
    const R = 300, D = a ? 29 : 35, q = [k]; let x = k, u = lim(v, -14, 14);
    for (let n = 0; n < 75; n++) { for (let j = 0; j < 4; j++) { u += ((a - x) * R - u * D) / 240; x += u / 240; } if (!a && x < 0) { x = 0; u = 0; } q.push(x); if (Math.abs(a - x) < .0012 && Math.abs(u) < .02) break; }
    q[q.length - 1] = a; return q;
  }
  function mueve(a, v = 0) {
    v = v || para(); if (corre) para();
    abierto = !!a; boton.setAttribute('aria-expanded', abierto);
    vigila(abierto);
    clearInterval(gestos);
    if (abierto) { let i = 0; const z = () => menu.querySelector('zelda-bot')?.flash?.(['happy', 'wink', 'surprised', 'love'][i++ % 4], 1700); z(); gestos = setInterval(z, 4200); } else {   // te recibe contenta y va haciendo gestos mientras el menú está abierto
       const p = $('acctPop'); if (p?.classList.contains('open')) { p.classList.remove('open'); p.inert = true; } }
    const fin = () => { corre = null; pinta(a); if (a) ct.inert = $('topbar').inert = true; else duerme(); };   // inert al final: recalcula toda la sección y frenaría el arranque
    if (quieto.matches) return fin();
    const q = resorte(a, v), duration = (q.length - 1) / 60 * 1000;
    const an = P.map(([e, f]) => e.animate(q.map(f), {duration, fill: 'forwards'}));
    an.push(main.animate(q.map(x => ({borderRadius: (RADIO * lim(x * 2.5, 0, 1)).toFixed(1) + 'px'})), {duration, fill: 'forwards'}));
    const c = corre = {an, q, t0: performance.now()};
    an[0].finished.then(() => { if (corre !== c) return; fin(); an.forEach(x => x.cancel()); }, () => {});
  }
  function vigila(on) {   // el gesto o botón «atrás» de Android (y Esc) cierra el menú, no la app
    if (!on) { const g = guardia; guardia = null; g?.destroy?.(); return; }
    if (guardia || typeof CloseWatcher === 'undefined') return;
    try { const g = guardia = new CloseWatcher(); g.onclose = () => { if (guardia === g) { guardia = null; cerrar(); } }; } catch (_) { guardia = null; }
  }
  const abrir = () => { if (!cel.matches || abierto) return; despierta(); mueve(1); if (boton.matches(':focus-visible')) (menu.querySelector('.activa') || filas[0]).focus({preventScroll: true}); };
  const cerrar = () => { if (!viva) return; const teclado = menu.contains(document.activeElement) && document.activeElement.matches(':focus-visible'); mueve(0); if (teclado) boton.focus({preventScroll: true}); else if (menu.contains(document.activeElement)) document.activeElement.blur(); };

  /* ── toques ── */
  boton.addEventListener('click', () => { haptic('tap'); abrir(); });
  tapa.addEventListener('click', () => { if (abierto) cerrar(); });
  let yendo = 0, cuentaVista = false;
  menu.addEventListener('pointerdown', () => { cuentaVista = !!$('acctPop')?.classList.contains('open'); }, true);
  menu.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || !abierto) return;
    haptic('tap');
    if (b.dataset.v) {
      const v = b.dataset.v; marca(v, true); clearTimeout(yendo);
      // primero se mueve la marca; luego se arma la sección y, ya lista, la pantalla regresa
      yendo = setTimeout(() => { yendo = 0; side.querySelector(`.nav-item[data-view="${v}"]`)?.click(); requestAnimationFrame(() => requestAnimationFrame(cerrar)); }, quieto.matches ? 0 : 90);
    } else if ('tema' in b.dataset) { $('themeToggle')?.click(); pintaTema(); b.classList.remove('gira'); void b.offsetWidth; b.classList.add('gira'); }
    else if (b.closest('#mcZelda')) cerrar();   // ella sale sola (pixel.js) mientras la pantalla regresa
    else if (!cuentaVista) setTimeout(() => av?.click());   // tu cuenta se abre aquí mismo, debajo de tu nombre
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && abierto) cerrar(); });

  /* ── deslizar con el dedo ── */
  const NO = 'input,textarea,select,[contenteditable="true"],[role="slider"],canvas,.sw-wrap,.nc-tira,.nc-cielo,.nc-mes-g,.nc-astro';   // esto ya tiene su propio gesto de lado
  const deLado = e => { for (let n = e; n && n !== ct && n !== main && n !== dentro; n = n.parentElement) if (n.scrollWidth > n.clientWidth + 4 && /auto|scroll/.test(getComputedStyle(n).overflowX)) return true; return false; };
  let g = null, tragar = 0;
  const empieza = e => {
    if (!cel.matches || !e.isPrimary || e.pointerType === 'mouse' || document.body.classList.contains('kb-open')) return;
    if (!abierto && (e.target.closest(NO) || deLado(e.target))) return;
    g = {id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, k0: 0, va: false, h: [[e.timeStamp, e.clientX]]};
  };
  main.addEventListener('pointerdown', empieza, {passive: true}); menu.addEventListener('pointerdown', empieza, {passive: true});
  let cuadro = 0;
  addEventListener('pointermove', e => {
    if (!g || e.pointerId !== g.id) return;
    const dx = e.clientX - g.x, dy = e.clientY - g.y;
    if (!g.va) {
      if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx) * .8) { g = null; return; }
      if (Math.abs(dx) < 12) return;
      // muy lento = está manteniendo presionado para acomodar una tarjeta; hacia la izquierda con el menú cerrado no hay nada
      if (Math.abs(dx) < Math.abs(dy) * 1.5 || (!abierto && (dx < 0 || e.timeStamp - g.t > 320 || document.querySelector('.reorder-grab,.np-ghost')))) { g = null; return; }
      g.va = true; despierta(); para(); g.k0 = k; g.x = e.clientX; try { (e.target.closest?.('#menuCel') ? menu : main).setPointerCapture(g.id); } catch (_) {}
    }
    g.ux = e.clientX; g.h.push([e.timeStamp, e.clientX]); if (g.h.length > 8) g.h.shift();
    if (!cuadro) cuadro = requestAnimationFrame(() => { cuadro = 0; if (!g?.va) return; const q = g.k0 + (g.ux - g.x) / largo; pinta(q > 1 ? 1 + (q - 1) * .12 : Math.max(0, q)); });
  }, {passive: true});
  const suelta = e => {
    if (!g || e.pointerId !== g.id) return; const s = g; g = null; if (!s.va) return;
    cancelAnimationFrame(cuadro); cuadro = 0; tragar = performance.now() + 120;
    const h = s.h.filter(p => e.timeStamp - p[0] < 120), a = h[0], b = h[h.length - 1], v = h.length > 1 && b[0] > a[0] ? (b[1] - a[1]) / (b[0] - a[0]) : 0;   // px por ms
    if (s.ux !== undefined) { const q = s.k0 + (s.ux - s.x) / largo; pinta(q > 1 ? 1 + (q - 1) * .12 : Math.max(0, q)); }
    const a1 = e.type === 'pointercancel' ? +(s.k0 > .5) : +(k + v * 1000 / largo * .25 > (s.k0 > .5 ? .6 : .4));   // hacia dónde iba el dedo, no solo dónde quedó
    if (a1 !== +(s.k0 > .5)) haptic('tap');
    mueve(a1, v * 1000 / largo || .0001);
  };
  addEventListener('pointerup', suelta); addEventListener('pointercancel', suelta);
  addEventListener('click', e => { if (performance.now() < tragar) { e.preventDefault(); e.stopPropagation(); tragar = 0; } }, true);   // soltar el dedo no abre lo que había debajo

  /* ── Inicio: el día y lo que sigue, en lugar del banner de arriba. Va dentro de la pantalla y se desliza con ella ── */
  const hoyEl = crea('header', '', 'mc-hoy', '<h1></h1><button type="button"><i></i><span></span></button>');
  hoyEl.lastElementChild.addEventListener('click', () => { haptic('tap'); side.querySelector('.nav-item[data-view="calendar"]')?.click(); });
  const hora12 = t => { const [h, m] = t.split(':').map(Number); return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'a. m.' : 'p. m.'}`; };
  function pintaHoy() {
    const d = new Date(), f = d.toLocaleDateString('es-MX', {weekday: 'long', day: 'numeric', month: 'long'}).replace(',', ''), ya = d.toTimeString().slice(0, 5);
    let A = []; try { A = NovaPro.datos.agendaToday(); } catch (_) {}
    const s = A.find(x => x.time && x.time >= ya), t = !s && A.find(x => !x.time);
    pon(hoyEl.firstElementChild, f[0].toUpperCase() + f.slice(1));
    pon(hoyEl.querySelector('span'), s ? `${s.time.startsWith("01") || s.time.startsWith("13") ? "A la" : "A las"} ${hora12(s.time)}, ${s.title}` : t ? `Todo el día: ${t.title}` : A.length ? 'Ya no queda nada en tu agenda de hoy' : 'Nada agendado para hoy');
    hoyEl.dataset.hay = (s || t)?.tattoo ? 'cita' : s || t ? 'si' : '';
  }
  function ponHoy() {
    if (!cel.matches || vista() !== 'dashboard') { if (hoyEl.isConnected) hoyEl.remove(); return; }
    if (ct.firstElementChild !== hoyEl) ct.prepend(hoyEl);
    pintaHoy();
  }
  new MutationObserver(() => { if (ct.firstElementChild !== hoyEl || vista() !== 'dashboard') ponHoy(); }).observe(ct, {childList: true});
  setInterval(() => { if (!document.hidden && hoyEl.isConnected) pintaHoy(); }, 20000);

  /* ── celular o PC ── */
  function acomoda() { root.classList.toggle('con-mc', cel.matches); ponHoy(); if (!cel.matches && viva) { para(); abierto = false; vigila(false); duerme(); } dispatchEvent(new Event('resize')); }
  cel.addEventListener('change', acomoda);
  let ancho = innerWidth; addEventListener('resize', () => { if (!viva || innerWidth === ancho) { ancho = innerWidth; return; } ancho = innerWidth; para(); largo = Math.round(Math.min(innerWidth * .72, 320)); menu.style.setProperty('--mc-ancho', largo - 6 + 'px'); pinta(abierto ? 1 : 0); marca(vista()); if (!abierto) duerme(); });
  new MutationObserver(() => { if (viva && !yendo) marca(vista(), true); }).observe(side, {subtree: true, attributes: true, attributeFilter: ['class']});
  window.NovaMenu = {abrir, cerrar, get abierto() { return abierto; }};
  acomoda();
})();
