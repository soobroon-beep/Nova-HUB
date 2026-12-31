/* ════════════════════════════════════════════════════════════════════
   NOVA HUB · Dashboard animado
   Una tarjeta por sección: detrás se mueve lo que de verdad hay en ella (tu calendario, tus proyectos, tus notas…)
   y abajo dice cuál es. Tocar la tarjeta abre la sección.
   · Solo lee state y gcal; lo único que escribe es palomear una tarea o un hábito, igual que el resto de la app.
   · Se elige en Ajustes → Diseño del Dashboard (state.settings.dashVivo; Clásico y Bento siguen en dashLayout).
   · Lo que no se ve en pantalla no se anima.
   ════════════════════════════════════════════════════════════════════ */
(() => {
  'use strict';
  const D = () => window.NovaPro.datos, DIA = 864e5;
  const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const ms = n => `<span class="material-symbols-outlined" aria-hidden="true">${n}</span>`;
  const plural = (n, a, b) => `${n} ${n === 1 ? a : b}`;
  const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const mas = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const DS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'], MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const color = (c, d = 'var(--dv)') => /^(#[0-9a-f]{3,8}|var\(--[\w-]+\)|(rgb|hsl)a?\([\d\s.,%/]+\))$/i.test(String(c || '').trim()) ? String(c).trim() : d;
  const plano = t => String(t || '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\[[ x]\]|[*_~#>`]/gi, '').replace(/\s+/g, ' ').trim();
  // Códigos de recuperación, llaves y contraseñas no se asoman en el Dashboard (puede estar en pantalla compartida)
  const claves = t => (String(t || '').match(/\b(?=[\w-]*\d)[a-z0-9]{4,10}-[a-z0-9]{4,10}\b/gi) || []).length > 2 || /\b(sk|ghp|gho|AIza|xox[bp])[-_\w]{12,}|(contraseñ|password|\bclave|\bpin|\btoken)[^\n]{0,12}[:=]/i.test(String(t || ''));
  const cuando = f => { const h = new Date(), n = Math.round((new Date(f + 'T12:00') - new Date(ymd(h) + 'T12:00')) / DIA), d = new Date(f + 'T12:00'); return n === 0 ? 'Hoy' : n === 1 ? 'Mañana' : n === -1 ? 'Ayer' : n > 1 && n < 7 ? DS[d.getDay()][0].toUpperCase() + DS[d.getDay()].slice(1) + ' ' + d.getDate() : `${d.getDate()} ${MES[d.getMonth()].slice(0, 3)}`; };
  const vacio = t => `<p class="dv-vacio">${t}</p>`;
  const enDash = () => (document.querySelector('#sidebar .nav-item.active')?.dataset.view || 'dashboard') === 'dashboard';
  const activo = () => (state.settings || {}).dashVivo !== false;

  /* ── Datos ── */
  function eventos() {
    const L = (state.events || []).map(e => ({f: e.date, h: e.start || '', t: e.title, c: color(e.color)}));
    try { (gcal.events || []).forEach(e => { const tat = gcal.isTattoo(e); L.push({f: e.date, h: e.start || '', t: e.title, c: tat ? '#DC143C' : 'var(--dv)', tat}); }); } catch (e) {}
    return L.filter(e => e.f).sort((a, b) => (a.f + (a.h || '00')).localeCompare(b.f + (b.h || '00')));
  }
  const proyectos = () => (state.projects || []).filter(p => (p.status || 'active') === 'active');
  const recordatorios = () => { const y = ymd(new Date()) + 'T' + new Date().toTimeString().slice(0, 5); return (state.reminders || []).filter(r => r.datetime && !r.hecho && String(r.datetime) >= y).sort((a, b) => String(a.datetime).localeCompare(String(b.datetime))).slice(0, 7); };
  const briefHoy = () => { const b = (state.briefingHistory || [])[0]; return b && b.date === D().todayY() ? b : null; };

  /* ── Piezas ── */
  const aviso = (icono, c, t, s, extra = '') => `<div class="dv-av${extra}" style="--c:${c}"><i>${icono}</i><span><b>${esc(t)}</b><small>${esc(s)}</small></span></div>`;
  // Lista que va soltando avisos: el de hasta abajo se va y vuelve a entrar por arriba
  const lista = items => `<div class="dv-lista" data-n="${items.length}">${items.map((x, i) => x.replace('style="', `data-p="${i}" style="--p:${i};`)).join('')}</div>`;
  const llena = (L, n) => { const o = []; while (L.length && o.length < n) o.push(...L); return o.length ? o : L; };
  const banda = (L, seg, cls = '') => `<div class="dv-banda ${cls}" style="--seg:${seg}s"><div>${L.join('')}</div><div aria-hidden="true">${L.join('')}</div></div>`;
  function rota(caja, sel, n, clave) { const i = ((+caja.dataset[clave] || 0) + 1) % n; caja.dataset[clave] = i; caja.querySelectorAll(sel).forEach((e, k) => e.classList.toggle('va', k === i)); return i; }
  function tickLista(el) {
    const L = el.querySelector('.dv-lista'), n = +L?.dataset.n || 0; if (n < 2) return;
    [...L.children].forEach(x => {
      const p = (+x.dataset.p + 1) % n; x.dataset.p = p;
      if (!p) { x.classList.add('nace'); x.style.setProperty('--p', 0); void x.offsetWidth; x.classList.remove('nace'); } else x.style.setProperty('--p', p);
    });
  }

  /* ── Tarjetas ── */
  const T = {
    hoy: {n: 'Hoy', i: 'target', go: 'projects', cta: 'Ver proyectos',
      dice: () => { const a = D().agendaToday().length, t = D().pendingTasks().length; return a || t ? [a && plural(a, 'cosa en la agenda', 'cosas en la agenda'), t && plural(t, 'tarea pendiente', 'tareas pendientes')].filter(Boolean).join(' y ') : 'Día libre. Todo está al corriente.'; },
      fondo: () => {
        const A = D().agendaToday().slice(0, 3).map(x => aviso(ms(x.icon), x.tattoo ? '#DC143C' : 'var(--sr-a)', x.title, x.time ? `Hoy, ${x.time}` : 'Todo el día'));
        const K = D().pendingTasks().slice(0, 6 - A.length).map(x => `<label class="dv-av tarea${x.late ? ' tarde' : ''}" style="--c:${color(x.p.color)}"><input type="checkbox" data-tk="${esc(x.p.id)}|${x.i}"><i>${ms('check')}</i><span><b>${esc(x.t.title)}</b><small>${esc(x.p.name)}${x.t.due ? ' · ' + (x.late ? 'venció ' : '') + cuando(String(x.t.due).slice(0, 10)).toLowerCase() : ''}</small></span></label>`);
        const L = [...A, ...K]; return L.length ? `<div class="dv-hoy">${L.map((h, i) => h.replace('style="', `style="--n:${i};`)).join('')}</div>` : vacio('No hay nada pendiente para hoy');
      }},
    calendario: {n: 'Calendario', i: 'calendar_month', go: 'calendar', cta: 'Abrir calendario',
      prox() { const h = new Date(), a = ymd(h), hm = h.toTimeString().slice(0, 5), fin = ymd(mas(D().mondayOf(h), 34)); return eventos().filter(e => e.f <= fin && (e.f > a || (e.f === a && (!e.h || e.h >= hm)))); },
      dice() { const n = this.prox().length; return n ? plural(n, 'evento en puerta', 'eventos en puerta') : 'Sin eventos en las próximas semanas'; },
      fondo() {
        const h = new Date(), a = ymd(h), l = D().mondayOf(h), E = {}; eventos().forEach(e => (E[e.f] = E[e.f] || []).push(e));
        const P = this.prox().slice(0, 8), pos = f => Math.round((new Date(f + 'T12:00') - new Date(ymd(l) + 'T12:00')) / DIA);
        let c = ''; for (let i = 0; i < 35; i++) { const d = mas(l, i), k = ymd(d); c += `<span class="${k === a ? 'hoy' : k < a ? 'fue' : ''}" style="--n:${i}">${d.getDate()}<em>${(E[k] || []).slice(0, 3).map(e => `<u style="background:${e.c}"></u>`).join('')}</em></span>`; }
        return `<div class="dv-prox">${P.length ? P.map((e, i) => `<div class="${i ? '' : 'va'}" data-x="${pos(e.f) % 7}" data-y="${Math.floor(pos(e.f) / 7)}" style="--c:${e.c}"><u></u><small>${cuando(e.f)}${e.h ? ' ' + esc(e.h) : ''}</small><b>${esc(e.t)}</b></div>`).join('') : `<div class="va"><b>${MES[h.getMonth()][0].toUpperCase() + MES[h.getMonth()].slice(1)} ${h.getFullYear()}</b></div>`}</div>
          <div class="dv-cal"><div class="dv-dias">${['L', 'M', 'M', 'J', 'V', 'S', 'D'].map(x => `<span>${x}</span>`).join('')}</div><div class="dv-mes">${P.length ? `<i class="dv-cursor" style="--x:${pos(P[0].f) % 7};--y:${Math.floor(pos(P[0].f) / 7)};--c:${P[0].c}"></i>` : ''}${c}</div></div>`;
      },
      tick(el) { const L = el.querySelectorAll('.dv-prox>div'), c = el.querySelector('.dv-cursor'); if (!c || L.length < 2) return; const x = L[rota(el, '.dv-prox>div', L.length, 'i')]; c.style.setProperty('--x', x.dataset.x); c.style.setProperty('--y', x.dataset.y); c.style.setProperty('--c', x.style.getPropertyValue('--c')); }},
    notas: {n: 'Notas', i: 'description', go: 'notes', cta: 'Abrir notas',
      dice: () => { const n = (state.notes || []).length; return n ? plural(n, 'guardada', 'guardadas') : 'Escribe tu primera idea'; },
      fondo: () => {
        const N = (state.notes || []).slice().sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0)).slice(0, 12);
        if (!N.length) return vacio('Aquí van a pasar tus notas');
        const H = N.map(n => `<article class="dv-nota" data-note="${esc(n.id)}" style="${esc(cardToneStyle(n.color))}"><b>${esc(plano(n.title) || 'Sin título')}</b><p>${esc(claves(n.body) ? 'Contiene claves, ábrela para verlas' : plano(n.body).slice(0, 90))}</p></article>`);
        if (H.length < 4) return `<div class="dv-notas fijas">${H.join('')}</div>`;   // con tan pocas, repetirlas se ve raro
        const A = H.filter((_, i) => i % 2 === 0), B = H.filter((_, i) => i % 2);
        return `<div class="dv-notas">${banda(llena(A, 4), Math.max(24, llena(A, 4).length * 7), 'y')}${banda(llena(B, 4), Math.max(28, llena(B, 4).length * 8), 'y al')}</div>`;
      }},
    proyectos: {n: 'Proyectos', i: 'rocket_launch', go: 'projects', cta: 'Abrir proyectos',
      dice: () => { const P = proyectos(), n = P.reduce((s, p) => s + (p.tasks || []).filter(t => !t.done).length, 0); return P.length ? `${plural(P.length, 'activo', 'activos')}, ${n ? plural(n, 'tarea por hacer', 'tareas por hacer') : 'sin tareas pendientes'}` : 'Empieza uno nuevo'; },
      fondo: () => {
        const P = proyectos().slice(0, 16); if (!P.length) return vacio('Aquí van a pasar tus proyectos');
        const H = P.map(p => { const t = p.tasks || [], h = t.filter(x => x.done).length, pct = D().progressOf(p); return `<article class="dv-proy" data-openp="${esc(p.id)}" style="--c:${color(p.color)}"><header><i>${itemIconHTML(p.icon, 'rocket_launch', true)}</i><b>${esc(p.name)}</b></header><div><span style="--v:${pct / 100}"></span></div><small>${t.length ? `${h} de ${t.length} tareas` : 'Sin tareas'}<b>${pct}%</b></small></article>`; });
        if (H.length < 4) return `<div class="dv-proys fijas">${H.join('')}</div>`;
        const A = H.filter((_, i) => i % 2 === 0), B = H.filter((_, i) => i % 2);
        return `<div class="dv-proys">${banda(llena(A, 5), llena(A, 5).length * 8)}${banda(llena(B, 5), llena(B, 5).length * 9, 'al')}</div>`;
      }},
    recordatorios: {n: 'Recordatorios', i: 'notifications', go: 'reminders', cta: 'Ver recordatorios',
      dice: () => { const n = recordatorios().length; return n ? plural(n, 'por venir', 'por venir') : 'Nada por recordar'; },
      fondo: () => { const R = recordatorios(); return R.length ? lista(R.map(r => aviso(ms('notifications'), color(r.color), r.title, `${cuando(String(r.datetime).slice(0, 10))}, ${String(r.datetime).slice(11, 16)}`))) : vacio('Tus próximos avisos aparecen aquí'); },
      tick: tickLista},
    habitos: {n: 'Hábitos', i: 'local_fire_department', go: 'habits', cta: 'Abrir hábitos',
      dice: () => { const H = state.habits || [], k = D().habitKey(new Date()); if (!H.length) return 'Crea tu primer hábito'; const S = new Set(H.flatMap(h => h.logs || [])), r = D().streaks(x => S.has(x), S).cur; return `${H.filter(h => (h.logs || []).includes(k)).length} de ${H.length} hoy${r ? `, ${plural(r, 'día', 'días')} de racha` : ''}`; },
      fondo: () => {
        const H = state.habits || [], n = H.length || 1, C = {}, h = new Date(), hk = D().habitKey(h), SEM = innerWidth >= 1800 ? 56 : 40; H.forEach(x => (x.logs || []).forEach(k => { C[k] = (C[k] || 0) + 1; }));
        const hoyH = new Date(hk + 'T12:00'), ini = mas(D().mondayOf(hoyH), -(SEM - 1) * 7); let c = '';
        for (let w = 0; w < SEM; w++) { let s = ''; for (let r = 0; r < 7; r++) { const d = mas(ini, w * 7 + r), v = (C[ymd(d)] || 0) / n; s += `<i class="${ymd(d) > hk ? 'f' : 'l' + (!v ? 0 : v >= 1 ? 4 : v >= .66 ? 3 : v >= .33 ? 2 : 1)}"></i>`; } c += `<div style="--n:${w}">${s}</div>`; }
        return `<div class="dv-calor">${c}</div>${H.length ? `<div class="dv-habs">${H.slice(0, 6).map(x => { const on = (x.logs || []).includes(hk); return `<button type="button" data-hab="${esc(x.id)}" class="${on ? 'on' : ''}" aria-pressed="${on}">${ms(on ? 'check_circle' : 'radio_button_unchecked')}${esc(x.name)}</button>`; }).join('')}</div>` : ''}`;
      }},
    briefing: {n: 'Briefing diario', i: 'newspaper', go: 'briefing', cta: 'Leer briefing',
      dice: () => { if (briefHoy()) return 'El de hoy ya está listo'; const h = new Date(); return state.settings.briefingAuto === false ? 'El automático está apagado' : h.getHours() * 60 + h.getMinutes() < 510 ? 'Llega hoy a las 8:30' : 'El de hoy todavía no llega'; },
      fondo: () => {
        const b = briefHoy(), w = b?.weather || {}, h = new Date().getHours(), noche = h < 6 || h >= 19, ic = w.ok ? D().wxIcon(w.desc) : 'sunny', nubes = ic !== 'sunny', agua = ic === 'rainy' || ic === 'thunderstorm';
        const cielo = `<div class="dv-cielo${noche ? ' noche' : ''}${nubes ? ' nubes' : ''}" aria-hidden="true"><i class="astro"></i>${noche ? Array.from({length: 14}, (_, i) => `<u style="--x:${[24, 88, 41, 63, 95, 33, 72, 52, 80, 14, 46, 68, 91, 29][i]}%;--y:${[12, 9, 31, 17, 38, 52, 45, 8, 27, 60, 58, 60, 62, 36][i]}%;--n:${i}"></u>`).join('') : ''}${nubes ? '<b></b><b></b><b></b>' : ''}${agua ? Array.from({length: 26}, (_, i) => `<s style="--x:${(i * 29 + 5) % 108}%;--n:${(i * 11) % 26}"></s>`).join('') : ''}</div>`;
        const s = b ? dedupeBriefSections(b.sections || {}) : {}, uno = L => (L || [])[0]?.titulo;
        const L = [['event', 'Evento', uno(s.orizaba), '#ff8a3d'], ['public', 'Mundo', uno(s.noticias), '#4aa3ff'], ['smart_toy', 'IA', uno(s.ia?.puntos) || s.ia?.resumen, '#a98bff'], ['location_on', 'Orizaba y Veracruz', uno(s.local), '#00A86B'], ['brush', 'Idea de tatuaje', s.tatuaje?.titulo, '#DC143C'], ['lightbulb', 'Tecnología', uno(s.tech), '#f5b700']].filter(x => x[2]);
        return `${cielo}<div class="dv-bf">${w.ok ? `<div class="dv-temp"><b>${esc(w.tempC)}°</b><small>${esc(w.desc || '')}<br>${esc(w.maxC)}° / ${esc(w.minC)}°</small></div>` : ''}${L.length ? lista(L.map(x => aviso(ms(x[0]), x[3], x[2], x[1]))) : ''}</div>`;
      },
      tick: tickLista},
    metas: {n: 'Metas', i: 'flag', go: 'goals', cta: 'Abrir metas',
      de() { const y = new Date().getFullYear(), a = D().goalsOfYear(y); return a.length ? [y, a] : [D().defaultYear(), D().goalsOfYear(D().defaultYear())]; },
      dice() { const [y, G] = this.de(); return G.length ? `${G.length} para ${y}` : `Escribe tus metas de ${y}`; },
      fondo() {
        const G = this.de()[1].slice(0, 4), R = [62, 49, 36, 23], pal = ['var(--sr-a)', 'var(--sr-b)', 'var(--sr-c)', 'var(--sr-d)'];
        const an = (r, v, c, i) => `<circle r="${r}" class="riel"/><circle r="${r}" class="aro${i ? '' : ' va'}" pathLength="100" style="--c:${c};--v:${v};--n:${i}"/>`;
        return `<div class="dv-metas"><svg viewBox="-72 -72 144 144" aria-hidden="true">${G.length ? G.map((g, i) => an(R[i], D().goalProgress(g), color(g.color, pal[i]), i)).join('') : R.slice(0, 3).map(r => `<circle r="${r}" class="riel"/>`).join('')}<g class="orbita"><circle cx="0" cy="-69" r="2.4"/></g></svg>
          ${G.length ? `<div class="dv-meta-t">${G.map((g, i) => `<div class="${i ? '' : 'va'}"><b>${D().goalProgress(g)}%</b><span>${esc(g.title)}</span></div>`).join('')}</div>` : ''}</div>`;
      },
      tick(el) { const n = el.querySelectorAll('.dv-meta-t>div').length; if (n < 2) return; const i = rota(el, '.dv-meta-t>div', n, 'i'); el.querySelectorAll('.aro').forEach((a, k) => a.classList.toggle('va', k === i)); }},
    diario: {n: 'Diario', i: 'menu_book', go: 'diary', cta: 'Abrir diario',
      dice: () => { const U = (state.diary || []).reduce((m, e) => Math.max(m, +e.id || 0), 0); return U ? `Última: ${cuando(ymd(new Date(U))).toLowerCase()}` : 'Escribe cómo te fue hoy'; },
      // Solo tus ánimos de la semana: a propósito no enseña nada de lo que escribes
      fondo: () => {
        const N = window.NovaDiario; if (!N) return ''; const M = N.porDia(), h = new Date(), L = Array.from({length: 7}, (_, i) => { const d = mas(h, i - 6); return [d, M.get(ymd(d))]; }), u = [...M.values()][0], m = u ? u.e.mood : '😌', Y = L.map(([, x]) => x ? 30 - N.de(x.e.mood).v * 7 : null);
        return `<div class="dv-diario" style="--m:${N.de(m).c}"><i></i><i></i><div class="dv-orbe">${N.cara(m)}</div><div class="dv-animos">${L.map(([d, x], i) => `<div style="--y:${Y[i] == null ? 30 : Y[i]}px;--n:${i}"><span>${x ? N.cara(x.e.mood) : ''}</span><small>${'DLMMJVS'[d.getDay()]}</small></div>`).join('')}</div></div>`;
      }},
    apps: {n: 'Apps', i: 'hub', go: 'apps', cta: 'Abrir apps',
      dice: () => { const L = getApps(), n = appEdges(L).length; return `${plural(L.length, 'app', 'apps')}${n ? `, ${plural(n, 'conexión', 'conexiones')} entre ellas` : ''}`; },
      fondo: () => {
        const L = getApps(), E = appEdges(L), g = id => E.filter(e => e.includes(id)).length, C = [...L].filter(a => g(a.id)).sort((a, b) => g(b.id) - g(a.id) || (b.id === 'neural') - (a.id === 'neural'))[0];
        if (!C) return vacio('Conecta tus apps para ver cómo se hablan');
        const O = L.filter(a => a.id !== C.id && E.some(e => e.includes(a.id) && e.includes(C.id))).slice(0, 6), m = Math.ceil(O.length / 2), W = 520, H = 190, P = {};
        [O.slice(0, m), O.slice(m)].forEach((l, k) => l.forEach((a, i) => { P[a.id] = [k ? W - 44 : 44, l.length === 1 ? H / 2 : 28 + i * (H - 56) / (l.length - 1), k]; }));
        const cx = W / 2, cy = H / 2;
        const T = O.map((a, i) => { const [x, y, k] = P[a.id], d = `M${x} ${y}C${(x + cx) / 2} ${y} ${(x + cx) / 2} ${cy} ${cx} ${cy}`, va = E.some(e => e[0] === a.id && e[1] === C.id), vi = E.some(e => e[1] === a.id && e[0] === C.id), c = color(a.color, '#888'); return `<path d="${d}" class="via"/>${va ? `<path d="${d}" class="luz" pathLength="100" style="--c:${c};--n:${i}"/>` : ''}${vi ? `<path d="${d}" class="luz al" pathLength="100" style="--c:${color(C.color, '#888')};--n:${i + .5}"/>` : ''}`; }).join('');
        const nodo = (a, x, y, cls = '') => `<div class="dv-nodo ${cls}" style="left:${(x / W * 100).toFixed(2)}%;top:${(y / H * 100).toFixed(2)}%" title="${esc(a.name)}">${appIconHTML(a)}</div>`;
        return `<div class="dv-red"><svg viewBox="0 0 ${W} ${H}" aria-hidden="true">${T}</svg>${nodo(C, cx, cy, 'centro')}${O.map(a => nodo(a, P[a.id][0], P[a.id][1])).join('')}</div>`;
      }}
  };
  const ORDEN = ['hoy', 'calendario', 'notas', 'proyectos', 'recordatorios', 'habitos', 'briefing', 'metas', 'diario', 'apps'];

  /* ── Dibujo: solo se cambia la tarjeta que trae algo nuevo, las demás siguen moviéndose ── */
  let hecho = {}, ojo = null, reloj = 0;
  const seguro = (id, f, d) => { try { return T[id][f](); } catch (e) { console.error('[NOVA HUB] dashboard ' + id, e); return d; } };
  const piel = id => { const t = T[id]; return [seguro(id, 'fondo', ''), `<div class="dv-tx">${ms(t.i)}<h3>${t.n}</h3><p>${esc(seguro(id, 'dice', ''))}</p></div>`]; };
  function render() {
    const c = document.getElementById('content'); if (!c) return;
    c.style.padding = ''; document.body.classList.add('np-bento-on');
    let r = c.querySelector(':scope>.dv');
    if (!r) {
      hecho = {}; c.innerHTML = `<div class="np-view dv${window._softRender ? '' : ' entra'}">${ORDEN.map((id, i) => `<section class="dv-t t-${id}" data-id="${id}" data-go="${T[id].go}" style="--i:${i}" aria-label="${T[id].n}"><div class="dv-f"></div><div class="dv-l"></div><button type="button" class="dv-cta">${T[id].cta}${ms('arrow_forward')}</button></section>`).join('')}</div>`;
      r = c.firstElementChild; r.addEventListener('click', toca); r.addEventListener('change', palomea);
      ojo?.disconnect(); ojo = new IntersectionObserver(L => L.forEach(e => e.target.classList.toggle('viva', e.isIntersecting)), {rootMargin: '60px'}); r.querySelectorAll('.dv-t').forEach(t => ojo.observe(t));
      clearInterval(reloj); reloj = setInterval(late, 2600);
    }
    r.querySelectorAll('.dv-t').forEach(t => { const id = t.dataset.id, [f, l] = piel(id), H = hecho[id] || []; if (H[0] !== f) { t.querySelector('.dv-f').innerHTML = f; delete t.dataset.i; } if (H[1] !== l) t.querySelector('.dv-l').innerHTML = l; hecho[id] = [f, l]; });
  }
  const refresca = () => { if (activo() && enDash() && document.querySelector('#content>.dv')) render(); };
  const quieto = matchMedia('(prefers-reduced-motion:reduce)');
  function late() {
    const r = document.querySelector('#content>.dv'); if (!r) { clearInterval(reloj); ojo?.disconnect(); return; }
    if (document.hidden || quieto.matches) return;
    r.querySelectorAll('.dv-t.viva').forEach(t => { if (T[t.dataset.id].tick && !(matchMedia('(hover:hover)').matches && t.matches(':hover'))) T[t.dataset.id].tick(t); });
  }
  const zumba = k => { try { haptic(k); } catch (e) {} };
  function toca(e) {
    const q = s => e.target.closest(s), h = q('[data-hab]');
    if (h) {
      const x = (state.habits || []).find(y => String(y.id) === h.dataset.hab); if (!x) return; const k = D().habitKey(new Date()); x.logs = x.logs || [];
      if (x.logs.includes(k)) x.logs = x.logs.filter(y => y !== k); else { x.logs.push(k); try { addXP(10); } catch (_) {} zumba('success'); }
      save(); render(); try { updateStats(); } catch (_) {} return;
    }
    if (q('label,input')) return;
    const p = q('[data-openp]'), n = q('[data-note]');
    if (p) return openProjectDetail(p.dataset.openp); if (n) return openNoteDetail(n.dataset.note);
    const t = q('.dv-t'); if (t) D().go(t.dataset.go);
  }
  function palomea(e) {
    const b = e.target.closest('[data-tk]'); if (!b) return; const [pid, i] = b.dataset.tk.split('|'), p = (state.projects || []).find(x => String(x.id) === pid), t = p?.tasks?.[+i]; if (!t) return;
    t.done = b.checked; p.updatedAt = new Date().toISOString(); try { addXP(10); celebrateIfProjectDone(p); } catch (_) {}
    save(); zumba('success'); b.closest('.dv-av').classList.add('hecha'); setTimeout(refresca, 520); try { updateStats(); } catch (_) {}
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresca(); });

  window.NovaVivo = {activo, render, refresca};
  // index.html dibuja el Dashboard antes de que cargue este archivo
  setTimeout(() => { if (activo() && enDash()) render(); }, 0);
})();
