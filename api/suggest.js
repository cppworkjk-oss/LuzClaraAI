import { askClaudeJSON, handler, badInput, cleanText } from "./_lib/claude.js";
import { SUGGEST_SYSTEM, SUGGEST_SCHEMA } from "./_lib/prompts.js";

export default handler(async ({ lugar, servicio, mes }) => {
  const place = cleanText(lugar, 160);
  if (!place) throw badInput("Escribe qué tipo de lugar es.");
  const service = servicio === "agua" ? "agua" : "luz";

  const data = await askClaudeJSON({
    system: SUGGEST_SYSTEM,
    effort: "low",
    maxTokens: 4000,
    schema: SUGGEST_SCHEMA,
    content: `Servicio: ${service.toUpperCase()}\nMes facturado: ${cleanText(mes, 40) || "no indicado"}\nTipo de lugar: <lugar>${place}</lugar>`,
  });
  return { aparatos: (data.aparatos || []).slice(0, 14) };
});
