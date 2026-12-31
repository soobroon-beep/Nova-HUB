/* ════════════════════════════════════════════════════════════════════
   NOVA HUB · Barra lateral izquierda (PC, tema Minimal claro u oscuro)
   Junta en un solo lugar perfil, Crear, secciones, Zelda, Ajustes y tema.
   No duplica nada: mueve los mismos botones que ya usa la app y los regresa
   a su sitio en el celular y en los temas Clásico y Agenda.
   ════════════════════════════════════════════════════════════════════ */
(() => {
  const $ = id => document.getElementById(id), root = document.documentElement;
  const dock = $('novaFloatingDock'), av = $('avatarEl'), crear = $('novaCreateFab'), menu = $('novaCreateMenu'), side = $('sidebar');
  if (!dock || !av || !crear || !side) return;
  const pc = matchMedia('(min-width:901px)'), casa = av.parentElement, original = [...dock.childNodes];
  const GRUPOS = [['Hoy', ['dashboard', 'inbox', 'calendar', 'reminders', 'briefing']], ['Mis cosas', ['notes', 'projects', 'diary']], ['Mi avance', ['habits', 'goals', 'review']], ['Más', ['apps', 'relax']]];
  const ms = n => `<span class="material-symbols-outlined" aria-hidden="true">${n}</span>`;
  const el = (cls, html, tag = 'div') => { const e = document.createElement(tag); e.className = cls; if (html) e.innerHTML = html; return e; };
  const fila = (key, label, icon, fn) => { const b = el('nova-dock-item', ms(icon), 'button'); b.type = 'button'; b.dataset.lat = key; b.dataset.tip = label; b.setAttribute('aria-label', label); b.addEventListener('click', fn); return b; };

  /* Perfil: tu foto, tu nombre y si todo está guardado */
  const perfil = el('lat-perfil', `<span class="lat-foto"></span><span class="lat-yo"><b></b><small><i></i><span></span></small></span>${ms('unfold_more')}`);
  perfil.title = 'Tu cuenta';
  perfil.addEventListener('click', e => { if (av.contains(e.target)) return; e.stopPropagation(); av.click(); });

  /* Secciones por grupo (los mismos botones de la barra) */
  const nav = el('lat-nav');
  GRUPOS.forEach(([nombre, vistas]) => { const g = el('lat-grupo', `<h2>${nombre}</h2>`); g.dataset.g = nombre; nav.append(g); g._v = vistas; });

  /* Zelda, Ajustes, tema y nivel */
  const zelda = el('lat-zelda', '<span id="latZelda"></span><span class="lat-yo"><b>Zelda</b><small>Pregúntale lo que sea</small></span>');
  zelda.addEventListener('click', e => { const f = zelda.querySelector('.px-peek'); if (f && !f.contains(e.target)) f.click(); });
  const ajustes = fila('settings', 'Ajustes', 'settings', () => side.querySelector('[data-view="settings"]')?.click());
  const tema = fila('theme', 'Modo claro', 'light_mode', () => $('themeToggle')?.click());
  const nivel = el('lat-nivel', '<span></span><i><i></i></i>');
  const pie = el('lat-pie'); pie.append(zelda, ajustes, tema, nivel);

  const texto = (n, t) => { if (n.textContent !== t) n.textContent = t; };
  function datos() {
    texto(perfil.querySelector('b'), state.settings.username || 'Víctor');
    const dot = perfil.querySelector('small i'), cls = ($('syncDot')?.className || '').replace('sync-dot', '').trim(); if (dot.className !== cls) dot.className = cls;
    texto(perfil.querySelector('small span'), $('syncLabel')?.textContent || '');
    const claro = root.dataset.theme === 'light' || root.dataset.studio === 'light', t = claro ? 'Modo oscuro' : 'Modo claro';
    if (tema.dataset.tip !== t) { tema.dataset.tip = t; tema.setAttribute('aria-label', t); tema.firstElementChild.textContent = claro ? 'dark_mode' : 'light_mode'; }
    texto(nivel.firstElementChild, `Nivel ${$('userLevelDisplay')?.textContent || 1} · ${$('userXpDisplay')?.textContent || 0} de ${$('userNextXpDisplay')?.textContent || 100} XP`);
    nivel.querySelector('i i').style.width = $('userXpBar')?.style.width || '0%';
    const v = side.querySelector('.nav-item.active')?.dataset.view || 'dashboard';
    if (root.dataset.vista !== v) root.dataset.vista = v;
    ajustes.classList.toggle('active', v === 'settings');
    v === 'settings' ? ajustes.setAttribute('aria-current', 'page') : ajustes.removeAttribute('aria-current');
  }

  let puesta = false;
  function acomodar() {
    const va = pc.matches && ['light', 'dark'].includes(root.dataset.studio);
    if (va !== puesta) {
      puesta = va; root.classList.toggle('con-lateral', va);
      if (va) {
        nav.querySelectorAll('.lat-grupo').forEach(g => g._v.forEach(v => { const b = original.find(n => n.dataset?.dock === v); if (b) g.append(b); }));
        perfil.querySelector('.lat-foto').append(av);
        dock.replaceChildren(perfil, crear, nav, pie);
      } else {
        dock.replaceChildren(...original); casa.append(av); menu ? menu.before(crear) : document.body.append(crear);
      }
      dispatchEvent(new Event('resize'));   // Zelda y el botón Crear recalculan su lugar
    }
    if (va) datos();
  }
  pc.addEventListener?.('change', acomodar);
  const mo = new MutationObserver(acomodar);
  mo.observe(root, {attributes: true, attributeFilter: ['data-studio', 'data-theme']});
  mo.observe(side, {subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class', 'style']});
  mo.observe($('greetingText'), {childList: true, characterData: true, subtree: true});   // cambia cuando cambias tu nombre
  acomodar();
})();
