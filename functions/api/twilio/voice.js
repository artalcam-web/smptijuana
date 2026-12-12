// Llamadas entrantes al número de Twilio del SMP (+1 858 667 4558): se registran en Retell
// y Twilio marca al agente por SIP. En Twilio, "A call comes in" (POST) apunta a
// https://smptijuana.com/api/twilio/voice
// El agente es el mismo del número de Retell (Andrew Ventas Injerto) salvo que se cambie
// en KV config:twilio_agent. Antes de contestar se deja timbrar config:ring_delay_ms (1.5 s).
const xml = (b) => new Response(b, { headers: { "content-type": "text/xml; charset=utf-8" } });
const DEFAULT_AGENT = "agent_836c3039505daebdb03993673b";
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

  let agent = DEFAULT_AGENT, delay = 1500;
  if (env.CHATS) {
    try { agent = (await env.CHATS.get("config:twilio_agent")) || agent; } catch {}
    try { const v = parseInt(await env.CHATS.get("config:ring_delay_ms"), 10); if (v >= 0 && v <= 8000) delay = v; } catch {}
  }

  let callId = env.CHATS ? await env.CHATS.get("twsid:" + callSid) : null;
  if (!callId) {
    const started = Date.now();
    try {
      const r = await fetch("https://api.retellai.com/v2/register-phone-call", {
        method: "POST",
        headers: { authorization: "Bearer " + env.RETELL_API_KEY, "content-type": "application/json" },
        body: JSON.stringify({ agent_id: agent, from_number: p.From || undefined, to_number: p.To || undefined, direction: "inbound", metadata: { twilio_call_sid: callSid } }),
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
