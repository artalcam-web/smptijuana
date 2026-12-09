// Proxy seguro para iniciar llamadas de voz de Retell desde el navegador.
// Variables en Cloudflare Pages: RETELL_API_KEY (secreta) y RETELL_AGENT_ID.
const json = (d, s = 200) =>
  new Response(JSON.stringify(d), { status: s, headers: { "content-type": "application/json; charset=utf-8" } });

// Saludo de recepcionista según la hora de Tijuana.
function greeting(lang) {
  const h = parseInt(new Intl.DateTimeFormat("en-US", { timeZone: "America/Tijuana", hour: "numeric", hour12: false }).format(new Date()), 10) % 24;
  if (lang === "es") return `¿Bueno? SMP Tijuana, ${h < 12 ? "buenos días" : h < 19 ? "buenas tardes" : "buenas noches"}, habla Sofía.`;
  return `Hello, SMP Tijuana, ${h < 12 ? "good morning" : h < 18 ? "good afternoon" : "good evening"}, this is Sofia speaking.`;
}

export async function onRequestPost({ request, env }) {
  if (!env.RETELL_API_KEY || !env.RETELL_AGENT_ID) return json({ error: "voice_not_configured" }, 503);
  let lang = "en";
  try { const b = await request.json(); if (b && b.lang === "es") lang = "es"; } catch {}
  const r = await fetch("https://api.retellai.com/v3/create-web-call", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: "Bearer " + env.RETELL_API_KEY },
    body: JSON.stringify({
      agent_id: env.RETELL_AGENT_ID,
      retell_llm_dynamic_variables: { preferred_language: lang === "es" ? "Spanish" : "English", greeting: greeting(lang) },
    }),
  });
  const text = await r.text();
  return new Response(text, { status: r.status, headers: { "content-type": r.headers.get("content-type") || "application/json" } });
}

export function onRequest() { return json({ error: "method_not_allowed" }, 405); }
