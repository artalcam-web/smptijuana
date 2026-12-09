// Imagen con los datos para pagar el anticipo (se sube desde /admin).
export async function onRequestGet({ env, request }) {
  const k = (new URL(request.url).searchParams.get("k") || "").replace(/\W/g, "");
  const data = k && env.CHATS && (await env.CHATS.get("depositimg:" + k));
  if (!data) return new Response("not found", { status: 404 });
  const [head, b64] = data.split(",");
  const type = (head.match(/data:([^;]+)/) || [])[1] || "image/jpeg";
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return new Response(out, { headers: { "content-type": type, "cache-control": "public, max-age=86400" } });
}
