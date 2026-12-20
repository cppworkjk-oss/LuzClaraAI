import { askClaudeJSON, handler } from "./_lib/claude.js";
import { TAREAS } from "./_lib/nucleo.js";

// La lógica de la tarea está en api/_lib/nucleo.js, compartida con la Edge Function de Netlify.
const tarea = TAREAS.diagnose;
export default handler(async (body) => tarea.terminar(await askClaudeJSON(tarea.preparar(body))));
