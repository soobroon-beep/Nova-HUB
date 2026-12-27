// NEURAL BRAIN · leer dentro de los archivos. Es la misma lógica que archivos-lib.js de Neural Brain: si cambia allá, cambia aquí (hay prueba en ese repo).
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const clave = n => norm(n).replace(/\.[a-z0-9]{1,8}$/, '').replace(/[^a-z0-9]+/g, ' ').trim(); // «Seminario_Aprendiz.pdf» = «Seminario Aprendiz.pdf»
const NADA = new Set('que como cual cuales para por con sin los las una uno unos unas del sus mis tus este esta estos estas ese esa eso esto son era fue ser hay mas muy pero porque cuando donde quien sobre entre desde hasta tiene tengo puedo puede debo debe dice dime dame cuentame explicame quiero hacer hago algo todo toda todos todas segun usa uso usar usas the and for with archivo archivos lamina laminas pagina paginas'.split(' '));
const raiz = w => w.length > 5 ? w.slice(0, 5) : w.length > 3 ? w.replace(/s$/, '') : w;
const pal = s => norm(s).split(/[^a-z0-9ñ]+/).filter(w => w.length > 2 && !NADA.has(w)).map(raiz);
function partir(t, n) { // texto largo → pedazos que caben en un documento de Firestore
  t = String(t || ''); n = n || 240000; const out = []; while (t.length > n) { let k = t.lastIndexOf('\n', n); if (k < n * .6) k = n; out.push(t.slice(0, k)); t = t.slice(k); } out.push(t); return out;
}
function laminas(s) { // «(L. 25-27)» o «[Página 12]» → [25, 26, 27]
  const o = new Set(); for (const m of String(s).matchAll(/(?:\bL\.|\[(?:Página|Lámina))\s*(\d{1,4})(?:\s*[-–]\s*(\d{1,4}))?/g)) { const a = +m[1], b = Math.min(+(m[2] || a), a + 12); for (let i = a; i <= b; i++) o.add(i); } return [...o];
}
function trozos(text, max) {
  max = max || 1100; const out = [], path = []; let buf = '', pag = 0;
  const suelta = () => { const t = buf.trim(); buf = ''; if (t.length > 2) { const P = path.filter(Boolean), h = P.join(' › '); let L = laminas(t); for (let i = P.length - 1; i >= 0 && !L.length; i--) L = laminas(P[i]); out.push({h, t, lam: L.length ? L : pag ? [pag] : []}); } };
  for (const l of String(text || '').split('\n')) {
    const m = /^(#{1,4})\s+(.+)/.exec(l), p = /^\[Página (\d+)\]$/.exec(l.trim());
    if (m) { suelta(); path.length = m[1].length - 1; path[m[1].length - 1] = m[2].trim(); continue; }
    if (p) { if (buf.length > max * .5) suelta(); pag = +p[1]; }
    if (buf.length + l.length > max) suelta();
    for (let r = l; r;) { buf += r.slice(0, max) + '\n'; r = r.slice(max); if (r) suelta(); }
    if (!l) buf += '\n';
  }
  suelta(); return out;
}
/* files: [{id, name, content}] → [{id, name, h, t, lam, s}], del más útil al menos útil, hasta «max» caracteres */
function pasajes(files, q, max) {
  max = max || 5000; const Q = [...new Set(pal(q))]; if (!Q.length) return [];
  const C = []; for (const f of files || []) { const nom = new Set(pal(clave(f.name))); trozos(f.content).forEach((c, i) => C.push(Object.assign(c, {id: f.id, name: f.name, i, nom, W: pal(c.t), H: new Set(pal(c.h))}))); }
  if (!C.length) return []; const df = new Map(); for (const c of C) { c.S = new Set([...c.W, ...c.H]); for (const w of Q) if (c.S.has(w)) df.set(w, (df.get(w) || 0) + 1); }
  for (const c of C) {
    let s = 0, n = 0; for (const w of Q) { if (c.S.has(w)) { const k = Math.log(1 + C.length / df.get(w)), tf = c.W.filter(x => x === w).length; s += k * (1 + Math.min(tf, 4) * .15) + (c.H.has(w) && !c.nom.has(w) ? k : 0); n++; } }
    c.s = s * (.6 + .4 * n / Q.length) + (Q.some(w => c.nom.has(w)) ? (c.i < 3 || /ESENCIAL|resumen/i.test(c.h) ? 1.2 : .5) : 0);
  }
  const best = C.filter(c => c.s > 0).sort((a, b) => b.s - a.s || a.i - b.i), min = best.length ? best[0].s * .3 : 0, out = []; let used = 0;
  for (const c of best) { if (c.s < min) break; const l = c.t.length + c.h.length + 60; if (used + l > max) { if (out.length) continue; } used += l; out.push({id: c.id, name: c.name, h: c.h, t: c.t, lam: c.lam, s: +c.s.toFixed(3)}); }
  return out;
}
const bloque = P => P.map(p => `[${p.name}${p.h ? ' · ' + p.h : ''}${p.lam.length ? ' · láminas ' + p.lam.join(', ') : ''}]\n${p.t}`).join('\n\n');
export {clave, partir, laminas, trozos, pasajes, bloque};
