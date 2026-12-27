// NOVA HUB · IA gratuita con modelos ABIERTOS y varias IAs de respaldo (la misma idea que VORTEX).
// Nadie escribe claves. Orden (cada paso solo si el anterior no contesta):
//   1) tu servidor NOVA HUB (/ai en nova-hub-push): Groq (si existe el secreto GROQ_KEY) → Cloudflare Workers AI
//      (cupo diario gratis: gpt-oss-120b, Llama 3.3 70B, Llama 4 Scout, Mistral Small, Gemma 3, Qwen…)
//   2) Pollinations con la clave de la app (se acabaron los créditos, pero si vuelven a darlos se usa sola)
//   3) el servicio antiguo de Pollinations sin clave
// Si un servicio contesta «sin créditos» o con un filtro de seguridad en vez de la respuesta, se salta en el acto.
// Lo usan: index.html (chat, Agregar con IA, Resumen del día, briefing), pixel.js (Cortex) y el servidor de avisos (briefing 8:30).

export const POLLEN_KEY = 'sk_1XvEYtOmiFixsgMve0FAqQz5ghhy7FFT';      // clave de la app (Pollinations)
export const GEN_URL = 'https://gen.pollinations.ai/v1/chat/completions';
export const NH_URL = 'https://nova-hub-push.soobroon.workers.dev/ai';    // tu servidor de NOVA HUB
// VORTEX va aparte (es para el público): estas apps personales NUNCA usan su servidor ni gastan su cupo.
export const OLD_URL = 'https://text.pollinations.ai/openai';            // servicio antiguo, sin clave
export const APP_ORIGIN = 'https://soobroon-beep.github.io';             // origen permitido por los servidores (para llamadas desde el servidor)
export const OPEN_MODELS = ['deepseek', 'mistral', 'qwen-coder'];        // Pollinations: open source, en orden de preferencia
export const BACKUP_MODELS = ['openai-fast', 'openai'];                  // Pollinations: solo si los abiertos no responden
export const LABEL = 'IA gratuita · modelos abiertos';

// IAs open source del servidor, por uso (automático). Groq (rapidísimo, cuenta gratis) y Cloudflare Workers AI (cupo diario gratis).
// Revisado el 23 dic 2026: Llama 3.3/4 ya no están en el plan gratis de Groq; DeepSeek, Kimi y GLM 5 son de pago en Cloudflare.
export const OPEN_AI = {
  chat: {
    groq: ['openai/gpt-oss-120b', 'qwen/qwen3.8-27b', 'openai/gpt-oss-20b'],
    // primero las que menos gastan del cupo diario (Gemma gasta 3 veces menos que GPT-OSS 120B): rinde muchos más mensajes
    wai: ['@cf/google/gemma-4-26b-a4b-it', '@cf/zai-org/glm-4.7-flash', '@cf/openai/gpt-oss-20b', '@cf/openai/gpt-oss-120b', '@cf/meta/llama-4-scout-17b-16e-instruct', '@cf/meta/llama-3.3-70b-instruct-fp8-fast', '@cf/mistralai/mistral-small-3.1-24b-instruct']
  },
  json: { // respuestas que deben ser JSON (briefing, Agregar con IA): modelos que respetan mejor el formato
    groq: ['openai/gpt-oss-120b', 'qwen/qwen3.8-27b', 'openai/gpt-oss-20b'],
    wai: ['@cf/meta/llama-3.3-70b-instruct-fp8-fast', '@cf/openai/gpt-oss-120b', '@cf/mistralai/mistral-small-3.1-24b-instruct', '@cf/google/gemma-4-26b-a4b-it', '@cf/meta/llama-4-scout-17b-16e-instruct']
  }
};
// IAs que se pueden ELEGIR (selector de Mi IA y de Nova Agents): el mismo id está en MODELS de brain-learn.js (Neural Brain) y en js/ai.js (Nova Agents).
// La elegida va primero; si no contesta, sigue la lista automática para que siempre haya respuesta.
export const CATALOG = [
  {id: 'gpt-oss', groq: 'openai/gpt-oss-120b', wai: '@cf/openai/gpt-oss-120b'},
  {id: 'qwen', groq: 'qwen/qwen3.8-27b', wai: '@cf/qwen/qwen3.8-27b'},
  {id: 'llama', wai: '@cf/meta/llama-3.3-70b-instruct-fp8-fast'},
  {id: 'gemma', wai: '@cf/google/gemma-4-26b-a4b-it'},
  {id: 'glm', wai: '@cf/zai-org/glm-4.7-flash'},
  {id: 'mistral', wai: '@cf/mistralai/mistral-small-3.1-24b-instruct'},
  {id: 'gpt-oss-mini', groq: 'openai/gpt-oss-20b', wai: '@cf/openai/gpt-oss-20b'}
];
const idOf = m => (CATALOG.find(c => c.groq === m || c.wai === m) || {}).id || '';

