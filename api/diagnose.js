import { askClaudeJSON, handler, badInput } from "./_lib/claude.js";
import { DIAGNOSE_SYSTEM, DIAGNOSE_SCHEMA } from "./_lib/prompts.js";

// Recibe el análisis YA calculado en el navegador y solo pide a Claude la redacción.
export default handler(async ({ analisis }) => {
  if (!analisis || typeof analisis !== "object") throw badInput("Falta el análisis.");
  const payload = JSON.stringify(analisis).slice(0, 12000);

  const data = await askClaudeJSON({
    system: DIAGNOSE_SYSTEM,
    effort: "medium",
    maxTokens: 6000,
    schema: DIAGNOSE_SCHEMA,
    content: `Datos del análisis (calculados en código, no los modifiques):\n<analisis>\n${payload}\n</analisis>`,
  });
  return data;
});
