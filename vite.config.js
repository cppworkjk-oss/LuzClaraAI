import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// En desarrollo, sirve las funciones de /api con el mismo código que usa Vercel,
// así `npm run dev` funciona sin instalar la CLI de Vercel.
function localApi() {
  return {
    name: "luzclara-local-api",
    configureServer(server) {
      server.middlewares.use("/api", async (req, res) => {
        const name = (req.url || "").split("?")[0].replace(/^\/+/, "");
        if (!/^[a-z]+$/.test(name) || !existsSync(resolve(server.config.root, "api", `${name}.js`))) {
          res.statusCode = 404;
          return res.end();
        }
        let raw = "";
        for await (const chunk of req) raw += chunk;
        res.status = (code) => ((res.statusCode = code), res);
        res.json = (obj) => {
          res.setHeader("Content-Type", "application/json; charset=utf-8");
          res.end(JSON.stringify(obj));
        };
        try {
          req.body = raw ? JSON.parse(raw) : {};
          const mod = await server.ssrLoadModule(`/api/${name}.js`);
          await mod.default(req, res);
        } catch (error) {
          console.error(error);
          res.status(500).json({ error: "Error en la función local.", code: "DEV" });
        }
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  Object.assign(process.env, loadEnv(mode, process.cwd(), ""));
  return { plugins: [react(), tailwindcss(), localApi()] };
});
