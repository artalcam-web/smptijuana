// Llamadas entrantes al número de Twilio del SMP (+1 858 667 4558): se registran en Retell
// y Twilio marca al agente por SIP. En Twilio, "A call comes in" (POST) apunta a
// https://smptijuana.com/api/twilio/voice
// El agente depende del número marcado (AGENT_BY_NUMBER). Antes de contestar se deja timbrar config:ring_delay_ms (1.5 s).
import { ANDREW, andrewInboundOverride } from "../../_lib/andrew.js";
const xml = (b) => new Response(b, { headers: { "content-type": "text/xml; charset=utf-8" } });
const DEFAULT_AGENT = "agent_836c3039505daebdb03993673b"; // Andrew Ventas Injerto (Hair Transplant)
// Agente por número de Twilio.
const AGENT_BY_NUMBER = {
  "+18586674558": "agent_836c3039505daebdb03993673b", // Hair Transplant → Andrew
  "+18582424580": "agent_9eb6f13479335bd3f3543f2ba7", // SMP Tijuana → Sofía
};
const SOFIA = "agent_9eb6f13479335bd3f3543f2ba7";
// Saludo de Sofía según la hora de Tijuana (el mismo que usa la llamada desde la página).
function greeting() {
  const h = parseInt(new Intl.DateTimeFormat("en-US", { timeZone: "America/Tijuana", hour: "numeric", hour12: false }).format(new Date()), 10) % 24;
  // Mismo formato que el saludo de Andrew en New City (buenos días antes de 12, tardes hasta las 7, noches después).
  return `Hello, ${h < 12 ? "good morning" : h < 19 ? "good afternoon" : "good evening"}, SMP Tijuana, this is Sofia. How can I help you?`;
}
const ACCOUNT_SHA256 = "5c8e1903e6a221f67b3234926a7be811782693b5bb0da78cac1943ecf4676f91"; // huella de la cuenta de Twilio del dueño
async function sha256(t) { const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)); return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join(""); }

const sorry = `<Response><Say voice="Polly.Joanna" language="en-US">Thank you for calling SMP Tijuana. Please send us a WhatsApp message and we will help you right away.</Say><Say voice="Polly.Mia" language="es-MX">Gracias por llamar a SMP Tijuana. Envíenos un mensaje por WhatsApp y le atendemos de inmediato.</Say></Response>`;

async function readForm(request) {
  const p = {};
  try { for (const [k, v] of (await request.formData()).entries()) p[k] = String(v); } catch {}
  return p;
}

export async function onRequestPost({ request, env }) {
  const p = await readForm(request);
  if (!p.AccountSid || (await sha256(p.AccountSid)) !== ACCOUNT_SHA256) return new Response("forbidden", { status: 403 });
  const callSid = p.CallSid || "";
  if (!env.RETELL_API_KEY || !callSid) return xml(sorry);

  let agent = AGENT_BY_NUMBER[p.To] || DEFAULT_AGENT, delay = 1500;
  if (env.CHATS) {
    try { const v = parseInt(await env.CHATS.get("config:ring_delay_ms"), 10); if (v >= 0 && v <= 8000) delay = v; } catch {}
  }

  let callId = env.CHATS ? await env.CHATS.get("twsid:" + callSid) : null;
  if (!callId) {
    const started = Date.now();
    try {
      const r = await fetch("https://api.retellai.com/v2/register-phone-call", {
        method: "POST",
        headers: { authorization: "Bearer " + env.RETELL_API_KEY, "content-type": "application/json" },
        body: JSON.stringify({ agent_id: agent, from_number: p.From || undefined, to_number: p.To || undefined, direction: "inbound", metadata: { twilio_call_sid: callSid },
          retell_llm_dynamic_variables: agent === SOFIA
            ? { preferred_language: "the caller's language (English or Spanish)", greeting: greeting(), call_direction: "inbound" }
            : { call_direction: "inbound" },
          agent_override: agent === ANDREW ? andrewInboundOverride() : undefined }),
      });
      if (!r.ok) return xml(sorry);
      callId = (await r.json()).call_id;
    } catch { return xml(sorry); }
    if (!callId) return xml(sorry);
    if (env.CHATS) await env.CHATS.put("twsid:" + callSid, callId, { expirationTtl: 86400 });
    // Que timbre un poco antes de contestar, como una persona.
    const left = delay - (Date.now() - started);
    if (left > 0) await new Promise((res) => setTimeout(res, left));
  }
  return xml(`<Response><Dial answerOnBridge="true"><Sip>sip:${callId}@sip.retellai.com</Sip></Dial></Response>`);
}

export function onRequest() { return new Response("method_not_allowed", { status: 405 }); }
