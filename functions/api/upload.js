// Subida de fotos desde el chat (cuero cabelludo o comprobante). Las guarda en KV.
const json = (d, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { "content-type": "application/json; charset=utf-8" } });
export async function onRequestPost({ request, env }) {
  if (!env.CHATS) return json({ error: "no_storage" }, 503);
  let b;
  try { b = await request.json(); } catch { return json({ error: "bad_request" }, 400); }
  const chatId = String(b.chatId || "").replace(/[^a-zA-Z0-9]/g, "").slice(0, 24);
  const data = String(b.data || "");
  if (!chatId || !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(data)) return json({ error: "bad_image" }, 400);
  if (data.length > 2_500_000) return json({ error: "too_big" }, 413);
  const countKey = "imgcount:" + chatId;
  const n = parseInt((await env.CHATS.get(countKey)) || "0", 10);
  if (n >= 30) return json({ error: "too_many" }, 429);
  const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  await env.CHATS.put(`img:${chatId}:${id}`, data, { metadata: { at: new Date().toISOString() } });
  await env.CHATS.put(countKey, String(n + 1), { expirationTtl: 60 * 60 * 24 * 30 });
  return json({ ok: true, id });
}
export function onRequest() { return json({ error: "method_not_allowed" }, 405); }
