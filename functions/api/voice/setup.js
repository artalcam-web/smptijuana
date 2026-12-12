// Conecta el webhook de avisos (/api/voice/events) a los agentes de Retell de SMP Tijuana:
// el agente RETELL_AGENT_ID y el agente de cada número de teléfono de la cuenta que se indique.
// Protegido con SETUP_TOKEN. GET = ver estado; POST {agents:[...]} = aplicar.
const API = "https://api.retellai.com";
const json = (o, s = 200) => new Response(JSON.stringify(o, null, 2), { status: s, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const hdr = (env) => ({ authorization: "Bearer " + env.RETELL_API_KEY, "content-type": "application/json" });
const HOOK = "https://smptijuana.com/api/voice/events";

function authed(request, env) {
  const t = request.headers.get("x-setup-token") || "";
  return env.SETUP_TOKEN && t.length === env.SETUP_TOKEN.length && t === env.SETUP_TOKEN;
}

async function agentInfo(env, id) {
  const r = await fetch(API + "/get-agent/" + id, { headers: hdr(env) });
  if (!r.ok) return { agent_id: id, error: r.status };
  const a = await r.json();
  return { agent_id: id, name: a.agent_name, webhook_url: a.webhook_url || null, webhook_events: a.webhook_events || null };
}

async function status(env) {
  const nr = await fetch(API + "/list-phone-numbers", { headers: hdr(env) });
  const nums = await nr.json().catch(() => null);
  const phones = (Array.isArray(nums) ? nums : []).map((n) => ({
    number: n.phone_number, nickname: n.nickname || null,
    inbound_agent_id: n.inbound_agent_id || null, outbound_agent_id: n.outbound_agent_id || null,
  }));
  const ids = new Set([env.RETELL_AGENT_ID, ...phones.map((p) => p.inbound_agent_id)].filter(Boolean));
  const agents = await Promise.all([...ids].map((id) => agentInfo(env, id)));
  return { site_agent: env.RETELL_AGENT_ID, phones_status: nr.status, phones_raw: Array.isArray(nums) ? undefined : JSON.stringify(nums).slice(0, 300), phones, agents, relay_configured: !!env.RELAY_TOKEN };
}

export async function onRequestGet({ request, env }) {
  if (!authed(request, env)) return json({ error: "forbidden" }, 403);
  return json(await status(env));
}

export async function onRequestPost({ request, env }) {
  if (!authed(request, env)) return json({ error: "forbidden" }, 403);
  let b = {};
  try { b = await request.json(); } catch {}
  const agents = (b.agents || []).filter((x) => typeof x === "string" && x.startsWith("agent_"));
  if (!agents.length) return json({ error: "no_agents" }, 400);
  const out = [];
  for (const id of agents) {
    const r = await fetch(API + "/update-agent/" + id, { method: "PATCH", headers: hdr(env), body: JSON.stringify({ webhook_url: HOOK, webhook_events: ["call_started", "call_ended", "call_analyzed"] }) });
    let pub = null;
    if (r.ok) { try { const pr = await fetch(API + "/publish-agent/" + id, { method: "POST", headers: hdr(env) }); pub = pr.status + " " + (await pr.text()).slice(0, 200); } catch {} }
    out.push({ id, update: r.status, publish: pub, error: r.ok ? null : (await r.text()).slice(0, 300) });
  }
  if (env.CHATS) await env.CHATS.put("config:notify_agents", JSON.stringify(agents));
  return json({ results: out, after: await status(env) });
}

export function onRequest() { return json({ error: "method_not_allowed" }, 405); }
