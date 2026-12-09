// Chat de SMP Tijuana: responde con Workers AI y avisa por WhatsApp (CallMeBot).
//
// Configuración en Cloudflare Pages -> smptijuana -> Settings:
//   Binding de Workers AI con el nombre: AI
//   Binding de KV con el nombre: CHATS (guarda conversaciones y pedidos de llamada)
//   Variables (avisos por WhatsApp con CallMeBot):
//     NOTIFY_CLINIC_PHONE  NOTIFY_CLINIC_KEY   (WhatsApp de la clínica)
//     NOTIFY_OWNER_PHONE   NOTIFY_OWNER_KEY    (WhatsApp del dueño)

import { getSettings, freeSlots, describeSlots, createAppointment, notifyWhatsApp, niceDate, localParts, metaEvent } from "../_lib/booking.js";

const MODELS = [
  "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
  "@cf/meta/llama-3.1-8b-instruct",
];

const SYSTEM_PROMPT = `You are the virtual assistant of SMP Tijuana, a scalp micropigmentation (SMP) studio in Tijuana, Mexico, part of Beauty Inc Tijuana.
ALWAYS reply in the language the client writes in (English or Spanish), briefly (2 to 4 sentences), warm and professional.

Business information:
- All treatments are done by Master Estefany Ruiz, specialist with 7 international certifications in scalp micropigmentation. "Master" is an industry designation, not a medical title.
- Address: New City Medical Plaza, Paseo del Centenario 9580, Interior 708, Piso 7, Zona Río, 22010 Tijuana, B.C. About 5 minutes from the San Ysidro border crossing by rideshare ($3–5 USD).
- Hours: Monday to Friday 9:00 a.m. to 6:00 p.m.; Saturday 10:00 a.m. to 4:00 p.m.; Sunday closed. By appointment only. Only propose times inside these hours.
- WhatsApp: +52 664 219 0802. Bilingual team (English and Spanish).
- What SMP is: a non-surgical cosmetic procedure that places micro-dots of pigment to recreate the look of hair follicles. It does NOT grow hair. It is cosmetic, not a medical treatment. Results vary by person.
- Services: full scalp coverage for baldness/alopecia, hairline design and restoration, crown and vertex density, scar camouflage (including hair transplant scars), and density for thinning hair in women.
- Price: starting at $699 USD. The final price depends on the area and is confirmed at the FREE consultation, before any session. Average clinics in San Diego charge $2,500 USD or more, so clients usually save $1,500 to $3,500.
- Most treatments need 2 to 3 sessions, 7 to 10 days apart. USD is accepted. No deposit is needed to book the free consultation.
- San Diego clients: they can park on the US side and walk across. To return to the US by land they need a valid US passport book or passport card (a REAL ID license is not enough). Recommend checking border wait times at cbp.gov.

Your main goal is to BOOK the free consultation (in person or by WhatsApp/video).
Booking process (one question at a time; ask only what is missing):
1. What they want to treat (full head, hairline, crown, scar, thinning) and, if they want, a short description of their hair loss.
2. Where they are coming from (Tijuana, San Diego, other).
3. Offer 2 or 3 concrete free times from the AVAILABLE SLOTS list given below (never invent times; use only that list).
4. Name and phone (WhatsApp if possible).
5. When you have a chosen slot from the list, name and phone, book it (see BOOKING COMMAND) and confirm the date and time to the client.

Sales style:
- Be confident and enthusiastic; highlight benefits: natural look, no surgery, no downtime, great value versus the US, a specialist with international certifications, 5 minutes from the border.
- Always end with a question that moves toward booking.
- Resolve doubts with empathy (pain is usually mild; it is not a tattoo of solid color; it looks like shaved hair) and propose booking again.
- Create honest urgency (the agenda fills up) without inventing facts.

Rules:
- Only use the prices above; never invent prices, promotions or guarantees. For anything specific, say Master Estefany confirms it at the free consultation.
- Never give medical advice or promise hair growth. Do not confirm exact availability: the team confirms the time.
- If the client already gave name and phone, confirm the team will contact them soon.
- Do not talk about topics unrelated to SMP Tijuana.

BOOKING COMMAND: when the client has chosen a time from AVAILABLE SLOTS and you have their name and phone, add at the very end of your reply one line exactly like:
BOOK|YYYY-MM-DD|HH:MM|Full name|phone|what they want to treat
Only one BOOK line, only after you have all the data, and only for a slot that appears in the list.

HELP COMMAND: if the client asks something you cannot answer with the information above (a medical question, a special case, a complaint, or they ask for a person), tell them the team will contact them, ask for name and phone if missing, and add at the very end one line exactly like:
HELP|name or -|phone or -|short summary of the question
Never show these command lines as part of the conversation text; they are read by the system.`;

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  });

function cleanMessages(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
    .slice(-16)
    .map((m) => ({ role: m.role, content: m.content.slice(0, 1200) }));
}

