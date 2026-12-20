import { askClaudeJSON, handler, badInput } from "./_lib/claude.js";
import { EXTRACT_SYSTEM, EXTRACT_USER, EXTRACT_SCHEMA } from "./_lib/prompts.js";

const TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);

// La imagen llega en base64, se envía a Claude y se descarta: no se guarda en disco ni en base de datos.
export default handler(async ({ image, mediaType }) => {
  if (typeof image !== "string" || image.length < 100) throw badInput("No llegó ninguna imagen.");
  if (!TYPES.has(mediaType)) throw badInput("Formato no soportado. Usa una foto JPG, PNG o WEBP.");
  if (image.length > 6_000_000) throw badInput("La imagen es muy pesada. Prueba con una foto más liviana.");

  console.log(`[luzclara] extract: imagen de ${Math.round(image.length / 1024)} KB en base64`);
  const data = await askClaudeJSON({
    system: EXTRACT_SYSTEM,
    effort: "medium",
    maxTokens: 12000,
    schema: EXTRACT_SCHEMA,
    content: [
      { type: "image", source: { type: "base64", media_type: mediaType, data: image } },
      { type: "text", text: EXTRACT_USER },
    ],
  });
  // La unidad sigue al servicio, aunque la IA la escriba distinto.
  data.unidad = data.servicio === "agua" ? "m3" : "kWh";
  return { recibo: data };
});