// Descansos: si una IA llegó a su límite o ya no existe, se deja al final un rato en vez de perder tiempo con ella en cada mensaje.
const rest = new Map(); // «Groq|modelo», «Cloudflare|modelo» o «Cloudflare|*» → hasta cuándo
const nextUTC = now => { const d = new Date(now); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1); };
export const resting = (who, m, now = Date.now()) => Math.max(rest.get(who + '|' + m) || 0, rest.get(who + '|*') || 0) > now;
export const clearRest = () => rest.clear();
const dayOver = e => /\b4006\b|daily free allocation|10,?000 neurons/i.test(String(e && e.message || e)); // se acabó el cupo gratis de hoy en Cloudflare (se renueva a las 00:00 UTC)
function noteFail(who, m, e, now = Date.now()) {
  if (who === 'Cloudflare' && dayOver(e)) rest.set('Cloudflare|*', nextUTC(now));
  else if (e && e.kind === 'rate') rest.set(who + '|' + m, now + Math.min(Math.max((e.retry || 30) * 1000, 10000), 6 * 3600e3));
  else if (e && e.status && [401, 403, 404].includes(e.status)) rest.set(who + '|' + m, now + 3600e3);
}
export function modelStates(env, now = Date.now()) {
  return CATALOG.map(c => { const r = [env && env.GROQ_KEY && c.groq && ['Groq', c.groq], hasCF(env) && c.wai && ['Cloudflare', c.wai]].filter(Boolean); return {id: c.id, state: !r.length ? 'off' : r.every(([w, m]) => resting(w, m, now)) ? 'rest' : 'ok'}; });
}

