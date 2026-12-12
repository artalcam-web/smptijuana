// Agenda de SMP Tijuana: horarios (configurables en /admin), citas en KV y avisos por WhatsApp.
export const TZ = "America/Tijuana";

export const SETTINGS_VERSION = 4;
export const DEFAULT_SETTINGS = {
  slotMinutes: 60,        // cada cuánto puede empezar una cita
  durationMinutes: 180,   // cuánto tiempo aparta cada procedimiento
  daysAhead: 30,
  minNoticeHours: 12,
  holdHours: 24,          // horas que se aparta un horario esperando el anticipo
  depositAmount: "50",
  depositCurrency: "USD",
  depositInfo: "Pago con tarjeta / Card payment: https://buy.stripe.com/4gMaEWcAq6OvcLg1hYcMM07\nZelle (USD): Monica Romero Martinez, 551-268-7968 (checking account ...7348).\nTransferencia en México (MXN): Mercado Pago, CLABE 722969010072149586, a nombre de José Carlos Alcalá (equivalente en pesos).",
  depositImages: ["/pagos/zelle.jpg"], // imágenes que se le muestran al paciente
  // 0=domingo ... 6=sábado; cada día una lista de rangos [inicio, fin]
  week: { 0: [["09:00", "15:00"]], 1: [["09:00", "15:00"]], 2: [["09:00", "15:00"]], 3: [["09:00", "15:00"]], 4: [["09:00", "15:00"]], 5: [["09:00", "15:00"]], 6: [["09:00", "19:00"]] },
  blocked: [],
  calToken: "",
};

export async function getSettings(env) {
  let s = null;
  try { s = await env.CHATS.get("settings:agenda", "json"); } catch {}
  let dirty = false;
  if (s && s.v !== SETTINGS_VERSION) {
    // Nuevo esquema (procedimientos de 3 h): conservar solo tokens y días bloqueados.
    s = { calToken: s.calToken, toolToken: s.toolToken, blocked: s.blocked || [] };
    dirty = true;
  }
  s = Object.assign({}, DEFAULT_SETTINGS, s || {}, { v: SETTINGS_VERSION });
  if (!s.calToken || !s.toolToken) {
    s.calToken = s.calToken || crypto.randomUUID().replace(/-/g, "");
    s.toolToken = s.toolToken || crypto.randomUUID().replace(/-/g, "");
    dirty = true;
  }
  if (dirty) await env.CHATS.put("settings:agenda", JSON.stringify(s));
  return s;
}

export function cleanSettings(input, prev) {
  const out = Object.assign({}, prev);
  const n = (v, lo, hi, d) => { v = parseInt(v, 10); return isNaN(v) ? d : Math.min(hi, Math.max(lo, v)); };
  out.slotMinutes = n(input.slotMinutes, 15, 240, prev.slotMinutes);
  out.durationMinutes = n(input.durationMinutes, 15, 600, prev.durationMinutes);
  out.daysAhead = n(input.daysAhead, 1, 120, prev.daysAhead);
  out.minNoticeHours = n(input.minNoticeHours, 0, 168, prev.minNoticeHours);
  out.holdHours = n(input.holdHours, 1, 168, prev.holdHours);
  if (input.depositAmount !== undefined) out.depositAmount = String(input.depositAmount).replace(/[^\d.]/g, "").slice(0, 10);
  if (input.depositCurrency !== undefined) out.depositCurrency = /^(USD|MXN)$/.test(input.depositCurrency) ? input.depositCurrency : "USD";
  if (input.depositInfo !== undefined) out.depositInfo = String(input.depositInfo).slice(0, 1000);
  if (Array.isArray(input.depositImages)) out.depositImages = input.depositImages.filter((x) => /^\/(pagos\/[\w.-]+|api\/deposit-image\?k=\w+)$/.test(x)).slice(0, 6);
  const hm = /^([01]\d|2[0-3]):[0-5]\d$/;
  if (input.week && typeof input.week === "object") {
    const w = {};
    for (let d = 0; d < 7; d++) {
      const r = Array.isArray(input.week[d]) ? input.week[d] : [];
      w[d] = r.filter((x) => Array.isArray(x) && hm.test(x[0]) && hm.test(x[1]) && x[0] < x[1]).slice(0, 4);
    }
    out.week = w;
  }
  if (Array.isArray(input.blocked)) out.blocked = input.blocked.filter((x) => /^\d{4}-\d{2}-\d{2}$/.test(x)).slice(0, 200);
  return out;
}

