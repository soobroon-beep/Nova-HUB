/* ZELDA · tu agente personal de IA, en 3D y animado. El mismo personaje en Nova Hub, Mi IA, Neural Brain y Nova Agents.
   Un espíritu yin-yang con ojos de estrella, collar holográfico, carpas tatuadas, su máquina de tatuar como varita y monedas en órbita.
   Motor WebGL2 propio, sin librerías: zelda.webp (texturas) + mesh.json (mallas). Un solo contexto 3D sirve a todos los que haya en pantalla.
   Uso: <zelda-bot view="full|head" mood="idle|think|talk|happy|listen|surprised|sleep|wave|celebrate" follow></zelda-bot>
        o Zelda.create(canvas) → setExpr, setPose, setYaw, addYaw, setTalk, setVel, handScreen, pause, dispose.
   Si el equipo no puede con 3D, sale su imagen fija flotando. Este archivo es igual en las cuatro apps: si se cambia en una, copiarlo a las demás. */
(function () {
  'use strict';
  if (window.Zelda) return;
  const NAME = 'Zelda', VER = '1';
  const src = document.currentScript && document.currentScript.src, BASE = window.ZELDA_BASE || (src ? src.replace(/[^/]*$/, '') : new URL('zelda/', document.baseURI).href);
  const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const lerp = (a, b, k) => a + (b - a) * k, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), TAU = Math.PI * 2;

  /* ───────── motor compartido ───────── */
  const VS = `#version 300 es
  in vec3 p; in vec2 uv; in vec3 n; uniform mat4 M, G; uniform vec4 cam; uniform vec2 px; uniform float t, wob, drag; out vec2 vU; out vec3 vN, vN0; out vec3 vL;
  void main(){ vec3 q = p; vL = p;
    if (wob > 0.) { float a = smoothstep(-150., -350., q.y); q.x += (sin(t*1.9 + q.y*.022)*9. - drag*46.)*a*wob; q.y += sin(t*2.3 + q.x*.018)*6.*a*wob; q.z += cos(t*1.6 + q.x*.02)*10.*a*wob; }
    vec4 w = G*(M*vec4(q,1.)); vL.z = w.z; float s = 2600./(2600. - w.z);
    vec2 c = (w.xy*s - cam.xy)*cam.zw; gl_Position = vec4(c, -w.z/3000., 1.); vU = uv; vN0 = n; vN = mat3(G)*mat3(M)*n; }`;
  const FS = `#version 300 es
  precision highp float; in vec2 vU; in vec3 vN, vN0; in vec3 vL; out vec4 o; uniform sampler2D T; uniform int mode; uniform vec4 col; uniform float gloss, side, t, alpha;
  const vec3 L = vec3(-.42,.62,.66), Hv = vec3(-.23,.34,.912);
  void main(){
    if (mode == 0) { if (side > 0. && vL.z < 0. || side < 0. && vL.z >= 0.) discard;
      vec4 c = texture(T, vU); if (c.a < .004) discard; vec3 a = normalize(vN), b = normalize(vN0); if (b.z < 0.) b.z = -b.z;
      float d = clamp(1. + .34*(dot(a,L) - dot(b,L)), .55, 1.3), sp = pow(max(dot(a,Hv),0.), 42.) - pow(max(dot(b,Hv),0.), 42.);
      o = vec4(min(c.rgb*d + max(sp,-.15)*gloss*c.a, vec3(c.a)), c.a)*alpha; }
    else if (mode == 1) { vec4 c = texture(T, vU); o = (c + vec4(c.rgb*col.rgb*col.a, 0.))*alpha; if (o.a < .004) discard; }
    else if (mode == 2) { float an = vU.x, r = .72 + .28*step(.5, fract(an*46.)); vec3 g = mix(vec3(1.,.80,.46), vec3(.45,.86,.93), smoothstep(-.8,.8, sin(an*6.2832 - 3.93))); float e = smoothstep(0.,.16,vU.y)*smoothstep(1.,.84,vU.y); o = vec4(g*mix(1.05, r, e)*(.72 + .28*abs(vN.z)), 1.)*alpha; }
    else if (mode == 3) { float w = 1. - abs(vU.y*2. - 1.); float a = pow(w, 2.2)*col.a*vU.x; o = vec4(col.rgb*a, a*.8)*alpha; }
    else if (mode == 4) { vec2 q = vU*2. - 1.; float s = sqrt(abs(q.x)) + sqrt(abs(q.y)); float a = smoothstep(.98,.80,s) + .20*pow(max(0.,1.-length(q)),2.); o = vec4(mix(col.rgb, vec3(1.), smoothstep(.75,.3,s))*a, a)*col.a*alpha; }
    else { float r = length(vU*2. - 1.), a = pow(max(0., 1. - r), 2.)*col.a; if (gloss > 0.) a = smoothstep(1.,.6,r)*col.a; o = vec4(col.rgb*a, a*(gloss > 0. ? 1. : .55))*alpha; } }`;
  let E = null, loading = null;
  const m4 = () => { const m = new Float32Array(16); m[0] = m[5] = m[10] = m[15] = 1; return m; };
  const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
  const T = (x, y, z) => { const m = m4(); m[12] = x; m[13] = y; m[14] = z; return m; };
  const Sc = (x, y, z) => { const m = m4(); m[0] = x; m[5] = y; m[10] = z == null ? 1 : z; return m; };
  const RX = a => { const m = m4(), c = Math.cos(a), s = Math.sin(a); m[5] = c; m[6] = s; m[9] = -s; m[10] = c; return m; };
  const RY = a => { const m = m4(), c = Math.cos(a), s = Math.sin(a); m[0] = c; m[2] = -s; m[8] = s; m[10] = c; return m; };
  const RZ = a => { const m = m4(), c = Math.cos(a), s = Math.sin(a); m[0] = c; m[1] = s; m[4] = -s; m[5] = c; return m; };
  const chain = (...a) => a.reduce(mul), about = (x, y, z, m) => chain(T(x, y, z), m, T(-x, -y, -z)), ID = m4();
  const ab = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer; };

  async function load() {
    const cv = document.createElement('canvas'); cv.width = cv.height = 64;
    const gl = cv.getContext('webgl2', {alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'low-power', preserveDrawingBuffer: false}); if (!gl) throw new Error('sin WebGL2');
    const [data, blob] = await Promise.all([fetch(BASE + 'mesh.json?v=' + VER).then(r => { if (!r.ok) throw new Error('mesh'); return r.json(); }), fetch(BASE + 'zelda.webp?v=' + VER).then(r => { if (!r.ok) throw new Error('textura'); return r.blob(); })]);
    const img = await createImageBitmap(blob, {premultiplyAlpha: 'premultiply', colorSpaceConversion: 'none'}); const eng = {cv, gl, lost: false};
    const sh = (k, s) => { const x = gl.createShader(k); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(x)); return x; };
    function init() {
      const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); ['p', 'uv', 'n'].forEach((a, i) => gl.bindAttribLocation(pr, i, a)); gl.linkProgram(pr); gl.useProgram(pr);
      eng.U = {}; for (const u of ['M', 'G', 'cam', 't', 'wob', 'drag', 'mode', 'col', 'gloss', 'side', 'alpha']) eng.U[u] = gl.getUniformLocation(pr, u);
      const tx = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tx); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, w, gl.CLAMP_TO_EDGE);
      const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 4);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthFunc(gl.LEQUAL); gl.clearColor(0, 0, 0, 0); eng.mesh = {}; build();
    }
    const SW = data.size[0], SH = data.size[1];
    function up(name, P, U, I, N) {
      const n = P.length / 3; if (!N) { N = new Float32Array(P.length); for (let i = 0; i < I.length; i += 3) { const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const k of [a, b, c]) { N[k] += x; N[k + 1] += y; N[k + 2] += z; } } for (let i = 0; i < n; i++) { const l = Math.hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) || 1; N[i * 3] /= l; N[i * 3 + 1] /= l; N[i * 3 + 2] /= l; } }
      const va = gl.createVertexArray(); gl.bindVertexArray(va); [[P, 3], [U, 2], [N, 3]].forEach(([d, s], i) => { gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, s, gl.FLOAT, false, 0, 0); });
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, I, gl.STATIC_DRAW); eng.mesh[name] = {va, n: I.length};
    }
    function build() {
      for (const [k, m] of Object.entries(data.mesh)) { const q = new Int16Array(ab(m.v)), I = new Uint16Array(ab(m.i)), n = q.length / 5, P = new Float32Array(n * 3), U = new Float32Array(n * 2); for (let i = 0; i < n; i++) { P[i * 3] = q[i * 5] / 16; P[i * 3 + 1] = q[i * 5 + 1] / 16; P[i * 3 + 2] = q[i * 5 + 2] / 16; U[i * 2] = q[i * 5 + 3] / 8 / SW; U[i * 2 + 1] = q[i * 5 + 4] / 8 / SH; } up(k, P, U, I); }
      const flat = new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]), QI = new Uint16Array([0, 2, 1, 1, 2, 3]), sq = (w, h) => new Float32Array([-w, h, 0, w, h, 0, -w, -h, 0, w, -h, 0]);
      up('quad', sq(1, 1), new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), QI, flat);
      for (const k of ['eyeHappy', 'eyeSleep', 'mouthOpen', 'mouthO']) { const d = data.dec[k], [x, y, w, h] = d.uv; up(k, sq(d.w / 2, d.h / 2), new Float32Array([x / SW, y / SH, (x + w) / SW, y / SH, x / SW, (y + h) / SH, (x + w) / SW, (y + h) / SH]), QI, flat); }
      for (const k of ['btc', 'eth', 'gem']) { // monedas de verdad: dos caras y canto
        const d = data.dec[k], [x, y, w] = d.uv, r = d.r, th = r * .13, S = 56, P = [], U = [], I = [], N = [];
        for (const s of [1, -1]) { const b = P.length / 3; P.push(0, 0, s * th); U.push((x + w / 2) / SW, (y + w / 2) / SH); N.push(0, 0, s); for (let i = 0; i <= S; i++) { const a = i / S * TAU, c = Math.cos(a), q = Math.sin(a), rr = (w / 2 - 4.5); P.push(c * r, q * r, s * th); U.push((x + w / 2 + s * c * rr) / SW, (y + w / 2 - q * rr) / SH); N.push(0, 0, s); if (i < S) s > 0 ? I.push(b, b + 1 + i, b + 2 + i) : I.push(b, b + 2 + i, b + 1 + i); } }
        up(k, new Float32Array(P), new Float32Array(U), new Uint16Array(I), new Float32Array(N));
        const P2 = [], U2 = [], I2 = [], N2 = []; for (let i = 0; i <= S; i++) { const a = i / S * TAU, c = Math.cos(a), q = Math.sin(a); for (const s of [1, -1]) { P2.push(c * r, q * r, s * th); U2.push(i / S, s > 0 ? 1 : 0); N2.push(c, q, 0); } if (i < S) { const b = i * 2; I2.push(b, b + 1, b + 2, b + 2, b + 1, b + 3); } }
        up(k + '_s', new Float32Array(P2), new Float32Array(U2), new Uint16Array(I2), new Float32Array(N2));
      }
      for (const [nm, a0, a1] of [['orbB', 0, Math.PI], ['orbF', Math.PI, TAU]]) { const P = [], U = [], I = [], S = 64; for (let i = 0; i <= S; i++) { const a = a0 + (a1 - a0) * i / S, c = Math.cos(a), s = Math.sin(a), v = .10 + .9 * Math.pow(clamp(-c * .9 + .1, 0, 1), 1.2); for (const e of [-1, 1]) { P.push(c * (ORB.a + e * 3.2), s * (ORB.b + e * 3.2), -s * ORB.c); U.push(v, (e + 1) / 2); } if (i < S) { const b = i * 2; I.push(b, b + 1, b + 2, b + 2, b + 1, b + 3); } } up(nm, new Float32Array(P), new Float32Array(U), new Uint16Array(I)); }
    }
    eng.dec = data.dec; init();
    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); eng.lost = true; }); cv.addEventListener('webglcontextrestored', () => { try { init(); eng.lost = false; } catch {} });
    return eng;
  }
  const ready = () => loading || (loading = load().then(e => (E = e)).catch(e => { loading = null; throw e; }));

  /* ───────── el personaje ───────── */
  const ORB = {x: -47, y: 147, a: 258, b: 155, c: 206, coins: [['btc', 2.55, .5], ['gem', 2.02, -.55], ['eth', 3.62, .5]]};
  const GOLD = [1, .86, .58], VIO = [.78, .55, 1], CY = [.36, .86, .95];
  const STARS = [[742, 311, 17, GOLD, -60], [281, 396, 11, GOLD, 40], [316, 755, 15, GOLD, 60], [719, 726, 11, GOLD, 80], [787, 369, 13, VIO, -20], [912, 438, 8, VIO, 0], [181, 378, 10, CY, -40], [795, 570, 6, GOLD, 60]];
  const DOTS = [[692, 242, 3.4, GOLD], [323, 278, 3.2, GOLD], [294, 224, 2.2, GOLD], [262, 511, 2.6, GOLD], [239, 521, 3.6, GOLD], [304, 697, 3, GOLD], [284, 729, 2.4, GOLD], [739, 705, 2.8, CY], [727, 359, 2.4, CY], [887, 345, 2.6, GOLD], [890, 386, 1.8, GOLD], [882, 330, 1.6, GOLD], [752, 756, 1.8, GOLD], [866, 360, 1.5, GOLD], [874, 380, 1.4, VIO], [884, 366, 1.4, GOLD]];
  const VIEWS = {full: {x: 30, y: -2, s: 772}, body: {x: 4, y: -2, s: 720}, head: {x: 4, y: 126, s: 500}};
  /* gestos: eye open|happy|sleep|wink · mouth smile|o|open */
  const EXPR = {neutral: {}, happy: {eye: 'happy', bounce: .5}, excited: {eye: 'happy', mouth: 'open', bounce: 1, spark: 1}, wink: {eye: 'wink'}, surprised: {mouth: 'o', eyeS: 1.13}, thinking: {look: [.5, .9], spark: .5, orbit: 2.2}, analyzing: {look: [0, .2], spark: 1, orbit: 4, eyeS: 1.04}, focused: {look: [.4, -.6], eyeS: .94}, love: {eye: 'happy', spark: .6}, sleep: {eye: 'sleep', orbit: .3}, listening: {eyeS: 1.08}};
  const POSE = {idle: {}, wave: {armW: -1.62}, point: {gun: -.16}, draw: {gun: -.1, buzz: 1}, think: {armW: -.18, tilt: .07}, celebrate: {armW: -1.2, gun: .3, hop: 1}, fly: {armW: .42, gun: -.12, lean: .1}, thumbs: {armW: -.9}};
  const MOODS = {idle: ['neutral', 'idle'], think: ['thinking', 'think'], talk: ['neutral', 'idle', 1], happy: ['happy', 'idle'], listen: ['listening', 'idle'], surprised: ['surprised', 'idle'], sleep: ['sleep', 'idle'], wave: ['happy', 'wave'], celebrate: ['excited', 'celebrate'], work: ['focused', 'draw'], love: ['love', 'wave'], wink: ['wink', 'idle']};
  const ptr = {x: 0, y: 0, at: -1e9}; addEventListener('pointermove', e => { ptr.x = e.clientX; ptr.y = e.clientY; ptr.at = performance.now(); }, {passive: true}); addEventListener('pointerdown', e => { ptr.x = e.clientX; ptr.y = e.clientY; ptr.at = performance.now(); }, {passive: true});

  const bots = new Set(); let raf = 0;
  function make(canvas, opt = {}) {
    const ctx = canvas.getContext('2d'); const V = Object.assign({}, VIEWS[opt.view] || VIEWS.full), head = opt.view === 'head';
    const s = {canvas, on: true, seen: true, expr: 'neutral', pose: 'idle', e0: 0, talk: 0, yawT: 0, yaw: 0, pit: 0, lx: 0, ly: 0, armW: 0, gun: 0, tilt: 0, lean: 0, eyeS: 1, blinkAt: 1.5 + Math.random() * 3, orb: 0, flip: 0, vx: 0, vy: 0, dx: 0, last: 0, t: Math.random() * 20, W: 0, H: 0, dirty: true, spark: 0, hop: 0, tip: [0, 0], shown: false};
    let ro = null; const size = () => { const r = canvas.getBoundingClientRect(), w0 = canvas.clientWidth || r.width, h0 = canvas.clientHeight || r.height, d = Math.min(3, devicePixelRatio || 1), k = Math.min(1, 1400 / Math.max(1, w0 * d, h0 * d)); const w = Math.round(w0 * d * k), h = Math.round(h0 * d * k); if (w && h && (w !== s.W || h !== s.H)) { s.W = canvas.width = w; s.H = canvas.height = h; s.dirty = true; } };
    if (window.ResizeObserver) { ro = new ResizeObserver(size); ro.observe(canvas); } size();
    const io = window.IntersectionObserver ? new IntersectionObserver(l => { s.seen = l[l.length - 1].isIntersecting; if (s.seen) wake(); }, {rootMargin: '60px'}) : null; if (io) io.observe(canvas);
    s.draw = now => {
      if (!E || E.lost || !s.W) return; const gl = E.gl, U = E.U, dt = Math.min(.05, (now - (s.last || now)) / 1000); s.last = now; s.t += REDUCED ? 0 : dt; const t = s.t, k = REDUCED ? 1 : 1 - Math.pow(.002, dt), ex = EXPR[s.expr] || {}, po = POSE[s.pose] || {}, te = (now - s.e0) / 1000;
      const talking = s.talk === true || s.talk > now;
      // mirada: sigue al cursor o al dedo un ratito; si no, curiosea sola
      let gx = Math.sin(t * .43) * .5 + Math.sin(t * .91) * .3, gy = Math.sin(t * .37) * .35;
      if (opt.follow !== false && now - ptr.at < 3500) { const r = canvas.getBoundingClientRect(); if (r.width) { gx = clamp((ptr.x - r.left - r.width / 2) / Math.max(160, r.width), -1.2, 1.2); gy = clamp(-(ptr.y - r.top - r.height * .4) / Math.max(160, r.height), -1, 1); } }
      if (ex.look) { gx = ex.look[0] + Math.sin(t * 1.3) * .15; gy = ex.look[1]; } if (s.expr === 'sleep' || REDUCED) gx = gy = 0;
      const ks = k * .45; s.lx = lerp(s.lx, gx, k); s.ly = lerp(s.ly, gy, k); s.yaw = lerp(s.yaw, s.yawT, k * .9); s.gy = lerp(s.gy || 0, gx * .3, ks); s.pit = lerp(s.pit, -gy * .13 + (s.expr === 'sleep' ? .1 : 0), ks);
      s.armW = lerp(s.armW, po.armW || 0, k); s.gun = lerp(s.gun, po.gun || 0, k); s.tilt = lerp(s.tilt, po.tilt || 0, k); s.lean = lerp(s.lean, po.lean || 0, k); s.eyeS = lerp(s.eyeS, ex.eyeS || 1, k); s.spark = lerp(s.spark, ex.spark || 0, k); s.hop = lerp(s.hop, Math.max(po.hop || 0, ex.bounce || 0), k); s.dx = lerp(s.dx, clamp(s.vx * .0035, -1, 1), k);
      s.orb += dt * .2 * (ex.orbit || 1) * (REDUCED ? 0 : 1); s.flip = Math.max(0, s.flip - dt * .9);
      if (t > s.blinkAt + .17) s.blinkAt = t + (Math.random() < .2 ? .12 : 2.2 + Math.random() * 3.4); const bl = t > s.blinkAt ? Math.abs(Math.cos((t - s.blinkAt) / .17 * Math.PI)) : 1;
      const bob = Math.sin(t * 1.7) * 7 + Math.abs(Math.sin(t * 5.2)) * 20 * s.hop, br = Math.sin(t * 1.7 + .6) * .008, Y = s.yaw + s.gy, C = Math.cos(Y);
      // cámara
      const W = s.W, H = s.H, sc = 2 / V.s, asp = W / H; const cam = [V.x, V.y, sc * (asp >= 1 ? 1 / asp : 1), sc * (asp >= 1 ? 1 : asp)];
      if (E.cv.width < W || E.cv.height < H) { E.cv.width = Math.max(W, E.cv.width); E.cv.height = Math.max(H, E.cv.height); }
      gl.viewport(0, 0, W, H); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const G = chain(T(4, 40 + bob, 0), RZ(-s.dx * .16 + Math.sin(t * .8) * .018 + s.tilt), RX(s.pit + s.lean), RY(Y), Sc(1 - br, 1 + br, 1), T(-4, -40, 0)), Go = chain(T(ORB.x, ORB.y + bob * .35, 0), RZ(Math.sin(t * .5) * .03), RY(s.gy * .5)), flat = T(0, bob * .35, 0);
      gl.uniform4fv(U.cam, cam); gl.uniform1f(U.t, t); gl.uniform1f(U.drag, s.dx); gl.uniform1f(U.wob, 0); gl.uniform1f(U.alpha, 1);
      const D = (name, M, G0, o = {}) => { const m = E.mesh[name]; gl.uniformMatrix4fv(U.M, false, M); gl.uniformMatrix4fv(U.G, false, G0); gl.uniform1i(U.mode, o.mode || 0); gl.uniform1f(U.gloss, o.gloss || 0); gl.uniform1f(U.side, o.side || 0); gl.uniform1f(U.wob, o.wob || 0); if (o.col) gl.uniform4fv(U.col, o.col); if (o.depth) { gl.enable(gl.DEPTH_TEST); if (!o.keep) gl.clear(gl.DEPTH_BUFFER_BIT); } else gl.disable(gl.DEPTH_TEST); if (o.cull) { gl.enable(gl.CULL_FACE); } else gl.disable(gl.CULL_FACE); gl.bindVertexArray(m.va); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0); };
      const glow = (x, y, r, c, a, ry) => D('quad', chain(T(x, y, 0), Sc(r, ry || r)), flat, {mode: 5, col: [...c, a]});
      // resplandores
      if (!head) { glow(20, -190, 270, [.55, .28, .95], .34); glow(120, -270, 170, [1, .55, .25], .26); D('quad', chain(T(4, -372, 0), Sc(210 - bob, 16)), ID, {mode: 5, col: [.55, .38, .95, .34]}); }
      glow(205, 95, 130, [.2, .75, .85], .3); glow(-205, 40, 110, [1, .58, .25], .22); glow(-40, 315, 120, [.25, .75, .85], .2); glow(62, 312, 90, [1, .45, .3], .2);
      if (s.spark > .02) glow(4, 60, 330, [.6, .45, 1], .16 * s.spark);
      // estrellas
      for (let i = 0; i < STARS.length; i++) { const [x, y, r, c, z] = STARS[i], q = .72 + .28 * Math.sin(t * 1.7 + i * 2.1), px = x - 512 + Y0(s) * z * .5; D('quad', chain(T(px, 512 - y + Math.sin(t * .7 + i) * 4, 0), RZ(Math.sin(t * .4 + i) * .12), Sc(r * (1.25 + .25 * q), r * (1.45 + .3 * q))), flat, {mode: 4, col: [...c, .45 + .55 * q]}); }
      for (let i = 0; i < DOTS.length; i++) { const [x, y, r, c] = DOTS[i]; D('quad', chain(T(x - 512 + Math.sin(t * .3 + i) * 5, 512 - y + Math.cos(t * .4 + i * 1.7) * 6, 0), Sc(r * 1.25, r * 1.25)), flat, {mode: 5, gloss: 1, col: [...c, .45 + .5 * Math.abs(Math.sin(t * .9 + i * 1.3))]}); }
      // monedas en órbita
      const coins = head ? [] : ORB.coins.map(([n, a0, ry], i) => { const a = a0 + s.orb, z = -Math.sin(a) * ORB.c, spin = ry + Math.sin(t * .8 + i * 2) * .22 + smooth(s.flip) * TAU; return {n, z, M: chain(T(Math.cos(a) * ORB.a, Math.sin(a) * ORB.b, z), RZ(i === 1 ? .35 : -.12), RY(spin), RX(.08)), x: Math.cos(a) * ORB.a, y: Math.sin(a) * ORB.b, warm: i !== 1}; }).sort((a, b) => a.z - b.z);
      const coin = c => { const r = E.dec[c.n].r; D('quad', chain(T(c.x - r * .22, c.y + r * .15, c.z), Sc(r * 1.75, r * 1.75)), Go, {mode: 5, col: [1, .62, .28, .4]}); D('quad', chain(T(c.x + r * .25, c.y - r * .3, c.z), Sc(r * 1.65, r * 1.65)), Go, {mode: 5, col: [.25, .8, .9, .4]}); D(c.n + '_s', c.M, Go, {mode: 2, depth: 1}); D(c.n, c.M, Go, {depth: 1, keep: 1, gloss: .8}); };
      if (!head) { D('orbB', ID, Go, {mode: 3, col: [.72, .84, 1, .75]}); coins.filter(c => c.z < 0).forEach(coin); }
      // brazos y máquina
      const wv = s.pose === 'wave' || s.pose === 'thumbs' ? Math.sin(t * 9) * .24 * Math.min(1, -s.armW) : s.pose === 'celebrate' ? Math.sin(t * 10) * .2 : Math.sin(t * 1.7 + .8) * .05, buzz = po.buzz ? Math.sin(t * 60) * 1.6 : 0;
      const up = clamp(-s.armW / 1.5, 0, 1), MW = mul(T(-26 * up, 46 * up, 0), about(-172, -38, 0, mul(RZ(s.armW + wv), RY(-s.armW * .2)))), ga = s.gun + Math.sin(t * 1.35) * .035 + (s.pose === 'celebrate' ? Math.sin(t * 9) * .12 : 0), MB = about(190, -50, 0, RZ(Math.sin(t * 1.7) * .03 + ga * .4)), MG = chain(T(buzz * .4, buzz + Math.sin(t * 1.35 + 1) * 3, 74), about(214, -95, 0, RZ(ga)));
      const S = Math.sin(Y), two = (n, M, o) => { D(n, M, G, Object.assign({depth: 1, cull: 1}, o)); D(n + '_b', M, G, Object.assign({depth: 1, cull: 1, keep: 1}, o)); };
      const armW = () => two('armW', MW, {gloss: .25}), armB = () => two('armB', MB, {gloss: .35}), gun = () => two('gun', MG, {gloss: .5});
      const wF = 172 * S > 95, bF = -190 * S > 95, gF = 74 * C - 230 * S > -30; // qué queda delante del cuerpo según el giro
      if (!gF) gun(); if (!wF) armW(); if (!bF) armB();
      const cr = 40 * C > -10;
      const collar = sd => { const o = {depth: 1, side: sd, gloss: .5}; D('ring', ID, G, o); D('collar', ID, G, Object.assign({keep: 1}, o)); };
      const crys = () => two('crystal', T(0, Math.sin(t * 1.7 + 1) * 1.5, 18), {gloss: .7}); if (!cr) crys();
      collar(-1);
      two('slime', ID, {wob: 1, gloss: .55});
      D('body', ID, G, {depth: 1, cull: 1, gloss: .22}); D('back', ID, G, {depth: 1, cull: 1, keep: 1, gloss: .22});
      // cara
      if (C > .12) {
        const e = ex.eye, d = E.dec, lk = T(s.lx * 5.2, s.ly * 4.4, 0), tw = [1, .9, .6, .10 + .12 * Math.sin(t * 2.6) + s.spark * .15];
        const eye = (n, sh) => { const c = d['c_' + n]; if (sh) D(sh, chain(lk, T(c[0], c[1] - 2, c[2] + 3), RY(c[0] / 330), Sc(n === 'eyeL' ? .9 : 1.02, n === 'eyeL' ? 1 : 1.04)), G, {mode: 1, col: [0, 0, 0, 0]}); else { const y = Math.max(.07, bl) * s.eyeS; D(n, chain(lk, about(c[0], c[1], c[2], Sc(s.eyeS * (1 + (1 - bl) * .06), y))), G, {mode: 1, col: tw}); } };
        const winkN = e === 'wink' && te < 1.1; eye('eyeL', e === 'happy' ? 'eyeHappy' : e === 'sleep' ? 'eyeSleep' : null); eye('eyeR', e === 'happy' || winkN ? 'eyeHappy' : e === 'sleep' ? 'eyeSleep' : null);
        const mc = d.c_mouth, at = T(mc[0], mc[1], mc[2] + 3), la = T(s.lx * 2.5, s.ly * 2, 0);
        if (talking) { const v = .22 + .6 * Math.abs(Math.sin(t * 9.5) * Math.sin(t * 4.1 + 1)) + .18 * Math.abs(Math.sin(t * 15)); D('mouthOpen', chain(la, at, T(0, 8, 0), Sc(.72 + .12 * Math.sin(t * 6), v), T(0, -14, 0)), G, {mode: 1, col: [0, 0, 0, 0]}); }
        else if (ex.mouth === 'open') D('mouthOpen', chain(la, at, T(0, 8, 0), Sc(.86, .8), T(0, -14, 0)), G, {mode: 1, col: [0, 0, 0, 0]});
        else if (ex.mouth === 'o' && te < 2.4) D('mouthO', chain(la, at, Sc(1, 1.1)), G, {mode: 1, col: [0, 0, 0, 0]});
        else D('mouth', chain(la, about(mc[0], mc[1], 0, Sc(ex.eye === 'happy' ? 1.12 : 1, 1))), G, {mode: 1, col: [0, 0, 0, 0]});
        if (s.expr === 'sleep') for (let i = 0; i < 3; i++) { const q = (t * .35 + i / 3) % 1; D('quad', chain(T(70 + q * 60 + Math.sin(q * 9) * 8, 215 + q * 110, 120), Sc(6 + q * 10, 6 + q * 10)), G, {mode: 4, col: [.75, .7, 1, Math.sin(q * Math.PI) * .8]}); }
      }
      collar(1); if (cr) crys(); if (wF) armW(); if (bF) armB(); if (gF) gun();
      if (!head) { D('orbF', ID, Go, {mode: 3, col: [.72, .84, 1, .6]}); coins.filter(c => c.z >= 0).forEach(coin); }
      // punta de la aguja (para dibujar y soltar chispas)
      const P = mul(G, MG), wx = P[0] * 158 + P[4] * -134 + P[12], wy = P[1] * 158 + P[5] * -134 + P[13], wz = P[2] * 158 + P[6] * -134 + P[14], ps = 2600 / (2600 - wz); s.tip = [((wx * ps - cam[0]) * cam[2] + 1) / 2 * (canvas.clientWidth || 1), (1 - (wy * ps - cam[1]) * cam[3]) / 2 * (canvas.clientHeight || 1)];
      const sp = Math.max(po.buzz ? 1 : 0, s.spark); if (sp > .05) for (let i = 0; i < 7; i++) { const q = (t * 1.1 + i / 7) % 1, an = i * 2.4; D('quad', chain(T(wx + Math.cos(an) * q * 34, wy + Math.sin(an) * q * 24 - q * q * 26, 0), Sc(9 * (1 - q) + 2, 9 * (1 - q) + 2)), ID, {mode: 4, col: [.86, .62, 1, (1 - q) * sp]}); }
      ctx.clearRect(0, 0, W, H); ctx.drawImage(E.cv, 0, E.cv.height - H, W, H, 0, 0, W, H); s.dirty = false; if (!s.shown) { s.shown = true; canvas.dispatchEvent(new Event('zelda-ready')); }
    };
    bots.add(s); ready().then(wake, () => {});
    const api = {
      state: s, setExpr(e) { if (EXPR[e] && e !== s.expr) { s.expr = e; s.e0 = performance.now(); s.dirty = true; if (e === 'excited' || e === 'happy') s.flip = 1; } }, setPose(p) { if (POSE[p]) { s.pose = p; s.dirty = true; } }, get expr() { return s.expr; }, get pose() { return s.pose; },
      setMood(m) { const [e, p, k] = MOODS[m] || MOODS.idle; api.setExpr(e); api.setPose(p); s.talk = !!k; s.dirty = true; }, setTalk(v) { s.talk = v === true ? true : v ? performance.now() + v : 0; },
      setYaw(y) { s.yawT = y; }, addYaw(d) { s.yawT += d; }, get yaw() { return s.yawT; }, setVel(x, y) { s.vx = x; s.vy = y; }, setThrust() {}, setColor() {}, // sus colores son suyos: no cambian con el acento de la app
      handScreen() { return {x: s.tip[0], y: s.tip[1]}; }, pause(v) { s.on = !v; s.last = 0; if (!v) wake(); }, spin() { s.yawT += TAU; s.flip = 1; }, dispose() { bots.delete(s); if (ro) ro.disconnect(); if (io) io.disconnect(); }
    };
    return api;
  }
  const smooth = x => x * x * (3 - 2 * x), Y0 = s => s.gy || 0;
  let lastF = 0;
  function loop(now) {
    raf = 0; const L = [...bots].filter(b => b.on && b.seen && b.canvas.isConnected && b.W); if (!L.length || document.hidden) return; raf = requestAnimationFrame(loop);
    if (L.length > 3 && now - lastF < 30) return; lastF = now; for (const b of L) if (!REDUCED || b.dirty || b.talk) b.draw(now);
  }
  function wake() { if (!raf && E) raf = requestAnimationFrame(loop); }
  document.addEventListener('visibilitychange', () => { for (const b of bots) b.last = 0; wake(); });

  /* ───────── <zelda-bot> ───────── */
  const css = document.createElement('style'); css.textContent = `zelda-bot{display:inline-block;position:relative;width:64px;height:64px;vertical-align:middle;line-height:0;-webkit-tap-highlight-color:transparent}zelda-bot canvas{position:absolute;inset:0;width:100%!important;height:100%!important;display:block;opacity:0;transition:opacity .25s}zelda-bot.on canvas{opacity:1}zelda-bot[view=head] canvas,zelda-bot[view=head] img{-webkit-mask-image:radial-gradient(circle closest-side,#000 90%,transparent 100%);mask-image:radial-gradient(circle closest-side,#000 90%,transparent 100%)}zelda-bot img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;transition:opacity .25s;animation:zeldaF 3.8s ease-in-out infinite}zelda-bot.on img{opacity:0;animation:none}@keyframes zeldaF{50%{transform:translateY(-3%)}}@media(prefers-reduced-motion:reduce){zelda-bot img{animation:none}}`; document.head.appendChild(css);
  const kept = new Map(); // con k="…" se conserva el mismo cuadro cuando la app repinta la pantalla (sin parpadeo)
  class ZeldaBot extends HTMLElement {
    static get observedAttributes() { return ['mood']; }
    connectedCallback() {
      if (this.bot) return; const view = this.getAttribute('view') || 'full', key = this.getAttribute('k'), old = key && kept.get(key + view);
      if (old && !old.cv.isConnected) { this.replaceChildren(old.cv); this.classList.add('on'); this.bot = old.bot; this.bot.pause(false); this.bot.setMood(this.getAttribute('mood') || 'idle'); this.taps(); return; }
      if (!this.hasAttribute('aria-label')) this.setAttribute('aria-hidden', 'true');
      this.innerHTML = `<img src="${BASE}${view === 'head' ? 'zelda-head' : 'zelda-full'}.webp?v=${VER}" alt="" draggable="false"><canvas></canvas>`; const cv = this.querySelector('canvas');
      cv.addEventListener('zelda-ready', () => this.classList.add('on'), {once: true}); this.bot = make(cv, {view}); this.bot.setMood(this.getAttribute('mood') || 'idle'); if (key) { kept.set(key + view, {cv, bot: this.bot}); if (kept.size > 40) for (const [n, o] of kept) if (!o.cv.isConnected && o.cv !== cv) { o.bot.dispose(); kept.delete(n); break; } } this.taps();
    }
    taps() {
      if (this.hasAttribute('play') && !this.tp && (this.tp = 1)) this.addEventListener('click', () => { const l = ['wave', 'celebrate', 'wink', 'love']; this.n = (this.n || 0) + 1; this.bot.setMood(l[this.n % l.length]); if (this.n % 3 === 0) this.bot.spin(); clearTimeout(this.tm); this.tm = setTimeout(() => this.bot && this.bot.setMood(this.getAttribute('mood') || 'idle'), 2200); });
    }
    disconnectedCallback() { if (this.bot) { if (!this.hasAttribute('k')) this.bot.dispose(); this.bot = null; this.classList.remove('on'); } }
    attributeChangedCallback(a, o, v) { if (this.bot && o !== v) this.bot.setMood(v || 'idle'); }
    /* gesto pasajero: vuelve solo al de siempre */
    flash(m, ms) { if (!this.bot) return; this.bot.setMood(m); clearTimeout(this.tm); this.tm = setTimeout(() => this.bot && this.bot.setMood(this.getAttribute('mood') || 'idle'), ms || 1800); }
  }
  if (window.customElements && !customElements.get('zelda-bot')) customElements.define('zelda-bot', ZeldaBot);
  window.Zelda = {NAME, create: make, ready, html: (view, cls, mood, extra) => `<zelda-bot view="${view || 'head'}"${cls ? ` class="${cls}"` : ''}${mood ? ` mood="${mood}"` : ''} ${extra || ''}></zelda-bot>`};
})();
