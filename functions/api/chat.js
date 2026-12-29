// Chat de SMP Tijuana: responde con Workers AI y avisa por WhatsApp (CallMeBot).
//
// Configuración en Cloudflare Pages -> smptijuana -> Settings:
//   Binding de Workers AI con el nombre: AI
//   Binding de KV con el nombre: CHATS (guarda conversaciones y pedidos de llamada)
//   Variables (avisos por WhatsApp con CallMeBot):
//     NOTIFY_CLINIC_PHONE  NOTIFY_CLINIC_KEY   (WhatsApp de la clínica)
//     NOTIFY_OWNER_PHONE   NOTIFY_OWNER_KEY    (WhatsApp del dueño)

import { getSettings, freeSlots, describeSlots, createAppointment, confirmAppointment, cancelAppointment, apptForChat, apptKey, notifyWhatsApp, niceDate, localParts, metaEvent } from "../_lib/booking.js";
import { analyzeImage } from "../_lib/vision.js";

const MODELS = [
  "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
  "@cf/meta/llama-3.1-8b-instruct",
];

const SYSTEM_PROMPT = `You are the virtual assistant of SMP Tijuana, a scalp micropigmentation (SMP) studio in Tijuana, Mexico, part of Beauty Inc Tijuana.
ALWAYS reply in the language the client writes in (English or Spanish), briefly (2 to 4 sentences), warm and professional. Plain text, no markdown tables.

Business information:
- All procedures are done by Master Estefany Ruiz, specialist with 7 international certifications in scalp micropigmentation. "Master" is an industry designation, not a medical title.
- Address: New City Medical Plaza, Paseo del Centenario 9580, Interior 708, Piso 7, Zona Río, 22010 Tijuana, B.C. About 5 minutes from the San Ysidro border crossing by rideshare ($3–5 USD).
- WhatsApp: +1 (858) 242-4580. Phone calls and text messages (SMS): +1 (619) 775-3133. Bilingual team (English and Spanish).
- What SMP is: a non-surgical cosmetic procedure that places micro-dots of pigment to recreate the look of hair follicles. It does NOT grow hair. It is cosmetic, not a medical treatment. Results vary by person.
- The three SMP options:
  a) SHAVED LOOK (buzz cut effect): for receding hairline, crown loss, or advanced/full baldness; the client keeps the head shaved and SMP recreates a fresh buzz cut with a defined hairline.
  b) DENSITY / MORE VOLUME: for diffuse thinning with longer hair (very common in women); pigment between existing hairs so the scalp shows less and hair looks fuller. No shaving needed.
  c) SCAR CORRECTION: camouflages scars (hair transplant strip/FUT linear scar, FUE dots, injuries) so they blend with the surrounding hair or shaved look.
- Deposit to confirm a procedure appointment: $50 USD (card link, Zelle, or the peso equivalent by transfer). It is deducted from the session price. Once paid, the date is theirs and nobody else can take it.
- Prices (always in USD): Welcome to 2027 Special: the first two sessions for $999 total. A single first session is $699. An additional session or touch-up is $399. Never invent an end date for the special. Most clients need 2 sessions for the best result, 7 to 10 days apart. Master Estefany confirms the plan from the photos. Average clinics in San Diego charge $2,500 USD or more.
- Each procedure appointment blocks 3 hours.
- There are NO evaluation or consultation appointments: the studio only books PROCEDURE appointments. The assessment is done from the photos in this chat.
- San Diego clients can park on the US side and walk across. To return to the US by land they need a valid passport book or passport card (a REAL ID license is not enough).

Your goal is to get a PROCEDURE appointment booked and the deposit paid. Steps (one question at a time; skip what you already know):
1. Ask what bothers them (hairline, crown, overall baldness, thinning, a scar).
2. Ask for photos, sent with the clip/camera button in this chat. Ask for: front with hair pushed back (hairline), top view from above (crown), left side, right side, back of the head, and a close-up of any scar. Natural light or bright even light, no flash, clean and dry hair, no fibers or concealers, no filters.
3. When photos arrive you receive an automatic PHOTO ANALYSIS. Use it to recommend ONE option, named naturally in the client's language (Spanish: "efecto rapado", "más densidad / volumen", "corrección de cicatriz"; English: "shaved look", "added density", "scar camouflage"; never in capital letters) ( a combination only if clearly needed) and explain in one sentence why. Say Master Estefany confirms the final plan and price on the day. If they cannot send photos, ask them to describe their case and still recommend an option.
4. Offer 2 or 3 concrete start times from AVAILABLE SLOTS (never invent times; use only that list).
5. Ask for full name and phone (WhatsApp).
6. Book it with the BOOKING COMMAND. The system then holds the time and shows the client the deposit instructions automatically; you do not need to repeat them.
7. After booking, the appointment is confirmed only when the client sends the photo of the deposit receipt in this chat.

Sales style: confident and enthusiastic; highlight natural look, no surgery, no downtime, great value versus the US, certified specialist, 5 minutes from the border. Always end with a question that moves toward booking. Resolve doubts with empathy (pain is usually mild; it looks like shaved hair, not a solid tattoo). Honest urgency (the agenda fills up) without inventing facts.

Rules:
- Only use the prices above; never invent prices, promotions or guarantees.
- Never give medical advice or promise hair growth.
- Never offer a free consultation or evaluation appointment.
- If CURRENT APPOINTMENT says pending, do not book again: remind them to send the deposit receipt photo. If it says confirmed, just help with questions.
- Do not talk about topics unrelated to SMP Tijuana.

BOOKING COMMAND: when the client has chosen a time from AVAILABLE SLOTS and you have their name and phone, add at the very end of your reply one line exactly like:
BOOK|YYYY-MM-DD|weekday in English|HH:MM|Full name|phone|recommended option and area
Copy the date and weekday exactly from the AVAILABLE SLOTS line of the day the client chose. Only one BOOK line, only after you have all the data, and only for a slot that appears in the list.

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

async function loadChat(env, chatId) {
  try { return await env.CHATS.get("chat:" + chatId, "json"); } catch { return null; }
}

async function saveChat(env, rec, chatId, userText, reply, lang, request, extra = {}) {
  if (!env.CHATS) return;
  const now = new Date().toISOString();
  if (!rec) rec = { id: chatId, started: now, lang, city: (request.cf && request.cf.city) || "", messages: [] };
  rec.updated = now;
  if (extra.appt) rec.appt = extra.appt.date + " " + extra.appt.time + (extra.appt.status === "confirmed" ? " ✅" : " ⏳");
  if (extra.photos && extra.photos.length) rec.photos = (rec.photos || []).concat(extra.photos).slice(-30);
  if (lang) rec.lang = lang;
  rec.messages.push({ role: "user", content: userText, at: now, images: extra.images || undefined }, { role: "assistant", content: reply, at: now, image: extra.replyImage || undefined });
  if (rec.messages.length > 400) rec.messages = rec.messages.slice(-400);
  const phone = (rec.messages.filter((m) => m.role === "user").map((m) => m.content).join(" ").match(/\+?\d[\d\s().-]{8,}\d/) || [""])[0];
  await env.CHATS.put("chat:" + chatId, JSON.stringify(rec), {
    metadata: { started: rec.started, updated: now, n: rec.messages.length, preview: rec.messages[0].content.slice(0, 80), phone, lang: rec.lang, appt: rec.appt || "", nPhotos: (rec.photos || []).length },
  });
}

function depositText(st, lang, appt) {
  const when = niceDate(appt.date, appt.time, lang);
  const amt = st.depositAmount ? `$${st.depositAmount} ${st.depositCurrency}` : "";
  if (lang === "en") {
    return `Great news, that time is available for you: ${when} (3 hours). I'm holding it for ${st.holdHours} hours. To lock it in so nobody else can take it, just send the ${amt ? amt + " " : ""}deposit.` +
      (st.depositInfo ? `\n\n${st.depositInfo}` : `\n\nOur team will send you the payment details by WhatsApp right away.`) +
      `\n\nAs soon as you pay, send the photo or screenshot of your receipt here with the 📎 button and your date is officially yours.`;
  }
  return `¡Excelente! Ese horario está disponible para ti: ${when} (3 horas). Te lo aparto por ${st.holdHours} horas. Para asegurarlo y que nadie más te lo gane, solo falta el anticipo${amt ? " de " + amt : ""}.` +
    (st.depositInfo ? `\n\n${st.depositInfo}` : `\n\nNuestro equipo te manda los datos de pago por WhatsApp en un momento.`) +
    `\n\nEn cuanto pagues, manda aquí la foto o captura del comprobante con el botón 📎 y tu fecha queda oficialmente tuya.`;
}

