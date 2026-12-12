// Webhook de llamada entrante de Retell (número del SMP).
// Espera un momento antes de responder para que el cliente oiga timbrar
// antes de que conteste el agente, como una persona. Sin cambios al agente.
// Si este webhook falla, Retell conecta igual con el agente del número.
export async function onRequestPost({ request, env }) {
  let ms = parseInt(env.RING_DELAY_MS || "1500", 10);
  try { const v = await env.CHATS.get("config:ring_delay_ms"); if (v) ms = parseInt(v, 10); } catch {}
  if (!(ms >= 0 && ms <= 8000)) ms = 1500;
  await new Promise((r) => setTimeout(r, ms));
  return new Response(JSON.stringify({ call_inbound: { dynamic_variables: { call_direction: "inbound" } } }), { headers: { "content-type": "application/json" } });
}
export function onRequest() { return new Response("method_not_allowed", { status: 405 }); }
