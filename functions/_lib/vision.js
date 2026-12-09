// Análisis de imágenes con Workers AI (fotos del cuero cabelludo o comprobante de anticipo).
const PROMPT = `You review images sent to a scalp micropigmentation (SMP) studio chat.
First line: exactly one word: HEAD (photo of a head, scalp, hairline or hair), RECEIPT (bank transfer, deposit slip, payment screenshot or ticket), or OTHER.
If HEAD, then in 2-3 short English sentences describe: which view (front/hairline, top/crown, side, back, close-up), hair length, pattern of hair loss (receding hairline, crown thinning, diffuse thinning, advanced/full baldness), visible scars (linear strip scar, FUE dots, other) and skin tone.
If RECEIPT, then one short line with the amount, currency, date and bank if readable.
If OTHER, one short line describing it.`;

function toBytes(dataUrl) {
  const b64 = dataUrl.split(",")[1] || "";
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function parse(text) {
  const t = String(text || "").trim();
  const first = (t.split(/\s|\n/)[0] || "").toUpperCase().replace(/[^A-Z]/g, "");
  const kind = first === "HEAD" ? "head" : first === "RECEIPT" ? "receipt" : first === "OTHER" ? "other" : (/receipt|transfer|deposit|payment|comprobante/i.test(t) ? "receipt" : /scalp|hair|head|bald/i.test(t) ? "head" : "other");
  const desc = t.replace(/^\W*(HEAD|RECEIPT|OTHER)\W*/i, "").slice(0, 500);
  return { kind, desc };
}

export async function analyzeImage(env, dataUrl) {
  if (!env.AI) return { kind: "unknown", desc: "" };
  // 1) Llama 4 Scout (multimodal, formato tipo OpenAI)
  try {
    const out = await env.AI.run("@cf/meta/llama-4-scout-17b-16e-instruct", {
      messages: [{ role: "user", content: [{ type: "text", text: PROMPT }, { type: "image_url", image_url: { url: dataUrl } }] }],
      max_tokens: 200, temperature: 0.1,
    });
    const r = out && (out.response || out.result?.response);
    if (r) return parse(r);
  } catch (e) {}
  // 2) Llama 3.2 Vision (requiere aceptar la licencia una vez)
  const run = () => env.AI.run("@cf/meta/llama-3.2-11b-vision-instruct", { prompt: PROMPT, image: [...toBytes(dataUrl)], max_tokens: 200 });
  try {
    let out;
    try { out = await run(); } catch (e) {
      if (/agree/i.test(String(e && e.message))) { await env.AI.run("@cf/meta/llama-3.2-11b-vision-instruct", { prompt: "agree" }); out = await run(); } else throw e;
    }
    const r = out && (out.response || out.description);
    if (r) return parse(r);
  } catch (e) {}
  return { kind: "unknown", desc: "" };
}