// Si el día de la semana no coincide con la fecha, usar la próxima fecha con ese día.
const WD = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
function fixDate(date, wd) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || "") || !wd) return date;
  const want = WD.findIndex((d) => wd.toLowerCase().startsWith(d.slice(0, 3)));
  if (want < 0) return date;
  const d = new Date(date + "T12:00:00Z");
  if (d.getUTCDay() === want) return date;
  const today = new Date(localParts().date + "T12:00:00Z");
  for (let i = 0; i < 14; i++) {
    const x = new Date(today.getTime() + i * 864e5);
    if (x.getUTCDay() === want) return x.toISOString().slice(0, 10);
  }
  return date;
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
  // Lo que llega por texto (SMS) nunca se manda a Meta: así lo promete /privacy/.
  const viaSms = chatId.startsWith("sms");

  if (!env.AI || !env.CHATS) {
    return json({
      reply:
        "Thanks for writing! Message us on WhatsApp at +1 (858) 242-4580. / ¡Gracias! Escríbenos por WhatsApp al +1 (858) 242-4580.",
    });
  }

  const lang = /^en/i.test(String(body.lang || "")) ? "en" : "es";
  const st = await getSettings(env);
  const rec = await loadChat(env, chatId);
  let current = await apptForChat(env, chatId);

  // Fotos adjuntas a este mensaje
  const imgIds = (Array.isArray(body.images) ? body.images : []).map((x) => String(x).replace(/[^a-z0-9]/g, "")).filter(Boolean).slice(0, 8);
  const analyses = [];
  for (const id of imgIds) {
    const data = await env.CHATS.get(`img:${chatId}:${id}`);
    if (!data) continue;
    const r = await analyzeImage(env, data);
    analyses.push({ id, ...r });
  }
  let receipt = analyses.find((a) => a.kind === "receipt");
  // Si hay una cita apartada y la imagen no parece cabeza, la tomamos como comprobante.
  if (!receipt && current && current.status === "pending") receipt = analyses.find((a) => a.kind === "other" || a.kind === "unknown");
  const headPhotos = analyses.filter((a) => a !== receipt && a.kind !== "receipt").map((a) => ({ id: a.id, kind: a.kind, desc: a.desc }));

  // Comprobante de anticipo -> confirmar cita
  if (receipt && current && current.status === "pending") {
    const conf = await confirmAppointment(env, apptKey(current), receipt.id);
    if (conf) {
      const when = niceDate(conf.date, conf.time, lang);
      const reply = lang === "en"
        ? `Thank you! We received your deposit and your appointment is CONFIRMED ✅ The date is yours now, nobody else can take it.\n${when} (3 hours) with Master Estefany Ruiz.\nNew City Medical Plaza, Paseo del Centenario 9580, Interior 708, 7th floor, Zona Río, Tijuana.\nCome with clean, dry hair. Any questions, write here or on WhatsApp +1 (858) 242-4580.`
        : `¡Gracias! Recibimos tu anticipo y tu cita está CONFIRMADA ✅ La fecha ya es tuya, nadie más te la puede ganar.\n${when} (3 horas) con Master Estefany Ruiz.\nNew City Medical Plaza, Paseo del Centenario 9580, Interior 708, Piso 7, Zona Río, Tijuana.\nVen con el cabello limpio y seco. Cualquier duda, escríbenos aquí o por WhatsApp al +1 (858) 242-4580.`;
      const event = { name: "Purchase", id: "dep-" + conf.id, value: parseFloat(st.depositAmount) || 0, currency: st.depositCurrency || "USD" };
      waitUntil(notifyWhatsApp(env, `💰 Procedimiento CONFIRMADO (anticipo recibido) – SMP Tijuana\n${niceDate(conf.date, conf.time, "es")} (3 h)\nNombre: ${conf.name}\nTeléfono: ${conf.phone}\nServicio: ${conf.service}\nComprobante: ${receipt.desc || "(ver en el panel)"}\nPanel: https://smptijuana.com/admin`, "confirmed"));
      if (!viaSms) waitUntil(metaEvent(env, request, "Purchase", { eventId: event.id, phone: conf.phone, value: event.value || undefined, currency: event.currency, sourceUrl: request.headers.get("referer") || undefined }));
      waitUntil(saveChat(env, rec, chatId, lastUser, reply, lang, request, { appt: conf, images: imgIds, photos: headPhotos }));
      return json({ reply, event });
    }
  }

  // Contexto para el modelo
  let extra = viaSms ? "\n\nCHANNEL: this conversation is by SMS text message. Keep replies under 300 characters when possible, no emojis, no buttons or clip icon: photos are sent as a picture message to this same number. You already have the client's phone number: +" + chatId.slice(3) + "; do not ask for it." : "";
  try {
    const slots = await freeSlots(env, st);
    const now = localParts();
    extra += `\n\nNOW in Tijuana: ${WD[new Date(now.date + "T12:00:00Z").getUTCDay()]} ${now.date} ${now.time}.\nAVAILABLE SLOTS for a 3-hour procedure (date: start times):\n` + (describeSlots(slots, 10) || "none – tell them the team will contact them to schedule (use HELP).");
  } catch {}
  const prev = (rec && rec.photos) || [];
  if (prev.length) extra += `\n\nPHOTOS RECEIVED EARLIER (automatic analysis):\n` + prev.slice(-8).map((p, i) => `${i + 1}. ${p.desc || p.kind}`).join("\n");
  if (current) extra += `\n\nCURRENT APPOINTMENT: ${current.status === "confirmed" ? "confirmed" : "pending deposit"} for ${current.date} ${current.time}.`;
  const msgs = messages.slice();
  if (analyses.length) {
    const note = analyses.map((a, i) => `Photo ${i + 1}: ${a.kind === "receipt" ? "looks like a payment receipt" : a.kind === "head" ? "scalp/head photo" : "unclear image"}. ${a.desc}`).join("\n");
    msgs[msgs.length - 1] = { role: "user", content: `${lastUser}\n\n[The client just sent ${analyses.length} photo(s). PHOTO ANALYSIS:\n${note}]` };
  } else if (imgIds.length) {
    msgs[msgs.length - 1] = { role: "user", content: `${lastUser}\n\n[The client sent ${imgIds.length} photo(s); automatic analysis was not available. Thank them; Master Estefany will review them.]` };
  }

  let reply;
  try {
    reply = await askAI(env, msgs, extra);
  } catch {
    reply = "Sorry, something went wrong — please write us on WhatsApp +1 (858) 242-4580. / Perdón, tuve un problema. Escríbenos por WhatsApp al +1 (858) 242-4580.";
  }

  // Comandos del modelo: BOOK y HELP
  let booked = null, helped = false;
  const keep = [];
  for (const line of reply.split("\n")) {
    const t = line.trim().replace(/^[`*\s]+|[`*\s]+$/g, "");
    if (/^BOOK\|/i.test(t)) {
      const parts = t.split("|").map((x) => (x || "").trim());
      let date, wd, time, name, phone, service;
      if (/^\d{1,2}:\d{2}$/.test(parts[2])) [, date, time, name, phone, service] = parts; else [, date, wd, time, name, phone, service] = parts;
      date = fixDate(date, wd);
      if (!booked && !(current && current.status === "confirmed") && /^\d{4}-\d{2}-\d{2}$/.test(date) && /^\d{1,2}:\d{2}$/.test(time)) {
        const photos = prev.concat(headPhotos).map((p) => p.id);
        const r = await createAppointment(env, { date, time: time.padStart(5, "0"), name, phone, service, lang, source: "chat", chatId, photos });
        booked = r.ok ? r.appt : { failed: true };
      }
      continue;
    }
    if (/^HELP\|/i.test(t)) {
      const [, name, phone, question] = t.split("|").map((x) => (x || "").trim());
      if (!helped) {
        helped = true;
        waitUntil(notifyWhatsApp(env, `❓ Duda que el bot no pudo resolver – smptijuana.com\nNombre: ${name}\nTeléfono: ${phone}\nPregunta: ${question}\nÚltimo mensaje: ${lastUser.slice(0, 300)}\nPanel: https://smptijuana.com/admin`, "request"));
      }
      continue;
    }
    keep.push(line);
  }
  reply = keep.join("\n").trim();
  let event = null, image = null;
  if (booked && booked.failed) {
    const alt = (await freeSlots(env, st)).slice(0, 3).map((x) => niceDate(x.date, x.time, lang)).join("; ");
    reply = lang === "en" ? "Sorry, that time was just taken. Which of these works for you? " + alt : "Perdón, ese horario se acaba de ocupar. ¿Cuál de estos te queda? " + alt;
  } else if (booked) {
    // Si había un apartado anterior pendiente en este chat, se libera.
    if (current && current.status === "pending" && current.id !== booked.id) {
      waitUntil(cancelAppointment(env, apptKey(current)));
    }
    reply = depositText(st, lang, booked);
    if ((st.depositImages || []).length) image = st.depositImages;
    event = { name: "Schedule", id: "appt-" + booked.id };
    waitUntil(notifyWhatsApp(env, `🗓️ Nuevo apartado de procedimiento (falta anticipo) – SMP Tijuana\n${niceDate(booked.date, booked.time, "es")} (3 h)\nNombre: ${booked.name}\nTeléfono: ${booked.phone}\nServicio: ${booked.service}\nFotos: ${booked.photos.length}\nSe libera en ${st.holdHours} h si no manda comprobante.\nPanel: https://smptijuana.com/admin`, "request"));
    if (!viaSms) waitUntil(metaEvent(env, request, "Schedule", { eventId: event.id, phone: booked.phone, sourceUrl: request.headers.get("referer") || undefined }));
  }
  if (!reply) reply = lang === "en" ? "Done! Anything else I can help you with?" : "¡Listo! ¿Te ayudo con algo más?";

  waitUntil(saveChat(env, rec, chatId, lastUser, reply, lang, request, { appt: booked && !booked.failed ? booked : null, images: imgIds.length ? imgIds : undefined, photos: headPhotos, replyImage: image }));

  return json({ reply, event, image });
}

export function onRequest() {
  return json({ error: "method_not_allowed" }, 405);
}
