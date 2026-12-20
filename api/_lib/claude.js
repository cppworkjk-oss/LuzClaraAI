// Cliente de Claude compartido por todas las funciones serverless.
// La API key vive SOLO en el servidor (variable de entorno ANTHROPIC_API_KEY).
import Anthropic from "@anthropic-ai/sdk";

const MODEL = process.env.CLAUDE_MODEL || "claude-opus-5-5";
// Pasarela opcional (por ejemplo, la que da el docente). Vacía = API oficial de Anthropic.
const BASE_URL = (process.env.LUZCLARA_ANTHROPIC_BASE_URL || process.env.ANTHROPIC_BASE_URL || "").trim() || undefined;
// Tope de espera hasta que la IA empiece a responder, por intento.
const TIEMPO_LIMITE = Number(process.env.LUZCLARA_TIEMPO_LIMITE_MS) || 55_000;
// Tope total de la llamada, con la respuesta en curso incluida. Debe quedar por debajo
// del tiempo máximo de la función: 120 s en Vercel (vercel.json) y 60 s en Netlify, donde la
// respuesta va en streaming (ver api/_lib/netlify.js); se deja margen para enviar el JSON.
const EN_NETLIFY = () => typeof globalThis.Netlify !== "undefined" || process.env.NETLIFY === "true";
const tiempoTotal = () => Math.min(Number(process.env.LUZCLARA_TIEMPO_TOTAL_MS) || 110_000, EN_NETLIFY() ? 50_000 : Infinity);
// Con pasarela, el esquema también va escrito en el prompt y el JSON se valida en código,
// porque algunas pasarelas ignoran las salidas estructuradas.
const MODO_COMPATIBLE = !!BASE_URL || process.env.LUZCLARA_MODO_COMPATIBLE === "true";

let client;
function getClient() {
  if (process.env.LUZCLARA_MOCK_AI === "true") {
    throw Object.assign(new Error("La IA está desactivada (modo simulado)."), { status: 503, code: "MOCK_AI" });
  }
  if (!process.env.ANTHROPIC_API_KEY) {
    throw Object.assign(new Error("Falta configurar ANTHROPIC_API_KEY en el servidor."), { status: 503, code: "NO_API_KEY" });
  }
  client ??= new Anthropic({ baseURL: BASE_URL, timeout: TIEMPO_LIMITE, maxRetries: 1 });
  return client;
}

/**
 * Llama a Claude y devuelve un objeto JSON que cumple el esquema dado.
 * Usa salidas estructuradas (output_config.format) y el respaldo de servidor
 * ("fallbacks") por si el modelo principal declina la solicitud. La respuesta
 * llega en streaming, así una lectura larga no se corta por falta de datos.
 * En modo compatible, además, pide el JSON en el prompt, da más tokens porque
 * algunas pasarelas razonan siempre, y valida el JSON contra el esquema.
 */
export async function askClaudeJSON({ system, content, schema, effort = "medium", maxTokens = 8000 }) {
  const anthropic = getClient();
  const inicio = Date.now();
  const sistema = MODO_COMPATIBLE ? `${system}\n\n${instruccionJSON(schema)}` : system;
  const TIEMPO_TOTAL = tiempoTotal();
  const corte = new AbortController();
  const reloj = setTimeout(() => corte.abort(), TIEMPO_TOTAL);

  try {
    for (let intento = 1; ; intento++) {
      let response;
      try {
        const stream = anthropic.beta.messages.stream(
          {
            model: MODEL,
            // Algunas pasarelas razonan siempre, aunque se pida lo contrario, y eso también gasta tokens.
            max_tokens: MODO_COMPATIBLE ? maxTokens * 2 : maxTokens,
            betas: ["server-side-fallback-2026-07-01"],
            fallbacks: "default",
            system: sistema,
            output_config: { effort, format: { type: "json_schema", schema } },
            messages: [{ role: "user", content }],
          },
          { signal: corte.signal },
        );
        response = await stream.finalMessage();
      } catch (error) {
        throw toFriendlyError(corte.signal.aborted ? new Anthropic.APIConnectionTimeoutError() : error);
      }

      if (response.stop_reason === "refusal") {
        throw Object.assign(new Error("La IA no pudo procesar esta solicitud. Intenta con otra imagen o escribe los datos a mano."), { status: 422, code: "REFUSAL" });
      }

      const text = (response.content || [])
        .filter((block) => block.type === "text")
        .map((block) => block.text)
        .join("");
      const data = extraerJSON(text);
      if (data && typeof data === "object" && !Array.isArray(data)) return ajustarAlEsquema(schema, data);

      // Un segundo intento solo si queda tiempo de sobra.
      if (intento < 2 && Date.now() - inicio < TIEMPO_TOTAL * 0.4) continue;
      if (response.stop_reason === "max_tokens") {
        throw Object.assign(new Error("La respuesta de la IA quedó incompleta. Vuelve a intentarlo."), { status: 502, code: "INCOMPLETE" });
      }
      throw Object.assign(new Error("La IA devolvió un formato inesperado. Vuelve a intentarlo."), { status: 502, code: "BAD_JSON" });
    }
  } finally {
    clearTimeout(reloj);
  }
}

