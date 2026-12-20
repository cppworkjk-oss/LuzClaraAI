// Adapta un handler estilo Vercel (req, res) a una función de Netlify (Request -> Response).
// Así las cuatro funciones de /api usan el mismo código en Vercel, en Netlify y en local.
export function paraNetlify(handler) {
  return async (request) => {
    let body = {};
    if (request.method === "POST") {
      try {
        body = await request.json();
      } catch {
        body = {};
      }
    }
    const req = { method: request.method, headers: Object.fromEntries(request.headers), body };

    return new Promise((resolve) => {
      const headers = new Headers();
      const res = {
        statusCode: 200,
        setHeader: (k, v) => headers.set(k, v),
        status(code) {
          this.statusCode = code;
          return this;
        },
        json(obj) {
          headers.set("Content-Type", "application/json; charset=utf-8");
          resolve(new Response(JSON.stringify(obj), { status: this.statusCode, headers }));
        },
        end(texto = "") {
          resolve(new Response(texto, { status: this.statusCode, headers }));
        },
      };
      Promise.resolve(handler(req, res)).catch((error) => {
        console.error("[luzclara]", error);
        resolve(Response.json({ error: "Ocurrió un error inesperado. Vuelve a intentarlo.", code: "UNKNOWN" }, { status: 500 }));
      });
    });
  };
}
