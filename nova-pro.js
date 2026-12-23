/* ════════════════════════════════════════════════════════════════════
   NOVA HUB · Pro
   1) Historial de versiones (notas, proyectos y metas) + papelera de 30 días
   2) Todo enlazado: notas dentro de proyectos, [[enlaces]], metas ↔ proyectos
   3) Proyectos en Tarjetas · Tablero · Lista · Calendario · Línea de tiempo
   4) Mapa de calor anual de hábitos
   5) Laboratorio de apps (centro de control de tus desarrollos)
   6) Metas del año (con IA que las divide en proyectos y tareas) y Revisión semanal
   7) Negro puro (OLED), color de acento en toda la app y Dashboard tipo Bento
   Usa el mismo state/save() de la app: todo se guarda en tu cuenta y se sincroniza.
   ════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => (typeof _esc === 'function' ? _esc(s) : String(s ?? '').replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c])));
  const ms = (name, cls = '') => `<span class="material-symbols-outlined ${cls}" aria-hidden="true">${name}</span>`;
  const iso = () => new Date().toISOString();
  let _lastId = 0;
  const nid = () => { let t = Date.now(); if (t <= _lastId) t = _lastId + 1; _lastId = t; return t; };
  const buzz = k => { try { haptic && haptic(k); } catch (e) {} };
  const say = m => { try { toast(m); } catch (e) {} };
  const curView = () => document.querySelector('#sidebar .nav-item.active')?.dataset.view || 'dashboard';
  const go = v => document.querySelector(`#sidebar .nav-item[data-view="${v}"]`)?.click();
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pad = n => String(n).padStart(2, '0');
  // Fecha local YYYY-MM-DD (para fechas que eliges tú: inicio, fin, metas…)
  const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parseYmd = s => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || '')); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; };
  // Los hábitos se marcan con la clave que usa el resto de la app (toISOString), así el mapa coincide con tus palomitas.
  const habitKey = d => d.toISOString().slice(0, 10);
  const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const MONTHS_L = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const fmtShort = s => { const d = parseYmd(s); return d ? `${d.getDate()} ${MONTHS[d.getMonth()]}` : ''; };
  const fmtLong = s => { const d = parseYmd(s); return d ? `${d.getDate()} de ${MONTHS_L[d.getMonth()]} ${d.getFullYear()}` : ''; };
  const ago = t => {
    const ms_ = Date.now() - new Date(t).getTime(); if (!isFinite(ms_)) return '';
    const m = Math.round(ms_ / 60000); if (m < 1) return 'hace un momento'; if (m < 60) return `hace ${m} min`;
    const h = Math.round(m / 60); if (h < 24) return `hace ${h} h`;
    const d = Math.round(h / 24); if (d < 30) return `hace ${d} día${d === 1 ? '' : 's'}`;
    return new Date(t).toLocaleDateString('es-MX', {day: 'numeric', month: 'short', year: 'numeric'});
  };
  const sameId = (a, b) => a != null && b != null && String(a) === String(b);
  const clone = x => JSON.parse(JSON.stringify(x));
  const ensure = () => ['goals', 'lab', 'reviews', 'history'].forEach(k => { if (!Array.isArray(state[k])) state[k] = []; });
  ensure();
  const S = () => state.settings || (state.settings = {});
  const local = {
    get: (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} }
  };

  /* ═══════════════════════ HOJA (ventana inferior / centrada) ═══════════════════════ */
  // Ventana reutilizable: en el celular sube desde abajo, en la PC aparece centrada.
  function sheet({title = '', icon = '', wide = false, html = '', onMount, onClose, cls = ''} = {}) {
    const wrap = document.createElement('div');
    wrap.className = 'np-sheet-wrap' + (cls ? ' ' + cls : '');
    wrap.innerHTML = `<div class="np-sheet${wide ? ' wide' : ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <div class="np-sh-head">${icon ? `<span class="np-sh-ico">${ms(icon)}</span>` : ''}<b class="np-sh-title">${esc(title)}</b><button type="button" class="np-x" data-close aria-label="Cerrar">${ms('close')}</button></div>
      <div class="np-sh-body">${html}</div></div>`;
    document.body.appendChild(wrap);
    let closed = false;
    const close = () => { if (closed) return; closed = true; wrap.classList.remove('open'); document.removeEventListener('keydown', onKey); setTimeout(() => wrap.remove(), 260); try { onClose && onClose(); } catch (e) { console.error(e); } };
    const onKey = e => { if (e.key === 'Escape' && wrap.isConnected && wrap === $$('.np-sheet-wrap').pop()) close(); };
    document.addEventListener('keydown', onKey);
    wrap.addEventListener('click', e => { if (e.target === wrap || e.target.closest('[data-close]')) close(); });
    requestAnimationFrame(() => wrap.classList.add('open'));
    const api = {el: wrap, body: wrap.querySelector('.np-sh-body'), close, setTitle: t => { wrap.querySelector('.np-sh-title').textContent = t; }};
    onMount && onMount(api);
    return api;
  }
  const confirmAsk = (msg) => { try { return confirm(msg); } catch (e) { return false; } };

  /* ═══════════════════════ 1. HISTORIAL DE VERSIONES ═══════════════════════ */
  // Antes de guardar, se compara cada nota/proyecto/meta con la última versión vista. Si cambió, la versión
  // ANTERIOR se guarda en state.history (máx. 8 por elemento, 30 días, ~180 KB en total para no llenar la nube).
  const HIST = {
    notes: {type: 'note', label: 'Nota', icon: 'description', name: x => x.title || 'Sin título'},
    projects: {type: 'project', label: 'Proyecto', icon: 'rocket_launch', name: x => x.name || 'Proyecto'},
    goals: {type: 'goal', label: 'Meta', icon: 'flag', name: x => x.title || 'Meta'}
  };
  const HIST_GAP = 10 * 60 * 1000;          // mientras editas seguido, se guarda una versión cada 10 min (la de antes de empezar)
  const HIST_PER_ITEM = 8, HIST_MAX_AGE = 30 * 864e5, HIST_MAX_BYTES = 180 * 1024, HIST_ITEM_MAX = 40 * 1024;
  const seen = new Map();                   // 'notes:12' → {h, json}
  const doneSeen = new Set();               // tareas que ya estaban hechas ('pid|título')
  const hashOf = x => (typeof _ih === 'function' ? _ih(x) : JSON.stringify(x));
  // Lo que no es contenido (orden, fijado, pila) no crea versiones.
  const contentOf = (k, x) => { const c = {...x}; ['updatedAt', 'pinned', 'pinnedAt', 'order', 'stackId', 'stackName', 'stackOrder', '_v'].forEach(f => delete c[f]); return c; };
  function refreshSeen() {
    Object.keys(HIST).forEach(k => (state[k] || []).forEach(x => { if (x && x.id != null) seen.set(k + ':' + x.id, {h: hashOf(contentOf(k, x)), json: JSON.stringify(x)}); }));
    doneSeen.clear();
    (state.projects || []).forEach(p => (p.tasks || []).forEach(t => { if (t && t.done) doneSeen.add(p.id + '|' + t.title); }));
  }
  function pushVersion(k, prev, reason) {
    if (!prev || prev.id == null) return;
    const json = JSON.stringify(prev);
    if (json.length > HIST_ITEM_MAX) return;   // (p. ej. notas con imágenes muy pesadas) no caben en la nube
    const list = state.history;
    const mine = list.filter(v => v.kind === k && sameId(v.refId, prev.id));
    if (mine.length && hashOf(contentOf(k, mine[0].data)) === hashOf(contentOf(k, prev))) return;   // igual a la última guardada
    list.unshift({id: 'v' + nid().toString(36) + Math.random().toString(36).slice(2, 6), kind: k, refId: prev.id, title: HIST[k].name(prev), at: iso(), reason: reason || 'edit', data: clone(prev)});
  }
  function trimHistory() {
    const list = state.history, now = Date.now(), per = {};
    let out = list.filter(v => v && v.data && (now - new Date(v.at).getTime()) < HIST_MAX_AGE);
    out = out.filter(v => { const key = v.kind + ':' + v.refId; per[key] = (per[key] || 0) + 1; return per[key] <= HIST_PER_ITEM; });
    let bytes = JSON.stringify(out).length;
    while (bytes > HIST_MAX_BYTES && out.length) { const v = out.pop(); bytes -= JSON.stringify(v).length + 1; }
    if (out.length !== list.length) state.history = out;
  }
  let _histReady = false;
  function beforeSave() {
    ensure();
    if (!_histReady) { refreshSeen(); _histReady = true; return; }
    const now = Date.now();
    Object.keys(HIST).forEach(k => (state[k] || []).forEach(x => {
      if (!x || x.id == null) return;
      const key = k + ':' + x.id, prev = seen.get(key), h = hashOf(contentOf(k, x));
      if (prev && prev.h !== h) {
        const last = state.history.find(v => v.kind === k && sameId(v.refId, x.id));
        if (!last || now - new Date(last.at).getTime() > HIST_GAP) pushVersion(k, JSON.parse(prev.json));
      }
      seen.set(key, {h, json: JSON.stringify(x)});
    }));
    // Cuándo se completó cada tarea (para la revisión semanal y el calendario)
    const nowDone = new Set();
    (state.projects || []).forEach(p => (p.tasks || []).forEach(t => {
      if (!t) return;
      const key = p.id + '|' + t.title;
      if (t.done) { nowDone.add(key); if (!t.doneAt && !doneSeen.has(key)) t.doneAt = iso(); }
      else if (t.doneAt) delete t.doneAt;
    }));
    doneSeen.clear(); nowDone.forEach(k => doneSeen.add(k));
    // Proyecto terminado: guarda la fecha
    (state.projects || []).forEach(p => { if (p.status === 'done' && !p.doneAt) p.doneAt = iso(); if (p.status !== 'done' && p.doneAt) delete p.doneAt; });
    trimHistory();
  }
  // Lo que llega de otros dispositivos no cuenta como "edición" aquí: se toma como la nueva base.
  const _wrap = (obj, name) => {
    const f = obj && obj[name]; if (typeof f !== 'function' || f._np) return;
    const w = function () { const r = f.apply(this, arguments); try { refreshSeen(); } catch (e) {} return r; };
    w._np = true; obj[name] = w;
  };
  _wrap(window, 'applyRemoteData');
  try { if (typeof fb === 'object' && fb) _wrap(fb, '_reconcileAfterPush'); } catch (e) {}
  refreshSeen(); _histReady = true;

  const versionsOf = (k, id) => (state.history || []).filter(v => v.kind === k && sameId(v.refId, id));
  function restoreVersion(v) {
    const list = state[v.kind]; if (!Array.isArray(list)) return;
    const cur = list.find(x => sameId(x.id, v.refId));
    if (cur) {
      pushVersion(v.kind, clone(cur), 'restore');   // para poder deshacer la restauración
      Object.keys(cur).forEach(f => delete cur[f]);
      Object.assign(cur, clone(v.data), {updatedAt: iso()});
    } else {
      list.unshift({...clone(v.data), updatedAt: iso()});
    }
    save(); refreshSeen();
    try { updateStats(); } catch (e) {}
    const av = curView(); try { quietRerender(av); } catch (e) { try { rerenderView(av); } catch (_) {} }
    say('♻️ Versión restaurada');
  }
  const versionPreview = v => {
    const d = v.data || {};
    if (v.kind === 'notes') return esc(String(d.body || '').replace(/[#*_>`~\[\]]/g, '').replace(/\s+/g, ' ').slice(0, 140)) || '<i>Sin contenido</i>';
    if (v.kind === 'projects') { const t = d.tasks || []; return `${t.length} tarea${t.length === 1 ? '' : 's'} · ${t.filter(x => x.done).length} hechas${d.desc ? ' · ' + esc(String(d.desc).slice(0, 80)) : ''}`; }
    if (v.kind === 'goals') return esc(String(d.why || '').slice(0, 120)) || '—';
    return '';
  };
  function openHistory(k, id, title) {
    const render = api => {
      const list = k ? versionsOf(k, id) : (state.history || []);
      api.body.innerHTML = list.length ? `<p class="np-muted">${k ? 'Toca «Restaurar» para volver a esa versión. La versión actual también se guarda, así que puedes deshacerlo.' : 'Versiones anteriores de tus notas, proyectos y metas (últimos 30 días).'}</p>
        <div class="np-vlist">${list.map(v => `<div class="np-ver" data-v="${esc(v.id)}">
          <div class="np-ver-top">${ms(HIST[v.kind]?.icon || 'history')}<b>${esc(v.title)}</b><span>${esc(ago(v.at))}</span></div>
          <div class="np-ver-prev">${versionPreview(v)}</div>
          <div class="np-ver-btns"><span class="np-chip-s">${HIST[v.kind]?.label || ''}${v.reason === 'restore' ? ' · antes de restaurar' : ''}</span><button type="button" class="btn btn-ghost btn-sm" data-restore="${esc(v.id)}">${ms('restore')} Restaurar</button></div>
        </div>`).join('')}</div>` : `<div class="np-empty">${ms('history', 'np-empty-i')}<b>Aún no hay versiones anteriores</b><span>Cada vez que edites ${k ? 'esto' : 'una nota, proyecto o meta'}, la versión anterior se guardará aquí durante 30 días.</span></div>`;
      api.body.querySelectorAll('[data-restore]').forEach(b => b.addEventListener('click', () => {
        const v = (state.history || []).find(x => x.id === b.dataset.restore); if (!v) return;
        if (!confirmAsk(`¿Restaurar «${v.title}» a como estaba ${ago(v.at)}?`)) return;
        restoreVersion(v); api.close();
        if (v.kind === 'notes' && typeof renderNoteDetail === 'function') try { renderNoteDetail(); } catch (e) {}
        if (v.kind === 'projects' && typeof renderProjectDetail === 'function') try { renderProjectDetail(); } catch (e) {}
      }));
    };
    sheet({title: k ? 'Historial · ' + (title || '') : 'Historial de versiones', icon: 'history', onMount: render});
  }

  /* ═══════════════════════ 2. TODO ENLAZADO ═══════════════════════ */
  const projectById = id => (state.projects || []).find(p => sameId(p.id, id));
  const goalById = id => (state.goals || []).find(g => sameId(g.id, id));
  const notesOfProject = p => (state.notes || []).filter(n => sameId(n.projectId, p.id));
  const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
  const WL = /\[\[([^\[\]\n]{1,80})\]\]/g;
  const linksIn = text => { const out = []; String(text || '').replace(WL, (m, t) => { out.push(t.trim()); return m; }); return out; };
  function resolveLink(name) {
    const k = norm(name);
    const n = (state.notes || []).find(x => norm(x.title) === k); if (n) return {type: 'note', item: n};
    const p = (state.projects || []).find(x => norm(x.name) === k); if (p) return {type: 'project', item: p};
    const g = (state.goals || []).find(x => norm(x.title) === k); if (g) return {type: 'goal', item: g};
    return null;
  }
  // Qué notas mencionan esto con [[...]]
  const backlinks = name => { const k = norm(name); if (!k) return []; return (state.notes || []).filter(n => linksIn(n.body).some(t => norm(t) === k)); };
  function openNote(id) { try { closeModal('projDetailModal'); } catch (e) {} setTimeout(() => openNoteDetail(id), 60); }
  function openProject(id) { try { closeModal('noteDetailModal'); } catch (e) {} setTimeout(() => openProjectDetail(id), 60); }
  function openLinked(r) {
    if (r.type === 'note') openNote(r.item.id);
    else if (r.type === 'project') openProject(r.item.id);
    else if (r.type === 'goal') { try { closeModal('noteDetailModal'); closeModal('projDetailModal'); } catch (e) {} openGoal(r.item.id); }
  }
  // Convierte [[Nombre]] en enlaces dentro del texto ya mostrado
  function linkify(root) {
    if (!root) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {acceptNode: n => /\[\[[^\]]+\]\]/.test(n.nodeValue) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT});
    const nodes = []; while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(node => {
      const frag = document.createDocumentFragment(); let last = 0; const txt = node.nodeValue;
      txt.replace(WL, (m, name, at) => {
        frag.appendChild(document.createTextNode(txt.slice(last, at)));
        const r = resolveLink(name);
        const a = document.createElement('button'); a.type = 'button';
        a.className = 'np-wl' + (r ? ' ' + r.type : ' missing');
        a.innerHTML = ms(r ? ({note: 'description', project: 'rocket_launch', goal: 'flag'})[r.type] : 'add_circle') + esc(name.trim());
        a.title = r ? 'Abrir' : 'Crear una nota con este nombre';
        a.addEventListener('click', e => {
          e.stopPropagation();
          const now = resolveLink(name);
          if (now) return openLinked(now);
          const n = {id: nid(), title: name.trim(), body: '', tags: [], color: '#7c6af7', icon: '', motion: 'glow', pinned: false, createdAt: iso()};
          state.notes.unshift(n); save(); say('🗒️ Nota creada: ' + n.title);
          try { refreshNotesBehind(); } catch (e) {}
          openNote(n.id);
        });
        frag.appendChild(a); last = at + m.length; return m;
      });
      frag.appendChild(document.createTextNode(txt.slice(last)));
      node.parentNode.replaceChild(frag, node);
    });
  }
  function pickFrom({title, icon, items, empty, onPick}) {
    sheet({title, icon, onMount: api => {
      api.body.innerHTML = `<input class="np-input np-search" placeholder="Buscar…" autocomplete="off"><div class="np-picklist"></div>`;
      const list = api.body.querySelector('.np-picklist'), q = api.body.querySelector('.np-search');
      const draw = () => {
        const k = norm(q.value), rows = items.filter(it => !k || norm(it.label).includes(k));
        list.innerHTML = rows.length ? rows.map(it => `<button type="button" class="np-pick" data-id="${esc(it.id)}">${it.icon ? ms(it.icon) : ''}<span>${esc(it.label)}</span>${it.sub ? `<small>${esc(it.sub)}</small>` : ''}</button>`).join('') : `<div class="np-muted" style="padding:14px">${esc(empty || 'Nada por aquí')}</div>`;
      };
      draw(); q.addEventListener('input', draw);
      list.addEventListener('click', e => { const b = e.target.closest('[data-id]'); if (!b) return; api.close(); onPick(b.dataset.id); });
      if (innerWidth > 700) setTimeout(() => q.focus(), 120);
    }});
  }

  /* ─────────── Detalle de proyecto: estado, fechas, meta, notas, historial ─────────── */
  const STATUS = [
    {id: 'idea', label: 'Idea', icon: 'lightbulb', color: '#a78bfa'},
    {id: 'active', label: 'Activo', icon: 'play_circle', color: '#34c759'},
    {id: 'pause', label: 'Pausado', icon: 'pause_circle', color: '#ff9f0a'},
    {id: 'done', label: 'Terminado', icon: 'check_circle', color: '#0a84ff'}
  ];
  const statusOf = p => STATUS.find(s => s.id === (p.status || 'active')) || STATUS[1];
  const progressOf = p => { const t = p.tasks || []; return t.length ? Math.round(t.filter(x => x.done).length / t.length * 100) : (p.status === 'done' ? 100 : 0); };
  const touchProject = p => { p.updatedAt = iso(); save(); try { refreshProjectsBehind(); } catch (e) {} try { updateStats(); } catch (e) {} };
  const goalOptions = sel => `<option value="">Sin meta</option>` + (state.goals || []).map(g => `<option value="${esc(g.id)}"${sameId(g.id, sel) ? ' selected' : ''}>${esc((g.emoji ? g.emoji + ' ' : '') + g.title)}</option>`).join('');

  function decorateProject(box, p) {
    if (!box || !p) return;
    const body = box.querySelector('.pd-body'); if (!body) return;
    const info = document.createElement('div');
    info.className = 'np-pinfo';
    info.innerHTML = `
      <div class="np-status-row" role="radiogroup" aria-label="Estado">${STATUS.map(s => `<button type="button" class="np-st${(p.status || 'active') === s.id ? ' on' : ''}" data-st="${s.id}" style="--st:${s.color}" role="radio" aria-checked="${(p.status || 'active') === s.id}">${ms(s.icon)}${s.label}</button>`).join('')}</div>
      <div class="np-pfields">
        <label class="np-field np-fdate">${ms('event_available')}<span>Inicio</span><b data-lbl="start">${p.start ? esc(fmtShort(p.start) + ' ' + p.start.slice(0, 4)) : 'Elegir'}</b><input type="date" data-f="start" value="${esc(p.start || '')}" aria-label="Fecha de inicio"></label>
        <label class="np-field np-fdate">${ms('flag')}<span>Entrega</span><b data-lbl="due">${p.due ? esc(fmtShort(p.due) + ' ' + p.due.slice(0, 4)) : 'Elegir'}</b><input type="date" data-f="due" value="${esc(p.due || '')}" aria-label="Fecha de entrega"></label>
        <label class="np-field np-field-goal">${ms('emoji_events')}<span>Meta</span><select data-f="goalId">${goalOptions(p.goalId)}</select></label>
      </div>`;
    body.prepend(info);
    info.querySelectorAll('[data-st]').forEach(b => b.addEventListener('click', () => {
      p.status = b.dataset.st; buzz('tap');
      info.querySelectorAll('[data-st]').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', x === b); });
      touchProject(p);
      if (p.status === 'done') { say('🏁 Proyecto terminado');  }
    }));
    info.querySelectorAll('.np-fdate').forEach(l => l.addEventListener('click', e => { const inp = l.querySelector('input'); if (e.target !== inp) { e.preventDefault(); try { inp.showPicker(); } catch (_) { inp.focus(); } } }));
    info.querySelectorAll('[data-f]').forEach(inp => inp.addEventListener('change', () => {
      const f = inp.dataset.f, v = inp.value;
      if (v) p[f] = f === 'goalId' ? v : v; else delete p[f];
      if (f === 'start' && p.due && v && v > p.due) { p.due = v; info.querySelector('[data-f="due"]').value = v; }
      ['start', 'due'].forEach(k => { const l = info.querySelector(`[data-lbl="${k}"]`); if (l) l.textContent = p[k] ? fmtShort(p[k]) + ' ' + p[k].slice(0, 4) : 'Elegir'; });
      touchProject(p);
    }));

    // Fechas por tarea (aparecen en el Calendario de proyectos)
    const decorateTasks = () => {
      box.querySelectorAll('#pdTasks .pd-task').forEach(row => {
        if (row.querySelector('.np-tdue')) return;
        const i = Number(row.querySelector('.pd-check')?.dataset.idx); const t = (p.tasks || [])[i]; if (!t) return;
        const b = document.createElement('label');
        b.className = 'np-tdue' + (t.due ? ' set' : '') + (t.due && !t.done && t.due < ymd(new Date()) ? ' late' : '');
        b.title = 'Fecha de la tarea';
        b.innerHTML = `${ms('calendar_today')}<span>${t.due ? esc(fmtShort(t.due)) : ''}</span><input type="date" value="${esc(t.due || '')}" aria-label="Fecha de la tarea">`;
        b.querySelector('input').addEventListener('change', e => {
          const v = e.target.value; if (v) t.due = v; else delete t.due;
          b.classList.toggle('set', !!v); b.querySelector('span').textContent = v ? fmtShort(v) : '';
          touchProject(p);
        });
        b.addEventListener('click', e => { const inp = b.querySelector('input'); if (e.target !== inp) { e.preventDefault(); try { inp.showPicker(); } catch (_) { inp.focus(); inp.click(); } } });
        row.appendChild(b);
      });
    };
    decorateTasks();
    if (!box._npObs) {
      box._npObs = new MutationObserver(() => { const pp = projectById(typeof _openProjId !== 'undefined' ? _openProjId : p.id); if (pp && box.querySelector('#pdTasks')) { p = pp; decorateTasks(); } });
      box._npObs.observe(box, {childList: true, subtree: true});
    }

    // Notas del proyecto
    const linked = notesOfProject(p);
    const mentions = backlinks(p.name).filter(n => !linked.includes(n));
    const sec = document.createElement('div');
    sec.className = 'np-psec';
    sec.innerHTML = `<div class="np-psec-h">${ms('sticky_note_2')}<b>Notas del proyecto</b><span class="np-count">${linked.length}</span>
        <button type="button" class="np-mini" data-act="new">${ms('add')}Nueva</button><button type="button" class="np-mini" data-act="link">${ms('link')}Vincular</button></div>
      ${linked.length ? `<div class="np-nlist">${linked.map(n => noteRow(n, true)).join('')}</div>` : `<div class="np-muted np-pad">Guarda aquí ideas, referencias y apuntes de este proyecto.</div>`}
      ${mentions.length ? `<div class="np-psec-h sub">${ms('alternate_email')}<b>Lo mencionan</b></div><div class="np-nlist">${mentions.map(n => noteRow(n, false)).join('')}</div>` : ''}`;
    const addRow = body.querySelector('.pd-add');
    (addRow ? addRow.after(sec) : body.appendChild(sec));
    sec.addEventListener('click', e => {
      const unl = e.target.closest('[data-unlink]');
      if (unl) { e.stopPropagation(); const n = state.notes.find(x => sameId(x.id, unl.dataset.unlink)); if (n) { delete n.projectId; n.updatedAt = iso(); save(); try { refreshNotesBehind(); } catch (_) {} renderProjectDetail(); } return; }
      const row = e.target.closest('[data-note]'); if (row) return openNote(row.dataset.note);
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (act === 'new') { window._npPendingProject = p.id; try { closeModal('projDetailModal'); } catch (_) {} setTimeout(() => openNewNote(), 80); }
      if (act === 'link') pickFrom({
        title: 'Vincular nota a ' + p.name, icon: 'link', empty: 'No hay notas sin proyecto',
        items: (state.notes || []).filter(n => !sameId(n.projectId, p.id)).map(n => ({id: n.id, label: n.title || 'Sin título', icon: 'description', sub: n.projectId ? 'en ' + (projectById(n.projectId)?.name || 'otro proyecto') : ''})),
        onPick: id => { const n = state.notes.find(x => sameId(x.id, id)); if (!n) return; n.projectId = p.id; n.updatedAt = iso(); save(); try { refreshNotesBehind(); } catch (_) {} renderProjectDetail(); say('🔗 Nota vinculada'); }
      });
    });

    // Historial
    const acts = box.querySelector('.pd-actions');
    if (acts && !acts.querySelector('.np-hist-btn')) {
      const n = versionsOf('projects', p.id).length;
      const hb = document.createElement('button'); hb.className = 'btn btn-ghost np-hist-btn'; hb.type = 'button';
      hb.innerHTML = `${ms('history')}<span class="np-hb-l"> Historial</span>${n ? ` <span class="np-count">${n}</span>` : ''}`;
      hb.addEventListener('click', () => openHistory('projects', p.id, p.name));
      acts.insertBefore(hb, acts.querySelector('#pdDelete'));
    }
  }
  // Abre el editor para una nota nueva (mismos pasos que «+ Nota»)
  function openNewNote(title) {
    document.getElementById('noteModalTitle').textContent = '🗒️ Nueva Nota';
    document.getElementById('noteId').value = '';
    try { setNoteMotion('glow'); } catch (_) {}
    ['noteTitle', 'noteBody', 'noteTags'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
    if (title) document.getElementById('noteTitle').value = title;
    openModal('noteModal');
  }
  const noteRow = (n, own) => `<div class="np-nrow" data-note="${esc(n.id)}" role="button" tabindex="0">${ms('description')}<span>${esc(n.title || 'Sin título')}</span><small>${esc(ago(n.updatedAt || n.createdAt))}</small>${own ? `<button type="button" class="np-x sm" data-unlink="${esc(n.id)}" aria-label="Quitar del proyecto" title="Quitar del proyecto">${ms('link_off')}</button>` : ''}</div>`;

  /* ─────────── Detalle de nota: proyecto, [[enlaces]], menciones, historial ─────────── */
  function decorateNote(box, n) {
    if (!box || !n) return;
    linkify(box.querySelector('.nd-body'));
    const p = n.projectId ? projectById(n.projectId) : null;
    const g = p && p.goalId ? goalById(p.goalId) : null;
    const strip = document.createElement('div');
    strip.className = 'np-nstrip';
    strip.innerHTML = (p ? `<button type="button" class="np-link-chip" data-open-proj="${esc(p.id)}">${ms('folder_open')}${esc(p.name)}</button>` : `<button type="button" class="np-link-chip ghost" data-pick-proj>${ms('create_new_folder')}Agregar a un proyecto</button>`)
      + (g ? `<button type="button" class="np-link-chip goal" data-open-goal="${esc(g.id)}">${ms('flag')}${esc(g.title)}</button>` : '');
    const head = box.querySelector('.nd-head'); head && head.after(strip);
    strip.addEventListener('click', e => {
      const op = e.target.closest('[data-open-proj]'); if (op) return openProject(op.dataset.openProj);
      const og = e.target.closest('[data-open-goal]'); if (og) { try { closeModal('noteDetailModal'); } catch (_) {} return openGoal(og.dataset.openGoal); }
      if (e.target.closest('[data-pick-proj]')) pickFrom({
        title: 'Agregar nota a un proyecto', icon: 'create_new_folder', empty: 'Aún no tienes proyectos',
        items: (state.projects || []).map(x => ({id: x.id, label: x.name, icon: 'rocket_launch', sub: statusOf(x).label})),
        onPick: id => { n.projectId = id; n.updatedAt = iso(); save(); try { refreshNotesBehind(); } catch (_) {} renderNoteDetail(); say('📁 Nota agregada al proyecto'); }
      });
    });
    const back = backlinks(n.title).filter(x => !sameId(x.id, n.id));
    if (back.length) {
      const bl = document.createElement('div'); bl.className = 'np-backlinks';
      bl.innerHTML = `<div class="np-psec-h sub">${ms('alternate_email')}<b>Mencionada en</b></div><div class="np-nlist">${back.map(x => noteRow(x, false)).join('')}</div>`;
      bl.addEventListener('click', e => { const r = e.target.closest('[data-note]'); r && openNote(r.dataset.note); });
      (box.querySelector('.nd-tags') || box.querySelector('.nd-body'))?.after(bl);
    }
    const acts = box.querySelector('.nd-actions');
    if (acts && !acts.querySelector('.np-hist-btn')) {
      const c = versionsOf('notes', n.id).length;
      const hb = document.createElement('button'); hb.className = 'btn btn-ghost np-hist-btn'; hb.type = 'button';
      hb.innerHTML = `${ms('history')}<span class="np-hb-l"> Historial</span>${c ? ` <span class="np-count">${c}</span>` : ''}`;
      hb.addEventListener('click', () => openHistory('notes', n.id, n.title));
      acts.insertBefore(hb, acts.querySelector('#ndDelete'));
    }
  }

  /* ─────────── Editor de notas: selector de proyecto ─────────── */
  function fillNoteProject() {
    const sel = document.getElementById('noteProject'); if (!sel) return;
    const id = document.getElementById('noteId')?.value;
    const note = id ? state.notes.find(x => String(x.id) === id) : null;
    let cur = note ? (note.projectId || '') : (window._npPendingProject || '');
    window._npPendingProject = null;
    const ps = (state.projects || []).slice().sort((a, b) => (a.status === 'done') - (b.status === 'done') || String(a.name).localeCompare(String(b.name)));
    sel.innerHTML = `<option value="">Sin proyecto</option>` + ps.map(p => `<option value="${esc(p.id)}"${sameId(p.id, cur) ? ' selected' : ''}>${esc(p.name)}${p.status === 'done' ? ' (terminado)' : ''}</option>`).join('');
    const lbl = () => { const p = sel.value ? projectById(sel.value) : null; const l = document.getElementById('neProjLbl'); if (l) l.textContent = p ? p.name : 'Proyecto'; l?.closest('.ne-chip')?.classList.toggle('has', !!p); };
    sel.onchange = lbl; lbl();
  }
  (function watchNoteModal() {
    const m = document.getElementById('noteModal'); if (!m) return;
    let was = m.classList.contains('open');
    new MutationObserver(() => { const now = m.classList.contains('open'); if (now && !was) fillNoteProject(); was = now; }).observe(m, {attributes: true, attributeFilter: ['class']});
  })();

  /* ═══════════════════════ 3. VISTAS DE PROYECTOS ═══════════════════════ */
  const PMODES = [
    {id: 'cards', label: 'Tarjetas', icon: 'grid_view'},
    {id: 'board', label: 'Tablero', icon: 'view_kanban'},
    {id: 'list', label: 'Lista', icon: 'table_rows'},
    {id: 'calendar', label: 'Calendario', icon: 'calendar_month'},
    {id: 'timeline', label: 'Línea de tiempo', icon: 'view_timeline'}
  ];
  const projectsMode = () => { const m = local.get('np.proj.mode', 'cards'); return PMODES.some(x => x.id === m) ? m : 'cards'; };
  let _goalFilter = '';
  function switcherHTML() {
    const m = projectsMode();
    const goals = state.goals || [];
    return `<div class="np-pswitch-row"><div class="np-seg" role="tablist" aria-label="Vista de proyectos">${PMODES.map(x => `<button type="button" role="tab" class="np-seg-b${x.id === m ? ' on' : ''}" data-pm="${x.id}" aria-selected="${x.id === m}">${ms(x.icon)}<span>${x.label}</span></button>`).join('')}</div>
      ${goals.length && m !== 'cards' ? `<select class="np-goal-filter" aria-label="Filtrar por meta"><option value="">Todas las metas</option>${goals.map(g => `<option value="${esc(g.id)}"${sameId(g.id, _goalFilter) ? ' selected' : ''}>${esc(g.title)}</option>`).join('')}</select>` : ''}</div>`;
  }
  function bindSwitcher(root) {
    root.querySelectorAll('[data-pm]').forEach(b => b.addEventListener('click', () => {
      if (b.dataset.pm === projectsMode()) return;
      local.set('np.proj.mode', b.dataset.pm); buzz('tap');
      renderProjectsView();
    }));
    root.querySelector('.np-goal-filter')?.addEventListener('change', e => { _goalFilter = e.target.value; renderProjectsView(); });
  }
  function mountProjSwitch(slot) { if (!slot) return; slot.innerHTML = switcherHTML(); bindSwitcher(slot); }

  const visibleProjects = () => (state.projects || []).filter(p => !_goalFilter || sameId(p.goalId, _goalFilter));
  const ring = (pct, color) => `<span class="np-ring" style="--p:${pct};--c:${color || 'var(--np-tint)'}"><i>${pct}%</i></span>`;
  const bar = (pct, color) => `<span class="np-bar"><i style="width:${pct}%;${color ? 'background:' + color : ''}"></i></span>`;
  const dueChip = p => {
    if (!p.due) return '';
    const late = p.status !== 'done' && p.due < ymd(new Date());
    return `<span class="np-due${late ? ' late' : ''}">${ms(late ? 'warning' : 'flag')}${esc(fmtShort(p.due))}</span>`;
  };
  const pIcon = p => { try { return itemIconHTML(p.icon, 'rocket_launch'); } catch (e) { return ms('rocket_launch'); } };

  function renderProjectsAlt() {
    const content = document.getElementById('content'); if (!content) return;
    const m = projectsMode();
    content.innerHTML = `<div class="np-view np-proj" data-mode="${m}">
      <div class="np-vhead"><div class="np-vtitle">${ms('rocket_launch')}Proyectos</div><button class="btn btn-primary" id="newProjBtn">+ Proyecto</button></div>
      <div id="npProjSwitch">${switcherHTML()}</div>
      <div id="projFullList" hidden></div>
      <div class="np-pbody" id="npPBody"></div></div>`;
    bindSwitcher(content);
    document.getElementById('newProjBtn').addEventListener('click', () => {
      try { document.getElementById('projModalTitle').textContent = '🚀 Nuevo Proyecto'; } catch (e) {}
      ['projId', 'projName', 'projDesc'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
      openModal('projModal');
    });
    const body = document.getElementById('npPBody');
    const ps = visibleProjects();
    if (!ps.length) { body.innerHTML = `<div class="np-empty">${ms('rocket_launch', 'np-empty-i')}<b>${_goalFilter ? 'Esta meta aún no tiene proyectos' : 'Aún no tienes proyectos'}</b><span>Crea uno con «+ Proyecto».</span></div>`; return; }
    ({board: renderBoard, list: renderList, calendar: renderPCal, timeline: renderTimeline})[m](body, ps);
  }

  /* ── Tablero por estado (arrastra entre columnas) ── */
  function renderBoard(body, ps) {
    body.innerHTML = `<div class="np-board">${STATUS.map(s => {
      const items = ps.filter(p => (p.status || 'active') === s.id);
      return `<section class="np-col" data-col="${s.id}" style="--st:${s.color}">
        <header>${ms(s.icon)}<b>${s.label}</b><span class="np-count">${items.length}</span></header>
        <div class="np-col-cards" data-col="${s.id}">${items.map(p => boardCard(p)).join('') || `<div class="np-col-empty">Arrastra aquí</div>`}</div></section>`;
    }).join('')}</div>`;
    bindBoardDrag(body);
  }
  const boardCard = p => {
    const pct = progressOf(p), t = p.tasks || [], pend = t.filter(x => !x.done).length, g = p.goalId ? goalById(p.goalId) : null;
    return `<article class="np-bcard" data-pid="${esc(p.id)}" tabindex="0" style="--pc:${esc(p.color || 'var(--np-tint)')}">
      <div class="np-bc-top"><span class="np-bc-ico">${pIcon(p)}</span><b>${esc(p.name)}</b></div>
      ${p.desc ? `<p>${esc(String(p.desc).slice(0, 90))}</p>` : ''}
      ${bar(pct)}
      <div class="np-bc-meta"><span>${ms('checklist')}${t.length ? `${t.length - pend}/${t.length}` : 'Sin tareas'}</span>${dueChip(p)}${g ? `<span class="np-gtag">${ms('flag')}${esc(g.title)}</span>` : ''}</div>
    </article>`;
  };
  function bindBoardDrag(body) {
    let drag = null;
    const cols = () => [...body.querySelectorAll('.np-col-cards')];
    body.querySelectorAll('.np-bcard').forEach(card => {
      card.addEventListener('keydown', e => { if (e.key === 'Enter') openProjectDetail(card.dataset.pid); });
      card.addEventListener('pointerdown', e => {
        if (e.button !== 0) return;
        const sx = e.clientX, sy = e.clientY, touch = e.pointerType !== 'mouse';
        let started = false, timer = null, ghost = null, over = null;
        const start = () => {
          started = true; buzz('tap');
          const r = card.getBoundingClientRect();
          ghost = card.cloneNode(true); ghost.classList.add('np-ghost');
          Object.assign(ghost.style, {width: r.width + 'px', left: r.left + 'px', top: r.top + 'px'});
          ghost._dx = sx - r.left; ghost._dy = sy - r.top;
          document.body.appendChild(ghost); card.classList.add('np-dragging');
          drag = {card, ghost};
        };
        if (touch) timer = setTimeout(start, 260);
        const move = ev => {
          const dx = ev.clientX - sx, dy = ev.clientY - sy;
          if (!started) { if (touch) { if (Math.hypot(dx, dy) > 8) { clearTimeout(timer); cleanup(); } return; } if (Math.hypot(dx, dy) > 6) start(); else return; }
          ev.preventDefault();
          ghost.style.left = (ev.clientX - ghost._dx) + 'px'; ghost.style.top = (ev.clientY - ghost._dy) + 'px';
          const el = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('.np-col');
          if (el !== over) { over && over.classList.remove('np-over'); over = el; over && over.classList.add('np-over'); }
          // desplaza el tablero si te acercas al borde
          const b = body.querySelector('.np-board'); if (b) { const br = b.getBoundingClientRect(); if (ev.clientX > br.right - 40) b.scrollLeft += 12; else if (ev.clientX < br.left + 40) b.scrollLeft -= 12; }
        };
        const cleanup = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); };
        const up = () => {
          clearTimeout(timer); cleanup();
          if (!started) { openProjectDetail(card.dataset.pid); return; }
          ghost.remove(); card.classList.remove('np-dragging'); over && over.classList.remove('np-over');
          const col = over?.dataset.col; drag = null;
          const p = projectById(card.dataset.pid);
          if (p && col && (p.status || 'active') !== col) { p.status = col; touchProject(p); buzz('success'); if (col === 'done') say('🏁 ¡Proyecto terminado!'); }
          renderProjectsAlt();
        };
        addEventListener('pointermove', move, {passive: false}); addEventListener('pointerup', up); addEventListener('pointercancel', up);
      });
      card.addEventListener('contextmenu', e => { if (matchMedia('(pointer:coarse)').matches) e.preventDefault(); });
      // En el celular: deslizar mueve el tablero; mantener presionado y arrastrar mueve la tarjeta.
      card.addEventListener('touchmove', e => { if (drag && drag.card === card) e.preventDefault(); }, {passive: false});
    });
  }

  /* ── Lista (tabla ordenable) ── */
  let _sort = {k: 'status', dir: 1};
  function renderList(body, ps) {
    const order = {active: 0, idea: 1, pause: 2, done: 3};
    const key = {
      name: p => norm(p.name), status: p => order[p.status || 'active'], prog: p => progressOf(p),
      start: p => p.start || '9999', due: p => p.due || '9999', goal: p => norm(goalById(p.goalId)?.title || '~')
    };
    const rows = ps.slice().sort((a, b) => { const x = key[_sort.k](a), y = key[_sort.k](b); return (x > y ? 1 : x < y ? -1 : 0) * _sort.dir; });
    const th = (k, l) => `<button type="button" class="np-th${_sort.k === k ? ' on' : ''}" data-sort="${k}">${l}${_sort.k === k ? ms(_sort.dir > 0 ? 'arrow_upward' : 'arrow_downward') : ''}</button>`;
    body.innerHTML = `<div class="np-table" role="table">
      <div class="np-tr np-thead" role="row">${th('name', 'Proyecto')}${th('status', 'Estado')}${th('prog', 'Avance')}${th('start', 'Inicio')}${th('due', 'Entrega')}${th('goal', 'Meta')}</div>
      ${rows.map(p => { const s = statusOf(p), pct = progressOf(p), g = p.goalId ? goalById(p.goalId) : null, t = p.tasks || [];
        return `<div class="np-tr" role="row" data-pid="${esc(p.id)}" tabindex="0">
          <div class="np-td np-tname"><span class="np-bc-ico" style="--pc:${esc(p.color || 'var(--np-tint)')}">${pIcon(p)}</span><span><b>${esc(p.name)}</b><small>${t.filter(x => !x.done).length} pendientes</small></span></div>
          <div class="np-td"><span class="np-stchip" style="--st:${s.color}">${ms(s.icon)}${s.label}</span></div>
          <div class="np-td np-tprog">${bar(pct, s.color)}<small>${pct}%</small></div>
          <div class="np-td np-tdate" data-l="Inicio">${p.start ? esc(fmtShort(p.start)) : '<span class="np-dim">—</span>'}</div>
          <div class="np-td np-tdate" data-l="Entrega">${p.due ? dueChip(p) : '<span class="np-dim">—</span>'}</div>
          <div class="np-td np-tgoal">${g ? `<span class="np-gtag">${ms('flag')}${esc(g.title)}</span>` : '<span class="np-dim">—</span>'}</div>
        </div>`; }).join('')}</div>`;
    body.querySelectorAll('[data-sort]').forEach(b => b.addEventListener('click', () => { const k = b.dataset.sort; _sort = {k, dir: _sort.k === k ? -_sort.dir : 1}; renderList(body, ps); }));
    body.querySelectorAll('.np-tr[data-pid]').forEach(r => { r.addEventListener('click', () => openProjectDetail(r.dataset.pid)); r.addEventListener('keydown', e => { if (e.key === 'Enter') openProjectDetail(r.dataset.pid); }); });
  }

  /* ── Calendario (entregas, inicios y tareas con fecha) ── */
  let _calM = null;
  function renderPCal(body, ps) {
    const now = new Date(); if (!_calM) _calM = new Date(now.getFullYear(), now.getMonth(), 1);
    const y = _calM.getFullYear(), mo = _calM.getMonth();
    const first = new Date(y, mo, 1), startDow = (first.getDay() + 6) % 7, days = new Date(y, mo + 1, 0).getDate();
    const items = {};
    const add = (d, it) => { (items[d] = items[d] || []).push(it); };
    ps.forEach(p => {
      if (p.due) add(p.due, {t: 'due', p, label: p.name});
      if (p.start) add(p.start, {t: 'start', p, label: p.name});
      (p.tasks || []).forEach(t => { if (t.due) add(t.due, {t: 'task', p, label: t.title, done: t.done}); });
    });
    const today = ymd(now);
    let cells = '';
    for (let i = 0; i < startDow; i++) cells += `<div class="np-cday out"></div>`;
    for (let d = 1; d <= days; d++) {
      const key = `${y}-${pad(mo + 1)}-${pad(d)}`, its = items[key] || [];
      cells += `<div class="np-cday${key === today ? ' today' : ''}${its.length ? ' has' : ''}" data-day="${key}"><span class="np-cnum">${d}</span>
        <div class="np-citems">${its.slice(0, 3).map(it => `<button type="button" class="np-cit ${it.t}${it.done ? ' done' : ''}" data-pid="${esc(it.p.id)}" style="--pc:${esc(it.p.color || 'var(--np-tint)')}" title="${esc(it.label)}">${ms(it.t === 'due' ? 'flag' : it.t === 'start' ? 'play_arrow' : (it.done ? 'check' : 'radio_button_unchecked'))}<span>${esc(it.label)}</span></button>`).join('')}${its.length > 3 ? `<span class="np-cmore">+${its.length - 3}</span>` : ''}</div>
        ${its.length ? `<span class="np-cdots">${its.slice(0, 4).map(it => `<i style="background:${esc(it.p.color || 'var(--np-tint)')}"></i>`).join('')}</span>` : ''}</div>`;
    }
    const monthItems = Object.keys(items).filter(k => k.startsWith(`${y}-${pad(mo + 1)}`)).sort();
    body.innerHTML = `<div class="np-pcal">
      <div class="np-cal-head"><button type="button" class="np-icon-btn" data-cm="-1" aria-label="Mes anterior">${ms('chevron_left')}</button><b>${MONTHS_L[mo][0].toUpperCase() + MONTHS_L[mo].slice(1)} ${y}</b><button type="button" class="np-icon-btn" data-cm="1" aria-label="Mes siguiente">${ms('chevron_right')}</button><button type="button" class="np-mini" data-cm="0">Hoy</button>
        <span class="np-legend"><i class="lg due"></i>Entrega <i class="lg start"></i>Inicio <i class="lg task"></i>Tarea</span></div>
      <div class="np-cgrid">${['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].map(d => `<div class="np-cdow">${d}</div>`).join('')}${cells}</div>
      <div class="np-cagenda">${monthItems.length ? monthItems.map(k => `<div class="np-cag-day"><b>${esc(fmtShort(k))}</b>${items[k].map(it => `<button type="button" class="np-cag ${it.t}${it.done ? ' done' : ''}" data-pid="${esc(it.p.id)}">${ms(it.t === 'due' ? 'flag' : it.t === 'start' ? 'play_arrow' : 'task_alt')}<span>${esc(it.label)}</span>${it.t === 'task' ? `<small>${esc(it.p.name)}</small>` : `<small>${it.t === 'due' ? 'Entrega' : 'Inicio'}</small>`}</button>`).join('')}</div>`).join('') : `<div class="np-muted np-pad">Nada con fecha este mes. Ponle fechas a tus proyectos y tareas desde su detalle.</div>`}</div>
    </div>`;
    body.querySelectorAll('[data-cm]').forEach(b => b.addEventListener('click', () => { const d = +b.dataset.cm; _calM = d ? new Date(y, mo + d, 1) : null; renderPCal(body, ps); }));
    body.querySelectorAll('[data-pid]').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); openProjectDetail(b.dataset.pid); }));
  }

  /* ── Línea de tiempo (Gantt) ── */
  let _tlZoom = local.get('np.tl.zoom', 'month');
  function renderTimeline(body, ps) {
    const DAY = 864e5, today = new Date(); today.setHours(0, 0, 0, 0);
    const span = p => {
      let s = parseYmd(p.start), e = parseYmd(p.due);
      if (!s && !e) return null;
      if (!s) s = new Date(Math.min(e.getTime(), (p.createdAt ? new Date(p.createdAt) : new Date(e.getTime() - 14 * DAY)).setHours(0, 0, 0, 0)));
      if (!e) e = new Date(Math.max(s.getTime() + 14 * DAY, today.getTime()));
      return {s, e};
    };
    const dated = ps.map(p => ({p, sp: span(p)})).filter(x => x.sp).sort((a, b) => a.sp.s - b.sp.s);
    const undated = ps.filter(p => !span(p));
    const pxDay = {week: 34, month: 14, quarter: 5, year: 2}[_tlZoom] || 14;
    let min = new Date(today.getTime() - 14 * DAY), max = new Date(today.getTime() + 60 * DAY);
    dated.forEach(({sp}) => { if (sp.s < min) min = new Date(sp.s); if (sp.e > max) max = new Date(sp.e); });
    min = new Date(min.getFullYear(), min.getMonth(), 1); max = new Date(max.getFullYear(), max.getMonth() + 1, 1);
    const totalDays = Math.round((max - min) / DAY), W = totalDays * pxDay;
    const x = d => Math.round((d - min) / DAY) * pxDay;
    let months = '';
    for (let d = new Date(min); d < max; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) {
      const w = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate() * pxDay;
      months += `<div class="np-tl-m" style="left:${x(d)}px;width:${w}px"><span>${MONTHS[d.getMonth()]}${d.getMonth() === 0 || pxDay < 6 ? ' ' + String(d.getFullYear()).slice(2) : ''}</span></div>`;
    }
    body.innerHTML = `<div class="np-tl">
      <div class="np-tl-tools"><div class="np-seg sm">${[['week', 'Semana'], ['month', 'Mes'], ['quarter', 'Trimestre'], ['year', 'Año']].map(([k, l]) => `<button type="button" class="np-seg-b${_tlZoom === k ? ' on' : ''}" data-z="${k}"><span>${l}</span></button>`).join('')}</div><button type="button" class="np-mini" data-today>${ms('today')}Hoy</button></div>
      ${dated.length ? `<div class="np-tl-wrap"><div class="np-tl-names"><div class="np-tl-corner">Proyecto</div>${dated.map(({p}) => `<button type="button" class="np-tl-name" data-pid="${esc(p.id)}"><span class="np-bc-ico" style="--pc:${esc(p.color || 'var(--np-tint)')}">${pIcon(p)}</span><span>${esc(p.name)}</span></button>`).join('')}</div>
        <div class="np-tl-scroll"><div class="np-tl-canvas" style="width:${W}px">
          <div class="np-tl-months">${months}</div>
          <div class="np-tl-today" style="left:${x(today) + pxDay / 2}px"><i>Hoy</i></div>
          ${dated.map(({p, sp}) => { const s = statusOf(p), pct = progressOf(p), l = x(sp.s), w = Math.max(pxDay, x(sp.e) - l + pxDay);
            return `<div class="np-tl-row"><button type="button" class="np-tl-bar${p.status === 'done' ? ' done' : ''}" data-pid="${esc(p.id)}" style="left:${l}px;width:${w}px;--pc:${esc(p.color || s.color)}" title="${esc(p.name)} · ${pct}% · ${esc(fmtShort(ymd(sp.s)))} → ${esc(fmtShort(ymd(sp.e)))}"><i style="width:${pct}%"></i><span>${esc(p.name)} · ${pct}%</span></button></div>`; }).join('')}
        </div></div></div>` : `<div class="np-empty">${ms('view_timeline', 'np-empty-i')}<b>Ponle fechas a tus proyectos</b><span>Abre un proyecto y elige su fecha de inicio y de entrega para verlo en la línea de tiempo.</span></div>`}
      ${undated.length ? `<div class="np-psec-h sub">${ms('event_busy')}<b>Sin fechas</b><span class="np-count">${undated.length}</span></div><div class="np-undated">${undated.map(p => `<button type="button" class="np-link-chip ghost" data-pid="${esc(p.id)}">${ms('edit_calendar')}${esc(p.name)}</button>`).join('')}</div>` : ''}
    </div>`;
    body.querySelectorAll('[data-z]').forEach(b => b.addEventListener('click', () => { _tlZoom = b.dataset.z; local.set('np.tl.zoom', _tlZoom); renderTimeline(body, ps); }));
    body.querySelectorAll('[data-pid]').forEach(b => b.addEventListener('click', () => openProjectDetail(b.dataset.pid)));
    const sc = body.querySelector('.np-tl-scroll');
    const toToday = smooth => sc && sc.scrollTo({left: Math.max(0, x(today) - sc.clientWidth * 0.3), behavior: smooth && !reduced() ? 'smooth' : 'auto'});
    toToday(false);
    body.querySelector('[data-today]')?.addEventListener('click', () => toToday(true));
    // los nombres siguen el scroll vertical del canvas
    const names = body.querySelector('.np-tl-names');
    sc?.addEventListener('scroll', () => { if (names) names.scrollTop = sc.scrollTop; }, {passive: true});
  }

  /* ═══════════════════════ 4. MAPA DE CALOR DE HÁBITOS ═══════════════════════ */
  let _hmYear = new Date().getFullYear(), _hmHabit = '';
  // Racha y estadísticas a partir de un set de días hechos
  function streaks(doneSet, total) {
    const DAY = 864e5, today = new Date();
    let cur = 0;
    for (let i = 0; ; i++) {
      const k = habitKey(new Date(today.getTime() - i * DAY));
      if (doneSet(k)) cur++; else if (i === 0) continue; else break;
      if (i > 3660) break;
    }
    let best = 0, run = 0;
    const allKeys = [...total].sort();
    if (allKeys.length) {
      const start = new Date(allKeys[0] + 'T12:00:00Z');
      for (let d = start; d <= today; d = new Date(d.getTime() + DAY)) { if (doneSet(habitKey(d))) { run++; best = Math.max(best, run); } else run = 0; }
    }
    return {cur, best: Math.max(best, cur)};
  }
  function heatmapHTML() {
    const habits = state.habits || [];
    if (!habits.length) return '';
    const DAY = 864e5, list = _hmHabit ? habits.filter(h => sameId(h.id, _hmHabit)) : habits;
    const count = {}; const all = new Set();
    list.forEach(h => (h.logs || []).forEach(k => { count[k] = (count[k] || 0) + 1; all.add(k); }));
    const n = list.length || 1;
    const lvl = k => { const c = count[k] || 0; if (!c) return 0; const r = c / n; return r >= 1 ? 4 : r >= 0.66 ? 3 : r >= 0.33 ? 2 : 1; };
    // Semanas de lunes a domingo, del 1 de enero al 31 de diciembre del año elegido
    const jan1 = new Date(Date.UTC(_hmYear, 0, 1, 12)), dec31 = new Date(Date.UTC(_hmYear, 11, 31, 12));
    const start = new Date(jan1.getTime() - ((jan1.getUTCDay() + 6) % 7) * DAY);
    const todayK = habitKey(new Date());
    let cols = '', monthsRow = '', lastM = -1, w = 0, yearDone = 0, yearDays = 0;
    for (let d = new Date(start); d <= dec31; w++) {
      let col = '';
      for (let r = 0; r < 7; r++, d = new Date(d.getTime() + DAY)) {
        const k = habitKey(d), inYear = d.getUTCFullYear() === _hmYear, future = k > todayK;
        if (!inYear) { col += `<i class="hm-c out"></i>`; continue; }
        if (!future) { yearDays++; if (count[k]) yearDone++; }
        const c = count[k] || 0;
        col += `<i class="hm-c l${future ? 'f' : lvl(k)}${k === todayK ? ' today' : ''}" title="${esc(fmtLong(k))}: ${future ? 'por venir' : c ? `${c}/${n} hábito${n === 1 ? '' : 's'}` : 'sin registro'}"></i>`;
        if (r === 0 && d.getUTCMonth() !== lastM && d.getUTCDate() <= 7) { lastM = d.getUTCMonth(); monthsRow += `<span style="grid-column:${w + 1}">${MONTHS[lastM]}</span>`; }
      }
      cols += `<div class="hm-col">${col}</div>`;
    }
    const st = streaks(k => !!count[k], all);
    const total = Object.values(count).reduce((a, b) => a + b, 0);
    const years = new Set([new Date().getFullYear()]); all.forEach(k => years.add(+k.slice(0, 4)));
    const ys = [...years].sort();
    return `<section class="np-heat" id="npHeat">
      <div class="np-heat-h"><div class="np-vtitle sm">${ms('local_fire_department')}Mapa de calor</div>
        <div class="np-yr"><button type="button" class="np-icon-btn" data-hy="-1" ${_hmYear <= ys[0] ? 'disabled' : ''} aria-label="Año anterior">${ms('chevron_left')}</button><b>${_hmYear}</b><button type="button" class="np-icon-btn" data-hy="1" ${_hmYear >= ys[ys.length - 1] ? 'disabled' : ''} aria-label="Año siguiente">${ms('chevron_right')}</button></div></div>
      <div class="np-hchips"><button type="button" class="np-hchip${!_hmHabit ? ' on' : ''}" data-hh="">Todos</button>${habits.map(h => `<button type="button" class="np-hchip${sameId(h.id, _hmHabit) ? ' on' : ''}" data-hh="${esc(h.id)}">${esc(h.name)}</button>`).join('')}</div>
      <div class="np-hstats">
        <div><b>${st.cur}</b><span>${ms('local_fire_department')}racha actual</span></div>
        <div><b>${st.best}</b><span>${ms('military_tech')}mejor racha</span></div>
        <div><b>${yearDays ? Math.round(yearDone / yearDays * 100) : 0}%</b><span>${ms('calendar_month')}días activos ${_hmYear}</span></div>
        <div><b>${total}</b><span>${ms('task_alt')}palomitas</span></div>
      </div>
      <div class="hm-scroll"><div class="hm-wrap"><div class="hm-days"><span></span><span>L</span><span></span><span>M</span><span></span><span>V</span><span></span></div>
        <div><div class="hm-months" style="grid-template-columns:repeat(${w},var(--hm))">${monthsRow}</div><div class="hm-grid">${cols}</div></div></div></div>
      <div class="hm-legend"><span>Menos</span><i class="hm-c l0"></i><i class="hm-c l1"></i><i class="hm-c l2"></i><i class="hm-c l3"></i><i class="hm-c l4"></i><span>Más</span></div>
    </section>`;
  }
  function decorateHabits() {
    const content = document.getElementById('content'); if (!content || !(state.habits || []).length) return;
    content.querySelector('#npHeat')?.remove();
    const holder = document.createElement('div'); holder.innerHTML = heatmapHTML();
    const sec = holder.firstElementChild; if (!sec) return;
    const anchor = content.querySelector('.projects-card');
    anchor ? anchor.before(sec) : content.appendChild(sec);
    bindHeat(sec);
  }
  function bindHeat(sec) {
    sec.querySelectorAll('[data-hy]').forEach(b => b.addEventListener('click', () => { _hmYear += +b.dataset.hy; decorateHabits(); }));
    sec.querySelectorAll('[data-hh]').forEach(b => b.addEventListener('click', () => { _hmHabit = b.dataset.hh; decorateHabits(); }));
    const sc = sec.querySelector('.hm-scroll'), t = sec.querySelector('.hm-c.today');
    if (sc && t) sc.scrollLeft = Math.max(0, t.offsetLeft - sc.clientWidth * 0.75);
  }

  /* ═══════════════════════ 5. LABORATORIO DE APPS ═══════════════════════ */
  const PHASES = [
    {id: 'idea', label: 'Idea', icon: 'lightbulb', color: '#a78bfa'},
    {id: 'design', label: 'Diseño', icon: 'design_services', color: '#ff7ac6'},
    {id: 'dev', label: 'Desarrollo', icon: 'code', color: '#0a84ff'},
    {id: 'test', label: 'Pruebas', icon: 'bug_report', color: '#ff9f0a'},
    {id: 'live', label: 'En uso', icon: 'rocket_launch', color: '#34c759'},
    {id: 'pause', label: 'Pausada', icon: 'pause_circle', color: '#8e8e93'}
  ];
  const appsMode = () => local.get('np.apps.mode', 'map') === 'lab' ? 'lab' : 'map';
  const appsList = () => { try { return getApps(); } catch (e) { return []; } };
  const labOf = id => (state.lab || []).find(x => sameId(x.id, id));
  const labEnsure = a => { let l = labOf(a.id); if (!l) { l = {id: a.id, name: a.name, phase: a.status === 'done' ? 'live' : 'dev', version: '', roadmap: [], bugs: [], ideas: [], log: [], createdAt: iso()}; state.lab.push(l); } return l; };
  const phaseOf = (a, l) => PHASES.find(p => p.id === (l?.phase || (a.status === 'done' ? 'live' : 'dev'))) || PHASES[2];
  const labTouch = l => { l.updatedAt = iso(); save(); };
  const openCount = arr => (arr || []).filter(x => !x.done).length;
  const labPct = l => { const r = l?.roadmap || []; return r.length ? Math.round(r.filter(x => x.done).length / r.length * 100) : 0; };

  // Últimos commits de GitHub (repos públicos), con caché de 30 min
  const ghCache = {};
  async function ghCommits(repo) {
    if (!repo || /^https?:/.test(repo)) return null;
    const ck = 'np.gh.' + repo;
    try { const c = JSON.parse(sessionStorage.getItem(ck) || 'null'); if (c && Date.now() - c.t < 30 * 6e4) return c.d; } catch (e) {}
    if (ghCache[repo]) return ghCache[repo];
    ghCache[repo] = (async () => {
      try {
        const r = await fetch(`https://api.github.com/repos/${GH_USER}/${repo}/commits?per_page=6`, {headers: {Accept: 'application/vnd.github+json'}});
        if (!r.ok) return null;
        const j = await r.json();
        const d = (Array.isArray(j) ? j : []).map(c => ({msg: String(c.commit?.message || '').split('\n')[0], at: c.commit?.author?.date || c.commit?.committer?.date, url: c.html_url}));
        try { sessionStorage.setItem(ck, JSON.stringify({t: Date.now(), d})); } catch (e) {}
        return d;
      } catch (e) { return null; } finally { setTimeout(() => { delete ghCache[repo]; }, 1000); }
    })();
    return ghCache[repo];
  }

  function appsTabs(active) {
    return `<div class="np-seg np-apps-tabs" role="tablist"><button type="button" class="np-seg-b${active === 'map' ? ' on' : ''}" data-am="map">${ms('hub')}<span>Mapa</span></button><button type="button" class="np-seg-b${active === 'lab' ? ' on' : ''}" data-am="lab">${ms('science')}<span>Laboratorio</span></button></div>`;
  }
  function bindAppsTabs(root) {
    root.querySelectorAll('[data-am]').forEach(b => b.addEventListener('click', () => { if (b.dataset.am === appsMode()) return; local.set('np.apps.mode', b.dataset.am); buzz('tap'); renderAppsView(); }));
  }
  // Mapa (vista original): solo se agregan las pestañas
  function afterApps() {
    const content = document.getElementById('content'); if (!content || content.querySelector('.np-apps-tabs')) return;
    const top = content.querySelector('.ap-top') || content.firstElementChild;
    const t = document.createElement('div'); t.className = 'np-apps-tabs-row'; t.innerHTML = appsTabs('map');
    top ? top.after(t) : content.prepend(t);
    bindAppsTabs(t);
  }
  function renderLab() {
    const content = document.getElementById('content'); if (!content) return;
    content.style.padding = '';
    const apps = appsList();
    const labs = apps.map(a => ({a, l: labOf(a.id)}));
    const bugs = labs.reduce((s, x) => s + openCount(x.l?.bugs), 0), ideas = labs.reduce((s, x) => s + openCount(x.l?.ideas), 0);
    const inDev = labs.filter(x => ['design', 'dev', 'test'].includes(phaseOf(x.a, x.l).id)).length;
    content.innerHTML = `<div class="np-view np-lab">
      <div class="np-vhead"><div class="np-vtitle">${ms('science')}Apps</div></div>
      <div class="np-apps-tabs-row">${appsTabs('lab')}</div>
      <div class="np-kpis"><div><b>${apps.length}</b><span>apps</span></div><div><b>${inDev}</b><span>en desarrollo</span></div><div class="warn"><b>${bugs}</b><span>bugs abiertos</span></div><div><b>${ideas}</b><span>ideas</span></div></div>
      <div class="np-lab-grid">${labs.map(({a, l}) => labCard(a, l)).join('')}</div>
      <p class="np-muted np-center">Para agregar o quitar apps usa la pestaña «Mapa» → Editar.</p></div>`;
    bindAppsTabs(content);
    content.querySelectorAll('[data-lab]').forEach(c => c.addEventListener('click', e => {
      const ext = e.target.closest('[data-ext]'); if (ext) { e.stopPropagation(); window.open(ext.dataset.ext, '_blank', 'noopener'); return; }
      openLabDetail(c.dataset.lab);
    }));
    // commits en segundo plano
    labs.forEach(({a}) => ghCommits(a.repo).then(cs => {
      const el = content.querySelector(`[data-lab="${CSS.escape(a.id)}"] .np-lc-commit`); if (!el) return;
      el.innerHTML = cs && cs[0] ? `${ms('commit')}<span>${esc(cs[0].msg)}</span><small>${esc(ago(cs[0].at))}</small>` : `${ms('cloud_off')}<span class="np-dim">Sin datos de GitHub</span>`;
    }));
  }
  const appIco = a => { try { return appIconHTML(a); } catch (e) { return `<span class="ap-ico">${esc((a.name || '?')[0])}</span>`; } };
  function labCard(a, l) {
    const ph = phaseOf(a, l), pct = labPct(l), pj = l?.projectId ? projectById(l.projectId) : null;
    return `<article class="np-lcard" data-lab="${esc(a.id)}" tabindex="0" style="--ac:${esc(a.color || '#888')}">
      <div class="np-lc-top">${appIco(a)}<div class="np-lc-name"><b>${esc(a.name)}</b><span class="np-stchip" style="--st:${ph.color}">${ms(ph.icon)}${ph.label}</span></div>${ring(pct, a.color)}</div>
      <div class="np-lc-meta">${l?.version ? `<span>${ms('sell')}v${esc(String(l.version).replace(/^v/i, ''))}</span>` : ''}<span class="${openCount(l?.bugs) ? 'warn' : ''}">${ms('bug_report')}${openCount(l?.bugs)}</span><span>${ms('lightbulb')}${openCount(l?.ideas)}</span><span>${ms('map')}${(l?.roadmap || []).filter(x => x.done).length}/${(l?.roadmap || []).length}</span>${pj ? `<span>${ms('rocket_launch')}${esc(pj.name)}</span>` : ''}</div>
      <div class="np-lc-commit">${a.repo ? `${ms('sync')}<span class="np-dim">Revisando GitHub…</span>` : `${ms('link_off')}<span class="np-dim">Sin repo</span>`}</div>
      <div class="np-lc-acts">${appUrl(a) ? `<button type="button" class="np-mini" data-ext="${esc(appUrl(a))}">${ms('open_in_new')}Abrir</button>` : ''}${appRepoUrl(a) ? `<button type="button" class="np-mini" data-ext="${esc(appRepoUrl(a))}">${ms('code')}GitHub</button>` : ''}</div>
    </article>`;
  }
  function openLabDetail(appId) {
    const a = appsList().find(x => sameId(x.id, appId)); if (!a) return;
    let tab = 'res';
    sheet({title: a.name, icon: 'science', wide: true, cls: 'np-lab-sheet', onMount: api => {
      const draw = () => {
        const l = labOf(a.id), ph = phaseOf(a, l);
        const listTab = (key, ph_, ic) => {
          const arr = l?.[key] || [];
          return `<div class="np-add-row"><input class="np-input" data-add="${key}" placeholder="${ph_}" enterkeyhint="done"><button type="button" class="btn btn-primary btn-sm" data-addb="${key}">${ms('add')}</button></div>
            <div class="np-checklist">${arr.length ? arr.map(x => `<div class="np-ck${x.done ? ' done' : ''}"><label><input type="checkbox" data-ck="${key}|${esc(x.id)}" ${x.done ? 'checked' : ''}><span>${esc(x.text)}</span></label><small>${esc(ago(x.at))}</small><button type="button" class="np-x sm" data-rm="${key}|${esc(x.id)}" aria-label="Quitar">${ms('close')}</button></div>`).join('') : `<div class="np-muted np-pad">${ms(ic)} Nada todavía.</div>`}</div>`;
        };
        const T = [['res', 'Resumen', 'dashboard'], ['roadmap', 'Roadmap', 'map'], ['bugs', 'Bugs', 'bug_report'], ['ideas', 'Ideas', 'lightbulb'], ['log', 'Bitácora', 'history_edu']];
        api.body.innerHTML = `<div class="np-lab-head" style="--ac:${esc(a.color || '#888')}">${appIco(a)}<div><b>${esc(a.name)}</b><span class="np-stchip" style="--st:${ph.color}">${ms(ph.icon)}${ph.label}</span></div>${ring(labPct(l), a.color)}</div>
          <div class="np-seg np-lab-tabs">${T.map(([k, lb, ic]) => `<button type="button" class="np-seg-b${tab === k ? ' on' : ''}" data-tab="${k}">${ms(ic)}<span>${lb}${k === 'bugs' && openCount(l?.bugs) ? ` (${openCount(l.bugs)})` : ''}</span></button>`).join('')}</div>
          <div class="np-lab-pane">${tab === 'res' ? `
            <div class="np-phases">${PHASES.map(p => `<button type="button" class="np-st${ph.id === p.id ? ' on' : ''}" data-phase="${p.id}" style="--st:${p.color}">${ms(p.icon)}${p.label}</button>`).join('')}</div>
            <div class="np-form2">
              <label class="np-lbl">Versión<input class="np-input" data-f="version" value="${esc(l?.version || '')}" placeholder="1.0.0"></label>
              <label class="np-lbl">Proyecto de desarrollo<select class="np-input" data-f="projectId"><option value="">— Ninguno —</option>${(state.projects || []).map(p => `<option value="${esc(p.id)}"${sameId(p.id, l?.projectId) ? ' selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label>
            </div>
            <label class="np-lbl">Notas / stack / pendientes técnicos<textarea class="np-input" data-f="notes" rows="3" placeholder="Firebase, PWA, IA gratuita…">${esc(l?.notes || '')}</textarea></label>
            <div class="np-lab-links">${appUrl(a) ? `<a class="np-mini" href="${esc(appUrl(a))}" target="_blank" rel="noopener">${ms('open_in_new')}Abrir app</a>` : ''}${appRepoUrl(a) ? `<a class="np-mini" href="${esc(appRepoUrl(a))}" target="_blank" rel="noopener">${ms('code')}Repositorio</a>` : ''}${l?.projectId && projectById(l.projectId) ? `<button type="button" class="np-mini" data-openproj="${esc(l.projectId)}">${ms('rocket_launch')}Ver proyecto</button>` : `<button type="button" class="np-mini" data-mkproj>${ms('add')}Crear proyecto de desarrollo</button>`}</div>
            <div class="np-psec-h sub">${ms('commit')}<b>Últimos cambios en GitHub</b></div><div class="np-commits">${a.repo ? `<div class="np-muted np-pad">Cargando…</div>` : '<div class="np-muted np-pad">Esta app no tiene repo.</div>'}</div>`
          : tab === 'roadmap' ? listTab('roadmap', 'Siguiente paso del roadmap…', 'map')
          : tab === 'bugs' ? listTab('bugs', 'Describe el bug…', 'bug_report')
          : tab === 'ideas' ? listTab('ideas', 'Nueva idea para la app…', 'lightbulb')
          : `<div class="np-add-row"><input class="np-input" data-add="log" placeholder="¿Qué hiciste hoy en esta app?" enterkeyhint="done"><button type="button" class="btn btn-primary btn-sm" data-addb="log">${ms('add')}</button></div>
             <div class="np-log">${(l?.log || []).length ? l.log.map(x => `<div class="np-log-it"><i></i><div><span>${esc(x.text)}</span><small>${esc(new Date(x.at).toLocaleDateString('es-MX', {day: 'numeric', month: 'short', year: 'numeric'}))}</small></div><button type="button" class="np-x sm" data-rm="log|${esc(x.id)}" aria-label="Quitar">${ms('close')}</button></div>`).join('') : '<div class="np-muted np-pad">Tu bitácora de desarrollo aparecerá aquí.</div>'}</div>`}</div>`;
        bind();
        if (tab === 'res' && a.repo) ghCommits(a.repo).then(cs => {
          const box = api.body.querySelector('.np-commits'); if (!box) return;
          box.innerHTML = cs && cs.length ? cs.map(c => `<a class="np-commit" href="${esc(c.url)}" target="_blank" rel="noopener">${ms('commit')}<span>${esc(c.msg)}</span><small>${esc(ago(c.at))}</small></a>`).join('') : '<div class="np-muted np-pad">No se pudo leer GitHub (el repo puede ser privado o no hay conexión).</div>';
        });
      };
      const bind = () => {
        const B = api.body;
        B.querySelectorAll('[data-tab]').forEach(b => b.addEventListener('click', () => { tab = b.dataset.tab; draw(); }));
        B.querySelectorAll('[data-phase]').forEach(b => b.addEventListener('click', () => {
          const l = labEnsure(a), old = l.phase; l.phase = b.dataset.phase;
          if (old !== l.phase) l.log.unshift({id: nid(), text: `Fase: ${PHASES.find(p => p.id === l.phase).label}`, at: iso()});
          labTouch(l); buzz('tap'); draw();
        }));
        B.querySelectorAll('[data-f]').forEach(inp => inp.addEventListener('change', () => {
          const l = labEnsure(a), f = inp.dataset.f, v = inp.value.trim(), old = l[f];
          if (v) l[f] = v; else delete l[f];
          if (f === 'version' && v && v !== old) l.log.unshift({id: nid(), text: `Versión ${v}`, at: iso()});
          labTouch(l); if (f !== 'notes') draw();
        }));
        const addItem = key => {
          const inp = B.querySelector(`[data-add="${key}"]`); const v = inp?.value.trim(); if (!v) return;
          const l = labEnsure(a); (l[key] = l[key] || []).unshift({id: nid(), text: v, done: false, at: iso()});
          labTouch(l); buzz('tap'); draw(); setTimeout(() => api.body.querySelector(`[data-add="${key}"]`)?.focus(), 30);
        };
        B.querySelectorAll('[data-addb]').forEach(b => b.addEventListener('click', () => addItem(b.dataset.addb)));
        B.querySelectorAll('[data-add]').forEach(i => i.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); addItem(i.dataset.add); } }));
        B.querySelectorAll('[data-ck]').forEach(c => c.addEventListener('change', () => {
          const [key, id] = c.dataset.ck.split('|'); const l = labEnsure(a); const it = (l[key] || []).find(x => String(x.id) === id); if (!it) return;
          it.done = c.checked; if (c.checked) { it.doneAt = iso(); if (key === 'bugs') l.log.unshift({id: nid(), text: `Bug resuelto: ${it.text}`, at: iso()}); if (key === 'roadmap') l.log.unshift({id: nid(), text: `Completado: ${it.text}`, at: iso()}); } else delete it.doneAt;
          labTouch(l); draw();
        }));
        B.querySelectorAll('[data-rm]').forEach(b => b.addEventListener('click', () => {
          const [key, id] = b.dataset.rm.split('|'); const l = labEnsure(a); l[key] = (l[key] || []).filter(x => String(x.id) !== id); labTouch(l); draw();
        }));
        B.querySelector('[data-openproj]')?.addEventListener('click', e => { api.close(); openProjectDetail(e.currentTarget.dataset.openproj); });
        B.querySelector('[data-mkproj]')?.addEventListener('click', () => {
          const l = labEnsure(a);
          const p = {id: nid(), name: a.name, desc: 'Desarrollo de ' + a.name, icon: 'code', color: a.color || '#0a84ff', motion: 'glow', status: 'active', start: ymd(new Date()), tasks: (l.roadmap || []).filter(x => !x.done).map(x => ({title: x.text, done: false})), createdAt: iso()};
          state.projects.unshift(p); l.projectId = p.id; labTouch(l); try { refreshProjectsBehind(); updateStats(); } catch (e) {}
          say('🚀 Proyecto creado con tu roadmap'); draw();
        });
      };
      draw();
    }, onClose: () => setTimeout(() => { if (curView() === 'apps' && appsMode() === 'lab') renderLab(); }, 60)});
  }

  /* ═══════════════════════ 6a. METAS DEL AÑO ═══════════════════════ */
  const AREAS = [
    {id: 'arte', label: 'Arte y tatuajes', icon: 'brush', color: '#DC143C'},
    {id: 'trading', label: 'Trading', icon: 'candlestick_chart', color: '#FFD700'},
    {id: 'dev', label: 'Apps y desarrollo', icon: 'code', color: '#0a84ff'},
    {id: 'salud', label: 'Salud y cuerpo', icon: 'favorite', color: '#34c759'},
    {id: 'dinero', label: 'Dinero', icon: 'savings', color: '#00A86B'},
    {id: 'familia', label: 'Familia y relaciones', icon: 'diversity_1', color: '#ff7ac6'},
    {id: 'mente', label: 'Mente y aprendizaje', icon: 'psychology', color: '#a78bfa'},
    {id: 'personal', label: 'Personal', icon: 'self_improvement', color: '#ff9f0a'}
  ];
  const areaOf = g => AREAS.find(a => a.id === g.area) || AREAS[AREAS.length - 1];
  const defaultYear = () => { const d = new Date(); return d.getMonth() >= 10 ? d.getFullYear() + 1 : d.getFullYear(); };
  let _goalYear = defaultYear();
  const goalProjects = g => (state.projects || []).filter(p => sameId(p.goalId, g.id));
  function goalProgress(g) {
    if (g.done) return 100;
    const ps = goalProjects(g);
    const tasks = ps.flatMap(p => p.tasks || []);
    if (tasks.length) return Math.round(tasks.filter(t => t.done).length / tasks.length * 100);
    if (ps.length) return Math.round(ps.filter(p => p.status === 'done').length / ps.length * 100);
    return Math.max(0, Math.min(100, +g.progress || 0));
  }
  const goalsOfYear = y => (state.goals || []).filter(g => (+g.year || defaultYear()) === y);
  const touchGoal = g => { g.updatedAt = iso(); save(); };

  function renderGoals() {
    const content = document.getElementById('content'); if (!content) return;
    content.style.padding = '';
    const gs = goalsOfYear(_goalYear);
    const avg = gs.length ? Math.round(gs.reduce((s, g) => s + goalProgress(g), 0) / gs.length) : 0;
    const now = new Date(), end = new Date(_goalYear, 11, 31), startY = new Date(_goalYear, 0, 1);
    const daysLeft = Math.max(0, Math.ceil((end - now) / 864e5) + 1);
    const yearPct = now < startY ? 0 : now > end ? 100 : Math.round((now - startY) / (end - startY) * 100);
    const years = [...new Set([defaultYear(), new Date().getFullYear(), ...(state.goals || []).map(g => +g.year).filter(Boolean)])].sort();
    content.innerHTML = `<div class="np-view np-goals">
      <div class="np-vhead"><div class="np-vtitle">${ms('flag')}Metas ${_goalYear}</div>
        <div class="np-vh-r"><div class="np-yr">${years.length > 1 ? years.map(y => `<button type="button" class="np-yr-b${y === _goalYear ? ' on' : ''}" data-gy="${y}">${y}</button>`).join('') : ''}</div><button class="btn btn-primary" id="npNewGoal">+ Meta</button></div></div>
      <section class="np-ghero">
        ${ring(avg, 'var(--np-tint)')}
        <div class="np-gh-txt"><b>${gs.length ? `${gs.filter(g => g.done || goalProgress(g) >= 100).length} de ${gs.length} metas cumplidas` : 'Escribe tus metas del año'}</b>
          <span>${now < startY ? `Faltan ${Math.ceil((startY - now) / 864e5)} días para que empiece ${_goalYear}. Buen momento para planearlo.` : now > end ? `${_goalYear} ya terminó.` : `Quedan ${daysLeft} días · llevas ${yearPct}% del año`}</span>
          <div class="np-gh-year">${bar(yearPct, 'var(--text3, #888)')}<small>Tiempo del año</small>${bar(avg)}<small>Avance de tus metas</small></div></div>
      </section>
      ${gs.length ? `<div class="np-ggrid">${gs.map(goalCard).join('')}</div>` : `<div class="np-empty big">${ms('emoji_events', 'np-empty-i')}<b>¿Qué quieres lograr en ${_goalYear}?</b><span>Escribe una meta y la IA te ayuda a dividirla en proyectos y tareas para irla cumpliendo durante el año.</span>
        <div class="np-area-pick">${AREAS.map(a => `<button type="button" class="np-hchip" data-quick-area="${a.id}" style="--st:${a.color}">${ms(a.icon)}${a.label}</button>`).join('')}</div></div>`}
    </div>`;
    content.querySelectorAll('[data-gy]').forEach(b => b.addEventListener('click', () => { _goalYear = +b.dataset.gy; renderGoals(); }));
    content.querySelector('#npNewGoal').addEventListener('click', () => editGoal(null));
    content.querySelectorAll('[data-quick-area]').forEach(b => b.addEventListener('click', () => editGoal(null, b.dataset.quickArea)));
    content.querySelectorAll('[data-goal]').forEach(c => { c.addEventListener('click', () => openGoal(c.dataset.goal)); c.addEventListener('keydown', e => { if (e.key === 'Enter') openGoal(c.dataset.goal); }); });
  }
  function goalCard(g) {
    const a = areaOf(g), pct = goalProgress(g), ps = goalProjects(g), tasks = ps.flatMap(p => p.tasks || []);
    return `<article class="np-gcard${g.done ? ' done' : ''}" data-goal="${esc(g.id)}" tabindex="0" style="--gc:${esc(g.color || a.color)}">
      <div class="np-gc-top"><span class="np-gc-emoji">${g.emoji ? esc(g.emoji) : ms(a.icon)}</span><span class="np-stchip" style="--st:${esc(g.color || a.color)}">${ms(a.icon)}${a.label}</span>${ring(pct, g.color || a.color)}</div>
      <h3>${esc(g.title)}</h3>${g.why ? `<p>${esc(String(g.why).slice(0, 120))}</p>` : ''}
      <div class="np-gc-meta"><span>${ms('rocket_launch')}${ps.length} proyecto${ps.length === 1 ? '' : 's'}</span><span>${ms('checklist')}${tasks.filter(t => t.done).length}/${tasks.length}</span>${g.target ? `<span>${ms('event')}${esc(fmtShort(g.target))}</span>` : ''}${g.done ? `<span class="ok">${ms('verified')}Cumplida</span>` : ''}</div>
    </article>`;
  }
  const SWATCH = ['#FFD700', '#DC143C', '#00A86B', '#0a84ff', '#a78bfa', '#ff7ac6', '#ff9f0a', '#34c759', '#38d9ff', '#F5F0E8'];
  function editGoal(id, presetArea) {
    const g = id ? goalById(id) : null;
    let area = g?.area || presetArea || 'personal', color = g?.color || '';
    sheet({title: g ? 'Editar meta' : 'Nueva meta', icon: 'flag', onMount: api => {
      api.body.innerHTML = `<div class="np-gform">
        <div class="np-row2"><input class="np-input np-emoji-in" data-f="emoji" maxlength="4" placeholder="🎯" value="${esc(g?.emoji || '')}" aria-label="Emoji"><input class="np-input" data-f="title" placeholder="Ej. Llenar mi agenda de tatuajes grandes" value="${esc(g?.title || '')}" aria-label="Meta"></div>
        <label class="np-lbl">¿Por qué es importante para ti?<textarea class="np-input" data-f="why" rows="2" placeholder="Lo que te motiva…">${esc(g?.why || '')}</textarea></label>
        <div class="np-lbl">Área</div><div class="np-area-pick">${AREAS.map(a => `<button type="button" class="np-hchip${a.id === area ? ' on' : ''}" data-area="${a.id}" style="--st:${a.color}">${ms(a.icon)}${a.label}</button>`).join('')}</div>
        <div class="np-form2"><label class="np-lbl">Año<input class="np-input" type="number" data-f="year" min="2024" max="2040" value="${esc(g?.year || _goalYear)}"></label><label class="np-lbl">Fecha objetivo<input class="np-input" type="date" data-f="target" value="${esc(g?.target || '')}"></label></div>
        <div class="np-lbl">Color</div><div class="np-swatches">${SWATCH.map(c => `<button type="button" class="np-sw${c === color ? ' on' : ''}" data-c="${c}" style="background:${c}" aria-label="Color ${c}"></button>`).join('')}</div>
        ${g && !goalProjects(g).length ? `<label class="np-lbl">Avance manual: <b data-pv>${+g.progress || 0}%</b><input type="range" min="0" max="100" step="5" data-f="progress" value="${+g.progress || 0}"></label><small class="np-muted">Cuando la meta tenga proyectos, el avance se calcula solo con sus tareas.</small>` : ''}
        <div class="np-sh-foot">${g ? `<button type="button" class="btn btn-ghost" data-del style="color:var(--red)">${ms('delete')}Eliminar</button>` : '<span></span>'}<button type="button" class="btn btn-primary" data-save>${g ? 'Guardar' : 'Crear meta'}</button></div></div>`;
      const B = api.body;
      B.querySelectorAll('[data-area]').forEach(b => b.addEventListener('click', () => { area = b.dataset.area; B.querySelectorAll('[data-area]').forEach(x => x.classList.toggle('on', x === b)); }));
      B.querySelectorAll('[data-c]').forEach(b => b.addEventListener('click', () => { color = color === b.dataset.c ? '' : b.dataset.c; B.querySelectorAll('[data-c]').forEach(x => x.classList.toggle('on', x.dataset.c === color)); }));
      B.querySelector('[data-f="progress"]')?.addEventListener('input', e => { B.querySelector('[data-pv]').textContent = e.target.value + '%'; });
      const f = k => B.querySelector(`[data-f="${k}"]`)?.value?.trim() || '';
      B.querySelector('[data-save]').addEventListener('click', () => {
        const title = f('title'); if (!title) { B.querySelector('[data-f="title"]').focus(); say('Escribe tu meta'); return; }
        const data = {title, emoji: f('emoji'), why: f('why'), area, year: +f('year') || _goalYear, target: f('target'), color};
        if (B.querySelector('[data-f="progress"]')) data.progress = +f('progress') || 0;
        let goal = g;
        if (g) Object.assign(g, data); else { goal = {id: nid(), ...data, createdAt: iso()}; state.goals.unshift(goal); }
        Object.keys(goal).forEach(k => { if (goal[k] === '') delete goal[k]; });
        touchGoal(goal); buzz('success'); api.close();
        _goalYear = goal.year;
        if (curView() === 'goals') renderGoals();
        if (!g) setTimeout(() => openGoal(goal.id, true), 280);
      });
      B.querySelector('[data-del]')?.addEventListener('click', () => {
        if (!confirmAsk(`¿Eliminar la meta «${g.title}»? Sus proyectos se quedan y, si la recuperas (30 días en la papelera), vuelven a quedar unidos.`)) return;
        try { addToTrash('goal', g); } catch (e) {}
        state.goals = state.goals.filter(x => x !== g);
        // Los proyectos conservan el vínculo: si restauras la meta desde la papelera, vuelven a quedar unidos.
        save(); api.close(); say('🗑️ Meta movida a la papelera'); if (curView() === 'goals') renderGoals();
      });
      if (!g) setTimeout(() => B.querySelector('[data-f="title"]').focus(), 150);
    }});
  }
  function openGoal(id, fresh) {
    const g = goalById(id); if (!g) return;
    sheet({title: g.title, icon: 'flag', wide: true, onClose: () => { if (curView() === 'goals') renderGoals(); }, onMount: api => {
      const draw = () => {
        const a = areaOf(g), pct = goalProgress(g), ps = goalProjects(g);
        api.setTitle(g.title);
        api.body.innerHTML = `<div class="np-gd-head" style="--gc:${esc(g.color || a.color)}"><span class="np-gc-emoji big">${g.emoji ? esc(g.emoji) : ms(a.icon)}</span><div><span class="np-stchip" style="--st:${esc(g.color || a.color)}">${ms(a.icon)}${a.label} · ${esc(g.year || '')}</span>${g.why ? `<p>${esc(g.why)}</p>` : ''}${g.target ? `<small>${ms('event')}Objetivo: ${esc(fmtLong(g.target))}</small>` : ''}</div>${ring(pct, g.color || a.color)}</div>
          ${fresh && !ps.length ? `<div class="np-ai-hint">${ms('auto_awesome')}<span>¿Quieres que la IA divida esta meta en proyectos y tareas?</span></div>` : ''}
          <div class="np-gd-acts"><button type="button" class="btn btn-primary" data-ai>${ms('auto_awesome')}Dividir con IA</button><button type="button" class="btn btn-ghost" data-newp>${ms('add')}Proyecto</button><button type="button" class="btn btn-ghost" data-linkp>${ms('link')}Vincular</button></div>
          <div class="np-psec-h">${ms('rocket_launch')}<b>Proyectos de esta meta</b><span class="np-count">${ps.length}</span></div>
          ${ps.length ? `<div class="np-gplist">${ps.map(p => { const s = statusOf(p), pp = progressOf(p), t = p.tasks || [];
            return `<div class="np-gprow" data-pid="${esc(p.id)}" role="button" tabindex="0"><span class="np-bc-ico" style="--pc:${esc(p.color || s.color)}">${pIcon(p)}</span><div><b>${esc(p.name)}</b><small>${s.label} · ${t.filter(x => x.done).length}/${t.length} tareas${p.due ? ' · entrega ' + esc(fmtShort(p.due)) : ''}</small>${bar(pp, s.color)}</div><button type="button" class="np-x sm" data-unl="${esc(p.id)}" aria-label="Quitar de la meta" title="Quitar de la meta">${ms('link_off')}</button></div>`; }).join('')}</div>` : `<div class="np-muted np-pad">Aún no hay proyectos. Usa «Dividir con IA» o crea uno.</div>`}
          <div class="np-sh-foot"><button type="button" class="btn btn-ghost" data-hist>${ms('history')}Historial</button><button type="button" class="btn btn-ghost" data-done>${ms(g.done ? 'undo' : 'verified')}${g.done ? 'Reabrir' : 'Marcar cumplida'}</button><button type="button" class="btn btn-ghost" data-edit>${ms('edit')}Editar</button></div>`;
        const B = api.body;
        B.querySelector('[data-ai]').addEventListener('click', () => aiBreakdown(g, draw));
        B.querySelector('[data-newp]').addEventListener('click', () => {
          const name = prompt('Nombre del proyecto para «' + g.title + '»:'); if (!name || !name.trim()) return;
          state.projects.unshift({id: nid(), name: name.trim(), desc: '', icon: 'rocket_launch', color: g.color || a.color, motion: 'glow', status: 'active', goalId: g.id, start: ymd(new Date()), tasks: [], createdAt: iso()});
          save(); try { refreshProjectsBehind(); updateStats(); } catch (e) {} draw();
        });
        B.querySelector('[data-linkp]').addEventListener('click', () => pickFrom({
          title: 'Vincular proyecto a la meta', icon: 'link', empty: 'No hay proyectos libres',
          items: (state.projects || []).filter(p => !sameId(p.goalId, g.id)).map(p => ({id: p.id, label: p.name, icon: 'rocket_launch', sub: p.goalId ? 'en otra meta' : statusOf(p).label})),
          onPick: pid => { const p = projectById(pid); if (p) { p.goalId = g.id; p.updatedAt = iso(); save(); try { refreshProjectsBehind(); } catch (e) {} draw(); } }
        }));
        B.querySelectorAll('[data-pid]').forEach(r => r.addEventListener('click', e => { if (e.target.closest('[data-unl]')) return; api.close(); openProjectDetail(r.dataset.pid); }));
        B.querySelectorAll('[data-unl]').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); const p = projectById(b.dataset.unl); if (p) { delete p.goalId; p.updatedAt = iso(); save(); draw(); } }));
        B.querySelector('[data-edit]').addEventListener('click', () => { api.close(); setTimeout(() => editGoal(g.id), 260); });
        B.querySelector('[data-hist]').addEventListener('click', () => openHistory('goals', g.id, g.title));
        B.querySelector('[data-done]').addEventListener('click', () => { g.done = !g.done; if (g.done) { g.doneAt = iso(); say('🏆 ¡Meta cumplida!'); buzz('success'); } else delete g.doneAt; touchGoal(g); draw(); });
      };
      draw();
    }});
  }
  function parseJSON(txt) {
    const s = String(txt || '').replace(/```json|```/g, '');
    const a = s.indexOf('{'), b = s.lastIndexOf('}');
    if (a < 0 || b <= a) throw new Error('sin JSON');
    return JSON.parse(s.slice(a, b + 1));
  }
  // IA gratuita de la app (window.__npAI solo se usa en pruebas)
  const askAI = (...a) => (window.__npAI || callAI)(...a);
  function aiBreakdown(g, after) {
    if (typeof callAI !== 'function') { say('La IA no está disponible'); return; }
    const y = +g.year || _goalYear, today = ymd(new Date());
    sheet({title: 'Dividir con IA', icon: 'auto_awesome', wide: true, onMount: async api => {
      api.body.innerHTML = `<div class="np-ai-load"><span class="np-spin"></span><b>Cortex está armando tu plan…</b><span>${esc(g.title)}</span></div>`;
      const prompt = `Meta para el año ${y}: "${g.title}".${g.why ? ` Por qué: ${g.why}.` : ''} Área: ${areaOf(g).label}.${g.target ? ` Fecha objetivo: ${g.target}.` : ''}
Contexto: soy Víctor, tatuador profesional (estilo neo-japonés / new school) en Veracruz, México; también hago trading de cripto y desarrollo apps (PWA con Firebase). Hoy es ${today}.
Divide la meta en 2 a 5 proyectos concretos, repartidos a lo largo del año, cada uno con 3 a 7 tareas accionables y cortas (verbo al inicio). Fechas realistas dentro de ${y} (o desde hoy si ${y} ya empezó).
Responde SOLO con JSON válido, sin texto extra, con esta forma exacta:
{"projects":[{"name":"...","desc":"una frase","start":"YYYY-MM-DD","due":"YYYY-MM-DD","tasks":["...","..."]}]}`;
      let plan;
      try {
        const txt = await askAI(prompt, 'Eres un coach de productividad experto en planeación anual. Respondes en español de México y SOLO con JSON válido.', {maxTokens: 1400, temperature: 0.5});
        plan = parseJSON(txt);
        if (!Array.isArray(plan.projects) || !plan.projects.length) throw new Error('vacío');
      } catch (e) {
        api.body.innerHTML = `<div class="np-empty">${ms('cloud_off', 'np-empty-i')}<b>No pude generar el plan</b><span>La IA no respondió bien. Revisa tu conexión e inténtalo otra vez.</span><button type="button" class="btn btn-primary" data-retry>Reintentar</button></div>`;
        api.body.querySelector('[data-retry]').addEventListener('click', () => { api.close(); setTimeout(() => aiBreakdown(g, after), 260); });
        return;
      }
      const okDate = s => /^\d{4}-\d{2}-\d{2}$/.test(String(s || '')) ? s : '';
      const ps = plan.projects.slice(0, 6).map(p => ({name: String(p.name || '').trim().slice(0, 80), desc: String(p.desc || '').trim().slice(0, 200), start: okDate(p.start), due: okDate(p.due), tasks: (Array.isArray(p.tasks) ? p.tasks : []).map(t => String(typeof t === 'string' ? t : t?.title || '').trim().slice(0, 140)).filter(Boolean).slice(0, 10), on: true})).filter(p => p.name);
      api.body.innerHTML = `<p class="np-muted">Revisa el plan. Desmarca lo que no quieras y edita los nombres si hace falta.</p>
        <div class="np-plan">${ps.map((p, i) => `<div class="np-plan-p"><label class="np-plan-h"><input type="checkbox" data-pi="${i}" checked><input class="np-input" data-pn="${i}" value="${esc(p.name)}"></label>
          <div class="np-plan-d">${p.start || p.due ? `${ms('date_range')}${esc(fmtShort(p.start))} → ${esc(fmtShort(p.due))}` : ''}${p.desc ? ` · ${esc(p.desc)}` : ''}</div>
          <ul>${p.tasks.map(t => `<li>${esc(t)}</li>`).join('')}</ul></div>`).join('')}</div>
        <div class="np-sh-foot"><button type="button" class="btn btn-ghost" data-again>${ms('refresh')}Otra propuesta</button><button type="button" class="btn btn-primary" data-create>${ms('check')}Crear proyectos</button></div>`;
      const B = api.body;
      B.querySelector('[data-again]').addEventListener('click', () => { api.close(); setTimeout(() => aiBreakdown(g, after), 260); });
      B.querySelector('[data-create]').addEventListener('click', () => {
        let n = 0; const color = g.color || areaOf(g).color;
        ps.forEach((p, i) => {
          if (!B.querySelector(`[data-pi="${i}"]`).checked) return;
          const name = B.querySelector(`[data-pn="${i}"]`).value.trim() || p.name;
          const proj = {id: nid(), name, desc: p.desc, icon: 'rocket_launch', color, motion: 'glow', status: n === 0 ? 'active' : 'idea', goalId: g.id, tasks: p.tasks.map(t => ({title: t, done: false})), createdAt: iso()};
          if (p.start) proj.start = p.start; if (p.due) proj.due = p.due;
          state.projects.push(proj); n++;
        });
        if (!n) { say('Marca al menos un proyecto'); return; }
        touchGoal(g); try { refreshProjectsBehind(); updateStats(); } catch (e) {}
        buzz('success'); say(`🚀 ${n} proyecto${n === 1 ? '' : 's'} creado${n === 1 ? '' : 's'} para tu meta`);
        api.close(); after && after();
      });
    }});
  }

  /* ═══════════════════════ 6b. REVISIÓN SEMANAL ═══════════════════════ */
  const mondayOf = d => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };
  let _revWeek = null;
  const weekId = mon => 'w-' + ymd(mon);
  const inRange = (t, a, b) => { if (!t) return false; const x = new Date(t).getTime(); return x >= a.getTime() && x < b.getTime(); };
  function weekStats(mon) {
    const end = new Date(mon); end.setDate(end.getDate() + 7);
    const now = new Date(), upto = now < end ? now : end;
    const elapsed = Math.max(1, Math.min(7, Math.ceil((upto - mon) / 864e5)));
    const tasksDone = [];
    (state.projects || []).forEach(p => (p.tasks || []).forEach(t => { if (t.done && inRange(t.doneAt, mon, end)) tasksDone.push({t, p}); }));
    const hab = (state.habits || []).map(h => {
      const days = []; for (let i = 0; i < 7; i++) { const d = new Date(mon); d.setDate(d.getDate() + i); d.setHours(12); days.push({k: habitKey(d), future: d > now}); }
      const done = days.filter(x => (h.logs || []).includes(x.k)).length;
      return {h, days, done};
    });
    const habTotal = hab.length * elapsed, habDone = hab.reduce((s, x) => s + x.done, 0);
    const notes = (state.notes || []).filter(n => inRange(n.createdAt, mon, end)).length;
    const diary = (state.diary || []).filter(e => { const d = parseYmd(e.date); return d && d >= mon && d < end; }).length;
    const bugs = (state.lab || []).reduce((s, l) => s + (l.bugs || []).filter(b => b.done && inRange(b.doneAt, mon, end)).length, 0);
    const projTouched = new Set(tasksDone.map(x => x.p.id)).size;
    const inbox = (state.inbox || []).length;
    return {end, tasksDone, hab, habPct: habTotal ? Math.round(habDone / habTotal * 100) : 0, notes, diary, bugs, projTouched, inbox};
  }
  const MOODS = [['😣', 'Difícil'], ['😕', 'Regular'], ['🙂', 'Bien'], ['😄', 'Muy bien'], ['🔥', 'Increíble']];
  function renderReview() {
    const content = document.getElementById('content'); if (!content) return;
    content.style.padding = '';
    const curMon = mondayOf(new Date());
    const mon = _revWeek ? new Date(_revWeek) : curMon;
    const isCur = mon.getTime() === curMon.getTime();
    const st = weekStats(mon), id = weekId(mon), rv = (state.reviews || []).find(r => r.id === id);
    const sun = new Date(mon); sun.setDate(sun.getDate() + 6);
    const label = `${mon.getDate()} ${MONTHS[mon.getMonth()]} – ${sun.getDate()} ${MONTHS[sun.getMonth()]} ${sun.getFullYear()}`;
    const byProj = {}; st.tasksDone.forEach(({t, p}) => { (byProj[p.id] = byProj[p.id] || {p, ts: []}).ts.push(t); });
    const focus = rv?.focus || ['', '', ''];
    const past = (state.reviews || []).filter(r => r.id !== id).sort((a, b) => String(b.id).localeCompare(String(a.id))).slice(0, 12);
    content.innerHTML = `<div class="np-view np-review">
      <div class="np-vhead"><div class="np-vtitle">${ms('insights')}Revisión semanal</div>
        <div class="np-yr"><button type="button" class="np-icon-btn" data-wk="-7" aria-label="Semana anterior">${ms('chevron_left')}</button><b>${esc(label)}</b><button type="button" class="np-icon-btn" data-wk="7" ${isCur ? 'disabled' : ''} aria-label="Semana siguiente">${ms('chevron_right')}</button></div></div>
      ${rv ? `<div class="np-saved-badge">${ms('task_alt')}Revisión guardada ${esc(ago(rv.updatedAt || rv.createdAt))}</div>` : isCur ? `<div class="np-ai-hint">${ms('event_repeat')}<span>Cada domingo tómate 10 minutos: mira tu semana, escribe qué salió bien y elige tus 3 enfoques de la próxima.</span></div>` : ''}
      <div class="np-kpis six">
        <div><b>${st.tasksDone.length}</b><span>${ms('task_alt')}tareas hechas</span></div>
        <div><b>${st.habPct}%</b><span>${ms('local_fire_department')}hábitos</span></div>
        <div><b>${st.projTouched}</b><span>${ms('rocket_launch')}proyectos avanzados</span></div>
        <div><b>${st.notes}</b><span>${ms('description')}notas nuevas</span></div>
        <div><b>${st.diary}</b><span>${ms('menu_book')}días de diario</span></div>
        <div class="${st.inbox ? 'warn' : ''}"><b>${st.inbox}</b><span>${ms('inbox')}en la bandeja</span></div>
      </div>
      <div class="np-rv-grid">
        <section class="np-card"><div class="np-psec-h">${ms('task_alt')}<b>Lo que completaste</b></div>
          ${Object.values(byProj).length ? Object.values(byProj).map(({p, ts}) => `<div class="np-rv-proj"><b>${esc(p.name)}</b><ul>${ts.slice(0, 6).map(t => `<li>${esc(t.title)}</li>`).join('')}${ts.length > 6 ? `<li class="np-dim">+${ts.length - 6} más</li>` : ''}</ul></div>`).join('') : '<div class="np-muted np-pad">Sin tareas completadas registradas esta semana.</div>'}
          ${st.bugs ? `<div class="np-rv-proj"><b>${ms('bug_report')}${st.bugs} bug${st.bugs === 1 ? '' : 's'} resuelto${st.bugs === 1 ? '' : 's'} en el laboratorio</b></div>` : ''}</section>
        <section class="np-card"><div class="np-psec-h">${ms('local_fire_department')}<b>Hábitos de la semana</b></div>
          ${st.hab.length ? `<div class="np-rv-hab">${st.hab.map(({h, days, done}) => `<div class="np-rv-hrow"><span>${esc(h.name)}</span><div>${days.map(d => `<i class="${(h.logs || []).includes(d.k) ? 'on' : d.future ? 'fut' : ''}"></i>`).join('')}</div><small>${done}/7</small></div>`).join('')}</div>` : '<div class="np-muted np-pad">No tienes hábitos aún.</div>'}</section>
      </div>
      <section class="np-card np-rv-form">
        <div class="np-psec-h">${ms('edit_note')}<b>Tu reflexión</b></div>
        <div class="np-lbl">¿Cómo te sentiste esta semana?</div>
        <div class="np-moods">${MOODS.map(([e, l], i) => `<button type="button" class="np-mood${rv?.mood === i + 1 ? ' on' : ''}" data-mood="${i + 1}" aria-label="${l}"><span>${e}</span><small>${l}</small></button>`).join('')}</div>
        <label class="np-lbl">¿Qué salió bien?<textarea class="np-input" data-r="wins" rows="3" placeholder="Logros, avances, momentos buenos…">${esc(rv?.wins || '')}</textarea></label>
        <label class="np-lbl">¿Qué se atoró o qué mejorarías?<textarea class="np-input" data-r="blockers" rows="3" placeholder="Lo que no salió, distracciones, pendientes…">${esc(rv?.blockers || '')}</textarea></label>
        <div class="np-lbl">Tus 3 enfoques para la próxima semana</div>
        <div class="np-focus">${[0, 1, 2].map(i => `<div class="np-focus-row"><span>${i + 1}</span><input class="np-input" data-focus="${i}" value="${esc(focus[i] || '')}" placeholder="${['Lo más importante', 'Segundo enfoque', 'Tercer enfoque'][i]}"></div>`).join('')}</div>
        ${rv?.ai ? `<div class="np-ai-out">${ms('auto_awesome')}<div>${esc(rv.ai).replace(/\n/g, '<br>')}</div></div>` : ''}
        <div class="np-sh-foot"><button type="button" class="btn btn-ghost" data-ai>${ms('auto_awesome')}Resumen de Cortex</button><button type="button" class="btn btn-primary" data-save>${ms('save')}${rv ? 'Actualizar revisión' : 'Guardar revisión'}</button></div>
      </section>
      ${past.length ? `<section class="np-card"><div class="np-psec-h">${ms('history')}<b>Revisiones anteriores</b></div><div class="np-rv-past">${past.map(r => `<button type="button" class="np-rv-pi" data-goweek="${esc(r.id.slice(2))}"><span>${r.mood ? MOODS[r.mood - 1][0] : '📝'}</span><div><b>Semana del ${esc(fmtShort(r.id.slice(2)))}</b><small>${r.stats ? `${r.stats.tasks} tareas · ${r.stats.habPct}% hábitos` : ''}${(r.focus || []).filter(Boolean).length ? ' · ' + esc(r.focus.filter(Boolean)[0]) : ''}</small></div>${ms('chevron_right')}</button>`).join('')}</div></section>` : ''}
    </div>`;
    let mood = rv?.mood || 0;
    const B = content;
    B.querySelectorAll('[data-wk]').forEach(b => b.addEventListener('click', () => { const d = new Date(mon); d.setDate(d.getDate() + +b.dataset.wk); _revWeek = d.getTime() >= curMon.getTime() ? null : d.getTime(); renderReview(); }));
    B.querySelectorAll('[data-goweek]').forEach(b => b.addEventListener('click', () => { const d = parseYmd(b.dataset.goweek); _revWeek = d ? d.getTime() : null; renderReview(); scrollTo({top: 0, behavior: 'smooth'}); }));
    B.querySelectorAll('[data-mood]').forEach(b => b.addEventListener('click', () => { mood = +b.dataset.mood; B.querySelectorAll('[data-mood]').forEach(x => x.classList.toggle('on', x === b)); buzz('tap'); }));
    const collect = () => {
      const r = (state.reviews || []).find(x => x.id === id) || {id, createdAt: iso()};
      r.week = ymd(mon); r.mood = mood || undefined;
      r.wins = B.querySelector('[data-r="wins"]').value.trim(); r.blockers = B.querySelector('[data-r="blockers"]').value.trim();
      r.focus = [0, 1, 2].map(i => B.querySelector(`[data-focus="${i}"]`).value.trim());
      r.stats = {tasks: st.tasksDone.length, habPct: st.habPct, notes: st.notes, diary: st.diary, projects: st.projTouched};
      Object.keys(r).forEach(k => r[k] === undefined && delete r[k]);
      return r;
    };
    const store = r => { r.updatedAt = iso(); if (!state.reviews.includes(r)) state.reviews.unshift(r); save(); };
    B.querySelector('[data-save]').addEventListener('click', () => { store(collect()); buzz('success'); say('📊 Revisión guardada'); renderReview(); });
    B.querySelector('[data-ai]').addEventListener('click', async e => {
      if (typeof callAI !== 'function') return say('La IA no está disponible');
      const btn = e.currentTarget; btn.disabled = true; btn.innerHTML = `<span class="np-spin sm"></span>Pensando…`;
      const r = collect();
      const done = st.tasksDone.slice(0, 25).map(({t, p}) => `- ${t.title} (${p.name})`).join('\n') || '(ninguna)';
      const habs = st.hab.map(({h, done: d}) => `- ${h.name}: ${d}/7`).join('\n') || '(sin hábitos)';
      const goals = goalsOfYear(new Date().getFullYear()).concat(goalsOfYear(defaultYear())).map(g => `- ${g.title}: ${goalProgress(g)}%`).join('\n') || '(sin metas)';
      const prompt = `Haz mi revisión semanal (${label}). Tareas completadas:\n${done}\nHábitos:\n${habs}\nMetas:\n${goals}\nNotas nuevas: ${st.notes}. Días de diario: ${st.diary}. Capturas sin procesar en la bandeja: ${st.inbox}.\nLo que salió bien: ${r.wins || '-'}\nLo que se atoró: ${r.blockers || '-'}\nMis enfoques: ${r.focus.filter(Boolean).join('; ') || '-'}\n\nDame: 1) un resumen honesto en 2-3 frases, 2) un patrón que notes, 3) 3 sugerencias concretas para la próxima semana. Breve, cálido y directo. Sin markdown pesado, usa viñetas con «•».`;
      try {
        const txt = await askAI(prompt, 'Eres Cortex, el asistente de Nova Hub de Víctor (tatuador, trader y desarrollador en Veracruz). Hablas en español de México, cálido, directo y breve.', {maxTokens: 700});
        r.ai = String(txt || '').replace(/\*\*/g, '').trim();
        store(r); renderReview();
      } catch (err) { say('No pude generar el resumen'); btn.disabled = false; btn.innerHTML = `${ms('auto_awesome')}Resumen de Cortex`; }
    });
  }

  /* ═══════════════════════ 7a. NEGRO PURO Y COLOR DE ACENTO ═══════════════════════ */
  function applyLook() {
    const s = S(), root = document.documentElement;
    root.classList.toggle('np-oled', !!s.oled);
    root.classList.toggle('np-accent-all', !!s.accentAll);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta && s.oled) meta.setAttribute('content', '#000000');
  }
  applyLook();

  /* ═══════════════════════ 7b. DASHBOARD TIPO BENTO ═══════════════════════ */
  const TILES = [
    {id: 'hoy', label: 'Hoy', icon: 'wb_sunny', size: 'm'},
    {id: 'briefing', label: 'Briefing diario', icon: 'newspaper', size: 'm'},
    {id: 'captura', label: 'Captura rápida', icon: 'bolt', size: 'm'},
    {id: 'enfoque', label: 'Enfoque (tareas)', icon: 'target', size: 'm'},
    {id: 'agenda', label: 'Agenda de hoy', icon: 'event', size: 's'},
    {id: 'habitos', label: 'Hábitos de hoy', icon: 'local_fire_department', size: 's'},
    {id: 'metas', label: 'Metas del año', icon: 'flag', size: 'm'},
    {id: 'proyectos', label: 'Proyectos activos', icon: 'rocket_launch', size: 'm'},
    {id: 'racha', label: 'Mapa de calor', icon: 'grid_on', size: 's'},
    {id: 'notas', label: 'Notas recientes', icon: 'description', size: 's'},
    {id: 'lab', label: 'Laboratorio', icon: 'science', size: 's'},
    {id: 'revision', label: 'Revisión semanal', icon: 'insights', size: 's'},
    {id: 'trading', label: 'Veredicto de trading', icon: 'candlestick_chart', size: 's'}
  ];
  const isBento = () => S().dashLayout === 'bento';
  const bentoCfg = () => {
    const c = S().bento && Array.isArray(S().bento.order) ? S().bento : {order: TILES.map(t => t.id), off: [], size: {}};
    // Una tarjeta nueva entra junto a su vecina de fábrica (no hasta el final) y respeta el orden que ya elegiste.
    TILES.forEach((t, i) => { if (!c.order.includes(t.id)) c.order.splice(i ? c.order.indexOf(TILES[i - 1].id) + 1 : 0, 0, t.id); });
    c.order = c.order.filter(id => TILES.some(t => t.id === id)); c.off = c.off || []; c.size = c.size || {};
    return c;
  };
  const setBento = c => { S().bento = c; save(); };
  const greet = () => { const h = new Date().getHours(); return h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches'; };
  const todayY = () => ymd(new Date());

  function pendingTasks() {
    const out = [];
    (state.projects || []).filter(p => p.status !== 'done' && p.status !== 'pause').forEach(p => (p.tasks || []).forEach((t, i) => { if (!t.done) out.push({p, t, i}); }));
    const td = todayY();
    return out.sort((a, b) => (a.t.due || '9') .localeCompare(b.t.due || '9') || (a.p.status === 'active' ? -1 : 1) - (b.p.status === 'active' ? -1 : 1)).map(x => ({...x, late: x.t.due && x.t.due < td}));
  }
  function agendaToday() {
    const td = todayY(), out = [];
    (state.events || []).forEach(e => { if (e.date === td) out.push({time: e.start || '', title: e.title, icon: 'event'}); });
    try { (gcal.events || []).forEach(e => { if (e.date === td) out.push({time: e.start || '', title: e.title, icon: gcal.isTattoo(e) ? 'brush' : 'event', tattoo: gcal.isTattoo(e)}); }); } catch (e) {}
    (state.reminders || []).forEach(r => { if (String(r.datetime || '').slice(0, 10) === td) out.push({time: String(r.datetime).slice(11, 16), title: r.title, icon: 'notifications'}); });
    return out.sort((a, b) => String(a.time).localeCompare(String(b.time)));
  }
  function miniHeat() {
    const DAY = 864e5, n = (state.habits || []).length || 1, cnt = {};
    (state.habits || []).forEach(h => (h.logs || []).forEach(k => { cnt[k] = (cnt[k] || 0) + 1; }));
    const now = new Date(), end = new Date(now.getTime()), start = new Date(end.getTime() - (16 * 7 - 1) * DAY - ((end.getDay() + 6) % 7 === 6 ? 0 : 0));
    const first = new Date(start.getTime() - ((start.getDay() + 6) % 7) * DAY);
    let cols = '';
    for (let d = first; d <= end;) {
      let c = '';
      for (let r = 0; r < 7; r++, d = new Date(d.getTime() + DAY)) {
        const k = habitKey(d), v = cnt[k] || 0, l = d > end ? 'f' : !v ? 0 : v / n >= 1 ? 4 : v / n >= .66 ? 3 : v / n >= .33 ? 2 : 1;
        c += `<i class="hm-c l${l}"></i>`;
      }
      cols += `<div class="hm-col">${c}</div>`;
    }
    const all = new Set(Object.keys(cnt));
    return {html: `<div class="hm-grid mini">${cols}</div>`, st: streaks(k => !!cnt[k], all)};
  }
  const tileShell = (t, size, inner, go_) => `<section class="np-tile s-${size}" data-tile="${t.id}" ${go_ ? `data-go="${go_}"` : ''}><header>${ms(t.icon)}<b>${t.label}</b>${go_ ? `<button type="button" class="np-tile-go" data-go="${go_}" aria-label="Abrir">${ms('arrow_outward')}</button>` : ''}</header><div class="np-tile-b">${inner}</div></section>`;
  // Briefing resumido para el Bento: clima, saludo y un titular por tema. Completo, en su sección.
  const wxIcon = d => { d = String(d || '').toLowerCase(); return /torment/.test(d) ? 'thunderstorm' : /lluvi|llovi|chubas/.test(d) ? 'rainy' : /niev|graniz/.test(d) ? 'weather_snowy' : /niebla|neblina/.test(d) ? 'foggy' : /parcial|algo|medio|poco/.test(d) ? 'partly_cloudy_day' : /nub/.test(d) ? 'cloud' : 'sunny'; };
  function briefTile(size) {
    const b = (state.briefingHistory || [])[0], now = new Date();
    if (!b || b.date !== todayY()) {
      const off = S().briefingAuto === false, early = now.getHours() * 60 + now.getMinutes() < 510;
      return `<div class="np-bf-wait"><p>${off ? 'El briefing automático está apagado.' : early ? 'Tu briefing llega hoy a las 8:30.' : 'Aún no llega tu briefing de hoy.'}</p><button type="button" class="np-mini" data-bfgen>${ms('auto_awesome')}Generar ahora</button></div>`;
    }
    const s = dedupeBriefSections(b.sections || {}), w = b.weather || {}, first = l => (l || [])[0]?.titulo;
    const rows = [
      ['event', 'Evento', first(s.orizaba), s.orizaba?.[0]?.cuando], ['public', 'Mundo', first(s.noticias)], ['smart_toy', 'IA', first(s.ia?.puntos) || s.ia?.resumen],
      ['location_on', 'Orizaba y Veracruz', first(s.local)], ['brush', 'Idea de tatuaje', s.tatuaje?.titulo], ['lightbulb', 'Tecnología', first(s.tech)]
    ].filter(x => x[2]).slice(0, size === 'l' ? 6 : size === 's' ? 0 : 3);
    return `<div class="np-bf"><div class="np-bf-top">${w.ok ? `<div class="np-bf-wx">${ms(wxIcon(w.desc))}<b>${esc(w.tempC)}°</b><small>${esc(w.maxC)}° / ${esc(w.minC)}°<br>Lluvia ${esc(w.rainPct)}%</small></div>` : ''}<p>${esc(s.saludo || 'Tu briefing de hoy está listo.')}</p></div>
      ${rows.length ? `<ul>${rows.map(([ic, l, t, k]) => `<li title="${esc(l)}">${ms(ic)}<b>${esc(t)}</b>${k ? `<small>${esc(k)}</small>` : ''}</li>`).join('')}</ul>` : ''}</div>`;
  }
  // Llegó o cambió el briefing con el dashboard abierto: solo se repintan sus tarjetas (no se pierde lo que estés escribiendo).
  function refreshBriefTiles() {
    if (!isBento() || curView() !== 'dashboard') return;
    const c = bentoCfg();
    ['hoy', 'briefing', 'trading'].forEach(id => { const el = document.querySelector(`#content .np-tile[data-tile="${id}"] .np-tile-b`); if (el) el.innerHTML = TILE_HTML[id](c.size[id] || TILES.find(t => t.id === id).size); });
    bindBriefTile();
  }
  function bindBriefTile() {
    document.querySelector('#content [data-bfgen]')?.addEventListener('click', async e => {
      const btn = e.currentTarget; btn.disabled = true; btn.innerHTML = `<span class="np-spin sm"></span>Preparando…`;
      try { await generateBriefing(); say('Briefing listo'); } catch (err) { console.warn('[NOVA HUB] briefing', err); say('No pude generar el briefing. Intenta de nuevo.'); }
      refreshBriefTiles();
    });
  }
  const TILE_HTML = {
    briefing: briefTile,
    hoy: () => {
      const b = (state.briefingHistory || [])[0];
      const d = new Date(), name = esc(S().username || 'Víctor');
      return `<div class="np-hoy"><div class="np-hoy-d"><b>${d.getDate()}</b><span>${['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'][d.getDay()]}<br>${MONTHS[d.getMonth()]}</span></div><div><h2>${greet()}, ${name}</h2><p>${b && b.date === todayY() && b.sections ? esc(String(b.sections.reflexion || b.sections.reflection || b.sections.frase || '').slice(0, 140)) || 'Tu briefing de hoy está listo.' : 'Un paso a la vez. Hoy cuenta.'}</p></div></div>`;
    },
    captura: () => `<form class="np-cap" data-cap><input class="np-input" placeholder="Idea, tarea, recordatorio… cae en tu Bandeja" aria-label="Captura rápida" enterkeyhint="send"><button type="submit" class="btn btn-primary" aria-label="Guardar">${ms('arrow_upward')}</button></form><small class="np-muted">${(state.inbox || []).length ? `${(state.inbox || []).length} en la Bandeja` : 'Tu bandeja está vacía ✨'}</small>`,
    enfoque: () => { const ts = pendingTasks().slice(0, 5); return ts.length ? `<div class="np-tlist">${ts.map(x => `<label class="np-tl-it${x.late ? ' late' : ''}"><input type="checkbox" data-tk="${esc(x.p.id)}|${x.i}"><span>${esc(x.t.title)}<small>${esc(x.p.name)}${x.t.due ? ' · ' + esc(fmtShort(x.t.due)) : ''}</small></span></label>`).join('')}</div>` : `<div class="np-muted">Sin tareas pendientes 🎉</div>`; },
    agenda: () => { const a = agendaToday(); return a.length ? `<div class="np-ag">${a.slice(0, 5).map(x => `<div class="np-ag-it${x.tattoo ? ' tat' : ''}"><span>${esc(x.time || '—')}</span>${ms(x.icon)}<b>${esc(x.title)}</b></div>`).join('')}</div>` : `<div class="np-muted">Día libre en la agenda</div>`; },
    habitos: () => { const hs = state.habits || [], k = habitKey(new Date()); return hs.length ? `<div class="np-hab-t">${hs.slice(0, 6).map(h => `<button type="button" class="np-hab-b${(h.logs || []).includes(k) ? ' on' : ''}" data-hab="${esc(h.id)}">${ms((h.logs || []).includes(k) ? 'check_circle' : 'radio_button_unchecked')}<span>${esc(h.name)}</span></button>`).join('')}</div>` : `<div class="np-muted">Crea tu primer hábito</div>`; },
    metas: () => { const y = defaultYear(), gs = goalsOfYear(new Date().getFullYear()).length ? goalsOfYear(new Date().getFullYear()) : goalsOfYear(y); return gs.length ? `<div class="np-gmini">${gs.slice(0, 4).map(g => `<div><span>${g.emoji ? esc(g.emoji) : ms(areaOf(g).icon)}</span><b>${esc(g.title)}</b>${bar(goalProgress(g), g.color || areaOf(g).color)}<small>${goalProgress(g)}%</small></div>`).join('')}</div>` : `<div class="np-muted">Escribe tus metas de ${y} y divídelas con IA.</div>`; },
    proyectos: () => { const ps = (state.projects || []).filter(p => (p.status || 'active') === 'active').slice(0, 4); return ps.length ? `<div class="np-gmini">${ps.map(p => `<div data-openp="${esc(p.id)}"><span class="np-bc-ico" style="--pc:${esc(p.color || 'var(--np-tint)')}">${pIcon(p)}</span><b>${esc(p.name)}</b>${bar(progressOf(p), p.color)}<small>${progressOf(p)}%</small></div>`).join('')}</div>` : `<div class="np-muted">Sin proyectos activos</div>`; },
    racha: () => { const m = miniHeat(); return `<div class="np-rmini"><div><b>${m.st.cur}</b><small>días de racha</small></div>${m.html}</div>`; },
    notas: () => { const ns = (state.notes || []).slice().sort((a, b) => String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || ''))).slice(0, 4); return ns.length ? `<div class="np-nlist">${ns.map(n => noteRow(n, false)).join('')}</div>` : `<div class="np-muted">Sin notas</div>`; },
    lab: () => { const apps = appsList(), labs = apps.map(a => ({a, l: labOf(a.id)})); const bugs = labs.reduce((s, x) => s + openCount(x.l?.bugs), 0); const dev = labs.filter(x => ['design', 'dev', 'test'].includes(phaseOf(x.a, x.l).id)); return `<div class="np-labmini"><div><b>${dev.length}</b><small>en desarrollo</small></div><div class="${bugs ? 'warn' : ''}"><b>${bugs}</b><small>bugs abiertos</small></div></div><div class="np-lab-icons">${dev.slice(0, 6).map(x => appIco(x.a)).join('')}</div>`; },
    revision: () => { const mon = mondayOf(new Date()), rv = (state.reviews || []).find(r => r.id === weekId(mon)); const st = weekStats(mon); const dow = new Date().getDay(); return rv ? `<div class="np-rvmini">${ms('task_alt')}<span>Revisión hecha. Enfoque: <b>${esc((rv.focus || []).filter(Boolean)[0] || '—')}</b></span></div>` : `<div class="np-rvmini">${ms(dow === 0 || dow === 1 ? 'notification_important' : 'insights')}<span>${dow === 0 ? '<b>Hoy toca tu revisión semanal.</b>' : `Esta semana: <b>${st.tasksDone.length}</b> tareas · <b>${st.habPct}%</b> hábitos`}</span></div>`; },
    trading: () => { const b = (state.briefingHistory || []).find(x => x.market); const m = b?.market; return m ? `<div class="np-trade"><span class="bf-mkt-v ${m.verdict === 'LONG' ? 'long' : m.verdict === 'SHORT' ? 'short' : 'wait'}">${esc(m.verdict)}</span><small>${esc(String(m.line || '').slice(0, 110))}</small></div>` : `<div class="np-muted">El veredicto llega con tu briefing de las 8:30.</div>`; }
  };
  const TILE_GO = {briefing: 'briefing', enfoque: 'projects', agenda: 'calendar', habitos: 'habits', metas: 'goals', proyectos: 'projects', racha: 'habits', notas: 'notes', lab: 'apps', revision: 'review', trading: 'briefing', captura: 'inbox'};
  function renderBento() {
    const content = document.getElementById('content'); if (!content) return;
    content.style.padding = '';
    document.body.classList.add('np-bento-on');
    const c = bentoCfg();
    const tiles = c.order.filter(id => !c.off.includes(id)).map(id => TILES.find(t => t.id === id));
    content.innerHTML = `<div class="np-view np-bento"><div class="np-bgrid">${tiles.map(t => { try { return tileShell(t, c.size[t.id] || t.size, TILE_HTML[t.id](c.size[t.id] || t.size), TILE_GO[t.id]); } catch (e) { console.error(e); return ''; } }).join('')}</div>
      <button type="button" class="np-mini np-bento-cfg">${ms('tune')}Personalizar dashboard</button></div>`;
    const B = content;
    B.querySelectorAll('.np-tile-go,[data-go]').forEach(b => b.addEventListener('click', e => {
      if (e.target.closest('input,button:not(.np-tile-go),label,form,[data-openp],[data-note]')) return;
      if (b.matches('section') && e.target.closest('.np-tile-go')) return;
      const v = b.dataset.go; if (v === 'apps') local.set('np.apps.mode', 'lab');
      go(v);
    }));
    B.querySelector('[data-cap]')?.addEventListener('submit', e => {
      e.preventDefault(); const inp = e.target.querySelector('input'), v = inp.value.trim(); if (!v) return;
      try { if (window.NovaFlow && NovaFlow.capture) NovaFlow.capture(v, 'dashboard'); else { (state.inbox = state.inbox || []).unshift({id: nid(), text: v, createdAt: iso(), source: 'dashboard'}); save(); } } catch (err) { (state.inbox = state.inbox || []).unshift({id: nid(), text: v, createdAt: iso()}); save(); }
      inp.value = ''; buzz('success'); say('📥 Guardado en la Bandeja'); try { window.NovaFlow && NovaFlow.updateBadge(); } catch (_) {}
      const sm = e.target.parentElement.querySelector('small'); if (sm) sm.textContent = `${(state.inbox || []).length} en la Bandeja`;
    });
    B.querySelectorAll('[data-tk]').forEach(cb => cb.addEventListener('change', () => {
      const [pid, i] = cb.dataset.tk.split('|'); const p = projectById(pid); const t = p?.tasks?.[+i]; if (!t) return;
      t.done = cb.checked; p.updatedAt = iso(); try { addXP(10); celebrateIfProjectDone(p); } catch (e) {}
      save(); buzz('success'); cb.closest('.np-tl-it').classList.add('gone'); setTimeout(renderBento, 380); try { updateStats(); } catch (e) {}
    }));
    B.querySelectorAll('[data-hab]').forEach(b => b.addEventListener('click', () => {
      const h = (state.habits || []).find(x => sameId(x.id, b.dataset.hab)); if (!h) return;
      const k = habitKey(new Date()); h.logs = h.logs || [];
      if (h.logs.includes(k)) h.logs = h.logs.filter(x => x !== k); else { h.logs.push(k); try { addXP(10); } catch (e) {} buzz('success'); }
      save(); renderBento(); try { updateStats(); } catch (e) {}
    }));
    B.querySelectorAll('[data-openp]').forEach(r => r.addEventListener('click', e => { e.stopPropagation(); openProjectDetail(r.dataset.openp); }));
    B.querySelectorAll('[data-note]').forEach(r => r.addEventListener('click', e => { e.stopPropagation(); openNoteDetail(r.dataset.note); }));
    bindBriefTile();
    B.querySelector('.np-bento-cfg').addEventListener('click', openBentoCfg);
  }
  function bentoCfgHTML() {
    const c = bentoCfg();
    return `<div class="np-bcfg">${c.order.map((id, i) => { const t = TILES.find(x => x.id === id); const sz = c.size[id] || t.size; const on = !c.off.includes(id);
      return `<div class="np-bcfg-r${on ? '' : ' off'}" data-id="${id}">${ms(t.icon)}<span>${t.label}</span>
        <div class="np-seg xs">${[['s', 'Chico'], ['m', 'Mediano'], ['l', 'Grande']].map(([k, l]) => `<button type="button" class="np-seg-b${sz === k ? ' on' : ''}" data-size="${k}" title="${l}"><span>${k.toUpperCase()}</span></button>`).join('')}</div>
        <button type="button" class="np-icon-btn" data-mv="-1" ${i === 0 ? 'disabled' : ''} aria-label="Subir">${ms('arrow_upward')}</button><button type="button" class="np-icon-btn" data-mv="1" ${i === c.order.length - 1 ? 'disabled' : ''} aria-label="Bajar">${ms('arrow_downward')}</button>
        <label class="toggle-sw"><input type="checkbox" data-on ${on ? 'checked' : ''}><span class="slider"></span></label></div>`; }).join('')}</div>`;
  }
  function bindBentoCfg(root, redraw) {
    root.querySelectorAll('.np-bcfg-r').forEach(r => {
      const id = r.dataset.id;
      r.querySelectorAll('[data-size]').forEach(b => b.addEventListener('click', () => { const c = bentoCfg(); c.size[id] = b.dataset.size; setBento(c); redraw(); }));
      r.querySelectorAll('[data-mv]').forEach(b => b.addEventListener('click', () => { const c = bentoCfg(), i = c.order.indexOf(id), j = i + +b.dataset.mv; if (j < 0 || j >= c.order.length) return; [c.order[i], c.order[j]] = [c.order[j], c.order[i]]; setBento(c); redraw(); }));
      r.querySelector('[data-on]').addEventListener('change', e => { const c = bentoCfg(); c.off = c.off.filter(x => x !== id); if (!e.target.checked) c.off.push(id); setBento(c); redraw(); });
    });
  }
  function openBentoCfg() {
    sheet({title: 'Personalizar dashboard', icon: 'tune', onClose: () => { if (curView() === 'dashboard') renderDashboard(); }, onMount: api => {
      const draw = () => {
        api.body.innerHTML = `<p class="np-muted">Prende o apaga tarjetas, cambia su tamaño (Chico, Mediano, Grande) y su orden.</p>${bentoCfgHTML()}
          <div class="np-sh-foot"><button type="button" class="btn btn-ghost" data-reset>${ms('restart_alt')}Restablecer</button><button type="button" class="btn btn-ghost" data-classic>${ms('dashboard')}Volver al clásico</button></div>`;
        bindBentoCfg(api.body, draw);
        api.body.querySelector('[data-reset]').addEventListener('click', () => { delete S().bento; save(); draw(); });
        api.body.querySelector('[data-classic]').addEventListener('click', () => { S().dashLayout = 'classic'; save(); api.close(); });
      };
      draw();
    }});
  }

  /* ═══════════════════════ 7c. SECCIONES EN AJUSTES ═══════════════════════ */
  function settingsSections(wrap) {
    if (!wrap) return;
    const s = S();
    const look = document.createElement('div'); look.className = 'settings-section';
    look.innerHTML = `<h3>🌑 Negro puro y color</h3>
      <div class="settings-row"><div><div class="settings-label">Negro puro (OLED)</div><div class="settings-desc">Fondo 100% negro: se ve brutal en tu pantalla AMOLED y ahorra batería.</div></div><label class="toggle-sw"><input type="checkbox" id="npOled" ${s.oled ? 'checked' : ''}><span class="slider"></span></label></div>
      <div class="settings-row"><div><div class="settings-label">Usar mi color en toda la app</div><div class="settings-desc">Botones, pestañas y resaltados toman tu color de acento (también en Minimal Glass).</div></div><label class="toggle-sw"><input type="checkbox" id="npAccAll" ${s.accentAll ? 'checked' : ''}><span class="slider"></span></label></div>
      <div class="settings-row"><div><div class="settings-label">Color personalizado</div><div class="settings-desc">Elige cualquier color, además de los de la lista.</div></div><label class="np-colorpick" style="--c:${esc(s.accentColor || '#7c6af7')}"><input type="color" id="npAccPick" value="${esc(/^#[0-9a-f]{6}$/i.test(s.accentColor || '') ? s.accentColor : '#7c6af7')}" aria-label="Color de acento"><span></span><b>${esc((s.accentColor || '#7c6af7').toUpperCase())}</b></label></div>`;
    const accent = [...wrap.querySelectorAll('.settings-section')].find(x => /Color de acento/.test(x.querySelector('h3')?.textContent || ''));
    accent ? accent.after(look) : wrap.appendChild(look);
    look.querySelector('#npOled').addEventListener('change', e => { s.oled = e.target.checked; applyLook(); save(); say(s.oled ? '🌑 Negro puro activado' : 'Negro puro desactivado'); });
    look.querySelector('#npAccAll').addEventListener('change', e => { s.accentAll = e.target.checked; applyLook(); save(); });
    const pick = look.querySelector('#npAccPick');
    pick.addEventListener('input', e => { const v = e.target.value; try { applyAccent(v); } catch (_) {} look.querySelector('.np-colorpick').style.setProperty('--c', v); look.querySelector('.np-colorpick b').textContent = v.toUpperCase(); });
    pick.addEventListener('change', () => { save(); say('🎨 Color actualizado'); });

    const dash = document.createElement('div'); dash.className = 'settings-section';
    const drawDash = () => {
      const bento = isBento();
      dash.innerHTML = `<h3>🍱 Diseño del Dashboard</h3>
        <div class="np-layouts"><button type="button" class="np-layout${!bento ? ' on' : ''}" data-lay="classic"><span class="np-lay-prev classic"><i></i><i></i><i></i><i></i></span><b>Clásico</b><small>Paneles y widgets de siempre</small></button>
        <button type="button" class="np-layout${bento ? ' on' : ''}" data-lay="bento"><span class="np-lay-prev bento"><i></i><i></i><i></i><i></i><i></i></span><b>Bento</b><small>Tarjetas de distintos tamaños, todo de un vistazo</small></button></div>
        ${bento ? `<div class="settings-desc" style="margin:12px 0 6px">Tarjetas del Bento</div>${bentoCfgHTML()}` : ''}`;
      dash.querySelectorAll('[data-lay]').forEach(b => b.addEventListener('click', () => { S().dashLayout = b.dataset.lay; save(); buzz('tap'); drawDash(); say(b.dataset.lay === 'bento' ? '🍱 Dashboard Bento activado' : 'Dashboard clásico'); }));
      if (bento) bindBentoCfg(dash, drawDash);
    };
    drawDash();
    const widgets = [...wrap.querySelectorAll('.settings-section')].find(x => /Widgets/.test(x.querySelector('h3')?.textContent || ''));
    widgets ? widgets.before(dash) : wrap.appendChild(dash);

    const hist = document.createElement('div'); hist.className = 'settings-section';
    hist.innerHTML = `<h3>🕘 Historial de versiones</h3><div class="settings-row"><div><div class="settings-label">${(state.history || []).length} versiones guardadas</div><div class="settings-desc">Cada vez que editas una nota, proyecto o meta, la versión anterior se guarda 30 días. Lo que borras va a la papelera, también 30 días.</div></div><button type="button" class="btn btn-ghost btn-sm" id="npHistAll">Ver</button></div>`;
    const trash = [...wrap.querySelectorAll('.settings-section')].find(x => /Papelera/.test(x.querySelector('h3')?.textContent || ''));
    trash ? trash.after(hist) : wrap.appendChild(hist);
    hist.querySelector('#npHistAll').addEventListener('click', () => openHistory(null));
  }

  /* ═══════════════════════ API PÚBLICA ═══════════════════════ */
  window.NovaPro = {
    beforeSave, refreshSeen, openHistory,
    decorateProject, decorateNote, decorateHabits,
    projectsMode, mountProjSwitch, renderProjectsAlt,
    appsMode, afterApps, renderLab,
    isBento, renderBento, refreshBriefTiles, settingsSections, applyLook,
    openGoal, editGoal,
    views: {goals: renderGoals, review: renderReview}
  };
  // Si la app ya está en una de las vistas nuevas al cargar (p. ej. al recargar), dibújala.
  setTimeout(() => { const v = curView(); if (v === 'goals' || v === 'review') NovaPro.views[v](); else if (v === 'dashboard' && isBento()) renderBento(); }, 0);
})();
