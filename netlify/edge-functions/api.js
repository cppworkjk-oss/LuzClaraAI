// Las cuatro funciones de /api en Netlify, como Edge Function.
//
// Por qué Edge y no una función normal: en Netlify una función normal se corta a los ~30 s,
// incluso respondiendo en streaming, y la IA a veces tarda más. Una Edge Function solo
// tiene que enviar los encabezados antes de 40 s y no gasta CPU mientras espera a la IA.
// Por eso responde al instante en streaming: envía espacios mientras la IA trabaja
// (JSON los ignora) y al final el JSON. Como el código HTTP sale al inicio (200),
// los errores viajan dentro del JSON como { error, code }.
//
// Usa fetch directo, sin el SDK, y la misma lógica que Vercel (api/_lib/nucleo.js).
import { TAREAS, instruccionJSON, extraerJSON, ajustarAlEsquema } from "../../api/_lib/nucleo.js";

const LATIDO_MS = 2500;

const env = (k) => (typeof Netlify !== "undefined" ? Netlify.env.get(k) : globalThis.process?.env?.[k]) || "";

function falla(status, code, message) {
  return Object.assign(new Error(message), { status, code });
}

function errorPorEstado(status) {
  if (status === 401) return falla(503, "BAD_API_KEY", "La API key de Claude no es válida. Revisa ANTHROPIC_API_KEY.");
  if (status === 403) return falla(503, "NO_PERMISSION", "Tu API key no tiene acceso a este modelo. Revisa CLAUDE_MODEL.");
  if (status === 429) return falla(429, "RATE_LIMIT", "Hay muchas consultas en este momento. Espera unos segundos y vuelve a intentarlo.");
  if (status === 400 || status === 413) return falla(400, "BAD_REQUEST", "La IA no aceptó el archivo. Prueba con una foto JPG o PNG más nítida.");
  return falla(502, "API_ERROR", "El servicio de IA no respondió bien. Vuelve a intentarlo en un momento.");
}

async function pedirJSON({ system, content, schema, effort, maxTokens }) {
  if (env("LUZCLARA_MOCK_AI") === "true") throw falla(503, "MOCK_AI", "La IA está desactivada (modo simulado).");
  const key = env("ANTHROPIC_API_KEY");
  if (!key) throw falla(503, "NO_API_KEY", "Falta configurar ANTHROPIC_API_KEY en el servidor.");

  const base = (env("LUZCLARA_ANTHROPIC_BASE_URL") || env("ANTHROPIC_BASE_URL") || "https://api.anthropic.com").replace(/\/+$/, "");
  const compatible = base !== "https://api.anthropic.com" || env("LUZCLARA_MODO_COMPATIBLE") === "true";
  const total = Number(env("LUZCLARA_TIEMPO_TOTAL_MS")) || 110_000;
  const inicio = Date.now();
  const corte = new AbortController();
  const reloj = setTimeout(() => corte.abort(), total);

  try {
    for (let intento = 1; ; intento++) {
      let respuesta;
      try {
        respuesta = await fetch(`${base}/v1/messages`, {
          method: "POST",
          signal: corte.signal,
          headers: {
            "content-type": "application/json",
            "x-api-key": key,
            "anthropic-version": "2023-06-01",
            "anthropic-beta": "server-side-fallback-2026-07-01",
          },
          body: JSON.stringify({
            model: env("CLAUDE_MODEL") || "claude-opus-5-5",
            // Algunas pasarelas razonan siempre, y eso también gasta tokens.
            max_tokens: compatible ? maxTokens * 2 : maxTokens,
            fallbacks: "default",
            system: compatible ? `${system}\n\n${instruccionJSON(schema)}` : system,
            output_config: { effort, format: { type: "json_schema", schema } },
            messages: [{ role: "user", content }],
          }),
        });
      } catch {
        throw corte.signal.aborted
          ? falla(504, "TIMEOUT", "La IA tardó demasiado en responder. Vuelve a intentarlo.")
          : falla(502, "NETWORK", "No se pudo conectar con el servicio de IA. Vuelve a intentarlo.");
      }
      if (!respuesta.ok) {
        console.error("[luzclara] IA respondió", respuesta.status, (await respuesta.text().catch(() => "")).slice(0, 200));
        throw errorPorEstado(respuesta.status);
      }
      const mensaje = await respuesta.json().catch(() => null);
      if (mensaje?.stop_reason === "refusal") {
        throw falla(422, "REFUSAL", "La IA no pudo procesar esta solicitud. Intenta con otra imagen o escribe los datos a mano.");
      }
      const texto = (mensaje?.content || []).filter((b) => b.type === "text").map((b) => b.text).join("");
      const data = extraerJSON(texto);
      if (data && typeof data === "object" && !Array.isArray(data)) return ajustarAlEsquema(schema, data);

      // Un segundo intento solo si queda tiempo de sobra.
      if (intento < 2 && Date.now() - inicio < total * 0.4) continue;
      if (mensaje?.stop_reason === "max_tokens") throw falla(502, "INCOMPLETE", "La respuesta de la IA quedó incompleta. Vuelve a intentarlo.");
      throw falla(502, "BAD_JSON", "La IA devolvió un formato inesperado. Vuelve a intentarlo.");
    }
  } finally {
    clearTimeout(reloj);
  }
}

export default async (request) => {
  const nombre = new URL(request.url).pathname.replace(/^\/api\/+/, "").replace(/\/+$/, "");
  const tarea = Object.hasOwn(TAREAS, nombre) ? TAREAS[nombre] : null;
  if (!tarea) return Response.json({ error: "No existe esa función.", code: "NOT_FOUND" }, { status: 404 });
  if (request.method !== "POST") {
    return Response.json({ error: "Usa POST.", code: "METHOD" }, { status: 405, headers: { Allow: "POST" } });
  }

  let body = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  // Validación rápida antes de abrir el streaming, para responder con su código real.
  let pedido;
  try {
    pedido = tarea.preparar(body);
  } catch (error) {
    return Response.json({ error: error.message, code: error.code || "BAD_INPUT" }, { status: error.status || 400 });
  }

  const enc = new TextEncoder();
  const stream = new ReadableStream({
    async start(ctrl) {
      ctrl.enqueue(enc.encode(" "));
      const latido = setInterval(() => ctrl.enqueue(enc.encode(" ")), LATIDO_MS);
      let salida;
      try {
        salida = tarea.terminar(await pedirJSON(pedido));
      } catch (error) {
        if (!error.code) console.error("[luzclara]", error);
        salida = {
          error: error.code ? error.message : "Ocurrió un error inesperado. Vuelve a intentarlo.",
          code: error.code || "UNKNOWN",
        };
      } finally {
        clearInterval(latido);
      }
      ctrl.enqueue(enc.encode(JSON.stringify(salida)));
      ctrl.close();
    },
  });

  return new Response(stream, {
    status: 200,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" },
  });
};

export const config = { path: ["/api/extract", "/api/suggest", "/api/watts", "/api/diagnose"] };