// Fecha/hora local de Tijuana para un instante.
export function localParts(date = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false, weekday: "short" }).formatToParts(date).map((x) => [x.type, x.value]));
  const hour = p.hour === "24" ? "00" : p.hour;
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${hour}:${p.minute}` };
}

export const toMin = (t) => parseInt(t.slice(0, 2), 10) * 60 + parseInt(t.slice(3), 10);
export const fromMin = (m) => String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0");
function addDays(ymd, n) { const d = new Date(ymd + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
function weekday(ymd) { return new Date(ymd + "T12:00:00Z").getUTCDay(); }

// Una cita "pending" (esperando anticipo) caduca después de holdUntil.
export function isActive(a, nowIso = new Date().toISOString()) {
  if (!a || a.status === "cancelled") return false;
  if (a.status === "pending" && a.holdUntil && a.holdUntil < nowIso) return false;
  return true;
}

export async function listAppointments(env, { includeInactive = false } = {}) {
  const out = [];
  let cursor;
  do {
    const r = await env.CHATS.list({ prefix: "appt:", cursor, limit: 1000 });
    for (const k of r.keys) out.push({ key: k.name, ...(k.metadata || {}) });
    cursor = r.list_complete ? null : r.cursor;
  } while (cursor && out.length < 5000);
  const now = new Date().toISOString();
  return out.filter((a) => includeInactive || isActive(a, now)).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
}

// Minutos ocupados por día: { "YYYY-MM-DD": [[ini, fin], ...] }
function busyMap(appts, defDur) {
  const m = {};
  for (const a of appts) {
    const s = toMin(a.time), e = s + (a.dur || defDur);
    (m[a.date] = m[a.date] || []).push([s, e]);
  }
  return m;
}

export async function freeSlots(env, settings, appts) {
  const s = settings || (await getSettings(env));
  const now = localParts();
  const nowMin = toMin(now.time);
  const busy = busyMap(appts || (await listAppointments(env)), s.durationMinutes);
  const dur = s.durationMinutes;
  const slots = [];
  for (let i = 0; i <= s.daysAhead; i++) {
    const day = addDays(now.date, i);
    if (s.blocked.includes(day)) continue;
    const b = busy[day] || [];
    for (const [a, z] of s.week[weekday(day)] || []) {
      for (let m = toMin(a); m + dur <= toMin(z); m += s.slotMinutes) {
        if ((i * 1440 + m) < nowMin + s.minNoticeHours * 60) continue;
        if (b.some(([x, y]) => m < y && x < m + dur)) continue;
        slots.push({ date: day, time: fromMin(m) });
      }
    }
  }
  return slots;
}

const DAYS_ES = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const DAYS_EN = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export function describeSlots(slots, max = 60) {
  const byDay = {};
  for (const x of slots.slice(0, 400)) (byDay[x.date] = byDay[x.date] || []).push(x.time);
  const lines = [];
  for (const [d, ts] of Object.entries(byDay)) {
    const w = weekday(d);
    lines.push(`${d} (${DAYS_EN[w]} / ${DAYS_ES[w]}): ${ts.join(", ")}`);
    if (lines.length >= max) break;
  }
  return lines.join("\n");
}

// Celdas (de slotMinutes) que ocupa una cita, para evitar dobles reservas.
function cells(date, time, dur, step) {
  const out = [];
  for (let m = toMin(time); m < toMin(time) + dur; m += step) out.push(`slot:${date}T${fromMin(m)}`);
  return out;
}

// Crea una cita. status "pending" = apartada esperando anticipo (caduca en holdHours).
export async function createAppointment(env, a) {
  const st = await getSettings(env);
  const appts = await listAppointments(env);
  const slots = await freeSlots(env, st, appts);
  if (!slots.some((x) => x.date === a.date && x.time === a.time)) return { ok: false, reason: "slot_taken" };
  const id = crypto.randomUUID().slice(0, 8);
  const dur = st.durationMinutes;
  const keys = cells(a.date, a.time, dur, 15);
  const locks = await Promise.all(keys.map((k) => env.CHATS.get(k)));
  const nowIso = new Date().toISOString();
  for (const v of locks) {
    if (!v) continue;
    const [otherId, until] = v.split("|");
    if (!until || until > nowIso) return { ok: false, reason: "slot_taken" };
  }
  const status = a.status || "pending";
  const holdUntil = status === "pending" ? new Date(Date.now() + st.holdHours * 3600e3).toISOString() : "";
  const rec = {
    id, date: a.date, time: a.time, dur, status, created: nowIso, holdUntil,
    name: String(a.name || "").slice(0, 80), phone: String(a.phone || "").slice(0, 30),
    service: String(a.service || "").slice(0, 120), lang: a.lang || "", source: a.source || "chat", chatId: a.chatId || "",
    photos: Array.isArray(a.photos) ? a.photos.slice(0, 12) : [], receipt: "",
  };
  const lockVal = id + (holdUntil ? "|" + holdUntil : "");
  await Promise.all(keys.map((k) => env.CHATS.put(k, lockVal, holdUntil ? { expirationTtl: Math.max(60, st.holdHours * 3600 + 120) } : {})));
  await env.CHATS.put(apptKey(rec), JSON.stringify(rec), { metadata: meta(rec) });
  if (rec.chatId) await env.CHATS.put("chatappt:" + rec.chatId, apptKey(rec), { expirationTtl: 60 * 60 * 24 * 120 });
  return { ok: true, appt: rec };
}

export const apptKey = (r) => `appt:${r.date}T${r.time}:${r.id}`;
function meta(r) {
  const { photos, ...m } = r;
  m.nPhotos = (photos || []).length;
  return m;
}
export async function saveAppointment(env, rec) {
  await env.CHATS.put(apptKey(rec), JSON.stringify(rec), { metadata: meta(rec) });
}

export async function getAppointment(env, key) {
  if (!/^appt:/.test(key)) return null;
  return await env.CHATS.get(key, "json");
}

// Confirma la cita (anticipo recibido): quita la caducidad del apartado.
export async function confirmAppointment(env, key, receiptId) {
  const rec = await getAppointment(env, key);
  if (!rec || rec.status === "cancelled") return null;
  rec.status = "confirmed";
  rec.holdUntil = "";
  rec.confirmed = new Date().toISOString();
  if (receiptId) rec.receipt = receiptId;
  const keys = cells(rec.date, rec.time, rec.dur || 180, 15);
  await Promise.all(keys.map((k) => env.CHATS.put(k, rec.id)));
  await saveAppointment(env, rec);
  return rec;
}

export async function cancelAppointment(env, key) {
  const rec = await getAppointment(env, key);
  if (!rec) return false;
  rec.status = "cancelled";
  const keys = cells(rec.date, rec.time, rec.dur || 180, 15);
  for (const k of keys) {
    const v = await env.CHATS.get(k);
    if (v && v.split("|")[0] === rec.id) await env.CHATS.delete(k);
  }
  await saveAppointment(env, rec);
  return true;
}

// Cita pendiente/confirmada más reciente de un chat (índice chatappt:<chatId>, lectura directa).
export async function apptForChat(env, chatId) {
  if (!chatId) return null;
  const key = await env.CHATS.get("chatappt:" + chatId);
  if (!key) return null;
  const rec = await getAppointment(env, key);
  return rec && isActive(rec) ? { key, ...rec } : null;
}

// Avisos por WhatsApp (CallMeBot). Cada número necesita su apikey de CallMeBot.
//   NOTIFY_CLINIC_PHONE / NOTIFY_CLINIC_KEY    clínica (número de la página)
//   NOTIFY_OWNER_PHONE / NOTIFY_OWNER_KEY      dueño (recibe todo)
//   NOTIFY_CONFIRM_PHONE / NOTIFY_CONFIRM_KEY  recibe solo los procedimientos confirmados con anticipo
// group: "request" (apartado o duda) -> clínica + dueño; "confirmed" -> confirmaciones + dueño
export async function notifyWhatsApp(env, text, group = "request") {
  const pairs = group === "confirmed"
    ? [[env.NOTIFY_CONFIRM_PHONE, env.NOTIFY_CONFIRM_KEY], [env.NOTIFY_OWNER_PHONE, env.NOTIFY_OWNER_KEY]]
    : [[env.NOTIFY_CLINIC_PHONE, env.NOTIFY_CLINIC_KEY], [env.NOTIFY_OWNER_PHONE, env.NOTIFY_OWNER_KEY]];
  const seen = new Set();
  const targets = pairs.filter(([p, k]) => p && k && !seen.has(p) && seen.add(p));
  const jobs = targets.map(([phone, key]) =>
    fetch("https://api.callmebot.com/whatsapp.php?phone=" + encodeURIComponent(phone) + "&text=" + encodeURIComponent(text) + "&apikey=" + encodeURIComponent(key)).catch(() => null)
  );
  // También por SMS al dueño, por el relevo de gabbysmaids.com (número de Twilio).
  if (env.RELAY_TOKEN) {
    jobs.push(fetch("https://gabbysmaids.com/api/relay/owner-sms", {
      method: "POST",
      headers: { "content-type": "application/json", "x-relay-token": env.RELAY_TOKEN },
      body: JSON.stringify({ text }),
    }).catch(() => null));
  }
  await Promise.all(jobs);
}

export function niceDate(ymd, time, lang) {
  const w = weekday(ymd);
  const [y, m, d] = ymd.split("-");
  return lang === "en" ? `${DAYS_EN[w]} ${m}/${d}/${y} at ${time}` : `${DAYS_ES[w]} ${d}/${m}/${y} a las ${time}`;
}

// Calendario .ics (Google Calendar se suscribe a esta URL).
export function buildICS(appts, defDur) {
  const esc = (t) => String(t || "").replace(/\\/g, "\\\\").replace(/;/g, "\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//SMP Tijuana//Citas//ES", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "X-WR-CALNAME:Citas SMP Tijuana", "X-WR-TIMEZONE:" + TZ];
  for (const a of appts) {
    const start = a.date.replace(/-/g, "") + "T" + a.time.replace(":", "") + "00";
    const endM = toMin(a.time) + (a.dur || defDur);
    const pend = a.status === "pending";
    const endDate = endM >= 1440 ? addDays(a.date, 1) : a.date;
    const end = endDate.replace(/-/g, "") + "T" + fromMin(endM % 1440).replace(":", "") + "00";
    lines.push("BEGIN:VEVENT", "UID:" + a.id + "@smptijuana.com", "DTSTAMP:" + stamp,
      "DTSTART;TZID=" + TZ + ":" + start, "DTEND;TZID=" + TZ + ":" + end,
      "SUMMARY:" + esc((pend ? "[Apartado, falta anticipo] " : "") + "SMP: " + (a.name || "Cliente") + (a.service ? " – " + a.service : "")),
      "DESCRIPTION:" + esc(`Tel: ${a.phone}\nServicio: ${a.service}\nIdioma: ${a.lang}\nOrigen: ${a.source}`),
      "LOCATION:" + esc("New City Medical Plaza, Paseo del Centenario 9580, Int. 708, Piso 7, Tijuana"),
      "STATUS:" + (pend ? "TENTATIVE" : "CONFIRMED"), "END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}

// Meta Conversions API (opcional): requiere META_PIXEL_ID y META_CAPI_TOKEN en Cloudflare.
async function sha256(t) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
export async function metaEvent(env, request, name, { eventId, phone, value, currency, sourceUrl } = {}) {
  if (!env.META_PIXEL_ID || !env.META_CAPI_TOKEN) return;
  const user_data = {};
  if (request) {
    user_data.client_ip_address = request.headers.get("cf-connecting-ip") || undefined;
    user_data.client_user_agent = request.headers.get("user-agent") || undefined;
    const ck = request.headers.get("cookie") || "";
    const fbp = (ck.match(/_fbp=([^;]+)/) || [])[1]; if (fbp) user_data.fbp = fbp;
    const fbc = (ck.match(/_fbc=([^;]+)/) || [])[1]; if (fbc) user_data.fbc = fbc;
  }
  const digits = String(phone || "").replace(/\D/g, "");
  if (digits.length >= 10) user_data.ph = [await sha256(digits)];
  const ev = { event_name: name, event_time: Math.floor(Date.now() / 1000), action_source: "website", event_source_url: sourceUrl || "https://smptijuana.com/", user_data };
  if (eventId) ev.event_id = eventId;
  if (value) ev.custom_data = { value, currency: currency || "USD" };
  await fetch(`https://graph.facebook.com/v21.0/${env.META_PIXEL_ID}/events?access_token=${encodeURIComponent(env.META_CAPI_TOKEN)}`, {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ data: [ev] }),
  }).catch(() => null);
}
