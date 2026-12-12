// Webhook de Retell para el agente de SMP Tijuana.
// Cuando entra una llamada y cuando termina, le manda un SMS al dueño
// (a través del relevo de gabbysmaids.com, que tiene el número de Twilio).
// No se confía en el cuerpo: se vuelve a pedir la llamada a Retell con nuestra clave.
const ok = () => new Response("ok");

async function getCall(env, id) {
  const r = await fetch("https://api.retellai.com/v2/get-call/" + encodeURIComponent(id), {
    headers: { authorization: "Bearer " + env.RETELL_API_KEY },
  });
  return r.ok ? r.json() : null;
}

async function allowedAgents(env) {
  const ids = new Set([env.RETELL_AGENT_ID].filter(Boolean));
  try { const extra = await env.CHATS.get("config:notify_agents", "json"); (extra || []).forEach((x) => ids.add(x)); } catch {}
  return ids;
}

async function relay(env, text) {
  if (!env.RELAY_TOKEN) return false;
  try {
    const r = await fetch(env.RELAY_URL || "https://gabbysmaids.com/api/relay/owner-sms", {
      method: "POST",
      headers: { "content-type": "application/json", "x-relay-token": env.RELAY_TOKEN },
      body: JSON.stringify({ text }),
    });
    return r.ok;
  } catch { return false; }
}

const who = (c) => c.from_number || (c.call_type === "web_call" ? "la página web" : "número oculto");

export async function onRequestPost({ request, env, waitUntil }) {
  let body;
  try { body = await request.json(); } catch { return ok(); }
  const id = body.call && body.call.call_id;
  if (!id || !env.RETELL_API_KEY || !env.CHATS) return ok();
  const ev = body.event;
  if (ev !== "call_started" && ev !== "call_analyzed") return ok();
  const key = (ev === "call_started" ? "smpcallstarted:" : "smpcallnotified:") + id;
  if (await env.CHATS.get(key)) return ok();

  waitUntil((async () => {
    const c = await getCall(env, id);
    if (!c || !(await allowedAgents(env)).has(c.agent_id)) return;
    await env.CHATS.put(key, "1", { expirationTtl: 86400 * 7 });
    if (ev === "call_started") {
      await relay(env, `📞 SMP Tijuana: entró una llamada de ${who(c)}${c.to_number ? " al " + c.to_number : ""}.\nEscúchala en vivo: dashboard.retellai.com → Live Monitoring.`);
    } else {
      const secs = Math.round((c.duration_ms || ((c.end_timestamp || 0) - (c.start_timestamp || 0))) / 1000);
      const mins = Math.floor(secs / 60) + ":" + String(secs % 60).padStart(2, "0");
      const summary = (c.call_analysis && c.call_analysis.call_summary) || "Sin resumen.";
      await relay(env, `📞 SMP Tijuana – llamada terminada de ${who(c)} (${mins} min)\n\n${summary}`);
    }
  })());
  return ok();
}

export function onRequest() { return new Response("method_not_allowed", { status: 405 }); }