function instruccionJSON(schema) {
  return `Formato de salida, obligatorio: responde SOLO con un objeto JSON válido que cumpla este JSON Schema. Sin texto antes ni después, sin bloques de código.\n${JSON.stringify(schema)}`;
}

/** Saca el objeto JSON del texto, aunque venga con bloques de código o texto alrededor. */
export function extraerJSON(text) {
  const limpio = String(text || "").replace(/```(?:json)?/gi, "").trim();
  try {
    return JSON.parse(limpio);
  } catch {
    const a = limpio.indexOf("{");
    const b = limpio.lastIndexOf("}");
    if (a === -1 || b <= a) return null;
    try {
      return JSON.parse(limpio.slice(a, b + 1));
    } catch {
      return null;
    }
  }
}

/** Ajusta un valor al esquema: completa campos faltantes y corrige tipos y enums. */
export function ajustarAlEsquema(schema, valor) {
  if (schema.anyOf) {
    const admiteNull = schema.anyOf.some((s) => s.type === "null");
    if (valor === null || valor === undefined || valor === "") return admiteNull ? null : ajustarAlEsquema(schema.anyOf[0], valor);
    const base = schema.anyOf.find((s) => s.type !== "null");
    const r = ajustarAlEsquema(base, valor);
    return admiteNull && (base.type === "number" || base.type === "integer") && r === 0 && Number(valor) !== 0 ? null : r;
  }
  switch (schema.type) {
    case "object": {
      const v = valor && typeof valor === "object" && !Array.isArray(valor) ? valor : {};
      const out = {};
      for (const [k, sub] of Object.entries(schema.properties || {})) out[k] = ajustarAlEsquema(sub, v[k]);
      return out;
    }
    case "array":
      return Array.isArray(valor) ? valor.map((x) => ajustarAlEsquema(schema.items, x)) : [];
    case "number":
    case "integer": {
      const nVal = typeof valor === "string" ? Number(valor.replace(/[^\d.-]/g, "")) : Number(valor);
      if (!Number.isFinite(nVal) || valor === null || valor === undefined) return 0;
      return schema.type === "integer" ? Math.round(nVal) : nVal;
    }
    case "boolean":
      return valor === true || valor === "true";
    case "string": {
      const s = valor === null || valor === undefined ? "" : String(valor);
      if (schema.enum && !schema.enum.includes(s)) return schema.enum.includes("desconocido") ? "desconocido" : schema.enum[0];
      return s;
    }
    default:
      return valor ?? null;
  }
}

function toFriendlyError(error) {
  console.error("[luzclara] causa:", error?.constructor?.name, error?.status || "", String(error?.message || "").slice(0, 300), error?.cause?.code || error?.cause?.message || "");
  const wrap = (status, code, message) => Object.assign(new Error(message), { status, code });
  if (error instanceof Anthropic.AuthenticationError) {
    return wrap(503, "BAD_API_KEY", "La API key de Claude no es válida. Revisa ANTHROPIC_API_KEY.");
  }
  if (error instanceof Anthropic.PermissionDeniedError) {
    return wrap(503, "NO_PERMISSION", "Tu API key no tiene acceso a este modelo. Revisa CLAUDE_MODEL.");
  }
  if (error instanceof Anthropic.RateLimitError) {
    return wrap(429, "RATE_LIMIT", "Hay muchas consultas en este momento. Espera unos segundos y vuelve a intentarlo.");
  }
  if (error instanceof Anthropic.BadRequestError) {
    return wrap(400, "BAD_REQUEST", "La IA no aceptó el archivo. Prueba con una foto JPG o PNG más nítida.");
  }
  if (error instanceof Anthropic.APIConnectionTimeoutError || error instanceof Anthropic.APIConnectionError) {
    return wrap(504, "TIMEOUT", "La IA tardó demasiado en responder. Vuelve a intentarlo.");
  }
  if (error instanceof Anthropic.APIError) {
    return wrap(502, "API_ERROR", "El servicio de IA no respondió bien. Vuelve a intentarlo en un momento.");
  }
  return error;
}

/** Envoltura común: solo POST, JSON, y errores con mensaje en español. */
export function handler(fn) {
  return async (req, res) => {
    if (req.method !== "POST") {
      res.setHeader("Allow", "POST");
      return res.status(405).json({ error: "Usa POST.", code: "METHOD" });
    }
    try {
      const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
      const data = await fn(body);
      res.setHeader("Cache-Control", "no-store");
      return res.status(200).json(data);
    } catch (error) {
      const status = error.status && error.status < 600 ? error.status : 500;
      if (status >= 500) console.error("[luzclara]", error.code || "", error.message);
      return res.status(status).json({
        error: error.code ? error.message : "Ocurrió un error inesperado. Vuelve a intentarlo.",
        code: error.code || "UNKNOWN",
      });
    }
  };
}

export function badInput(message) {
  return Object.assign(new Error(message), { status: 400, code: "BAD_INPUT" });
}

/** Limpia texto libre del usuario antes de ponerlo en un prompt. */
export function cleanText(value, max = 200) {
  return String(value ?? "").replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, max);
}
