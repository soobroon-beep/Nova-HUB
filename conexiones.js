/* ════════════════════════════════════════════════════════════════════
   NOVA HUB · Apps › Conexiones: qué datos se mandan tus apps entre sí
   La lista y las rutas salen de state.settings.myApps (se editan en la ficha de cada app).
   Aquí se dibujan: al centro la que más comparte, alrededor las demás y, en cada ruta, una luz por sentido.
   ════════════════════════════════════════════════════════════════════ */
(() => {
  const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const ms = n => `<span class="material-symbols-outlined" aria-hidden="true">${n}</span>`;
  // Qué viaja en cada ruta (revisado en el código de cada app el 30 dic 2026)
  const VIAJA = {
    'novahub>neural': 'Notas, proyectos, tareas, hábitos y diario', 'neural>novahub': 'Avances y pendientes que guardan tus IAs',
    'vortex>neural': 'Operaciones, bots, alertas y dibujos', 'neural>vortex': 'Tus reglas y lo que aprendió de cómo operas',
    'neural>miia': 'Todos tus cerebros y recuerdos', 'miia>neural': 'Lo que le cuentas y lo que aprende de ti',
    'inkbot>neural': 'Tus reels, historias y lo que te gustó', 'neural>inkbot': 'Lo que sabe de tu estilo',
    'inkbot>novahub': 'Tus citas, por el calendario de tatuajes', 'inkbot>sala': 'Tomas, textos y música de tus reels', 'sala>inkbot': 'Reels terminados en la nube y avisos',
    'sala>vortex': 'El bot campeón de la Liga', 'vortex>sala': 'Tus bots encendidos, para competir en la Liga',
    'neural>sala': 'Lo que dejaste pendiente con tus IAs', 'novahub>sala': 'Tu agenda y tus pendientes del día', 'sala>novahub': 'Lo que mandas a tu bandeja'
  };
  const dato = (a, b) => VIAJA[a + '>' + b] || 'Ruta que agregaste tú';
  let sel = '', par = '', firma = '', caja = null, T = null, ro = null, entra = true;

  /* ── La lista: centro, órbita y las que van solas ── */
  function modelo() {
    const lista = T.vivas.map(x => x.a), E = appEdges(lista), grado = id => E.filter(e => e.includes(id)).length;
    const con = lista.filter(a => grado(a.id)), solas = lista.filter(a => !grado(a.id)), pares = [];
    E.forEach(([a, b]) => { const p = pares.find(q => q.a === b && q.b === a); p ? p.dos = true : pares.push({a, b, dos: false}); });
    const centro = [...con].sort((x, y) => grado(y.id) - grado(x.id) || (y.id === 'neural') - (x.id === 'neural'))[0]?.id;
    pares.sort((p, q) => (q.a === centro || q.b === centro) - (p.a === centro || p.b === centro));
    return {lista, E, solas, pares, centro, orbita: orden(con.map(a => a.id).filter(id => id !== centro), pares)};
  }
  // El orden de la órbita que deja juntas a las que se hablan (menos cruces)
  function orden(ids, pares) {
    const n = ids.length, P = pares.filter(p => ids.includes(p.a) && ids.includes(p.b));
    const costo = L => P.reduce((s, p) => { const d = Math.abs(L.indexOf(p.a) - L.indexOf(p.b)), c = Math.min(d, n - d); return s + c * c; }, 0);
    let mejor = [...ids].sort(), c = costo(mejor), sigue = true;
    while (sigue) { sigue = false; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { const L = [...mejor]; [L[i], L[j]] = [L[j], L[i]]; const k = costo(L); if (k < c) { mejor = L; c = k; sigue = true; } } }
    return mejor;
  }

  /* ── El mapa ── */
  const nombre = id => T.vivas.find(x => x.a.id === id)?.a || {name: '', color: '#888'};
  const hace = x => x.at ? NovaApps.hace(x.at) : '';
  const hoyMovio = x => !!x.dias[localDateStr(new Date())];
  function nodo(x, cls) {
    return `<button type="button" class="cx-nodo ${cls}${hoyMovio(x) ? ' vivo' : ''}" data-cx="${esc(x.a.id)}" style="--ac:${esc(x.a.color || '#888')}" aria-pressed="false">${appIconHTML(x.a)}<span><b>${esc(x.a.name)}</b>${x.at ? `<small>${hace(x)}</small>` : ''}</span></button>`;
  }
  function pinta(host, datos) {
    T = datos; caja = host; const M = modelo(), F = JSON.stringify([M.lista.map(a => [a.id, a.name, a.color, a.to, a.icon]), T.vivas.map(x => [x.a.id, hace(x), x.web, hoyMovio(x)])]);
    if (host.firstElementChild?.classList.contains('cx') && F === firma) return; firma = F;
    if (sel && !M.lista.some(a => a.id === sel)) sel = ''; if (!M.pares.some(p => clavePar(p) === par)) par = '';
    const x = id => T.vivas.find(y => y.a.id === id);
    host.innerHTML = `<div class="cx${entra ? ' entra' : ''}">
      <section class="cx-cielo${M.centro ? '' : ' vacio'}" aria-label="Mapa de conexiones"><i class="cx-astros"></i><i class="cx-astros b"></i>
        <header><h2>${M.pares.length ? 'Así se hablan tus apps' : 'Tus apps todavía no se conectan'}</h2><p>${M.pares.length ? `${M.orbita.length + 1} apps comparten datos por ${M.E.length} rutas` : 'Toca una app para conectarla con otra.'}</p></header>
        <div class="cx-mapa"><svg aria-hidden="true"></svg>${M.centro ? nodo(x(M.centro), 'centro') : ''}${M.orbita.map(id => nodo(x(id), '')).join('')}</div>
        ${M.solas.length ? `<footer><small>Trabajan por su cuenta</small><div>${M.solas.map(a => `<button type="button" class="cx-sola" data-cx="${esc(a.id)}" style="--ac:${esc(a.color || '#888')}" aria-pressed="false">${appIconHTML(a)}${esc(a.name)}</button>`).join('')}</div></footer>` : ''}
      </section><aside class="np-card cx-panel" aria-live="polite"></aside></div>`;
    entra = false; ro?.disconnect(); let w = 0, h = 0; const m = host.querySelector('.cx-mapa');
    ro = new ResizeObserver(() => { if (m.clientWidth !== w || m.clientHeight !== h) { w = m.clientWidth; h = m.clientHeight; dibuja(); } }); ro.observe(m); w = m.clientWidth; h = m.clientHeight;
    dibuja(); panel();
  }
  const clavePar = p => p.a + '|' + p.b;
  function dibuja() {
    const m = caja?.querySelector('.cx-mapa'); if (!m?.isConnected) return;
    const M = modelo(), W = m.clientWidth, H = m.clientHeight; if (!W || !H) return;
    const n = M.orbita.length, cel = W < 560, R0 = cel ? 38 : 48, R1 = n > 7 ? 24 : cel ? 28 : 34, texto = 40, cx = W / 2, cy = (H - texto) / 2 + 4;
    const rx = Math.min(W / 2 - (cel ? 46 : 74), 330), ry = Math.max(80, (H - texto) / 2 - R1 - 6), P = {[M.centro]: [cx, cy, R0]};
    M.orbita.forEach((id, i) => { const t = -Math.PI / 2 + i * 2 * Math.PI / n; P[id] = [cx + rx * Math.cos(t), cy + ry * Math.sin(t), R1, t]; });
    m.style.setProperty('--r0', R0 * 2 + 'px'); m.style.setProperty('--r1', R1 * 2 + 'px');
    m.querySelectorAll('.cx-nodo').forEach(b => { const p = P[b.dataset.cx]; b.style.left = p[0].toFixed(1) + 'px'; b.style.top = (p[1] - p[2]).toFixed(1) + 'px'; });
    const S = m.querySelector('svg'); S.setAttribute('viewBox', `0 0 ${W} ${H}`); let defs = '', trazos = '';
    M.pares.forEach((p, i) => {
      const A = P[p.a], B = P[p.b], centro = p.a === M.centro || p.b === M.centro; let mx = (A[0] + B[0]) / 2, my = (A[1] + B[1]) / 2;
      if (centro) { const dx = B[0] - A[0], dy = B[1] - A[1], s = p.a === M.centro ? 1 : -1; mx -= dy * .07 * s; my += dx * .07 * s; }   // un poco curva
      else { const d = Math.abs(M.orbita.indexOf(p.a) - M.orbita.indexOf(p.b)), lejos = Math.min(d, n - d) > 1, ux = (mx - cx) / rx, uy = (my - cy) / ry, l = Math.hypot(ux, uy) || 1, k = lejos ? .56 : .93; if (l > .05) { mx = cx + ux / l * k * rx; my = cy + uy / l * k * ry; } }
      const qx = 2 * mx - (A[0] + B[0]) / 2, qy = 2 * my - (A[1] + B[1]) / 2, d = `M${A[0].toFixed(1)} ${A[1].toFixed(1)} Q${qx.toFixed(1)} ${qy.toFixed(1)} ${B[0].toFixed(1)} ${B[1].toFixed(1)}`;
      const ca = esc(nombre(p.a).color || '#888'), cb = esc(nombre(p.b).color || '#888');
      defs += `<linearGradient id="cxG${i}" gradientUnits="userSpaceOnUse" x1="${A[0]}" y1="${A[1]}" x2="${B[0]}" y2="${B[1]}"><stop offset=".12" stop-color="${ca}"/><stop offset=".88" stop-color="${cb}"/></linearGradient>`;
      trazos += `<g data-par="${esc(clavePar(p))}" style="--e:${(i * .07).toFixed(2)}s"><path class="halo" d="${d}" stroke="url(#cxG${i})"/><path class="via" d="${d}" stroke="url(#cxG${i})"/>${luz(d, ca, i, 1)}${p.dos ? luz(d, cb, i, -1) : ''}</g>`;
    });
    const aro = k => `<ellipse class="aro" cx="${cx}" cy="${cy}" rx="${(rx * k).toFixed(1)}" ry="${(ry * k).toFixed(1)}"/>`;
    S.innerHTML = `<defs>${defs}</defs>${M.centro ? aro(1) + aro(.56) : ''}${trazos}`;
    S.querySelectorAll('g[data-par]').forEach(g => { const L = g.querySelector('.via').getTotalLength(); g.style.setProperty('--l', L.toFixed(0)); g.style.setProperty('--t', (1.6 + L / 95).toFixed(2) + 's'); });
    marca();
  }
  const luz = (d, c, i, s) => `<path class="luz cola${s < 0 ? ' vuelta' : ''}" d="${d}" style="--c:color-mix(in srgb,${c} 72%,#fff);--i:${i * 37 % 11 / 11 + (s < 0 ? .45 : 0)}"/><path class="luz${s < 0 ? ' vuelta' : ''}" d="${d}" style="--i:${i * 37 % 11 / 11 + (s < 0 ? .45 : 0)}"/>`;

  // Enciende lo elegido (una app o una ruta) y apaga lo demás
  function marca(vista) {
    const r = caja?.querySelector('.cx'); if (!r) return; const v = vista || {sel, par}, on = new Set(), rutas = new Set();
    if (v.par) { rutas.add(v.par); v.par.split('|').forEach(id => on.add(id)); }
    else if (v.sel) { on.add(v.sel); modelo().pares.forEach(p => { if (p.a === v.sel || p.b === v.sel) { rutas.add(clavePar(p)); on.add(p.a); on.add(p.b); } }); }
    r.classList.toggle('foco', !!on.size);
    r.querySelectorAll('[data-cx]').forEach(b => { b.classList.toggle('on', on.has(b.dataset.cx)); b.setAttribute('aria-pressed', b.dataset.cx === sel); });
    r.querySelectorAll('g[data-par]').forEach(g => g.classList.toggle('on', rutas.has(g.dataset.par)));
    r.querySelectorAll('.cx-ruta').forEach(b => b.setAttribute('aria-pressed', b.dataset.ruta === par));
  }

  /* ── El panel de al lado ── */
  function panel() {
    const el = caja.querySelector('.cx-panel'), M = modelo(), x = T.vivas.find(y => y.a.id === sel);
    if (!x) {
      const fila = p => { const A = nombre(p.a), B = nombre(p.b); return `<button type="button" class="cx-ruta" data-ruta="${esc(clavePar(p))}" aria-pressed="false"><span class="cx-duo">${appIconHTML(A)}${appIconHTML(B)}</span><span><b>${esc(A.name)} ${/^h?[ií](?![aeou])/i.test(B.name) ? 'e' : 'y'} ${esc(B.name)}</b>
        <small style="--ac:${esc(A.color)}">${ms('arrow_forward')}${esc(dato(p.a, p.b))}</small>${p.dos ? `<small style="--ac:${esc(B.color)}">${ms('arrow_back')}${esc(dato(p.b, p.a))}</small>` : ''}</span></button>`; };
      el.innerHTML = `<h3>Qué viaja en cada ruta</h3>${M.pares.length ? `<div class="cx-rutas">${M.pares.map(fila).join('')}</div>` : '<p class="np-muted">Cuando conectes dos apps, aquí verás qué se comparten.</p>'}`;
    } else {
      const {a} = x, van = M.E.filter(e => e[0] === sel).map(e => e[1]), vienen = M.E.filter(e => e[1] === sel).map(e => e[0]);
      const fila = (id, t) => `<button type="button" class="cx-dato" data-cx="${esc(id)}">${appIconHTML(nombre(id))}<span><b>${esc(t)}</b><small>${esc(nombre(id).name)}</small></span></button>`;
      el.innerHTML = `<div class="cx-quien" style="--ac:${esc(a.color || '#888')}">${appIconHTML(a)}<span><b>${esc(a.name)}</b><small>${x.at ? `Se movió ${hace(x)}` : 'Sin actividad registrada'}</small></span><button type="button" class="np-x" data-cx-todas aria-label="Ver todas las rutas">${ms('close')}</button></div>
        ${van.length ? `<h4>${ms('north_east')}Manda</h4>${van.map(id => fila(id, dato(sel, id))).join('')}` : ''}${vienen.length ? `<h4>${ms('south_west')}Recibe</h4>${vienen.map(id => fila(id, dato(id, sel))).join('')}` : ''}
        ${van.length + vienen.length ? '' : '<p class="np-muted">Esta app no comparte datos con las demás.</p>'}
        <div class="cx-b"><button type="button" class="np-mini" data-ver="${esc(a.id)}">Ver avances</button>${appUrl(a) ? `<a class="np-mini" href="${esc(appUrl(a))}" target="_blank" rel="noopener">Abrir app</a>` : ''}<button type="button" class="np-mini" data-cx-editar="${esc(a.id)}">Editar conexiones</button></div>`;
    }
    marca();
  }
  function click(e) {   // true si el toque era de aquí
    const q = s => e.target.closest(s); let b;
    if ((b = q('[data-cx-editar]'))) openAppSheet(b.dataset.cxEditar);
    else if (q('[data-cx-todas]')) { sel = par = ''; panel(); }
    else if ((b = q('[data-ruta]'))) { par = par === b.dataset.ruta ? '' : b.dataset.ruta; marca(); if (par) aLaVista('.cx-cielo'); }
    else if ((b = q('[data-cx]'))) { sel = sel === b.dataset.cx ? '' : b.dataset.cx; par = ''; panel(); if (sel) aLaVista('.cx-panel'); }
    else if (q('.cx-cielo') && (sel || par)) { sel = par = ''; panel(); }
    else return false;
    return true;
  }
  // En el celular el mapa y el detalle van uno debajo del otro: se acerca lo que acaba de cambiar
  function aLaVista(s) { if (matchMedia('(max-width:900px)').matches) caja.querySelector(s)?.scrollIntoView({block: 'nearest', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth'}); }
  document.addEventListener('pointerover', e => {   // con mouse, pasar por encima adelanta lo que verías al tocar
    if (e.pointerType !== 'mouse' || !caja?.isConnected || !caja.querySelector('.cx') || !caja.contains(e.target)) return;
    const n = e.target.closest('.cx-nodo,.cx-dato'), r = e.target.closest('.cx-ruta'); marca(n && !sel ? {sel: n.dataset.cx} : r ? {par: r.dataset.ruta} : null);
  }, {passive: true});
  window.NovaConex = {pinta, click, nueva: () => { entra = true; sel = par = ''; firma = ''; }, orden, VIAJA};
})();
