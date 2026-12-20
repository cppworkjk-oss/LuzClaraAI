// Llamadas a las funciones serverless. La API key nunca llega al navegador.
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
    if (!res.ok) {
      const err = new Error(data?.error || (res.status === 413 ? "La imagen es muy pesada." : "El servidor no respondió bien."));
      err.code = data?.code || `HTTP_${res.status}`;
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
