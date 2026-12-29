// Mensajes de texto (SMS/MMS) al número de SMP, +1 619 775 3133 (Telnyx).
// Los contesta la misma asistente del chat de smptijuana.com (/api/chat).
// En Telnyx, el perfil de mensajes "SMP Tijuana" apunta a https://smptijuana.com/api/telnyx/sms
//
// Configuración en Cloudflare Pages -> smptijuana -> Settings:
//   Service binding TELNYX -> Worker telnyx-conector, entrada "Internal" (la llave de Telnyx se queda allá).
//   KV CHATS y Workers AI, los mismos del chat.
import { onRequestPost as chat } from "../chat.js";
import { notifyWhatsApp } from "../../_lib/booking.js";

const NUMBER = "+16197753133";
// Llave PÚBLICA con la que Telnyx firma sus avisos (GET /v2/public_key). No es secreta.
const TELNYX_PUBLIC_KEY = "T5NBGLuWWsK/1K9Q8rGqBgDrKeyic4E8B59fTXiumy8=";
const MAX_AGE_S = 300;
const OPT_LINE = { en: "Reply STOP to opt out, HELP for help. Msg & data rates may apply.", es: "Responde STOP para no recibir mensajes, HELP para ayuda. Pueden aplicar tarifas." };

const ok = () => new Response("ok");
const b64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export async function verify(raw, sig, ts, key = TELNYX_PUBLIC_KEY, now = Date.now()) {
  if (!sig || !/^\d+$/.test(ts || "") || Math.abs(now / 1000 - Number(ts)) > MAX_AGE_S) return false;
  try {
    const k = await crypto.subtle.importKey("raw", b64(key), { name: "Ed25519" }, false, ["verify"]);
    return await crypto.subtle.verify({ name: "Ed25519" }, k, b64(sig), new TextEncoder().encode(ts + "|" + raw));
  } catch { return false; }
}

export function guessLang(text, prev) {
  const t = (text || "").toLowerCase();
  if (/[ñ¿¡áéíóú]|\b(hola|gracias|precio|cuanto|quiero|cita|buenas|informacion|cabello|pelo)\b/.test(t)) return "es";
  if (/\b(hi|hello|hey|price|how|what|thanks|thank|appointment|hair|info|please|yes)\b/.test(t)) return "en";
  return prev || "en";
}

// Palabras que atiende la compañía o Telnyx: aquí nunca se contestan con la asistente.
export function keyword(text) {
  const t = (text || "").trim().toUpperCase().replace(/[.!]+$/, "");
  if (["STOP", "STOPALL", "UNSUBSCRIBE", "CANCEL", "END", "QUIT", "ALTO", "BAJA"].includes(t)) return "stop";
  if (["START", "UNSTOP"].includes(t)) return "start";
  if (["HELP", "INFO", "AYUDA"].includes(t)) return "help";
  return null;
}

// En texto no hay botón 📎 y los emojis encarecen el mensaje.
export function forSms(reply) {
  return String(reply || "")
    .replace(/ with the 📎 button/g, "").replace(/ con el botón 📎/g, "")
    .replace(/\p{Extended_Pictographic}\uFE0F?/gu, "")
    .replace(/[ \t]{2,}/g, " ").replace(/[ \t]+\n/g, "\n").trim().slice(0, 1500);
}

async function send(env, to, text) {
  if (!env.TELNYX) return false;
  try {
    const r = await env.TELNYX.telnyx("POST", "/v2/messages", null, { from: NUMBER, to, text });
    return !!(r && r.ok);
  } catch { return false; }
}

