// Conecta el webhook de avisos (/api/voice/events) a los agentes de Retell de SMP Tijuana:
// el agente RETELL_AGENT_ID y el agente de cada número de teléfono de la cuenta que se indique.
// Protegido con SETUP_TOKEN. GET = ver estado; POST {agents:[...]} = aplicar.
const API = "https://api.retellai.com";
const json = (o, s = 200) => new Response(JSON.stringify(o, null, 2), { status: s, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const hdr = (env) => ({ authorization: "Bearer " + env.RETELL_API_KEY, "content-type": "application/json" });
const HOOK = "https://smptijuana.com/api/voice/events";
// Ajustes de voz y sonido que se pueden ver y copiar de un agente a otro.
const VOICE_KEYS = ["voice_id", "voice_model", "voice_speed", "voice_temperature", "volume", "responsiveness", "interruption_sensitivity", "enable_backchannel", "backchannel_frequency", "backchannel_words", "ambient_sound", "ambient_sound_volume", "reminder_trigger_ms", "reminder_max_count", "end_call_after_silence_ms", "max_call_duration_ms", "begin_message_delay_ms", "normalize_for_speech", "language", "denoising_mode", "stt_mode", "boosted_keywords", "pronunciation_dictionary", "allow_user_dtmf", "voicemail_option", "ring_duration_ms", "fallback_voice_ids"];

function authed(request, env) {
  const t = request.headers.get("x-setup-token") || "";
  return env.SETUP_TOKEN && t.length === env.SETUP_TOKEN.length && t === env.SETUP_TOKEN;
}

async function agentInfo(env, id) {
  const r = await fetch(API + "/get-agent/" + id, { headers: hdr(env) });
  if (!r.ok) return { agent_id: id, error: r.status };
  const a = await r.json();
  return { agent_id: id, name: a.agent_name, version: a.version, is_published: a.is_published, webhook_url: a.webhook_url || null, webhook_events: a.webhook_events || null };
}

async function status(env) {
  const nr = await fetch(API + "/v2/list-phone-numbers", { headers: hdr(env) });
  const nums = await nr.json().catch(() => null);
  const items = (nums && (nums.items || (Array.isArray(nums) ? nums : []))) || [];
  const phones = items.map((n) => ({ number: n.phone_number, nickname: n.nickname || null, inbound_webhook_url: n.inbound_webhook_url || null, inbound_agents: n.inbound_agents || null, inbound_sms_agents: n.inbound_sms_agents || null }));
  const ids = new Set([env.RETELL_AGENT_ID].filter(Boolean));
  phones.forEach((p) => (p.inbound_agents || []).forEach((x) => ids.add(x.agent_id)));
  const agents = await Promise.all([...ids].map((id) => agentInfo(env, id)));
  return { site_agent: env.RETELL_AGENT_ID, phones_status: nr.status, phones_raw: items.length ? undefined : JSON.stringify(nums).slice(0, 300), phones, agents, relay_configured: !!env.RELAY_TOKEN };
}

async function llmOf(env, agentId) {
  const a = await (await fetch(API + "/get-agent/" + agentId, { headers: hdr(env) })).json();
  const re = a.response_engine || {};
  if (re.type === "retell-llm") {
    const l = await (await fetch(API + "/get-retell-llm/" + re.llm_id, { headers: hdr(env) })).json();
    return { agent: a, engine: re, llm: l };
  }
  return { agent: a, engine: re, llm: null };
}

export async function onRequestGet({ request, env }) {
  if (!authed(request, env)) return json({ error: "forbidden" }, 403);
  const q = new URL(request.url).searchParams;
  if (q.get("call")) {
    const r = await fetch(API + "/v2/get-call/" + encodeURIComponent(q.get("call")), { headers: hdr(env) });
    const c = await r.json().catch(() => ({}));
    return json({ status: r.status, call_status: c.call_status, disconnection_reason: c.disconnection_reason, from: c.from_number, to: c.to_number,
      agent: c.agent_id, duration_ms: c.duration_ms, transcript: String(c.transcript || "").slice(0, 3000), error: r.ok ? null : JSON.stringify(c).slice(0, 300) });
  }
  if (q.get("voices")) {
    const r = await fetch(API + "/list-voices", { headers: hdr(env) });
    const v = await r.json().catch(() => []);
    const f = q.get("voices").toLowerCase();
    return json((Array.isArray(v) ? v : []).filter((x) => f === "1" || JSON.stringify(x).toLowerCase().includes(f))
      .map((x) => ({ voice_id: x.voice_id, name: x.voice_name, provider: x.provider, gender: x.gender, accent: x.accent, age: x.age })));
  }
  // agent_full: los ajustes de voz y sonido del agente (no incluye llaves).
  if (q.get("agent_full")) {
    const a = await (await fetch(API + "/get-agent/" + q.get("agent_full"), { headers: hdr(env) })).json();
    const o = { name: a.agent_name };
    for (const k of VOICE_KEYS) if (a[k] !== undefined) o[k] = a[k];
    return json(o);
  }
  const ag = q.get("agent");
  if (ag) {
    const { agent, engine, llm } = await llmOf(env, ag);
    return json({ name: agent.agent_name, engine, begin_message: llm && llm.begin_message, start_speaker: llm && llm.start_speaker,
      model: llm && llm.model, prompt: llm && llm.general_prompt, states: llm && (llm.states || []).map((x) => x.name),
      tools: llm && (llm.general_tools || []).map((t) => t.url ? t.name + " → " + String(t.url).split("?")[0] : t.name), is_published: agent.is_published, version: agent.version, voice_id: agent.voice_id, agent_name: agent.agent_name, last_modified: agent.last_modification_timestamp, dyn: llm && llm.default_dynamic_variables });
  }
  return json(await status(env));
}

export async function onRequestPost({ request, env }) {
  if (!authed(request, env)) return json({ error: "forbidden" }, 403);
  let b = {};
  try { b = await request.json(); } catch {}
  if (b.llm_patch) {
    const { agent: agentId, begin_message, prompt_prefix, marker } = b.llm_patch;
    const { engine, llm } = await llmOf(env, agentId);
    if (!llm) return json({ error: "not_retell_llm", engine }, 400);
    if (env.CHATS && !(await env.CHATS.get("config:llm_backup:" + llm.llm_id))) await env.CHATS.put("config:llm_backup:" + llm.llm_id, JSON.stringify({ at: new Date().toISOString(), begin_message: llm.begin_message, general_prompt: llm.general_prompt }));
    const body = {};
    if (begin_message !== undefined) body.begin_message = begin_message;
    if (typeof b.llm_patch.general_prompt === "string" && b.llm_patch.general_prompt.length > 50) body.general_prompt = b.llm_patch.general_prompt;
    if (["agent", "user"].includes(b.llm_patch.start_speaker)) body.start_speaker = b.llm_patch.start_speaker;
    // tools_upsert: reemplaza (por nombre) o agrega funciones del LLM. Las demás se quedan igual.
    if (Array.isArray(b.llm_patch.tools_upsert) && b.llm_patch.tools_upsert.length) {
      const incoming = b.llm_patch.tools_upsert.filter((t) => t && t.name && t.type);
      const names = new Set(incoming.map((t) => t.name));
      body.general_tools = [...(llm.general_tools || []).filter((t) => !names.has(t.name)), ...incoming];
    }
    if (prompt_prefix) {
      let gp = llm.general_prompt || "";
      if (marker && gp.includes(marker)) gp = gp.slice(gp.indexOf(marker + "END") >= 0 ? gp.indexOf(marker + "END") + (marker + "END").length : 0).trimStart();
      body.general_prompt = prompt_prefix + "\n\n" + gp;
    }
    const r = await fetch(API + "/update-retell-llm/" + llm.llm_id, { method: "PATCH", headers: hdr(env), body: JSON.stringify(body) });
    let pub = null;
    if (r.ok && b.llm_patch.publish) { try { const pr = await fetch(API + "/publish-agent-version/" + agentId, { method: "POST", headers: hdr(env) }); pub = pr.status + " " + (await pr.text()).slice(0, 200); } catch {} }
    return json({ status: r.status, publish: pub, error: r.ok ? null : (await r.text()).slice(0, 300) });
  }
  // create_agent: nuevo LLM + agente, copiando voz e idioma de un agente plantilla.
  if (b.create_agent) {
    const ca = b.create_agent;
    const tpl = ca.template ? await (await fetch(API + "/get-agent/" + ca.template, { headers: hdr(env) })).json() : {};
    const lr = await fetch(API + "/create-retell-llm", { method: "POST", headers: hdr(env), body: JSON.stringify({
      general_prompt: ca.general_prompt, begin_message: ca.begin_message ?? null, start_speaker: ca.start_speaker || "agent",
      general_tools: ca.tools || [], model: ca.model || undefined }) });
    const llm = await lr.json().catch(() => ({}));
    if (!lr.ok) return json({ step: "llm", status: lr.status, error: JSON.stringify(llm).slice(0, 400) }, 400);
    const body = { agent_name: ca.name, response_engine: { type: "retell-llm", llm_id: llm.llm_id },
      voice_id: ca.voice_id || tpl.voice_id, language: ca.language || tpl.language || "multi",
      webhook_url: HOOK, webhook_events: ["call_started", "call_ended", "call_analyzed"] };
    for (const k of ["voice_temperature", "voice_speed", "responsiveness", "interruption_sensitivity", "enable_backchannel", "ambient_sound", "end_call_after_silence_ms", "max_call_duration_ms"]) if (tpl[k] !== undefined) body[k] = tpl[k];
    const ar = await fetch(API + "/create-agent", { method: "POST", headers: hdr(env), body: JSON.stringify(body) });
    const ag = await ar.json().catch(() => ({}));
    return json({ status: ar.status, agent_id: ag.agent_id || null, llm_id: llm.llm_id, error: ar.ok ? null : JSON.stringify(ag).slice(0, 400) }, ar.ok ? 200 : 400);
  }
  // agent_patch: cambiar nombre o voz de un agente.
  if (b.agent_patch) {
    const { agent, agent_name, voice_id } = b.agent_patch;
    const body = {};
    if (agent_name) body.agent_name = agent_name;
    if (voice_id) body.voice_id = voice_id;
    for (const k of ["voice_speed", "voice_temperature", "responsiveness", "interruption_sensitivity", "begin_message_delay_ms"]) if (typeof b.agent_patch[k] === "number") body[k] = b.agent_patch[k];
    // copy_from: copia de otro agente los ajustes de voz y sonido indicados en copy_keys (sin la voz misma, salvo que se pida).
    if (b.agent_patch.copy_from && Array.isArray(b.agent_patch.copy_keys)) {
      const src = await (await fetch(API + "/get-agent/" + b.agent_patch.copy_from, { headers: hdr(env) })).json();
      for (const k of b.agent_patch.copy_keys) if (VOICE_KEYS.includes(k)) body[k] = src[k] === undefined ? null : src[k];
    }
    const r = await fetch(API + "/update-agent/" + agent, { method: "PATCH", headers: hdr(env), body: JSON.stringify(body) });
    return json({ status: r.status, sent: Object.keys(body), error: r.ok ? null : (await r.text()).slice(0, 300) });
  }
  // phone_inbound: qué agente contesta las llamadas entrantes de un número.
  if (b.phone_inbound) {
    const { number, agent } = b.phone_inbound;
    const r = await fetch(API + "/update-phone-number/" + encodeURIComponent(number), { method: "PATCH", headers: hdr(env),
      body: JSON.stringify({ inbound_agents: [{ agent_id: agent, weight: 1 }], inbound_agent_id: agent }) });
    return json({ status: r.status, error: r.ok ? null : (await r.text()).slice(0, 300), after: await status(env) });
  }
  if (b.ring_number) {
    if (env.CHATS && b.ring_delay_ms != null) await env.CHATS.put("config:ring_delay_ms", String(parseInt(b.ring_delay_ms, 10)));
    const r = await fetch(API + "/update-phone-number/" + encodeURIComponent(b.ring_number), { method: "PATCH", headers: hdr(env), body: JSON.stringify({ inbound_webhook_url: b.ring_off ? null : "https://smptijuana.com/api/voice/inbound" }) });
    return json({ ring: r.status, error: r.ok ? null : (await r.text()).slice(0, 300), after: await status(env) });
  }
  const agents = (b.agents || []).filter((x) => typeof x === "string" && x.startsWith("agent_"));
  if (!agents.length) return json({ error: "no_agents" }, 400);
  const out = [];
  for (const id of agents) {
    const r = await fetch(API + "/update-agent/" + id, { method: "PATCH", headers: hdr(env), body: JSON.stringify({ webhook_url: HOOK, webhook_events: ["call_started", "call_ended", "call_analyzed"] }) });
    let pub = null;
    if (r.ok && b.publish) { try { const pr = await fetch(API + "/publish-agent-version/" + id, { method: "POST", headers: hdr(env) }); pub = pr.status + " " + (await pr.text()).slice(0, 300); } catch {} }
    out.push({ id, update: r.status, publish: pub, error: r.ok ? null : (await r.text()).slice(0, 300) });
  }
  if (env.CHATS) await env.CHATS.put("config:notify_agents", JSON.stringify(agents));
  return json({ results: out, after: await status(env) });
}

export function onRequest() { return json({ error: "method_not_allowed" }, 405); }
