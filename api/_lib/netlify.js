// Adapta un handler estilo Vercel (req, res) a una función de Netlify (Request -> Response).
// Así las cuatro funciones de /api usan el mismo código en Vercel, en Netlify y en local.
//
// Netlify corta una respuesta normal a los ~30 s, y leer un recibo con la IA puede tardar
// más. Por eso la respuesta empieza al instante en streaming: mientras la IA trabaja se
// envían espacios (JSON los ignora) y al final va el JSON. Un streaming puede durar 60 s.
// Como el código HTTP sale al inicio (200), los errores viajan en el JSON como { error, code }.

const LATIDO_MS = 2500;

function ejecutar(handler, req) {
  return new Promise((resolve) => {
    const res = {
      statusCode: 200,
      setHeader: () => {},
      status(code) {
        this.statusCode = code;
        return this;
      },
      json(obj) {
        resolve({ status: this.statusCode, texto: JSON.stringify(obj) });
      },
      end(texto = "") {
        resolve({ status: this.statusCode, texto: String(texto) });
      },
    };
    Promise.resolve(handler(req, res)).catch((error) => {
      console.error("[luzclara]", error);
      resolve({ status: 500, texto: JSON.stringify({ error: "Ocurrió un error inesperado. Vuelve a intentarlo.", code: "UNKNOWN" }) });
    });
  });
}

export function paraNetlify(handler) {
  return async (request) => {
    if (request.method !== "POST") {
      return Response.json({ error: "Usa POST.", code: "METHOD" }, { status: 405, headers: { Allow: "POST" } });
    }
    let body = {};
    try {
      body = await request.json();
    } catch {
      body = {};
    }
    const req = { method: "POST", headers: Object.fromEntries(request.headers), body };
    const enc = new TextEncoder();

    const stream = new ReadableStream({
      async start(ctrl) {
        ctrl.enqueue(enc.encode(" "));
        const latido = setInterval(() => ctrl.enqueue(enc.encode(" ")), LATIDO_MS);
        try {
          const { texto } = await ejecutar(handler, req);
          ctrl.enqueue(enc.encode(texto));
        } finally {
          clearInterval(latido);
          ctrl.close();
        }
      },
    });

    return new Response(stream, {
      status: 200,
      headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
    });
  };
}
