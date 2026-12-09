import { metaEvent } from "../_lib/booking.js";
// "Te llamamos": el cliente deja su número y avisamos por WhatsApp (CallMeBot).
// Variables en Cloudflare Pages: NOTIFY_CLINIC_PHONE / NOTIFY_CLINIC_KEY y NOTIFY_OWNER_PHONE / NOTIFY_OWNER_KEY.
const json = (d, s = 200) =>
  new Response(JSON.stringify(d), { status: s, headers: { "content-type": "application/json; charset=utf-8" } });

async function send(phone, key, text) {
  if (!phone || !key) return false;
  const url = "https://api.callmebot.com/whatsapp.php?phone=" + encodeURIComponent(phone) +
    "&text=" + encodeURIComponent(text) + "&apikey=" + encodeURIComponent(key);
  try { const r = await fetch(url); return r.ok; } catch { return false; }
}

export async function onRequestPost({ request, env, waitUntil }) {
  let b;
  try { b = await request.json(); } catch { return json({ ok: false }, 400); }
  const lang = b.lang === "es" ? "es" : "en";
  const name = String(b.name || "").trim().slice(0, 80);
  const phone = String(b.phone || "").trim().slice(0, 30);
  const when = { asap: "lo antes posible", morning: "mañana", afternoon: "tarde", evening: "noche" }[b.when] || "lo antes posible";
  if (!name || (phone.match(/\d/g) || []).length < 10) return json({ ok: false }, 400);

  waitUntil(metaEvent(env, request, "Lead", { eventId: String(b.eventId || "").slice(0, 40) || undefined, phone, sourceUrl: request.headers.get("referer") || undefined }));
  const text = `📞 Pide que le llamen – smptijuana.com\nIdioma: ${lang === "es" ? "Español" : "Inglés"}\nNombre: ${name}\nTeléfono: ${phone}\nHorario: ${when}`;
  waitUntil(Promise.all([
    send(env.NOTIFY_CLINIC_PHONE, env.NOTIFY_CLINIC_KEY, text),
    send(env.NOTIFY_OWNER_PHONE, env.NOTIFY_OWNER_KEY, text),
  ]));
  if (env.CHATS) {
    const now = new Date().toISOString();
    waitUntil(env.CHATS.put("callback:" + now, JSON.stringify({ at: now, lang, name, phone, when }), {
      metadata: { at: now, lang, name, phone, when },
    }));
  }
  return json({ ok: true });
}

export function onRequest() { return json({ ok: false }, 405); }
