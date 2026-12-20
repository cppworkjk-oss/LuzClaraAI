// Llamadas a las funciones serverless. La API key nunca llega al navegador.

// Cuando la respuesta no trae nuestro JSON, la dio la plataforma (Netlify, Vercel), no la función.
function mensajeSinJSON(status) {
  if (status === 404) return "No se encontró la función de IA en el servidor (404). Revisa que el despliegue incluya las funciones.";
  if (status === 413) return "La imagen es muy pesada. Prueba con otra foto.";
  if (status === 502 || status === 504) return `La función de IA se cortó o tardó demasiado (${status}). Vuelve a intentarlo.`;
  return `El servidor no respondió bien (${status}).`;
}
async function post(path, body, { timeoutMs = 125000 } = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(`/api/${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
    let data = null;
    try { data = await res.json(); } catch { /* respuesta no JSON */ }
    // En Netlify la respuesta va en streaming con código 200, así que el error puede venir dentro del JSON.
    if (!res.ok || (data && typeof data.error === "string" && data.code)) {
      const err = new Error(data?.error || mensajeSinJSON(res.status));
      err.code = data?.code || `HTTP_${res.status}`;
      throw err;
    }
    // Respuesta vacía o cortada a mitad (por ejemplo, si la plataforma cerró la conexión).
    if (!data || typeof data !== "object") {
      const err = new Error("La conexión se cortó antes de recibir la respuesta. Vuelve a intentarlo.");
      err.code = "CORTADA";
      throw err;
    }
    return data;
  } catch (error) {
    if (error.name === "AbortError") {
      const err = new Error("La IA tardó demasiado. Revisa tu conexión y vuelve a intentarlo.");
      err.code = "TIMEOUT";
      throw err;
    }
    if (error instanceof TypeError) {
      const err = new Error("No hay conexión con el servidor. Revisa tu internet.");
      err.code = "NETWORK";
      throw err;
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

export const leerRecibo = (image, mediaType) => post("extract", { image, mediaType }, { timeoutMs: 125000 });
export const sugerirAparatos = (lugar, servicio, mes) => post("suggest", { lugar, servicio, mes });
export const estimarWatts = (nombre, servicio) => post("watts", { nombre, servicio });
export const pedirDiagnostico = (analisis) => post("diagnose", { analisis });