async function saveImage(env, chatId, m) {
  try {
    const u = new URL(m.url);
    if (u.protocol !== "https:" || !/^image\//.test(m.content_type || "")) return null;
    const r = await fetch(u);
    if (!r.ok) return null;
    const buf = new Uint8Array(await r.arrayBuffer());
    if (!buf.length || buf.length > 1_800_000) return null;
    let bin = "";
    for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
    const mime = /png/.test(m.content_type) ? "image/png" : /webp/.test(m.content_type) ? "image/webp" : "image/jpeg";
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    await env.CHATS.put(`img:${chatId}:${id}`, `data:${mime};base64,` + btoa(bin), { metadata: { at: new Date().toISOString(), via: "sms" } });
    return id;
  } catch { return null; }
}

async function answer(env, p, waitUntil) {
  const to = (p.from && p.from.phone_number) || "";
  const chatId = ("sms" + to.replace(/\D/g, "")).slice(0, 24);
  const key = "smshist:" + chatId;
  const st = (await env.CHATS.get(key, "json").catch(() => null)) || { lang: null, stopped: false, messages: [] };
  const save = (x) => env.CHATS.put(key, JSON.stringify({ ...st, ...x }), { expirationTtl: 60 * 60 * 24 * 60 });

  const raw = (p.text || "").trim();
  const kw = keyword(raw);
  const lang = guessLang(raw, st.lang);
  if (kw === "stop") { await save({ stopped: true }); return; }   // Telnyx manda la confirmación de baja
  if (kw === "start") { await save({ stopped: false }); return; }
  if (st.stopped) return;
  if (kw === "help") {
    await send(env, to, "SMP Tijuana: for help call +1 (619) 775-3133 or visit https://smptijuana.com. Reply STOP to opt out. Msg & data rates may apply.");
    return;
  }

  const images = [];
  for (const m of (p.media || []).slice(0, 4)) { const id = await saveImage(env, chatId, m); if (id) images.push(id); }
  const text = raw || (images.length ? "(sent photos / envió fotos)" : "");
  if (!text) return;
  const first = !st.messages.length;
  if (first) waitUntil(notifyWhatsApp(env, `Mensaje de texto nuevo en el 619 de SMP\nDe: ${to}\n"${text.slice(0, 300)}"`, "request"));

  const messages = [...st.messages, { role: "user", content: text }].slice(-20);
  let reply = "";
  try {
    const req = new Request("https://smptijuana.com/api/chat", {
      method: "POST",
      headers: { "content-type": "application/json", "user-agent": "telnyx-sms", referer: "https://smptijuana.com/sms" },
      body: JSON.stringify({ messages, chatId, lang, images }),
    });
    reply = forSms((await (await chat({ request: req, env, waitUntil })).json()).reply);
  } catch {}
  if (!reply) reply = lang === "en" ? "Thanks for your message! Our team will reply shortly." : "Gracias por tu mensaje. En un momento te responde nuestro equipo.";
  messages.push({ role: "assistant", content: reply });

  const sent = await send(env, to, first ? `SMP Tijuana: ${reply}\n\n${OPT_LINE[lang]}` : reply);
  await save({ lang, messages: messages.slice(-20) });
  if (!sent) await failed(env, to);
}

// Si un texto no sale (por ejemplo, falta el registro 10DLC), se avisa una vez al día por cliente.
async function failed(env, to) {
  const k = "smsfail:" + to.replace(/\D/g, "");
  if (await env.CHATS.get(k)) return;
  await env.CHATS.put(k, "1", { expirationTtl: 86400 });
  await notifyWhatsApp(env, `No salió la respuesta por texto a ${to} (619 de SMP). Contéstale tú; la plática está en https://smptijuana.com/admin`, "request");
}

export async function onRequestPost({ request, env, waitUntil }) {
  const raw = await request.text();
  if (!(await verify(raw, request.headers.get("telnyx-signature-ed25519"), request.headers.get("telnyx-timestamp"), env.TELNYX_PUBLIC_KEY || TELNYX_PUBLIC_KEY))) return new Response("forbidden", { status: 403 });
  let d;
  try { d = JSON.parse(raw).data; } catch { return new Response("bad_request", { status: 400 }); }
  const p = (d && d.payload) || {};
  if (!env.CHATS || !d) return ok();

  if (d.event_type === "message.finalized") {
    const t = (p.to || [])[0] || {};
    if (p.from && p.from.phone_number === NUMBER && /failed/.test(t.status || "")) waitUntil(failed(env, t.phone_number || ""));
    return ok();
  }
  if (d.event_type !== "message.received") return ok();
  const from = (p.from && p.from.phone_number) || "";
  if (!(p.to || []).some((t) => t.phone_number === NUMBER) || !/^\+\d{8,15}$/.test(from) || from === NUMBER) return ok();
  const seen = "smsmsg:" + p.id;
  if (p.id) {
    if (await env.CHATS.get(seen)) return ok();
    await env.CHATS.put(seen, "1", { expirationTtl: 86400 });
  }
  waitUntil(answer(env, p, waitUntil));
  return ok();
}

export function onRequest() { return new Response("method_not_allowed", { status: 405 }); }
