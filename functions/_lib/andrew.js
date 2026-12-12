// Saludo de Andrew cuando le llaman (llamada entrante): contesta él primero.
export const ANDREW = "agent_836c3039505daebdb03993673b";
export function andrewGreeting() {
  const h = parseInt(new Intl.DateTimeFormat("en-US", { timeZone: "America/Tijuana", hour: "numeric", hour12: false }).format(new Date()), 10) % 24;
  const saludo = h < 12 ? "buenos días" : h < 19 ? "buenas tardes" : "buenas noches";
  return `Hola, ${saludo}, IHTC New City Tijuana, habla Andrew. ¿En qué te puedo ayudar?`;
}
export const andrewInboundOverride = () => ({ retell_llm: { start_speaker: "agent", begin_message: andrewGreeting() } });
