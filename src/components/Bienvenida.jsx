import { useEffect, useState } from "react";
import { Camera, ListChecks, PiggyBank, Eye, EyeOff, LockKeyhole } from "lucide-react";
import { Boton } from "./ui.jsx";
import Medidor from "./Medidor.jsx";
import { crearCuenta, entrar } from "../lib/cuenta.js";

const PASOS = [
  { icono: Camera, texto: "Foto del recibo" },
  { icono: ListChecks, texto: "Tus aparatos" },
  { icono: PiggyBank, texto: "Cómo pagar menos" },
];

export default function Bienvenida({ onListo, onInvitado }) {
  const [modo, setModo] = useState("crear");
  const [datos, setDatos] = useState({ nombre: "", correo: "", clave: "" });
  const [ver, setVer] = useState(false);
  const [error, setError] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const [sacudir, setSacudir] = useState(0);
  // El medidor de la portada sube como si alguien estuviera consumiendo.
  const [lectura, setLectura] = useState(0);
  useEffect(() => {
    const t = setTimeout(() => setLectura(412), 250);
    return () => clearTimeout(t);
  }, []);

  const set = (campo) => (e) => {
    setDatos((d) => ({ ...d, [campo]: e.target.value }));
    if (error?.campo === campo) setError(null);
  };

  async function enviar(e) {
    e.preventDefault();
    setEnviando(true);
    setError(null);
    try {
      const sesion = modo === "crear" ? await crearCuenta(datos) : await entrar(datos);
      onListo(sesion);
    } catch (err) {
      setError({ texto: err.message, campo: err.campo });
      setSacudir((n) => n + 1);
      if (err.campo) document.getElementById(`cuenta-${err.campo}`)?.focus();
    } finally {
      setEnviando(false);
    }
  }

  const crear = modo === "crear";
  const campoClase = (campo) =>
    `min-h-12 w-full rounded-lg border bg-sheet px-3.5 text-[16px] outline-none focus:ring-2 focus:ring-lago/20 ${error?.campo === campo ? "border-bad focus:border-bad" : "border-line focus:border-lago"}`;

  return (
    <div className="grid gap-8 lg:grid-cols-12 lg:items-center lg:gap-12 pt-2 lg:pt-8">
      <div className="lg:col-span-6 escalon">
        <h1 style={{ "--i": 0 }} className="font-wide text-[2.2rem] leading-[1.05] sm:text-6xl font-extrabold tracking-tight text-ink max-w-[13ch]">
          Tu recibo de luz y agua, claro.
        </h1>
        <div style={{ "--i": 1 }} className="mt-6 inline-flex items-center gap-3">
          <Medidor valor={lectura} minEnteros={5} tamano="text-[2.6rem] sm:text-6xl" etiqueta="Medidor de ejemplo" />
          <span className="text-ink-2 font-semibold text-lg">kWh</span>
        </div>
        <ol style={{ "--i": 2 }} className="mt-7 space-y-3">
          {PASOS.map(({ icono: Icono, texto }, i) => (
            <li key={texto} className="flex items-center gap-3">
              <span className="grid size-9 place-items-center rounded-full bg-sheet border border-line text-lago">
                <Icono className="size-[18px]" aria-hidden />
              </span>
              <span className="text-[16px] font-semibold text-ink"><span className="text-ink-3 tnum mr-2">{i + 1}</span>{texto}</span>
            </li>
          ))}
        </ol>
      </div>

      <div className="lg:col-span-6 lg:max-w-md lg:justify-self-end w-full entrada" style={{ animationDelay: "240ms" }}>
        <form onSubmit={enviar} noValidate key={sacudir} className={`rounded-2xl border border-line bg-sheet p-5 sm:p-7 ${sacudir ? "sacudir" : ""}`}>
          <div className="grid grid-cols-2 rounded-lg bg-paper p-1" role="tablist" aria-label="Cuenta">
            {[["crear", "Crear cuenta"], ["entrar", "Ya tengo cuenta"]].map(([m, t]) => (
              <button key={m} type="button" role="tab" aria-selected={modo === m}
                onClick={() => { setModo(m); setError(null); }}
                className={`presionable min-h-10 rounded-md text-[15px] font-semibold ${modo === m ? "bg-sheet text-ink shadow-[0_1px_3px_rgb(24_35_58/0.12)]" : "text-ink-2 hover:text-ink"}`}>
                {t}
              </button>
            ))}
          </div>

          <div className="mt-5 space-y-4">
            {crear && (
              <div className="entrada">
                <label htmlFor="cuenta-nombre" className="block text-sm font-semibold text-ink mb-1.5">Tu nombre</label>
                <input id="cuenta-nombre" autoComplete="given-name" value={datos.nombre} onChange={set("nombre")} maxLength={40}
                  className={campoClase("nombre")} placeholder="Ana" />
              </div>
            )}
            <div>
              <label htmlFor="cuenta-correo" className="block text-sm font-semibold text-ink mb-1.5">Correo</label>
              <input id="cuenta-correo" type="email" inputMode="email" autoComplete="email" value={datos.correo} onChange={set("correo")}
                className={campoClase("correo")} placeholder="ana@correo.com" />
            </div>
            <div>
              <label htmlFor="cuenta-clave" className="block text-sm font-semibold text-ink mb-1.5">Contraseña</label>
              <div className="relative">
                <input id="cuenta-clave" type={ver ? "text" : "password"} autoComplete={crear ? "new-password" : "current-password"}
                  value={datos.clave} onChange={set("clave")} className={`${campoClase("clave")} pr-12`} placeholder={crear ? "Mínimo 6 caracteres" : ""} />
                <button type="button" onClick={() => setVer((v) => !v)} aria-label={ver ? "Ocultar contraseña" : "Mostrar contraseña"}
                  className="absolute right-1 top-1 grid size-10 place-items-center rounded-md text-ink-2 hover:text-ink">
                  {ver ? <EyeOff className="size-[18px]" aria-hidden /> : <Eye className="size-[18px]" aria-hidden />}
                </button>
              </div>
            </div>
          </div>

          {error && <p role="alert" className="mt-4 text-sm font-medium text-bad entrada">{error.texto}</p>}

          <Boton type="submit" cargando={enviando} className="mt-5 w-full min-h-12 text-base">
            {crear ? "Crear mi cuenta" : "Entrar"}
          </Boton>

          <p className="mt-4 flex items-start gap-2 text-[13px] leading-snug text-ink-3">
            <LockKeyhole className="size-4 shrink-0 mt-px" aria-hidden />
            Tu cuenta y tus recibos se guardan solo en este dispositivo.
          </p>
        </form>

        <button type="button" onClick={onInvitado}
          className="presionable mt-4 w-full min-h-11 rounded-lg text-[15px] font-semibold text-ink-2 hover:text-ink hover:bg-line-2">
          Probar sin cuenta
        </button>
      </div>
    </div>
  );
}
