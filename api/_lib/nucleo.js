// Lógica común sin dependencias de Node ni del SDK: la usan las funciones de Vercel,
// el servidor local de Vite y la Edge Function de Netlify.
import {
  EXTRACT_SYSTEM, EXTRACT_USER, EXTRACT_SCHEMA,
  SUGGEST_SYSTEM, SUGGEST_SCHEMA,
  WATTS_SYSTEM, WATTS_SCHEMA,
  DIAGNOSE_SYSTEM, DIAGNOSE_SCHEMA,
} from "./prompts.js";

export function badInput(message) {
  return Object.assign(new Error(message), { status: 400, code: "BAD_INPUT" });
}

/** Limpia texto libre del usuario antes de ponerlo en un prompt. */
export function cleanText(value, max = 200) {
  return String(value ?? "").replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, max);
}

export function instruccionJSON(schema) {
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

const TIPOS_IMAGEN = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);

/**
 * Las cuatro tareas de IA. preparar() valida la entrada y arma el pedido a Claude;
 * terminar() ajusta la respuesta. Las cifras de dinero nunca salen de aquí: viven en src/lib/calc.js.
 */
export const TAREAS = {
  // La imagen llega en base64, se envía a Claude y se descarta: no se guarda en disco ni en base de datos.
  extract: {
    preparar({ image, mediaType }) {
      if (typeof image !== "string" || image.length < 100) throw badInput("No llegó ninguna imagen.");
      if (!TIPOS_IMAGEN.has(mediaType)) throw badInput("Formato no soportado. Usa una foto JPG, PNG o WEBP.");
      if (image.length > 6_000_000) throw badInput("La imagen es muy pesada. Prueba con una foto más liviana.");
      return {
        system: EXTRACT_SYSTEM,
        effort: "medium",
        maxTokens: 12000,
        schema: EXTRACT_SCHEMA,
        content: [
          { type: "image", source: { type: "base64", media_type: mediaType, data: image } },
          { type: "text", text: EXTRACT_USER },
        ],
      };
    },
    // La unidad sigue al servicio, aunque la IA la escriba distinto.
    terminar: (data) => ({ recibo: { ...data, unidad: data.servicio === "agua" ? "m3" : "kWh" } }),
  },

  suggest: {
    preparar({ lugar, servicio, mes }) {
      const place = cleanText(lugar, 160);
      if (!place) throw badInput("Escribe qué tipo de lugar es.");
      const service = servicio === "agua" ? "agua" : "luz";
      return {
        system: SUGGEST_SYSTEM,
        effort: "low",
        maxTokens: 4000,
        schema: SUGGEST_SCHEMA,
        content: `Servicio: ${service.toUpperCase()}\nMes facturado: ${cleanText(mes, 40) || "no indicado"}\nTipo de lugar: <lugar>${place}</lugar>`,
      };
    },
    terminar: (data) => ({ aparatos: (data.aparatos || []).slice(0, 14) }),
  },

  watts: {
    preparar({ nombre, servicio }) {
      const name = cleanText(nombre, 80);
      if (!name) throw badInput("Escribe el nombre del aparato primero.");
      const service = servicio === "agua" ? "agua" : "luz";
      return {
        system: WATTS_SYSTEM,
        effort: "low",
        maxTokens: 2000,
        schema: WATTS_SCHEMA,
        content: `Servicio: ${service.toUpperCase()}\nAparato: <aparato>${name}</aparato>`,
      };
    },
    terminar: (data) => data,
  },

  // Recibe el análisis YA calculado en el navegador y solo pide a Claude la redacción.
  diagnose: {
    preparar({ analisis }) {
      if (!analisis || typeof analisis !== "object") throw badInput("Falta el análisis.");
      const payload = JSON.stringify(analisis).slice(0, 12000);
      return {
        system: DIAGNOSE_SYSTEM,
        effort: "medium",
        maxTokens: 6000,
        schema: DIAGNOSE_SCHEMA,
        content: `Datos del análisis (calculados en código, no los modifiques):\n<analisis>\n${payload}\n</analisis>`,
      };
    },
    terminar: (data) => data,
  },
};
