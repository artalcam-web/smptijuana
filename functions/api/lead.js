// Copia de cada solicitud de /request-a-call/ con la prueba del permiso (qué texto vio, cuándo y desde dónde).
// El contacto, el aviso y la llamada los hace Salyum; si Salyum no contestó, aquí se avisa al dueño para que no se pierda.
import { notifyWhatsApp } from "../_lib/booking.js";
const json = (d, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { "content-type": "application/json; charset=utf-8" } });
const clip = (x, n) => String(x == null ? "" : x).replace(/\s+/g, " ").trim().slice(0, n);

export async function onRequestPost({ request, env, waitUntil }) {
  const origin = request.headers.get("origin") || "";
  if (!/^https:\/\/(www\.)?smptijuana\.com$/.test(origin)) return json({ ok: false }, 403);
  let b;
  try { b = await request.json(); } catch { return json({ ok: false }, 400); }
  const name = clip(b.name, 80), phone = clip(b.phone, 30);
  if (b.website || !name || (phone.match(/\d/g) || []).length < 10) return json({ ok: false }, 400);
  if (!env.CHATS) return json({ ok: false }, 503);
  const ip = request.headers.get("cf-connecting-ip") || "", hora = new Date().toISOString(), k = b.consent || {};
  const rk = "leadip:" + ip, n = parseInt((await env.CHATS.get(rk)) || "0", 10);
  if (n >= 6) return json({ ok: false }, 429);
  await env.CHATS.put(rk, String(n + 1), { expirationTtl: 600 });
  await env.CHATS.put("lead:" + hora + ":" + Math.random().toString(36).slice(2, 7), JSON.stringify({
    at: hora, name, phone, message: clip(b.message, 400), source: clip(b.source, 120), salyum: b.salyum === true, ip, ua: clip(request.headers.get("user-agent"), 250),
    consent: { calls: k.calls === true, texts: k.texts === true, text: String(k.text || "").slice(0, 1500) },
  }), { metadata: { at: hora, name, phone } });
  if (b.salyum !== true) waitUntil(notifyWhatsApp(env, `Solicitud en smptijuana.com que no entró a Salyum. Llámale tú.\nNombre: ${name}\nTeléfono: ${phone}\n${clip(b.message, 200)}`, "request"));
  return json({ ok: true });
}
export function onRequest() { return json({ ok: false }, 405); }