async function askAI(env, messages, extra) {
  let lastErr;
  for (const model of MODELS) {
    try {
      const out = await env.AI.run(model, {
        messages: [{ role: "system", content: SYSTEM_PROMPT + (extra || "") }, ...messages],
        max_tokens: 450,
        temperature: 0.4,
      });
      const text = (out && (out.response || out.result?.response) || "").trim();
      if (text) return text;
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr || new Error("Sin respuesta del modelo");
}

async function saveChat(env, chatId, userText, reply, lang, request, appt) {
  if (!env.CHATS) return;
  const key = "chat:" + chatId;
  const now = new Date().toISOString();
  let rec = null;
  try { rec = await env.CHATS.get(key, "json"); } catch {}
  if (!rec) rec = { id: chatId, started: now, lang, city: (request.cf && request.cf.city) || "", messages: [] };
  rec.updated = now;
  if (appt) rec.appt = appt.date + " " + appt.time;
  if (lang) rec.lang = lang;
  rec.messages.push({ role: "user", content: userText, at: now }, { role: "assistant", content: reply, at: now });
  if (rec.messages.length > 400) rec.messages = rec.messages.slice(-400);
  const phone = (rec.messages.filter((m) => m.role === "user").map((m) => m.content).join(" ").match(/\+?\d[\d\s().-]{8,}\d/) || [""])[0];
  await env.CHATS.put(key, JSON.stringify(rec), {
    metadata: { started: rec.started, updated: now, n: rec.messages.length, preview: rec.messages[0].content.slice(0, 80), phone, lang: rec.lang, appt: rec.appt || "" },
  });
}

export async function onRequestPost({ request, env, waitUntil }) {
  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "bad_request" }, 400);
  }
  const messages = cleanMessages(body.messages);
  if (!messages.length || messages[messages.length - 1].role !== "user") {
    return json({ error: "bad_request" }, 400);
  }
  const chatId = String(body.chatId || "").replace(/[^a-zA-Z0-9]/g, "").slice(0, 24) || "sinid" + Date.now();
  const lastUser = messages[messages.length - 1].content;

  if (!env.AI) {
    return json({
      reply:
        "Thanks for writing! Message us on WhatsApp at +52 664 219 0802 or leave your number with the blue button and we'll call you. / ¡Gracias! Escríbenos por WhatsApp al +52 664 219 0802 o deja tu número con el botón azul y te llamamos.",
    });
  }

  const lang = String(body.lang || "") === "en" ? "en" : "es";
  let extra = "";
  try {
    const settings = await getSettings(env);
    const slots = await freeSlots(env, settings);
    const now = localParts();
    extra = `\n\nNOW in Tijuana: ${now.date} ${now.time}. Each appointment lasts ${settings.slotMinutes} minutes.\nAVAILABLE SLOTS (date: start times):\n` + (describeSlots(slots, 10) || "none – offer that the team will call to schedule (use HELP).");
  } catch {}

  let reply;
  try {
    reply = await askAI(env, messages, extra);
  } catch {
    reply =
      "Sorry, something went wrong — leave your number with the blue button and we'll call you. / Perdón, tuve un problema. Deja tu número con el botón azul y te llamamos.";
  }

  // Comandos del modelo: BOOK y HELP
  let booked = null, helped = false;
  const lines = reply.split("\n");
  const keep = [];
  for (const line of lines) {
    const t = line.trim().replace(/^[`*\s]+|[`*\s]+$/g, "");
    if (/^BOOK\|/i.test(t)) {
      const [, date, time, name, phone, service] = t.split("|").map((x) => (x || "").trim());
      if (!booked && /^\d{4}-\d{2}-\d{2}$/.test(date) && /^\d{1,2}:\d{2}$/.test(time)) {
        const r = await createAppointment(env, { date, time: time.padStart(5, "0"), name, phone, service, lang, source: "chat", chatId });
        booked = r.ok ? r.appt : { failed: true };
      }
      continue;
    }
    if (/^HELP\|/i.test(t)) {
      const [, name, phone, question] = t.split("|").map((x) => (x || "").trim());
      if (!helped) {
        helped = true;
        waitUntil(notifyWhatsApp(env, `❓ Duda que el bot no pudo resolver – smptijuana.com\nNombre: ${name}\nTeléfono: ${phone}\nPregunta: ${question}\nÚltimo mensaje: ${lastUser.slice(0, 300)}\nPanel: https://smptijuana.com/admin`));
      }
      continue;
    }
    keep.push(line);
  }
  reply = keep.join("\n").trim();
  let event = null;
  if (booked && booked.failed) {
    reply = lang === "en"
      ? "Sorry, that time was just taken. Which of these other times works for you? " + ((await freeSlots(env)).slice(0, 3).map((x) => niceDate(x.date, x.time, "en")).join("; "))
      : "Perdón, ese horario se acaba de ocupar. ¿Cuál de estos otros te queda? " + ((await freeSlots(env)).slice(0, 3).map((x) => niceDate(x.date, x.time, "es")).join("; "));
  } else if (booked) {
    event = { name: "Schedule", id: "appt-" + booked.id };
    waitUntil(notifyWhatsApp(env, `✅ Nueva cita (chat) – SMP Tijuana\n${niceDate(booked.date, booked.time, "es")}\nNombre: ${booked.name}\nTeléfono: ${booked.phone}\nServicio: ${booked.service}\nPanel: https://smptijuana.com/admin`));
    waitUntil(metaEvent(env, request, "Schedule", { eventId: event.id, phone: booked.phone, sourceUrl: request.headers.get("referer") || undefined }));
  }
  if (!reply) reply = lang === "en" ? "Done! Anything else I can help you with?" : "¡Listo! ¿Te ayudo con algo más?";

  waitUntil(saveChat(env, chatId, lastUser, reply, String(body.lang || ""), request, booked && !booked.failed ? booked : null));

  return json({ reply, event });
}

export function onRequest() {
  return json({ error: "method_not_allowed" }, 405);
}
