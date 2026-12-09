// Agenda de SMP Tijuana: horarios (configurables en /admin), citas en KV y avisos por WhatsApp.
export const TZ = "America/Tijuana";

export const DEFAULT_SETTINGS = {
  slotMinutes: 60,
  daysAhead: 21,
  minNoticeHours: 3,
  // 0=domingo ... 6=sábado; cada día una lista de rangos [inicio, fin]
  week: { 0: [], 1: [["09:00", "18:00"]], 2: [["09:00", "18:00"]], 3: [["09:00", "18:00"]], 4: [["09:00", "18:00"]], 5: [["09:00", "18:00"]], 6: [["10:00", "16:00"]] },
  blocked: [], // fechas YYYY-MM-DD sin citas
  calToken: "",
};

export async function getSettings(env) {
  let s = null;
  try { s = await env.CHATS.get("settings:agenda", "json"); } catch {}
  s = Object.assign({}, DEFAULT_SETTINGS, s || {});
  if (!s.calToken || !s.toolToken) {
    s.calToken = s.calToken || crypto.randomUUID().replace(/-/g, "");
    s.toolToken = s.toolToken || crypto.randomUUID().replace(/-/g, "");
    await env.CHATS.put("settings:agenda", JSON.stringify(s));
  }
  return s;
}

export function cleanSettings(input, prev) {
  const out = Object.assign({}, prev);
  const n = (v, lo, hi, d) => { v = parseInt(v, 10); return isNaN(v) ? d : Math.min(hi, Math.max(lo, v)); };
  out.slotMinutes = n(input.slotMinutes, 15, 480, prev.slotMinutes);
  out.daysAhead = n(input.daysAhead, 1, 90, prev.daysAhead);
  out.minNoticeHours = n(input.minNoticeHours, 0, 168, prev.minNoticeHours);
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

const toMin = (t) => parseInt(t.slice(0, 2), 10) * 60 + parseInt(t.slice(3), 10);
const fromMin = (m) => String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0");
function addDays(ymd, n) { const d = new Date(ymd + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
function weekday(ymd) { return new Date(ymd + "T12:00:00Z").getUTCDay(); }

export async function listAppointments(env, { includeCancelled = false } = {}) {
  const out = [];
  let cursor;
  do {
    const r = await env.CHATS.list({ prefix: "appt:", cursor, limit: 1000 });
    for (const k of r.keys) out.push({ key: k.name, ...(k.metadata || {}) });
    cursor = r.list_complete ? null : r.cursor;
  } while (cursor && out.length < 5000);
  return out.filter((a) => includeCancelled || a.status !== "cancelled").sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
}

export async function freeSlots(env, settings) {
  const s = settings || (await getSettings(env));
  const now = localParts();
  const nowMin = toMin(now.time);
  const taken = new Set((await listAppointments(env)).map((a) => a.date + " " + a.time));
  const slots = [];
  for (let i = 0; i <= s.daysAhead; i++) {
    const day = addDays(now.date, i);
    if (s.blocked.includes(day)) continue;
    for (const [a, b] of s.week[weekday(day)] || []) {
      for (let m = toMin(a); m + s.slotMinutes <= toMin(b); m += s.slotMinutes) {
        if (i === 0 && m < nowMin + s.minNoticeHours * 60) continue;
        if (i === 1 && s.minNoticeHours > 24 && m + 1440 < nowMin + s.minNoticeHours * 60) continue;
        const t = fromMin(m);
        if (!taken.has(day + " " + t)) slots.push({ date: day, time: t });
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

export async function createAppointment(env, a) {
  const slots = await freeSlots(env);
  if (!slots.some((x) => x.date === a.date && x.time === a.time)) return { ok: false, reason: "slot_taken" };
  const lockKey = `slot:${a.date}T${a.time}`;
  if (await env.CHATS.get(lockKey)) return { ok: false, reason: "slot_taken" };
  const id = crypto.randomUUID().slice(0, 8);
  const now = new Date().toISOString();
  const rec = {
    id, date: a.date, time: a.time, status: "booked", created: now,
    name: String(a.name || "").slice(0, 80), phone: String(a.phone || "").slice(0, 30),
    service: String(a.service || "").slice(0, 120), lang: a.lang || "", source: a.source || "chat", chatId: a.chatId || "",
  };
  await env.CHATS.put(lockKey, id);
  await env.CHATS.put(`appt:${a.date}T${a.time}:${id}`, JSON.stringify(rec), { metadata: rec });
  return { ok: true, appt: rec };
}

export async function cancelAppointment(env, key) {
  if (!/^appt:/.test(key)) return false;
  const rec = await env.CHATS.get(key, "json");
  if (!rec) return false;
  rec.status = "cancelled";
  const lockKey = `slot:${rec.date}T${rec.time}`;
  if ((await env.CHATS.get(lockKey)) === rec.id) await env.CHATS.delete(lockKey);
  await env.CHATS.put(key, JSON.stringify(rec), { metadata: rec });
  return true;
}

// Avisos por WhatsApp (CallMeBot). Solo se usan para citas nuevas y dudas que el bot no resolvió.
export async function notifyWhatsApp(env, text) {
  const targets = [
    [env.NOTIFY_CLINIC_PHONE, env.NOTIFY_CLINIC_KEY],
    [env.NOTIFY_OWNER_PHONE, env.NOTIFY_OWNER_KEY],
  ].filter(([p, k]) => p && k);
  await Promise.all(targets.map(([phone, key]) =>
    fetch("https://api.callmebot.com/whatsapp.php?phone=" + encodeURIComponent(phone) + "&text=" + encodeURIComponent(text) + "&apikey=" + encodeURIComponent(key)).catch(() => null)
  ));
}

export function niceDate(ymd, time, lang) {
  const w = weekday(ymd);
  const [y, m, d] = ymd.split("-");
  return lang === "en" ? `${DAYS_EN[w]} ${m}/${d}/${y} at ${time}` : `${DAYS_ES[w]} ${d}/${m}/${y} a las ${time}`;
}

// Calendario .ics (Google Calendar se suscribe a esta URL).
export function buildICS(appts, slotMinutes) {
  const esc = (t) => String(t || "").replace(/\\/g, "\\\\").replace(/;/g, "\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//SMP Tijuana//Citas//ES", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "X-WR-CALNAME:Citas SMP Tijuana", "X-WR-TIMEZONE:" + TZ];
  for (const a of appts) {
    const start = a.date.replace(/-/g, "") + "T" + a.time.replace(":", "") + "00";
    const endM = toMin(a.time) + slotMinutes;
    const endDate = endM >= 1440 ? addDays(a.date, 1) : a.date;
    const end = endDate.replace(/-/g, "") + "T" + fromMin(endM % 1440).replace(":", "") + "00";
    lines.push("BEGIN:VEVENT", "UID:" + a.id + "@smptijuana.com", "DTSTAMP:" + stamp,
      "DTSTART;TZID=" + TZ + ":" + start, "DTEND;TZID=" + TZ + ":" + end,
      "SUMMARY:" + esc("SMP: " + (a.name || "Cliente") + (a.service ? " – " + a.service : "")),
      "DESCRIPTION:" + esc(`Tel: ${a.phone}\nServicio: ${a.service}\nIdioma: ${a.lang}\nOrigen: ${a.source}`),
      "LOCATION:" + esc("New City Medical Plaza, Paseo del Centenario 9580, Int. 708, Piso 7, Tijuana"),
      "STATUS:CONFIRMED", "END:VEVENT");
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
