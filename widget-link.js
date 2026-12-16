// NOVA HUB · Conectar el widget de la pantalla de inicio con tu Bandeja de entrada.
// El widget abre la app con ?action=widget&id=<huella>. Aquí confirmas con tu sesión de Google y el servidor
// (worker/widget.mjs) deja que ese widget agregue cosas a TU Bandeja. La llave nunca pasa por aquí.
(function () {
  const API = 'https://nova-hub-push.soobroon.workers.dev/widget/', KEY = 'nh_widget_pending';
  const ss = { get: () => { try { return sessionStorage.getItem(KEY) || ''; } catch (e) { return ''; } }, set: v => { try { v ? sessionStorage.setItem(KEY, v) : sessionStorage.removeItem(KEY); } catch (e) {} } };

  async function post(path, body) {
    const u = window.fbSDK && window.fbSDK.auth && window.fbSDK.auth.currentUser; if (!u) throw new Error('Inicia sesión con Google primero');
    const token = await u.getIdToken();
    let r; try { r = await fetch(API + path, { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + token }, body: JSON.stringify(body || {}) }); }
    catch (e) { throw new Error('Sin conexión con el servidor'); }
    const j = await r.json().catch(() => ({})); if (!r.ok || !j.ok) throw new Error(j.error || 'El servidor no respondió'); return j;
  }

  function ask(id) {
    const ov = document.createElement('div'); ov.className = 'modal-overlay'; ov.id = 'widgetLinkModal';
    ov.innerHTML = `<div class="modal" role="dialog" aria-modal="true" aria-labelledby="wlTitle" style="text-align:center">
      <img src="icon-mono-192.png" alt="" width="64" height="64" style="border-radius:16px;margin-bottom:14px">
      <div id="wlTitle" style="font-size:1.15rem;font-weight:700;margin-bottom:8px">Conectar tu widget</div>
      <p id="wlText" style="font-size:.88rem;line-height:1.5;color:var(--text2);margin:0 0 20px"></p>
      <div style="display:flex;gap:10px;justify-content:center"><button type="button" class="btn btn-ghost" id="wlNo">Ahora no</button><button type="button" class="btn btn-primary" id="wlYes"></button></div></div>`;
    document.body.appendChild(ov); requestAnimationFrame(() => ov.classList.add('open'));
    const text = ov.querySelector('#wlText'), yes = ov.querySelector('#wlYes');
    const paint = () => {
      if (yes.disabled) return;
      text.textContent = fb.uid ? `Lo que escribas en el widget caerá en la Bandeja de ${fb.email || 'tu cuenta'}. Acepta solo si acabas de tocar «Conectar» en tu widget.` : 'Inicia sesión con Google para conectar el widget con tu Bandeja.';
      yes.textContent = fb.uid ? 'Conectar' : 'Iniciar sesión';
    };
    paint(); const timer = setInterval(paint, 400);
    const close = () => { clearInterval(timer); ss.set(''); ov.classList.remove('open'); setTimeout(() => ov.remove(), 300); };
    ov.querySelector('#wlNo').addEventListener('click', close);
    yes.addEventListener('click', async () => {
      if (!fb.uid) { fb.login(); return; }
      yes.disabled = true; yes.textContent = 'Conectando…';
      try { await post('link', { id }); close(); toast('✅ Widget conectado. Ya puedes escribir desde él'); }
      catch (e) { yes.disabled = false; paint(); toast('⚠️ ' + e.message); }
    });
  }

  // Ajustes → Cuenta y nube → Captura rápida
  window.unlinkWidgets = async btn => {
    if (!confirm('¿Desconectar tus widgets? Dejarán de guardar en tu Bandeja hasta que los conectes otra vez.')) return;
    btn.disabled = true;
    try { await post('unlink'); toast('🔌 Widgets desconectados'); } catch (e) { toast('⚠️ ' + e.message); }
    btn.disabled = false;
  };

  const p = new URLSearchParams(location.search);
  if (p.get('action') === 'widget') { ss.set(p.get('id') || ''); history.replaceState(null, '', location.pathname); }
  // Tocar el nombre o un texto del widget abre tu Bandeja
  if (p.get('view') === 'inbox') { history.replaceState(null, '', location.pathname); setTimeout(() => document.querySelector('#sidebar .nav-item[data-view="inbox"]')?.click(), 300); }
  const id = ss.get(); if (!/^[0-9a-f]{64}$/.test(id)) { ss.set(''); return; }
  // Espera un momento a que Google confirme la sesión para no pedirla de más
  const t0 = Date.now(), go = () => { if (fb.uid || Date.now() - t0 > 5000) ask(id); else setTimeout(go, 150); }; setTimeout(go, 300);
})();
