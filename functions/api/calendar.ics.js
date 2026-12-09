// Calendario de citas para suscribirse desde Google Calendar: /api/calendar.ics?k=TOKEN
import { getSettings, listAppointments, buildICS } from "../_lib/booking.js";
export async function onRequestGet({ request, env }) {
  if (!env.CHATS) return new Response("no storage", { status: 503 });
  const s = await getSettings(env);
  const k = new URL(request.url).searchParams.get("k") || "";
  if (!k || k !== s.calToken) return new Response("not found", { status: 404 });
  const appts = await listAppointments(env);
  return new Response(buildICS(appts, s.durationMinutes), {
    headers: { "content-type": "text/calendar; charset=utf-8", "cache-control": "no-store" },
  });
}
