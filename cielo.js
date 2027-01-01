/* ════════════════════════════════════════════════════════════════════
   NOVA HUB · El cielo del calendario (lo usa calendario.js, vista Día)
   Nueve escenas que se funden según la hora. «crepusculo» es el cielo original
   que a él le encanta: se queda tal cual, entre el atardecer y el anochecer.
   El astro es una sola figura: su forma y su color salen de la hora, así la luna
   se vuelve sol (y al revés) mientras se arrastra.
   ════════════════════════════════════════════════════════════════════ */
(() => {
  // [escena, desde, hasta]: entre una y otra se funden. La noche cruza la medianoche
  const ESCENAS = [['noche', -1.6, 3.9], ['madrugada', 5, 5.5], ['amanecer', 6.4, 6.9], ['manana', 8.3, 10], ['mediodia', 12, 14.6], ['tarde', 16.3, 16.8], ['atardecer', 17.8, 18.3], ['crepusculo', 19, 19.7], ['anochecer', 20.7, 21.3]];
  // Lo que se va mezclando por hora. est: estrellas de toda la noche · pri: las originales · via: vía láctea · nub/cir: nubes y velos
  const LUZ = [
    {h: 0, velo: 0.9,    est: 1,   pri: 1,   via: 1,   nub: 0,   nb: '#2a2f66', nl: '#5560a8', cir: 0,   cc: '#4a4a90', mot: 0, c1: '#ffffff', c2: '#bcc4ee', halo: '#aab6ff'},
    {h: 3.9, velo: 0.9,  est: 1,   pri: 1,   via: 1,   nub: 0,   nb: '#2a2f66', nl: '#5560a8', cir: 0,   cc: '#4a4a90', mot: 0, c1: '#ffffff', c2: '#c3c6ec', halo: '#aab6ff'},
    {h: 5.25, velo: 0.7, est: .85, pri: 1,   via: .4,  nub: 0,   nb: '#3b2f6b', nl: '#c87a90', cir: 0.2, cc: '#8a5590', mot: 0, c1: '#fff4e6', c2: '#dcbccb', halo: '#d6a2d0'},
    {h: 6.1, velo: 0.62,  est: .4,  pri: .6,  via: .05, nub: 0.1, nb: '#5b4687', nl: '#ff9f8a', cir: 0.6, cc: '#e8788c', mot: 0, c1: '#ffe6ba', c2: '#ff9566', halo: '#ff8e66'},
    {h: 6.7, velo: 0.6,  est: .08, pri: .15, via: 0,   nub: 0.45,  nb: '#a87ba6', nl: '#ffc9a0', cir: 0.7,  cc: '#ffab86', mot: .3, c1: '#fff0c0', c2: '#ffa04e', halo: '#ffa860'},
    {h: 8.3, velo: 0.56,  est: 0,   pri: 0,   via: 0,   nub: 0.9,   nb: '#a9c4e8', nl: '#fff6e6', cir: 0.3,  cc: '#fff1e0', mot: 1, c1: '#fff8d8', c2: '#ffc44e', halo: '#ffd27a'},
    {h: 12.5, velo: 0.56, est: 0,   pri: 0,   via: 0,   nub: 0.95,   nb: '#a3c6ee', nl: '#ffffff', cir: 0.16, cc: '#ffffff', mot: 1, c1: '#fffef4', c2: '#ffdc68', halo: '#ffe79a'},
    {h: 15, velo: 0.56,   est: 0,   pri: 0,   via: 0,   nub: 0.95,   nb: '#a6c2e8', nl: '#fffaf0', cir: 0.18, cc: '#fff6e6', mot: 1, c1: '#fffbe0', c2: '#ffcf58', halo: '#ffdd84'},
    {h: 16.6, velo: 0.6, est: 0,   pri: 0,   via: 0,   nub: 0.8, nb: '#c09a9a', nl: '#ffe7b8', cir: 0.45,  cc: '#ffe2a8', mot: 1, c1: '#fff3c2', c2: '#ffb740', halo: '#ffc65e'},
    {h: 18, velo: 0.66,   est: 0,   pri: .25, via: 0,   nub: 0.42,  nb: '#8a4a86', nl: '#ff9f6c', cir: 0.85, cc: '#ff8258', mot: .5, c1: '#ffdc98', c2: '#ff6138', halo: '#ff7040'},
    {h: 19, velo: 1,   est: 0,   pri: 1,   via: 0,   nub: 0,   nb: '#4d2f74', nl: '#c8607a', cir: 0,   cc: '#c8607a', mot: 0, c1: '#fff0dc', c2: '#eab79c', halo: '#f0a890'},
    {h: 19.7, velo: 1, est: 0,   pri: 1,   via: 0,   nub: 0,   nb: '#33266a', nl: '#8a5aa8', cir: 0,   cc: '#8a5aa8', mot: 0, c1: '#fdf6ff', c2: '#cdbbe0', halo: '#c3a8ee'},
    {h: 20.9, velo: 0.85, est: .8,  pri: 1,   via: .35, nub: 0,   nb: '#2a2466', nl: '#7a5cc0', cir: 0.3, cc: '#7448b0', mot: 0, c1: '#fbf8ff', c2: '#c0b8ec', halo: '#b0a2ff'},
    {h: 22.4, velo: 0.9, est: 1,   pri: 1,   via: 1,   nub: 0,   nb: '#2a2f66', nl: '#5560a8', cir: 0,   cc: '#4a4a90', mot: 0, c1: '#ffffff', c2: '#bcc4ee', halo: '#aab6ff'},
    {h: 24, velo: 0.9,   est: 1,   pri: 1,   via: 1,   nub: 0,   nb: '#2a2f66', nl: '#5560a8', cir: 0,   cc: '#4a4a90', mot: 0, c1: '#ffffff', c2: '#bcc4ee', halo: '#aab6ff'}];
  const suave = k => k * k * (3 - 2 * k), lim = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), paso = (h, a, b) => suave(lim((h - a) / (b - a)));
  const hx = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
  const mez = (a, b, k) => typeof a === 'number' ? +(a + (b - a) * k).toFixed(3) : (b = hx(b), `rgb(${hx(a).map((v, i) => Math.round(v + (b[i] - v) * k)).join(',')})`);

  function pesos(h) {   // la de abajo queda entera y la de arriba se funde: nunca se ve el fondo
    const H = h >= 22.4 ? h - 24 : h, n = ESCENAS.length, w = Array(n).fill(0);
    for (let i = 0; i < n; i++) {
      const [, a, b] = ESCENAS[i], sig = i + 1 < n ? ESCENAS[i + 1][1] : 22.4;
      if (H >= a && H <= b) { w[i] = 1; break; }
      if (H > b && H < sig) { const k = suave((H - b) / (sig - b)); if (i + 1 < n) { w[i] = 1; w[i + 1] = k; } else { w[0] = 1; w[i] = 1 - k; } break; }
    }
    return w;
  }
  function luz(h) {
    let i = 1; while (i < LUZ.length - 1 && LUZ[i].h < h) i++;
    const a = LUZ[i - 1], b = LUZ[i], k = lim((h - a.h) / (b.h - a.h)), o = {};
    for (const p in a) if (p !== 'h') o[p] = mez(a[p], b[p], k);
    return o;
  }
  /* ── El astro: círculo lleno de día; al anochecer la sombra lo cierra en luna creciente,
        a medianoche es luna llena y de madrugada mengua hasta volver a abrirse como sol ── */
  function astro(h) {
    const luna = h < 12 ? 1 - paso(h, 5.3, 6.6) : paso(h, 18.3, 19.4);
    const fase = h < 12 ? (h < 5.3 ? 1 - .78 * suave(h / 5.3) : .22 + .78 * paso(h, 5.3, 6.6)) : (h > 19.4 ? .22 + .78 * suave((h - 19.4) / 4.6) : 1 - .78 * paso(h, 18.3, 19.4));
    const creciente = h < 12 ? 0 : 1, R = 13, rx = Math.max(.01, R * Math.abs(1 - 2 * fase)).toFixed(2);
    const dia = h >= 6.5 && h < 18.5, alto = Math.sin((dia ? h - 6.5 : (h + 5.5) % 24) / 12 * Math.PI);
    return {luna, dia, alto: +Math.max(0, alto).toFixed(3), d: `M0 ${-R}A${R} ${R} 0 0 ${creciente} 0 ${R}A${rx} ${R} 0 0 ${fase < .5 ? 1 - creciente : creciente} 0 ${-R}Z`};
  }

  /* ── Lo que se pinta una vez ── */
  const CAPAS = [0, 1, 2].map(c => Array.from({length: 24}, (_, i) => {
    const k = c * 24 + i, x = (k * 61.803 + 7) % 100, y = (k * 37.17 + k * k * .71 + 5) % 92, r = k % 11 ? (k % 3 ? .7 : 1) : 1.5, col = k % 13 === 5 ? '255,214,170' : k % 9 === 4 ? '180,200,255' : '255,255,255';
    return `radial-gradient(circle ${r + .8}px at ${x.toFixed(1)}% ${y.toFixed(1)}%,rgba(${col},${r > 1.2 ? 1 : .85}) ${Math.round(r / (r + .8) * 70)}%,transparent)`;
  }).join(','));
  const st = document.createElement('style');
  st.textContent = CAPAS.map((g, i) => `.nc-est-x i:nth-child(${i + 1}){background-image:${g}}`).join('');
  document.head.append(st);

  const X = h => Math.max(0, Math.min(100, (h - 5) / 19 * 100));   // el cielo original iba de 5 a 24 h: sus luces y estrellas conservan ese lugar
  const ORIG = Array.from({length: 34}, (_, i) => ({x: (i * 73 + 23) % 101 / 101, y: (i * 41 + 13) % 79 / 79, r: i % 7 ? (i % 3 ? 1 : 1.5) : 2.2}));
  const noche = X(19.4), alba = X(6);
  const PRI = ORIG.map((s, i) => { const x = i % 5 ? noche + s.x * (100 - noche) : s.x * alba * .8; return `<i class="${s.r > 2 ? 'b' : ''}" style="left:${x.toFixed(1)}%;top:${(4 + s.y * 62).toFixed(1)}%;--r:${s.r}px;--n:${2.6 + i * 29 % 13 * .32}s;--d:${i * 17 % 23 * .31}s"></i>`; }).join('');
  const MOTAS = Array.from({length: 9}, (_, i) => `<i class="mota" style="left:${(X(7.4) + (X(18) - X(7.4)) * (i * 5 % 9 + .5) / 9).toFixed(1)}%;top:${58 + i * 31 % 37}%;--n:${8 + i * 7 % 5 * 1.3}s;--d:${i * 2.7}s"></i>`).join('');
  // Estrellas fugaces: nacen arriba a la derecha; de noche pasan más seguido
  const FUGACES = [[88, 8, 0], [97, 26, 5.4], [80, 15, 11.7]].map(([x, y, d]) => `<b style="left:${x}%;top:${y}%;--d:${d}s"></b>`).join('');
  const FONDO = `<div class="nc-fondo" aria-hidden="true">${ESCENAS.map(([k]) => `<div class="nc-esc e-${k}" data-esc>${k === 'crepusculo' ? '<i class="alba"></i><i class="ocaso"></i>' : ''}</div>`).join('')}
    <div class="nc-via" data-p="via"></div><div class="nc-est-x" data-p="est"><i></i><i></i><i></i></div><div class="nc-luz"></div>
    <div class="nc-cirros" data-p="cir"><i></i></div><div class="nc-nubes" data-p="nub"><span class="lejos"><i></i><i></i></span><span class="cerca"><i></i><i></i></span></div>
    <div class="nc-motas" data-p="mot">${MOTAS}</div></div><div class="nc-estrellas" data-p="pri" aria-hidden="true">${PRI}${FUGACES}</div>`;
  const CRATERES = [[-4, -5, 2.6], [4.5, -2, 1.8], [-1.5, 3.6, 3.1], [6, 5.2, 1.5], [-7.4, 2.4, 1.3], [1.6, -8.6, 1.2], [2.8, 9, 1.4]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('');
  const ASTRO = `<i class="nc-hilo"></i><span class="nc-cuerpo"><i class="nc-halo"></i><i class="nc-rayos"></i><svg viewBox="-16 -16 32 32" aria-hidden="true"><defs><radialGradient id="ncAstro" gradientUnits="userSpaceOnUse" cx="-4" cy="-5" r="20"><stop offset="0" stop-color="var(--c1)"/><stop offset=".42" stop-color="var(--c1)"/><stop offset="1" stop-color="var(--c2)"/></radialGradient><clipPath id="ncFase"><path/></clipPath></defs><circle class="nc-sombra" r="13"/><g class="nc-disco"><path fill="url(#ncAstro)"/><g class="nc-crateres" clip-path="url(#ncFase)">${CRATERES}</g></g></svg><i class="nc-flechas"></i></span><output class="nc-hora"></output>`;

  /* ── Pone el cielo y el astro a una hora (minutos del día) ── */
  function aplicar(cielo, m) {
    const h = lim(m / 60, 0, 24), w = pesos(h), l = luz(h), n = luz(Math.round(h * 5) / 5), a = astro(h), s = cielo.style, x = h / 24 * 100;
    cielo.querySelectorAll('[data-esc]').forEach((e, i) => { e.style.display = w[i] ? '' : 'none'; e.style.opacity = w[i]; });
    cielo.querySelectorAll('[data-p]').forEach(e => { const v = l[e.dataset.p]; e.style.display = v ? '' : 'none'; e.style.opacity = v; });
    for (const [k, v] of [['--velo', l.velo], ['--nb', n.nb], ['--nl', n.nl], ['--cc', n.cc], ['--c1', l.c1], ['--c2', l.c2], ['--halo', l.halo], ['--x', x.toFixed(2)], ['--alto', a.alto], ['--luna', a.luna.toFixed(3)]]) if (s.getPropertyValue(k) !== String(v)) s.setProperty(k, v);
    cielo.classList.toggle('es-noche', h >= 19.7 || h < 5.3);
    cielo.querySelectorAll('.nc-astro path').forEach(p => p.setAttribute('d', a.d));
  }
  window.NovaCielo = {FONDO, ASTRO, aplicar, pesos, escenas: ESCENAS.map(e => e[0])};
})();