export class AIError extends Error { constructor(msg, kind, status) { super(msg); this.kind = kind || 'other'; this.status = status || 0; } }
const kindOf = s => s === 429 ? 'rate' : s === 401 || s === 403 ? 'auth' : s === 402 || s === 404 || s === 400 || s === 422 ? 'model' : s >= 500 ? 'server' : 'other';
export const looksBad = t => /^\s*(safety|categories)\s*:/i.test(t) || /^\s*(safe|unsafe)\s*$/i.test(t);          // respuesta de un filtro, no de chat
export const noCredit = t => String(t || '').length < 800 && /enough credits|top up|paid pollen|insufficient (balance|credits)|requires? (a )?paid|free limit reached|queue full/i.test(t);
export const clean = t => String(t || '').replace(/<think>[\s\S]*?<\/think>/g, '').replace(/^[\s\S]*?<\/think>/, '').trim();
const textOf = j => {
  if (!j) return ''; if (typeof j === 'string') return j;
  const r = j.result || j; if (typeof r.response === 'string') return r.response;
  if (r.response && typeof r.response === 'object') return JSON.stringify(r.response); // Workers AI a veces devuelve el JSON ya interpretado
  const c = r.choices && r.choices[0]; if (c) { const m = c.message || {}; return typeof m.content === 'string' ? m.content : Array.isArray(m.content) ? m.content.map(p => p.text || '').join('') : (c.text || ''); }
  if (typeof r.output_text === 'string') return r.output_text;
  if (Array.isArray(r.output)) return r.output.filter(o => o && o.type === 'message').flatMap(o => o.content || []).map(x => x.text || '').join('');
  return '';
};
const modelName = m => String(m).replace(/^@cf\/[^/]+\//, '').replace(/^(openai|meta-llama|qwen)\//, '');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const wantsJson = msgs => (msgs || []).some(m => m && m.role === 'system' && /json/i.test(typeof m.content === 'string' ? m.content : ''));

/* ───────── Cloudflare Workers AI ─────────
   Con AI_CF_TOKEN y AI_CF_ACCOUNT (secretos de este repo) usa la cuenta de tus apps personales, con su propio cupo diario.
   Sin ellos, no hay Cloudflare: el cupo de la cuenta donde vive este servidor es de VORTEX y no se toca (por eso wrangler.toml no trae [ai]). */
export const ownCF = env => !!(env && env.AI_CF_TOKEN && env.AI_CF_ACCOUNT);
export const hasCF = env => ownCF(env) || !!(env && env.AI);
export async function cfRun(env, model, input, fetchFn = fetch) {
  if (!ownCF(env)) return env.AI.run(model, input);
  const r = await fetchFn(`https://api.cloudflare.com/client/v4/accounts/${env.AI_CF_ACCOUNT}/ai/run/${model}`, {method: 'POST', headers: {'content-type': 'application/json', authorization: 'Bearer ' + env.AI_CF_TOKEN}, body: JSON.stringify(input), signal: AbortSignal.timeout(60000)});
  const j = await r.json().catch(() => ({})), er = j.errors && j.errors[0];
  if (!r.ok || j.success === false) throw new AIError(er ? `${er.code}: ${er.message}` : 'cloudflare ' + r.status, kindOf(r.status), r.status);
  return j.result;
}

/* ───────── Tamaño del mensaje ─────────
   El plan gratis de Groq acepta 8,000 tokens por minuto y modelo, contando lo que se manda MÁS lo que se reserva para contestar:
   un mensaje más grande se rechaza siempre (413), aunque esa IA esté libre. Por eso a Groq se le manda recortado. */
const GROQ_TPM = 7400, chars = msgs => msgs.reduce((a, m) => a + String(m.content || '').length, 0);
export const tokensOf = msgs => Math.ceil(chars(msgs) / 3) + msgs.length * 6; // estimación prudente para español
export function shrink(msgs, maxTokens) { // recorta por en medio el mensaje más largo hasta que quepa (conserva instrucciones al inicio y lo último)
  const out = msgs.map(m => ({...m}));
  for (let i = 0; i < 40 && tokensOf(out) > maxTokens; i++) {
    const m = out.reduce((a, b) => b.content.length > a.content.length ? b : a), over = (tokensOf(out) - maxTokens) * 3 + 60, keep = Math.max(300, m.content.length - over, Math.floor(m.content.length * .5));
    if (keep >= m.content.length) break;
    const head = Math.ceil(keep * .7); m.content = m.content.slice(0, head) + '\n[…recortado…]\n' + m.content.slice(m.content.length - (keep - head));
  }
  return out;
}

/* ───────── En el servidor: Groq y Cloudflare Workers AI directo (sin pasar por internet) ───────── */
export async function serverChain(env, messages, o = {}, fetchFn = fetch) {
  const json = o.task === 'json' || (!o.task && wantsJson(messages)), T = OPEN_AI[json ? 'json' : 'chat']; // json: Groq valida que la respuesta sea JSON correcto
  const max_tokens = Math.min(+o.maxTokens || +o.max_tokens || 1200, 4000), temperature = Number.isFinite(+o.temperature) ? +o.temperature : .5;
  const end = Date.now() + (o.budget || 90000), left = () => end - Date.now(), tried = o.tried || [];
  const big = tokensOf(messages) + max_tokens > GROQ_TPM, gOut = big ? Math.min(max_tokens, json ? 3000 : 1600) : max_tokens, soon = []; // soon: IAs de Groq que se liberan en segundos
  const routes = [], seen = new Set(), think = m => /qwen3|glm-|gemma-4|nemotron/.test(m); // modelos que «piensan»: sin apagarlo gastan los tokens pensando y contestan vacío
  const groq = m => env && env.GROQ_KEY && !seen.has('g' + m) && seen.add('g' + m) && routes.push(['Groq', m, async (msgs, ms) => {
    const send = room => fetchFn('https://api.groq.com/openai/v1/chat/completions', {method: 'POST', headers: {'content-type': 'application/json', authorization: 'Bearer ' + env.GROQ_KEY}, body: JSON.stringify(Object.assign({model: m, messages: shrink(msgs, room - gOut), max_tokens: gOut, temperature}, /gpt-oss/.test(m) ? {reasoning_effort: 'low'} : /qwen/.test(m) ? {reasoning_effort: 'none'} : {}, json ? {response_format: {type: 'json_object'}} : {})), signal: AbortSignal.timeout(ms)});
    let r = await send(GROQ_TPM); if (r.status === 413) r = await send(Math.max(gOut + 900, GROQ_TPM * .6)); // todavía grande: una vez más, más corto
    if (!r.ok) { const e = new AIError('groq ' + r.status, kindOf(r.status), r.status); e.retry = +(r.headers.get('retry-after') || 0); throw e; } return textOf(await r.json());
  }]);
  const wai = m => hasCF(env) && !seen.has('c' + m) && seen.add('c' + m) && routes.push(['Cloudflare', m, async (msgs, ms) => {
    const stop = Date.now() + ms, run = extra => { let t; return Promise.race([cfRun(env, m, Object.assign({messages: msgs, max_tokens, temperature}, extra), fetchFn), new Promise((_, no) => { t = setTimeout(() => no(new AIError('tiempo', 'abort')), Math.max(1000, stop - Date.now())); })]).finally(() => clearTimeout(t)).then(textOf); };
    if (!think(m)) return run();
    try { return await run({chat_template_kwargs: {enable_thinking: false}}); } catch (e) { if (dayOver(e) || (e && e.kind === 'abort')) throw e; return run(); }
  }]);
  const pick = CATALOG.find(c => c.id === o.pick);
  if (pick) { if (pick.groq) groq(pick.groq); if (pick.wai) wai(pick.wai); }
  const first = routes.length; T.groq.forEach(groq); T.wai.forEach(wai);
  const auto = routes.splice(first); // orden: las libres donde cabe completo → Groq recortado → las que descansan
  const late = r => resting(r[0], r[1]) ? 2 : big && r[0] === 'Groq' ? 1 : 0; for (const n of [0, 1, 2]) routes.push(...auto.filter(r => late(r) === n));
  let cfOver = false;
  for (const [who, m, fn] of routes) {
    if (left() < 4000) break;
    if (cfOver && who === 'Cloudflare') continue; // sin cupo hoy: no insistir con cada modelo
    try {
      const text = clean(await fn(messages, Math.min(o.timeout || 55000, left())));
      if (text && text.length > 1 && !looksBad(text) && !noCredit(text)) { rest.delete(who + '|' + m); return {text, model: modelName(m) + ' · ' + who, used: idOf(m), tried}; }
      tried.push(m + ': vacío');
    } catch (e) { tried.push(m + ': ' + String(e && e.message || e).slice(0, 60)); noteFail(who, m, e); if (who === 'Groq' && e && e.status === 429 && e.retry <= 30) soon.push([Date.now() + (e.retry || 8) * 1000, who, m, fn]); if (who === 'Cloudflare' && dayOver(e)) cfOver = true; }
  }
  // Todas ocupadas: el límite por minuto de Groq se libera en segundos. Se espera a la primera en vez de rendirse.
  for (const [at, who, m, fn] of soon.sort((a, b) => a[0] - b[0]).slice(0, 2)) {
    const w = Math.max(0, at - Date.now()) + 400; if (left() < w + 6000) break; await (o.sleep || sleep)(w);
    try { const text = clean(await fn(messages, Math.min(o.timeout || 55000, left()))); if (text && text.length > 1 && !looksBad(text)) { rest.delete(who + '|' + m); return {text, model: modelName(m) + ' · ' + who, used: idOf(m), tried}; } }
    catch (e) { tried.push(m + ' (2.º intento): ' + String(e && e.message || e).slice(0, 60)); noteFail(who, m, e); }
  }
  if (tried.length) console.log('IA del servidor sin respuesta:', tried.join(' | '));
  return null;
}

/* ───────── Una llamada tipo OpenAI ───────── */
async function call(url, key, model, messages, o, fetchFn, ms, extra) {
  const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null, to = ctl ? setTimeout(() => ctl.abort(), ms) : 0;
  const headers = {'content-type': 'application/json'}; if (key) headers.authorization = 'Bearer ' + key;
  if (o.env || o.server) headers.origin = APP_ORIGIN; // desde el servidor no hay navegador que ponga el origen
  try {
    let r;
    try { r = await fetchFn(url, {method: 'POST', headers, body: JSON.stringify(Object.assign({model, messages, temperature: o.temperature == null ? .5 : o.temperature, max_tokens: o.maxTokens || 900}, extra || {})), signal: ctl ? ctl.signal : undefined}); }
    catch (e) { throw new AIError(ctl && ctl.signal.aborted ? 'Tiempo agotado' : 'Sin conexión', ctl && ctl.signal.aborted ? 'abort' : 'network'); }
    if (!r.ok) { let m = ''; try { const j = await r.json(); m = (j.error && (j.error.message || j.error)) || j.message || ''; } catch {} throw new AIError(String(m || 'Error ' + r.status).slice(0, 160), kindOf(r.status), r.status); }
    const raw = await r.text(); let text; try { text = textOf(JSON.parse(raw)); } catch { text = raw; }
    text = clean(text);
    if (!text) throw new AIError('El modelo no devolvió texto', 'server');
    if (noCredit(text)) throw new AIError('Sin créditos en ' + url.split('/')[2], 'credit');
    if (looksBad(text)) throw new AIError('El modelo ' + model + ' no está disponible gratis ahora', 'model');
    return text;
  } finally { clearTimeout(to); }
}

// chat([{role, content}], {maxTokens, temperature, budget, timeout, fetchFn, env, server, task}) → {text, model}
//   env: en el servidor de avisos (Workers AI y Groq directos). task: 'chat' | 'json' (si no, se deduce del mensaje de sistema).
export async function chat(messages, o = {}) {
  const fetchFn = o.fetchFn || fetch, end = Date.now() + (o.budget || 90000), left = () => end - Date.now(), errs = [];
  const task = o.task || (wantsJson(messages) ? 'json' : 'chat');
  // 1) Servidor: directo a Groq / Workers AI
  if (o.env) { try { const r = await serverChain(o.env, messages, Object.assign({}, o, {task, budget: Math.min(left() - 5000, 150000)}), fetchFn); if (r) return r; } catch (e) { errs.push(e); } }
  // Desde la app: tu servidor NOVA HUB (él elige la IA abierta). En el servidor de avisos se salta (sería llamarse a sí mismo)
  const servers = o.env || o.server ? [] : [NH_URL];
  for (const url of servers) {
    if (left() < 5000) break;
    try { const text = await call(url, '', 'openai', messages, o, fetchFn, Math.min(o.timeout || 60000, left()), Object.assign({task}, o.pick ? {pick: o.pick} : {})); return {text, model: 'servidor NOVA HUB'}; }
    catch (e) { errs.push(e); }
  }
  // 2) Pollinations con la clave de la app
  let gen = true;
  for (const model of [...OPEN_MODELS, ...BACKUP_MODELS]) {
    if (!gen || left() < 4000) break;
    try { return {text: await call(GEN_URL, POLLEN_KEY, model, messages, o, fetchFn, Math.min(o.timeout || 45000, left())), model}; }
    catch (e) { errs.push(e); if (e.kind === 'credit' || e.kind === 'auth' || e.status === 402 || e.kind === 'network') gen = false; else if (e.kind === 'rate') await sleep(1200); } // sin créditos: no insistir con otros modelos
  }
  // 3) Último recurso: el servicio antiguo sin clave
  if (left() > 6000) { try { return {text: await call(OLD_URL, '', 'openai', messages, o, fetchFn, Math.min(40000, left())), model: 'pollinations'}; } catch (e) { errs.push(e); } }
  const e = errs.find(x => x.kind === 'network') || errs[errs.length - 1] || new AIError('La IA no respondió a tiempo', 'abort');
  throw new AIError(e.kind === 'network' ? 'No hay conexión con la IA. Revisa tu internet.' : e.kind === 'rate' ? 'La IA gratuita está saturada, intenta en unos segundos.' : 'La IA no respondió: ' + e.message, e.kind, e.status);
}

// Atajo: un mensaje con instrucciones de sistema → texto
export async function ask(prompt, system, o = {}) {
  const msgs = system ? [{role: 'system', content: system}, {role: 'user', content: prompt}] : [{role: 'user', content: prompt}];
  return (await chat(msgs, o)).text;
}

/* ───────── Ruta /ai del servidor de avisos (la usan NOVA HUB y Neural Brain) ───────── */
export const ALLOWED_ORIGINS = ['https://soobroon-beep.github.io'];
const hits = new Map(); // límite por IP: que nadie gaste el cupo gratis a lo loco
export function allowed(ip, now = Date.now()) { const h = (hits.get(ip) || []).filter(t => now - t < 60000); if (h.length >= 30) return false; h.push(now); hits.set(ip, h); if (hits.size > 5000) hits.clear(); return true; }
export async function aiRoute(req, env, fetchFn = fetch) {
  const origin = req.headers.get('origin') || '', ok = !origin || ALLOWED_ORIGINS.includes(origin) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
  const cors = {'access-control-allow-origin': origin && ok ? origin : '*', 'access-control-allow-headers': 'content-type', 'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-max-age': '86400', vary: 'origin'};
  const json = (o, status = 200) => new Response(JSON.stringify(o), {status, headers: {...cors, 'content-type': 'application/json', 'cache-control': 'no-store'}});
  if (req.method === 'OPTIONS') return new Response(null, {status: 204, headers: cors});
  if (!ok) return json({error: 'Origen no permitido'}, 403);
  const path = new URL(req.url).pathname;
  if (path === '/ai/status') return json({ok: true, ready: !!(hasCF(env) || env.GROQ_KEY), groq: !!env.GROQ_KEY, cloudflare: hasCF(env), separada: ownCF(env)});
  if (path === '/ai/models') return json({ok: true, models: modelStates(env)}); // selector de IA: cuáles están disponibles ahora
  if (req.method !== 'POST') return json({error: 'Usa POST'}, 405);
  if (!origin) return json({error: 'Origen no permitido'}, 403); // tus apps y tus servidores siempre dicen de dónde vienen: sin eso, es alguien de fuera gastando tu cupo
  const ip = req.headers.get('cf-connecting-ip') || ''; // no viene en las llamadas internas (enlace NOVA de Nova Agents)
  if (ip && env.RL) { const l = await env.RL.limit({key: ip}).catch(() => null); if (l && l.success === false) return json({error: 'Demasiadas consultas seguidas; espera un minuto'}, 429); }
  if (!allowed(ip || 'x')) return json({error: 'Demasiadas consultas seguidas; espera un minuto'}, 429);
  if (path === '/ai/transcribe') { // dictado por voz (Cortex en la PC): Whisper open source, gratis
    let b; try { b = JSON.parse(await req.text()); } catch { return json({error: 'JSON inválido'}, 400); }
    const audio = String(b.audio || ''); if (!audio || audio.length > 6000000) return json({error: 'Audio vacío o muy largo'}, 400);
    const text = await transcribe(env, audio, b.language || 'es', fetchFn).catch(() => null);
    return text == null ? json({error: 'No se pudo transcribir'}, 503) : json({text});
  }
  const raw = await req.text(); if (raw.length > 400000) return json({error: 'La consulta es demasiado grande'}, 413);
  let b; try { b = JSON.parse(raw); } catch { return json({error: 'JSON inválido'}, 400); }
  const msgs = (Array.isArray(b.messages) ? b.messages.slice(-16) : []).map(m => ({role: ['system', 'user', 'assistant'].includes(m && m.role) ? m.role : 'user', content: typeof (m && m.content) === 'string' ? m.content : Array.isArray(m && m.content) ? m.content.filter(p => p && p.type === 'text').map(p => p.text).join('\n') : ''}));
  if (!msgs.length) return json({error: 'Sin mensajes'}, 400);
  const task = ['json', 'chat'].includes(b.task) ? b.task : (wantsJson(msgs) ? 'json' : 'chat');
  const tried = [], r = await serverChain(env, msgs, {tried, task, max_tokens: b.max_tokens, temperature: b.temperature, pick: b.pick, budget: 80000, timeout: 30000}, fetchFn).catch(() => null);
  if (!r) return json({error: 'Las IAs del servidor no respondieron', tried}, 503);
  return json({object: 'chat.completion', model: r.model, used: r.used, tried: b.pick ? r.tried : undefined, choices: [{index: 0, message: {role: 'assistant', content: r.text}, finish_reason: 'stop'}]});
}

// Whisper: Groq (si hay clave) → Cloudflare Workers AI. audio = WAV en base64. Devuelve el texto (o null)
export async function transcribe(env, audioB64, language = 'es', fetchFn = fetch) {
  if (env && env.GROQ_KEY) {
    try {
      const bin = Uint8Array.from(atob(audioB64), c => c.charCodeAt(0)), fd = new FormData();
      fd.append('file', new Blob([bin], {type: 'audio/wav'}), 'voz.wav'); fd.append('model', 'whisper-large-v3-turbo'); fd.append('language', language); fd.append('response_format', 'json');
      const r = await fetchFn('https://api.groq.com/openai/v1/audio/transcriptions', {method: 'POST', headers: {authorization: 'Bearer ' + env.GROQ_KEY}, body: fd, signal: AbortSignal.timeout(30000)});
      if (r.ok) { const j = await r.json(); if (typeof j.text === 'string') return j.text.trim(); }
    } catch {}
  }
  if (hasCF(env)) {
    for (const m of ['@cf/openai/whisper-large-v3-turbo', '@cf/openai/whisper']) {
      try {
        const inp = m.endsWith('turbo') ? {audio: audioB64, language, task: 'transcribe'} : {audio: [...Uint8Array.from(atob(audioB64), c => c.charCodeAt(0))]};
        const r = await cfRun(env, m, inp, fetchFn); if (r && typeof r.text === 'string') return r.text.trim();
      } catch {}
    }
  }
  return null;
}
