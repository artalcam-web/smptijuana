// Funciones para el agente de voz de Retell (custom functions):
//   POST /api/voice/tools?k=TOKEN&fn=check_availability   args: { date? }
//   POST /api/voice/tools?k=TOKEN&fn=book_appointment     args: { date, time, name, phone, service, language }
//   POST /api/voice/tools?k=TOKEN&fn=request_human        args: { name, phone, question, language }
import { getSettings, freeSlots, describeSlots, createAppointment, notifyWhatsApp, niceDate } from "../../_lib/booking.js";
const json = (d, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { "content-type": "application/json; charset=utf-8" } });

export async function onRequestPost({ request, env, waitUntil }) {
  if (!env.CHATS) return json({ error: "no_storage" }, 503);
  const url = new URL(request.url);
  const s = await getSettings(env);
  if ((url.searchParams.get("k") || "") !== s.toolToken) return json({ error: "forbidden" }, 403);
  let b = {};
  try { b = await request.json(); } catch {}
  const args = (b && (b.args || b.arguments)) || b || {};
  const fn = url.searchParams.get("fn") || b.name || "";
  const lang = /^en/i.test(args.language || "") ? "en" : "es";

  if (fn === "check_availability") {
    let slots = await freeSlots(env, s);
    if (args.date && /^\d{4}-\d{2}-\d{2}$/.test(args.date)) {
      const day = slots.filter((x) => x.date === args.date);
      if (day.length) slots = day;
    }
    return json({ result: slots.length ? "Available start times for a 3-hour procedure (date: times):\n" + describeSlots(slots, 7) : "No free slots in the coming days." });
  }
  if (fn === "book_appointment") {
    const r = await createAppointment(env, { date: args.date, time: String(args.time || "").padStart(5, "0"), name: args.name, phone: args.phone, service: args.service, lang, source: "llamada" });
    if (!r.ok) return json({ result: "That time is no longer available. Offer other times from check_availability." });
    const a = r.appt;
    waitUntil(notifyWhatsApp(env, `🗓️ Nuevo apartado de procedimiento (llamada, falta anticipo) – SMP Tijuana\n${niceDate(a.date, a.time, "es")} (3 h)\nNombre: ${a.name}\nTeléfono: ${a.phone}\nServicio: ${a.service}\nPedirle por WhatsApp las fotos y el comprobante del anticipo.\nSe libera en ${s.holdHours} h si no paga.\nPanel: https://smptijuana.com/admin`, "request"));
    const amt = s.depositAmount ? `${s.depositAmount} ${s.depositCurrency}` : "the deposit";
    return json({ result: `Time held (not confirmed yet) for ${a.date} at ${a.time}, 3 hours. Tell the caller: the time is held for ${s.holdHours} hours; to confirm it they pay a deposit of ${amt}; the team will send them a WhatsApp right away with the payment details and to receive their scalp photos; once they send the deposit receipt the appointment is confirmed. They can also send photos and the receipt in the chat on smptijuana.com.` });
  }
  if (fn === "request_human") {
    waitUntil(notifyWhatsApp(env, `❓ Duda que el asistente no pudo resolver (llamada) – SMP Tijuana\nNombre: ${args.name || "-"}\nTeléfono: ${args.phone || "-"}\nPregunta: ${String(args.question || "").slice(0, 500)}`, "request"));
    if (env.CHATS) {
      const now = new Date().toISOString();
      waitUntil(env.CHATS.put("callback:" + now, JSON.stringify({ at: now, lang, name: args.name || "", phone: args.phone || "", when: "duda: " + String(args.question || "").slice(0, 200) }), { metadata: { at: now, lang, name: args.name || "", phone: args.phone || "", when: "duda: " + String(args.question || "").slice(0, 120) } }));
    }
    return json({ result: "The team was notified and will call back soon." });
  }
  return json({ error: "unknown_function" }, 400);
}
export function onRequest() { return json({ error: "method_not_allowed" }, 405); }
