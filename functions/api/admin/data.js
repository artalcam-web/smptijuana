import { getSettings, cleanSettings, listAppointments, cancelAppointment, confirmAppointment, getAppointment, freeSlots } from "../../_lib/booking.js";
// Datos para el panel privado. Requiere la variable ADMIN_PASSWORD en Cloudflare.
const json = (d, s = 200) =>
  new Response(JSON.stringify(d), { status: s, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });

function safeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

// Contraseña: si se cambió desde el panel, se guarda cifrada (PBKDF2) en KV y tiene prioridad sobre ADMIN_PASSWORD.
const b64 = (u8) => btoa(String.fromCharCode(...u8));
async function pbkdf2(pw, saltB64, iter) {
  const salt = Uint8Array.from(atob(saltB64), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(pw), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: iter }, key, 256);
  return b64(new Uint8Array(bits));
}
async function checkPassword(env, pw) {
  const rec = await env.CHATS.get("admin:password", "json");
  if (rec && rec.hash) return safeEqual(await pbkdf2(pw, rec.salt, rec.iter), rec.hash);
  return !!env.ADMIN_PASSWORD && safeEqual(pw, env.ADMIN_PASSWORD);
}
async function setPassword(env, pw) {
  const salt = b64(crypto.getRandomValues(new Uint8Array(16)));
  const iter = 100000;
  await env.CHATS.put("admin:password", JSON.stringify({ salt, iter, hash: await pbkdf2(pw, salt, iter), changed: new Date().toISOString() }));
}

export async function onRequestPost({ request, env }) {
  if (!env.CHATS) return json({ error: "no_storage" }, 503);
  let b = {};
  try { b = await request.json(); } catch {}
  if (!env.ADMIN_PASSWORD && !(await env.CHATS.get("admin:password"))) return json({ error: "no_password_configured" }, 503);
  if (!(await checkPassword(env, String(b.password || "")))) {
    await new Promise((r) => setTimeout(r, 800));
    return json({ error: "wrong_password" }, 401);
  }
  if (b.newPassword !== undefined) {
    const np = String(b.newPassword || "");
    if (np.length < 8) return json({ error: "too_short" }, 400);
    await setPassword(env, np);
    return json({ ok: true });
  }
  if (b.img) {
    // Foto de un chat: img = "chatId:imgId", o "deposit"
    const k = "img:" + String(b.img).replace(/[^a-zA-Z0-9:]/g, "");
    return json({ data: await env.CHATS.get(k) });
  }
  if (b.agenda) {
    let st = await getSettings(env);
    if (b.save) {
      st = cleanSettings(b.save, st);
      await env.CHATS.put("settings:agenda", JSON.stringify(st));
    }
    if (b.addDepositImage) {
      const d = String(b.addDepositImage);
      if (/^data:image\/(jpeg|png|webp);base64,/.test(d) && d.length < 2_500_000) {
        const k = Date.now().toString(36);
        await env.CHATS.put("depositimg:" + k, d);
        st.depositImages = (st.depositImages || []).concat("/api/deposit-image?k=" + k).slice(0, 6);
        await env.CHATS.put("settings:agenda", JSON.stringify(st));
      }
    }
    if (b.removeDepositImage) {
      const u = String(b.removeDepositImage);
      st.depositImages = (st.depositImages || []).filter((x) => x !== u);
      const m = u.match(/k=(\w+)/); if (m) await env.CHATS.delete("depositimg:" + m[1]);
      await env.CHATS.put("settings:agenda", JSON.stringify(st));
    }
    if (b.cancel) await cancelAppointment(env, String(b.cancel));
    if (b.confirm) await confirmAppointment(env, String(b.confirm));
    if (b.appt) return json({ appt: await getAppointment(env, String(b.appt)) });
    const origin = new URL(request.url).origin;
    const appts = await listAppointments(env);
    const free = await freeSlots(env, st, appts);
    return json({
      settings: { slotMinutes: st.slotMinutes, durationMinutes: st.durationMinutes, holdHours: st.holdHours, daysAhead: st.daysAhead, minNoticeHours: st.minNoticeHours, week: st.week, blocked: st.blocked, depositAmount: st.depositAmount, depositCurrency: st.depositCurrency, depositInfo: st.depositInfo, depositImages: st.depositImages || [] },
      calendarUrl: origin + "/api/calendar.ics?k=" + st.calToken,
      voiceToolsUrl: origin + "/api/voice/tools?k=" + st.toolToken,
      appts, freeCount: free.length,
    });
  }
  if (b.voices) {
    if (!env.RETELL_API_KEY) return json({ error: "voice_not_configured" });
    const r = await fetch("https://api.retellai.com/list-voices", { headers: { authorization: "Bearer " + env.RETELL_API_KEY } });
    return json({ status: r.status, voices: r.ok ? await r.json() : (await r.text()).slice(0, 300) });
  }
  if (b.calls) {
    if (!env.RETELL_API_KEY) return json({ calls: [], error: "voice_not_configured" });
    if (b.callId) {
      const g = await fetch("https://api.retellai.com/v2/get-call/" + encodeURIComponent(String(b.callId)), {
        headers: { authorization: "Bearer " + env.RETELL_API_KEY },
      });
      if (!g.ok) return json({ error: "retell_" + g.status });
      const c = await g.json();
      return json({ call: { transcript: c.transcript || "", recording: c.recording_url || "", summary: (c.call_analysis && c.call_analysis.call_summary) || "" } });
    }
    const body = { sort_order: "descending", limit: 100 };
    if (env.RETELL_AGENT_ID) body.filter_criteria = { agent: [{ agent_id: env.RETELL_AGENT_ID }] };
    const r = await fetch("https://api.retellai.com/v3/list-calls", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: "Bearer " + env.RETELL_API_KEY },
      body: JSON.stringify(body),
    });
    if (!r.ok) return json({ calls: [], error: "retell_" + r.status, detail: (await r.text()).slice(0, 300) });
    const list = await r.json();
    const arr = (Array.isArray(list) ? list : (list.items || list.calls || [])).filter((c) => c.call_status !== "registered" && c.call_status !== "not_connected");
    return json({
      calls: arr.map((c) => ({
        id: c.call_id,
        start: c.start_timestamp || null,
        duration: c.duration_ms || (c.end_timestamp && c.start_timestamp ? c.end_timestamp - c.start_timestamp : null),
        status: c.call_status || "",
        lang: (c.retell_llm_dynamic_variables && c.retell_llm_dynamic_variables.preferred_language) || "",
        summary: (c.call_analysis && c.call_analysis.call_summary) || "",
        transcript: c.transcript || "",
        recording: c.recording_url || "",
      })),
    });
  }
  if (b.chatId) {
    const rec = await env.CHATS.get("chat:" + String(b.chatId).replace(/[^a-zA-Z0-9]/g, ""), "json");
    return json({ chat: rec });
  }
  const chats = [], callbacks = [];
  for (const [prefix, out] of [["chat:", chats], ["callback:", callbacks]]) {
    let cursor;
    do {
      const r = await env.CHATS.list({ prefix, cursor, limit: 1000 });
      for (const k of r.keys) out.push({ id: k.name.slice(prefix.length), ...(k.metadata || {}) });
      cursor = r.list_complete ? null : r.cursor;
    } while (cursor && out.length < 3000);
  }
  chats.sort((a, b) => String(b.updated || "").localeCompare(String(a.updated || "")));
  callbacks.sort((a, b) => String(b.at || "").localeCompare(String(a.at || "")));
  return json({ chats, callbacks });
}

export function onRequest() { return json({ error: "method_not_allowed" }, 405); }
