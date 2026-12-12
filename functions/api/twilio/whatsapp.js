// WhatsApp entrante al número del SMP (+1 858 242 4580) por Twilio.
// Lo contesta la misma asistente del chat de smptijuana.com (/api/chat): mismos precios,
// misma agenda y mismos avisos. En Twilio, el webhook de mensajes entrantes del sender
// de WhatsApp apunta a https://smptijuana.com/api/twilio/whatsapp
// Twilio recibe un 200 vacío al momento; la respuesta sale después por el relevo de
// gabbysmaids.com (que tiene la clave de Twilio), para no pasarse del tiempo de espera.
import { onRequestPost as chat } from "../chat.js";

const ACCOUNT_SHA256 = "5c8e1903e6a221f67b3234926a7be811782693b5bb0da78cac1943ecf4676f91";
const empty = () => new Response("<Response></Response>", { headers: { "content-type": "text/xml" } });

async function sha256(t) { const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)); return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join(""); }

async function readForm(request) {
  const p = {};
  try { for (const [k, v] of (await request.formData()).entries()) p[k] = String(v); } catch {}
  return p;
}

function guessLang(text, prev) {
  const t = (text || "").toLowerCase();
  if (/[ñ¿¡áéíóú]|\b(hola|gracias|precio|cuanto|cuánto|quiero|cita|buenas|información|informacion|cabello|pelo)\b/.test(t)) return "es";
  if (/\b(hi|hello|price|how much|thanks|thank you|appointment|hair|info|please)\b/.test(t)) return "en";
  return prev || "es";
}

async function relayWhatsApp(env, from, to, body) {
  if (!env.RELAY_TOKEN) return false;
  try {
    const r = await fetch("https://gabbysmaids.com/api/relay/wa-send", {
      method: "POST",
      headers: { "content-type": "application/json", "x-relay-token": env.RELAY_TOKEN },
      body: JSON.stringify({ from, to, body }),
    });
    return r.ok;
  } catch { return false; }
}

async function saveImage(env, chatId, url, type) {
  try {
    const r = await fetch(url);
    if (!r.ok) return null;
    const buf = new Uint8Array(await r.arrayBuffer());
    if (buf.length > 1_800_000) return null;
    let bin = "";
    for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
    const mime = /png/.test(type) ? "image/png" : /webp/.test(type) ? "image/webp" : "image/jpeg";
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    await env.CHATS.put(`img:${chatId}:${id}`, `data:${mime};base64,` + btoa(bin), { metadata: { at: new Date().toISOString(), via: "whatsapp" } });
    return id;
  } catch { return null; }
}

export async function onRequestPost({ request, env, waitUntil }) {
  const p = await readForm(request);
  if (!p.AccountSid || (await sha256(p.AccountSid)) !== ACCOUNT_SHA256) return new Response("forbidden", { status: 403 });
  if (!env.CHATS) return empty();
  const to = (p.From || "").replace(/^whatsapp:/, "");
  const me = (p.To || "").replace(/^whatsapp:/, "");
  if (!/^\+\d{8,15}$/.test(to)) return empty();
  if (p.MessageSid && (await env.CHATS.get("wamsg:" + p.MessageSid))) return empty();
  if (p.MessageSid) await env.CHATS.put("wamsg:" + p.MessageSid, "1", { expirationTtl: 86400 });

  waitUntil((async () => {
    const chatId = ("wa" + to.replace(/\D/g, "")).slice(0, 24);
    const histKey = "wahist:" + chatId;
    let st = { lang: null, messages: [] };
    try { st = (await env.CHATS.get(histKey, "json")) || st; } catch {}

    const images = [];
    const n = parseInt(p.NumMedia || "0", 10) || 0;
    for (let i = 0; i < Math.min(n, 4); i++) {
      const type = p["MediaContentType" + i] || "";
      if (!/^image\//.test(type)) continue;
      const id = await saveImage(env, chatId, p["MediaUrl" + i], type);
      if (id) images.push(id);
    }
    let text = (p.Body || "").trim();
    if (!text && images.length) text = "(envió fotos / sent photos)";
    if (!text) return;
    const lang = guessLang(text, st.lang);
    const messages = [...st.messages, { role: "user", content: text }].slice(-20);

    let reply = "";
    try {
      const req = new Request("https://smptijuana.com/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json", "user-agent": "twilio-whatsapp", referer: "https://smptijuana.com/whatsapp" },
        body: JSON.stringify({ messages, chatId, lang, images }),
      });
      const res = await chat({ request: req, env, waitUntil });
      const d = await res.json();
      reply = String((d && d.reply) || "").trim();
    } catch {}
    if (!reply) reply = lang === "en" ? "Thanks for your message! Our team will reply shortly." : "¡Gracias por tu mensaje! En un momento te responde nuestro equipo.";

    await relayWhatsApp(env, me || "+18582424580", to, reply);
    messages.push({ role: "assistant", content: reply });
    await env.CHATS.put(histKey, JSON.stringify({ lang, messages: messages.slice(-20) }), { expirationTtl: 60 * 60 * 24 * 60 });
  })());
  return empty();
}

export function onRequest() { return new Response("method_not_allowed", { status: 405 }); }
