/* ════════════════════════════════════════════════════════════════════
   NOVA HUB · Apps: qué ha avanzado cada una de tus apps y qué le falta
   · Avances y pendientes: lo que Claude, ChatGPT y Gemini guardan en tu Neural Brain (worker/apps.mjs).
   · Última actualización, versión y si está en línea: GitHub y el propio sitio de la app.
   · Tu lista de apps, conexiones y ficha técnica siguen en state.settings.myApps y state.lab.
   ════════════════════════════════════════════════════════════════════ */
(() => {
  const API = 'https://nova-hub-push.soobroon.workers.dev/apps/', KEY = 'nh.apps.v2', VISTO = 'nh.apps.visto', CADA = 5 * 6e4, CADA_GH = 20 * 6e4, DIA = 864e5;
  const leer = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } }, poner = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const ms = n => `<span class="material-symbols-outlined" aria-hidden="true">${n}</span>`;
  const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9%]+/g, ' ').trim();
  const plural = (n, a, b) => `${n} ${n === 1 ? a : b}`;
  const hace = t => { const m = Math.max(0, Math.round((Date.now() - t) / 6e4)); return m < 1 ? 'ahora' : m < 60 ? `hace ${m} min` : m < 1440 ? `hace ${Math.round(m / 60)} h` : m < 2880 ? 'ayer' : m < 43200 ? `hace ${Math.round(m / 1440)} días` : new Date(t).toLocaleDateString('es-MX', {day: 'numeric', month: 'short', year: 'numeric'}); };
  const clave = t => localDateStr(new Date(t));
  const IA = {claude: 'Claude', chatgpt: 'ChatGPT', gemini: 'Gemini'};
  // Con qué nombre guardan las IAs cada app
  const ALIAS = {novahub: ['nova hub'], vortex: ['vortex'], sala: ['nova agents', 'sala de agentes', 'cripto nahual'], neural: ['neural brain'], miia: ['mi ia'], inkbot: ['inkbot'], moldes: ['moldes gaby s', 'moldes gabys', 'moldes']};
  const CON_CAMBIOS = ['Vortex-By-Nova-Nexus'];   // su versión oficial está en CHANGELOG.md, no en el caché
  const TABS = [['panel', 'Panel', 'dashboard'], ['pend', 'Pendientes', 'checklist'], ['mapa', 'Conexiones', 'hub']];

  let tab = 'panel', D = leer(KEY, {}), ocupado = false, error = '', last = '', filtro = '', masFeed = false;
  const uid = () => { try { return fb.uid || ''; } catch (e) { return ''; } };
  const nube = () => D.uid === uid() && uid() && D.nb ? D.nb : null;   // lo de otra cuenta nunca se enseña
  const guarda = () => poner(KEY, D);

  /* ── De dónde salen los datos ── */
  async function servidor(ruta, cuerpo) {
    const u = window.fbSDK?.auth?.currentUser; if (!u) throw new Error('Inicia sesión con Google primero');
    const token = await u.getIdToken(); let r;
    try { r = await fetch(API + ruta, {method: 'POST', headers: {'content-type': 'application/json', authorization: 'Bearer ' + token}, body: JSON.stringify(cuerpo || {})}); } catch (e) { throw new Error('Sin conexión con el servidor'); }
    const j = await r.json().catch(() => ({})); if (!r.ok || !j.ok) throw new Error(j.error || 'El servidor no respondió'); return j;
  }
  async function github() {
    const g = D.gh = D.gh || {repos: null, com: {}, ver: {}, t: 0};
    const pide = async (u, o) => { const r = await fetch(u, o); if (!r.ok) throw Object.assign(new Error('http'), {code: r.status}); return r; };
    const j = await (await pide(`https://api.github.com/users/${GH_USER}/repos?per_page=100&sort=pushed`)).json();
    if (Array.isArray(j) && j.length) g.repos = Object.fromEntries(j.filter(x => !x.archived).map(x => [x.name, {at: Date.parse(x.pushed_at), d: x.description || '', web: x.homepage || '', pag: !!x.has_pages}]));
    await Promise.all(getApps().filter(a => a.repo && g.repos?.[a.repo]).map(async a => {
      const R = g.repos[a.repo], c = g.com[a.repo], log = CON_CAMBIOS.includes(a.repo);
      if (!c || c.at !== R.at) try {   // solo se vuelve a leer lo que cambió
        // hasta cubrir los 14 días de la gráfica (una app con mucho movimiento necesita varias páginas)
        const k = []; for (let n = 1; n <= 5; n++) { const pg = await (await pide(`https://api.github.com/repos/${GH_USER}/${a.repo}/commits?per_page=100&page=${n}`)).json(); k.push(...pg); if (pg.length < 100 || Date.parse(pg.at(-1).commit?.author?.date) < Date.now() - 15 * DIA) break; }
        g.com[a.repo] = {at: R.at, l: k.map(x => ({m: String(x.commit?.message || '').split('\n')[0].slice(0, 160), t: Date.parse(x.commit?.author?.date || x.commit?.committer?.date), u: x.html_url})).filter((x, i) => x.t && !/^merge /i.test(x.m) && (i < 30 || Date.now() - x.t < 15 * DIA))};
      } catch (e) {}
      // Su icono de hoy: si lo cambias en esa app, aquí cambia solo
      if (!g.ico?.[a.repo] || g.ico[a.repo].at !== R.at) for (const m of g.ico?.[a.repo]?.m ? [g.ico[a.repo].m] : ['manifest.json', 'manifest.webmanifest', 'manifests/i01.webmanifest']) try {
        const u = `https://raw.githubusercontent.com/${GH_USER}/${a.repo}/main/${m}`, L = ((await (await pide(u)).json()).icons || []).map(i => ({s: i.src, n: parseInt(i.sizes) || 0, lleno: /maskable/.test(i.purpose || '')})).filter(i => i.s && i.n >= 180 && !/\.svg/i.test(i.s));
        const i = L.sort((x, y) => Math.abs(x.n - 192) - Math.abs(y.n - 192) || x.lleno - y.lleno)[0]; if (i) (g.ico = g.ico || {})[a.repo] = {at: R.at, m, u: new URL(i.s, u).href}; break;
      } catch (e) {}
      try { const t = await (await pide(`https://raw.githubusercontent.com/${GH_USER}/${a.repo}/main/${log ? 'CHANGELOG.md' : 'sw.js'}`)).text(), v = (log ? /^## v?(\d+(?:\.\d+)+)/m : /['"`][\w-]*?-v(\d+(?:\.\d+)*)['"`]/).exec(t); g.ver[a.repo] = v ? v[1] : ''; } catch (e) { if (e.code === 404) g.ver[a.repo] = ''; }
    }));
    g.t = Date.now();
  }
  async function enLinea() {
    D.web = D.web || {};
    await Promise.all(getApps().map(async a => {
      const u = appUrl(a); if (!u) return;
      try { const mio = new URL(u).origin === location.origin, r = await fetch(u, mio ? {method: 'HEAD', cache: 'no-store'} : {mode: 'no-cors', cache: 'no-store'}); D.web[a.id] = mio ? (r.ok ? 'si' : r.status === 404 ? 'no' : 'falla') : 'si'; }
      catch (e) { if (navigator.onLine) D.web[a.id] = 'falla'; }
    }));
  }
  async function actualizar(fuerza) {
    if (ocupado || !navigator.onLine) { if (fuerza && !navigator.onLine) toast('📴 Sin conexión: ves lo último guardado'); return; }
    const u = uid(), tNube = u && (fuerza || D.uid !== u || Date.now() - (D.nbT || 0) > CADA), tGh = fuerza ? Date.now() - (D.gh?.t || 0) > 6e4 : Date.now() - (D.gh?.t || 0) > CADA_GH;
    if (!tNube && !tGh) return;
    ocupado = true; error = ''; pinta();
    await Promise.all([
      tNube && servidor('novedades').then(r => { if (uid() !== u) return; D.uid = u; D.nb = r; D.nbT = Date.now(); }).catch(e => { error = e.message; }),
      tGh && github().catch(() => {}), tGh && enLinea()
    ]);
    ocupado = false; guarda(); pinta();
  }

  /* ── Todo junto, por app ── */
  const GEN = /generador/i, diasDe = L => L.reduce((o, x) => { if (Date.now() - x.at < 15 * DIA) { const d = clave(x.at); o[d] = (o[d] || 0) + 1; } return o; }, {});
  function apps() {
    const conGen = getApps().some(a => a.repo === 'moldes-generador');
    const P = [...(nube()?.proyectos || [])], usados = new Set(), g = D.gh || {}, visto = leer(VISTO, {});
    const lista = getApps().map(a => {
      const al = [norm(a.name), ...(ALIAS[a.id] || [])]; let mios = P.filter(p => al.includes(norm(p.n))); mios.forEach(p => usados.add(p.n));
      // Las IAs guardan el sitio y el generador como un solo proyecto («Moldes Gaby's»): se reparten por el título
      if (conGen && a.id === 'moldes') mios = mios.map(p => { const nov = p.nov.filter(x => !GEN.test(x.t)); return {...p, nov, pend: p.pend.filter(x => !GEN.test(x.t)), dias: diasDe(nov)}; });
      if (a.repo === 'moldes-generador') mios = P.filter(p => ALIAS.moldes.includes(norm(p.n))).map(p => { const nov = p.nov.filter(x => GEN.test(x.t)); return {...p, nov, pend: p.pend.filter(x => GEN.test(x.t)), dias: diasDe(nov), hechos: 0}; });
      const com = g.com?.[a.repo]?.l || [], nov = mios.flatMap(p => p.nov.map(x => ({...x, p: p.n}))).sort((x, y) => y.at - x.at);
      const pend = mios.flatMap(p => p.pend.map(x => ({...x, p: p.n}))).sort((x, y) => y.at - x.at), at = Math.max(0, nov[0]?.at || 0, com[0]?.t || 0, g.repos?.[a.repo]?.at || 0);
      const dias = {}; mios.forEach(p => Object.entries(p.dias).forEach(([d, n]) => { dias[d] = (dias[d] || 0) + n; })); com.forEach(c => { if (Date.now() - c.t < 15 * DIA) { const d = clave(c.t); dias[d] = (dias[d] || 0) + 1; } });
      const muerta = !!(g.repos && a.repo && !/^https?:/.test(a.repo) && !g.repos[a.repo] && D.web?.[a.id] === 'no');
      const v0 = visto[a.id] ?? Date.now() - 2 * DIA;
      return {a, nov, pend, com, at, dias, muerta, ver: g.ver?.[a.repo] || '', web: D.web?.[a.id] || '', nuevas: nov.filter(x => x.at > v0).length, hechos: mios.reduce((s, p) => s + p.hechos, 0)};
    });
    return {vivas: lista.filter(x => !x.muerta).sort((x, y) => y.at - x.at), muertas: lista.filter(x => x.muerta), otros: P.filter(p => !usados.has(p.n))};
  }
  const ultimos = n => Array.from({length: n}, (_, i) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - (n - 1 - i)); return d; });
  function pulso(dias, n) {
    const L = ultimos(n).map(d => ({d, v: dias[localDateStr(d)] || 0})), max = Math.max(4, ...L.map(x => x.v));
    return `<span class="na-pulso" role="img" aria-label="Actividad de los últimos ${n} días: ${plural(L.reduce((s, x) => s + x.v, 0), 'movimiento', 'movimientos')}">${L.map(x => `<i class="${x.v ? '' : 'cero'}" style="--h:${x.v ? Math.round(18 + 82 * Math.sqrt(x.v / max)) : 0}%" title="${esc(x.d.toLocaleDateString('es-MX', {weekday: 'short', day: 'numeric', month: 'short'}))}: ${plural(x.v, 'movimiento', 'movimientos')}"></i>`).join('')}</span>`;
  }

  /* ── Panel ── */
  const estado = x => x.web === 'si' ? `<span class="na-est ok"><i></i>En línea${x.ver ? ` · v${esc(x.ver)}` : ''}</span>` : x.web ? '<span class="na-est mal"><i></i>No responde</span>' : x.ver ? `<span class="na-est"><i></i>v${esc(x.ver)}</span>` : '';
  function tarjeta(x) {
    const {a} = x, t = x.nov[0]?.t || x.com[0]?.m;
    return `<article class="na-app" style="--ac:${esc(a.color || '#888')}" data-ap="${esc(a.id)}">
      <div class="na-cab">${appIconHTML(a)}${estado(x)}</div>
      <button type="button" class="na-cuerpo" data-ver="${esc(a.id)}"><span class="na-nom"><b>${esc(a.name)}</b>${x.nuevas ? `<em>${plural(x.nuevas, 'novedad', 'novedades')}</em>` : ''}</span>
        <small>${x.at ? `Se movió ${hace(x.at)}` : 'Sin actividad registrada'}</small><span class="na-ult">${t ? esc(t) : a.repo ? 'Todavía no hay avances guardados.' : 'Sin repositorio conectado.'}</span></button>
      <div class="na-pie">${pulso(x.dias, 14)}${x.pend.length ? `<button type="button" class="na-falta" data-falta="${esc(a.id)}">${ms('checklist')}${x.pend.length}<span class="na-sr"> pendientes de ${esc(a.name)}</span></button>` : ''}${appUrl(a) ? `<a class="na-abrir" href="${esc(appUrl(a))}" target="_blank" rel="noopener">Abrir</a>` : ''}</div>
    </article>`;
  }
  function feed(T) {
    const L = [...T.vivas.flatMap(x => x.nov.map(n => ({...n, a: x.a}))), ...T.otros.flatMap(p => p.nov.map(n => ({...n, p: p.n})))].sort((x, y) => y.at - x.at).slice(0, 14);
    const C = L.length ? L : T.vivas.flatMap(x => x.com.slice(0, 6).map(c => ({t: c.m, at: c.t, a: x.a, u: c.u}))).sort((x, y) => y.at - x.at).slice(0, 14);
    if (!C.length) return '<p class="np-muted">Aquí verás lo último que avanzaste en cada app.</p>';
    let dia = '';
    return C.map(n => {
      const k = clave(n.at), h = k === clave(Date.now()) ? 'Hoy' : k === clave(Date.now() - DIA) ? 'Ayer' : new Date(n.at).toLocaleDateString('es-MX', {weekday: 'long', day: 'numeric', month: 'short'}), cab = k !== dia ? `<h4>${esc(h.charAt(0).toUpperCase() + h.slice(1))}</h4>` : ''; dia = k;
      const en = `<span class="na-f-i">${n.a ? appIconHTML(n.a) : ms('folder_open')}</span><span><b>${esc(n.t)}</b><small>${esc(n.a?.name || n.p)} · ${new Date(n.at).toLocaleTimeString('es-MX', {hour: '2-digit', minute: '2-digit', hour12: false})}${IA[n.ia] ? ` · con ${IA[n.ia]}` : ''}</small></span>`;
      return cab + (n.u ? `<a class="na-f" href="${esc(n.u)}" target="_blank" rel="noopener">${en}</a>` : n.a ? `<button type="button" class="na-f" data-ver="${esc(n.a.id)}" data-nov="${esc(n.id)}">${en}</button>` : `<button type="button" class="na-f" data-otro="${esc(n.p)}">${en}</button>`);
    }).join('');
  }
  function aviso() {
    if (error) return `<p class="na-aviso">${ms('cloud_off')}<span>${esc(error)}. Ves lo último guardado.</span></p>`;
    if (!uid()) return `<p class="na-aviso">${ms('lock')}<span>Inicia sesión con Google para ver tus avances y pendientes. Mientras, ves los cambios públicos de GitHub.</span><button type="button" class="np-mini" data-entrar>Iniciar sesión</button></p>`;
    if (nube() && !nube().linked) return `<p class="na-aviso">${ms('link_off')}<span>No encontré tu Neural Brain con esta cuenta. Abre Neural Brain con el mismo correo de Google; se enlaza solo en unas 2 horas.</span></p>`;
    return '';
  }
  function panel(T) {
    const sem = new Set(ultimos(7).map(localDateStr)), dias = {}; T.vivas.forEach(x => Object.entries(x.dias).forEach(([d, n]) => { dias[d] = (dias[d] || 0) + n; }));
    const activas = T.vivas.filter(x => Object.keys(x.dias).some(d => sem.has(d))), hechos = T.vivas.reduce((s, x) => s + x.hechos, 0) + T.otros.reduce((s, p) => s + p.hechos, 0), pend = faltan(T).length;
    const tengo = new Set(getApps().map(a => a.repo)), nuevos = Object.entries(D.gh?.repos || {}).filter(([n, r]) => !tengo.has(n) && r.pag && !leer('nh.apps.omitir', []).includes(n)).slice(0, 4);
    return `${aviso()}<section class="np-card na-hero"><div><h2>${activas.length ? `Esta semana avanzaste en ${plural(activas.length, 'app', 'apps')}` : 'Semana tranquila en tus apps'}</h2>
        <p>${nube()?.linked ? `${plural(hechos, 'pendiente resuelto', 'pendientes resueltos')} en 7 días · ${plural(pend, 'sigue abierto', 'siguen abiertos')}` : `${plural(T.vivas.length, 'app', 'apps')} en tu lista`}</p>
        <div class="na-hero-i">${activas.slice(0, 8).map(x => `<button type="button" data-ver="${esc(x.a.id)}" title="${esc(x.a.name)}" aria-label="${esc(x.a.name)}">${appIconHTML(x.a)}</button>`).join('')}</div></div>
        <div class="na-hero-p">${pulso(dias, 14)}<small><span>Hace 2 semanas</span><span>Hoy</span></small></div></section>
      <div class="na-cols"><div class="na-izq">
        <div class="na-grid">${T.vivas.map(tarjeta).join('')}</div>
        ${nuevos.length ? `<section class="np-card na-extra"><h3>Encontré estas en tu GitHub</h3>${nuevos.map(([n, r]) => `<div>${ms('add_circle')}<span><b>${esc(bonito(n))}</b><small>Actualizada ${hace(r.at)}</small></span><button type="button" class="np-mini" data-sumar="${esc(n)}">Agregar</button><button type="button" class="np-x sm" data-omitir="${esc(n)}" aria-label="No agregar ${esc(n)}">${ms('close')}</button></div>`).join('')}</section>` : ''}
        ${T.muertas.length ? `<section class="np-card na-extra"><h3>Ya no existen</h3><p class="np-muted">No encontré su sitio ni su repositorio en GitHub.</p>${T.muertas.map(x => `<div>${appIconHTML(x.a)}<span><b>${esc(x.a.name)}</b><small>${esc(x.a.repo)}</small></span><button type="button" class="np-mini" data-quitar="${esc(x.a.id)}">Quitar</button></div>`).join('')}</section>` : ''}
      </div><aside class="np-card na-feed${masFeed ? ' todo' : ''}"><h3>Últimas novedades</h3><div>${feed(T)}</div><button type="button" class="np-mini" data-mas>${masFeed ? 'Ver menos' : 'Ver todas'}</button></aside></div>`;
  }
  const bonito = n => n.replace(/[-_]+/g, ' ').trim().replace(/^\w/, c => c.toUpperCase());

  /* ── Pendientes ── */
  const faltan = T => [...T.vivas, ...T.muertas].flatMap(x => x.pend.map(p => ({...p, a: x.a}))).concat(T.otros.flatMap(o => o.pend.map(p => ({...p, p: o.n}))));
  const renglon = p => `<label class="na-p"><input type="checkbox" data-hecho data-p="${esc(p.p)}" data-t="${esc(p.t)}"><span>${esc(p.t)}</span><small>${hace(p.at)}</small></label>`;
  function pendientes(T) {
    const L = faltan(T), G = new Map(); L.forEach(p => { const k = p.a?.id || 'o:' + p.p; if (!G.has(k)) G.set(k, {a: p.a, n: p.a?.name || p.p, l: []}); G.get(k).l.push(p); });
    if (!G.has(filtro)) filtro = '';
    if (!L.length) return aviso() + `<div class="np-empty">${ms('task_alt').replace('class="', 'class="np-empty-i ')}<b>${nube()?.linked ? 'No tienes pendientes en tus apps' : 'Todavía no puedo ver tus pendientes'}</b><span>Cuando una IA deje algo sin terminar, aparece aquí solo.</span></div>`;
    return `${aviso()}<div class="na-filtros" role="group" aria-label="Filtrar por app"><button type="button" data-f="" aria-pressed="${!filtro}">Todos <i>${L.length}</i></button>${[...G].map(([k, g]) => `<button type="button" data-f="${esc(k)}" aria-pressed="${filtro === k}">${esc(g.n)} <i>${g.l.length}</i></button>`).join('')}</div>
      <div class="na-pends">${[...G].filter(([k]) => !filtro || k === filtro).map(([, g]) => `<section class="np-card" style="--ac:${esc(g.a?.color || 'var(--np-tint)')}"><h3>${g.a ? appIconHTML(g.a) : ms('folder_open')}${esc(g.n)}</h3>${g.l.map(renglon).join('')}</section>`).join('')}</div>`;
  }
  async function hecho(inp) {
    const {p, t} = inp.dataset, fila = inp.closest('.na-p'); inp.disabled = true; fila.classList.add('ya');
    try {
      const r = await servidor('pendiente', {proyecto: p, t, ok: true}); const pr = nube()?.proyectos.find(x => x.n === p); if (pr) { pr.pend = pr.pend.filter(x => x.t !== t); pr.hechos++; } guarda();
      try { navigator.vibrate?.(12); } catch (e) {}
      const b = document.createElement('div'); b.className = 'na-deshacer'; b.setAttribute('role', 'status'); b.innerHTML = '<span>Marcado como hecho</span><button type="button">Deshacer</button>'; document.querySelector('.na-deshacer')?.remove(); document.body.append(b);
      const fin = setTimeout(() => b.remove(), 7000);
      b.querySelector('button').onclick = async () => { clearTimeout(fin); b.remove(); try { await servidor('pendiente', {proyecto: p, t, ok: false, at: r.at}); if (pr) { pr.pend.unshift({t, at: Date.now()}); pr.hechos = Math.max(0, pr.hechos - 1); } guarda(); pinta(); toast('Pendiente de vuelta en tu lista'); } catch (e) { toast('⚠️ ' + e.message); } };
      setTimeout(() => { fila.remove(); pinta(); }, 420);
    } catch (e) { inp.disabled = false; inp.checked = false; fila.classList.remove('ya'); toast('⚠️ ' + e.message); }
  }

  /* ── Detalle de una app ── */
  const historia = (n, abierta) => `<details class="na-h"${abierta ? ' open' : ''} data-h="${esc(n.id)}"><summary><i></i><span><b>${esc(n.t)}</b><small>${hace(n.at)}${IA[n.ia] ? ` · con ${IA[n.ia]}` : ''}</small></span>${ms('expand_more')}</summary><div><p>${esc(n.r)}</p>${n.d?.length ? `<h5>Lo que decidiste</h5><ul>${n.d.map(d => `<li>${esc(d)}</li>`).join('')}</ul>` : ''}</div></details>`;
  function detalle(id, novId, otro) {
    const T = apps(), x = otro ? (o => o && {a: {name: o.n, color: ''}, nov: o.nov, pend: o.pend.map(p => ({...p, p: o.n})), com: [], dias: o.dias, at: o.at})(T.otros.find(o => o.n === otro)) : [...T.vivas, ...T.muertas].find(y => y.a.id === id); if (!x) return;
    const {a} = x; if (id) { const v = leer(VISTO, {}); v[id] = Date.now(); poner(VISTO, v); }
    NovaPro.sheet({title: a.name, wide: true, cls: 'na-hoja', onMount: api => {
      api.body.innerHTML = `<div class="na-d" style="--ac:${esc(a.color || 'var(--np-tint)')}">${otro ? '' : `<div class="na-d-c">${appIconHTML(a)}<div>${estado(x)}<small>${x.at ? `Se movió ${hace(x.at)}` : 'Sin actividad registrada'}</small></div>${pulso(x.dias, 14)}</div>
        <div class="na-d-b">${appUrl(a) ? `<a class="btn btn-primary" href="${esc(appUrl(a))}" target="_blank" rel="noopener">Abrir app</a>` : ''}${appRepoUrl(a) ? `<a class="btn btn-ghost" href="${esc(appRepoUrl(a))}" target="_blank" rel="noopener">GitHub</a>` : ''}<button type="button" class="btn btn-ghost" data-ficha>Ficha técnica</button><button type="button" class="btn btn-ghost" data-editar>Editar</button></div>`}
        ${x.pend.length ? `<h3>Falta por hacer <i>${x.pend.length}</i></h3>${x.pend.map(renglon).join('')}` : ''}
        ${x.nov.length ? `<h3>Lo que has avanzado</h3>${x.nov.map((n, i) => historia(n, novId ? n.id === novId : i === 0)).join('')}` : ''}
        ${x.com.length ? `<details class="na-cod"${x.nov.length ? '' : ' open'}><summary>Cambios publicados en el código <i>${x.com.length}</i>${ms('expand_more')}</summary>${x.com.slice(0, 20).map(c => `<a href="${esc(c.u)}" target="_blank" rel="noopener"><span>${esc(c.m)}</span><small>${hace(c.t)}</small></a>`).join('')}</details>` : ''}
        ${!x.pend.length && !x.nov.length && !x.com.length ? '<p class="np-muted">Todavía no hay avances guardados de esta app. Cuando trabajes en ella con Claude, ChatGPT o Gemini conectados a Neural Brain, salen aquí.</p>' : ''}</div>`;
      api.body.querySelector('[data-ficha]')?.addEventListener('click', () => { api.close(); NovaPro.openLabDetail(id); });
      api.body.querySelector('[data-editar]')?.addEventListener('click', () => { api.close(); openAppSheet(id); });
      api.body.addEventListener('change', e => { if (e.target.matches('[data-hecho]')) hecho(e.target); });
      if (novId) setTimeout(() => api.body.querySelector(`[data-h="${CSS.escape(novId)}"]`)?.scrollIntoView({block: 'nearest'}), 320);
    }, onClose: () => pinta()});
  }

  /* ── Pintar ── */
  function pinta() {
    const v = document.querySelector('#content > .na-view'); if (!v) return;
    const T = apps(), n = faltan(T).length, cuando = Math.max(D.nbT || 0, D.gh?.t || 0);
    const cab = `<header class="np-vhead"><h1 class="np-vtitle">Apps</h1><div class="np-vh-r"><button type="button" class="np-mini na-act${ocupado ? ' va' : ''}" data-act${ocupado ? ' disabled' : ''}>${ms('sync')}${ocupado ? 'Actualizando' : cuando ? `Actualizado ${hace(cuando)}` : 'Actualizar'}</button><button type="button" class="btn btn-primary btn-sm" data-nueva>+ App</button></div></header>
      <div class="np-seg na-tabs" role="group" aria-label="Secciones de Apps">${TABS.map(([k, t, ic]) => `<button type="button" class="np-seg-b${tab === k ? ' on' : ''}" data-tab="${k}" aria-pressed="${tab === k}">${ms(ic)}${t}${k === 'pend' && n ? `<i>${n}</i>` : ''}</button>`).join('')}</div>`;
    const cuerpo = tab === 'mapa' ? T.vivas.map(x => x.at).join() : tab === 'pend' ? pendientes(T) : panel(T), html = cab + '¦' + cuerpo;
    if (html === last && v.childElementCount) return; last = html;
    const ct = v.parentElement, y = ct.scrollTop; v.querySelector('.na-top').innerHTML = cab;
    const c = v.querySelector('.na-main');
    if (tab === 'mapa') NovaConex.pinta(c, T); else c.innerHTML = cuerpo;
    ct.scrollTop = y;
  }
  function render() {
    const ct = document.getElementById('content'); if (!ct) return;
    if (!ct.querySelector(':scope > .na-view')) {
      ct.style.padding = '28px'; last = ''; ct.innerHTML = '<div class="np-view na-view"><div class="na-top"></div><div class="na-main"></div></div>'; const v = ct.firstElementChild;
      v.addEventListener('click', click); v.addEventListener('change', e => { if (e.target.matches('[data-hecho]')) hecho(e.target); });
    } else if (tab === 'mapa') last = '';
    pinta(); actualizar();
  }
  function click(e) {
    const q = s => e.target.closest(s); let b;
    if ((b = q('[data-tab]'))) { if (b.dataset.tab === 'mapa' && tab !== 'mapa') NovaConex.nueva(); tab = b.dataset.tab; pinta(); document.getElementById('content').scrollTop = 0; }
    else if (tab === 'mapa' && !q('[data-ver],[data-act],[data-nueva],[data-entrar]') && NovaConex.click(e)) return;
    else if ((b = q('[data-ver]'))) detalle(b.dataset.ver, b.dataset.nov);
    else if ((b = q('[data-otro]'))) detalle('', '', b.dataset.otro);
    else if ((b = q('[data-falta]'))) { filtro = b.dataset.falta; tab = 'pend'; pinta(); document.getElementById('content').scrollTop = 0; }
    else if ((b = q('[data-f]'))) { filtro = b.dataset.f; pinta(); }
    else if (q('[data-act]')) actualizar(true);
    else if (q('[data-mas]')) { masFeed = !masFeed; pinta(); }
    else if (q('[data-nueva]')) openAppSheet(null);
    else if (q('[data-entrar]')) fb.login();
    else if ((b = q('[data-omitir]'))) { poner('nh.apps.omitir', [...leer('nh.apps.omitir', []), b.dataset.omitir]); pinta(); }
    else if ((b = q('[data-sumar]'))) {
      const n = b.dataset.sumar, L = getApps(), web = D.gh.repos[n].web;
      setApps([...L, {id: 'app' + Date.now().toString(36), name: bonito(n), repo: n, url: /^https:\/\//.test(web) ? web : `https://${GH_USER}.github.io/${n}/`, icon: `https://${GH_USER}.github.io/${n}/icon-192.png`, color: APP_COLORS[L.length % APP_COLORS.length], status: 'dev', to: []}]);
      if (D.gh) D.gh.t = 0; toast('App agregada'); render();
    }
    else if ((b = q('[data-quitar]'))) {
      const id = b.dataset.quitar, a = getApps().find(x => x.id === id); if (!a || !confirm(`¿Quitar «${a.name}» de tus apps?`)) return;
      setApps(getApps().filter(x => x.id !== id).map(x => ({...x, to: (x.to || []).filter(l => l !== id)}))); toast('App quitada'); render();
    }
  }
  const viva = () => !document.hidden && document.querySelector('.na-view');
  setInterval(() => { if (viva()) { pinta(); actualizar(); } }, 6e4);               // se actualiza sola mientras la ves
  document.addEventListener('visibilitychange', () => { if (viva()) actualizar(); });
  window.addEventListener('nova-session', () => { if (viva()) { last = ''; pinta(); actualizar(); } });
  // Las que traen icono de Nova Hub (o las que agregaste desde GitHub) usan el icono vigente de su app; sin red, la copia guardada
  const icono = a => a.id === 'novahub' ? APP_ICONS.find(i => i.id === (state.settings.appIcon || 'nova'))?.src || '' : a.repo && navigator.onLine && /^app-icons\/|\.github\.io\//.test(a.icon || '') ? D.gh?.ico?.[a.repo]?.u || '' : '';
  window.NovaApps = {hace, render, abrir: detalle, icono};
})();
