// Guarda un texto (ej. un master prompt copiado de Salyum) en KV para usarlo al configurar
// las asistentes. Protegido con SETUP_TOKEN. Acepta text/plain para poder enviarse
// desde otra página sin preflight de CORS.
export async function onRequestPost({ request, env }) {
  let b = {};
  try { b = JSON.parse(await request.text()); } catch {}
  const t = String(b.t || "");
  if (!env.SETUP_TOKEN || t.length !== env.SETUP_TOKEN.length || t !== env.SETUP_TOKEN) return new Response("forbidden", { status: 403 });
  const key = String(b.key || "").replace(/[^a-z0-9_-]/gi, "").slice(0, 40);
  const text = String(b.text || "");
  if (!key || !text || text.length > 200000) return new Response("bad", { status: 400 });
  await env.CHATS.put("stash:" + key, text, { expirationTtl: 60 * 60 * 24 * 30 });
  return new Response("ok " + text.length, { headers: { "access-control-allow-origin": "*" } });
}
export function onRequest() { return new Response("method_not_allowed", { status: 405 }); }
