import { askClaudeJSON, handler, badInput, cleanText } from "./_lib/claude.js";
import { WATTS_SYSTEM, WATTS_SCHEMA } from "./_lib/prompts.js";

export default handler(async ({ nombre, servicio }) => {
  const name = cleanText(nombre, 80);
  if (!name) throw badInput("Escribe el nombre del aparato primero.");
  const service = servicio === "agua" ? "agua" : "luz";

  const data = await askClaudeJSON({
    system: WATTS_SYSTEM,
    effort: "low",
    maxTokens: 2000,
    schema: WATTS_SCHEMA,
    content: `Servicio: ${service.toUpperCase()}\nAparato: <aparato>${name}</aparato>`,
  });
  return data;
});
