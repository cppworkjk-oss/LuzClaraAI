import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { LogOut } from "lucide-react";
import Bienvenida from "./components/Bienvenida.jsx";
import PasoRecibo from "./components/PasoRecibo.jsx";
import PasoAparatos from "./components/PasoAparatos.jsx";
const PasoResultados = lazy(() => import("./components/PasoResultados.jsx"));
import { analizar, paraDiagnostico, diagnosticoLocal } from "./lib/calc.js";
import { pedirDiagnostico } from "./lib/api.js";
import { sesionActual, salir, misRecibos, guardarRecibo, borrarRecibo } from "./lib/cuenta.js";
import { aparato } from "./lib/samples.js";

const PASOS = ["Recibo", "Aparatos", "Resultados"];

export default function App() {
  const [sesion, setSesion] = useState(() => sesionActual());
  const [invitado, setInvitado] = useState(false);
  const [guardados, setGuardados] = useState(() => misRecibos(sesionActual()?.correo));
  const [paso, setPaso] = useState(1);
  const [recibo, setRecibo] = useState(null);
  const [origen, setOrigen] = useState(null);
  const [preview, setPreview] = useState(null);
  const [lugar, setLugar] = useState("");
  const [aparatos, setAparatos] = useState([]);
  const [resultado, setResultado] = useState(null);
  const [diag, setDiag] = useState(null);
  const [diagCargando, setDiagCargando] = useState(false);
  const peticion = useRef(0);
  const mainRef = useRef(null);

  const enBienvenida = !sesion && !invitado;

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
    mainRef.current?.focus({ preventScroll: true });
  }, [paso, enBienvenida]);

  function usarEjemplo(ej) {
    setOrigen("ejemplo");
    setPreview(null);
    setRecibo({ ...structuredClone(ej.recibo), __ejemplo: ej.id });
    setLugar(ej.lugar);
    setAparatos(ej.aparatos());
  }

  async function analizarRecibo(rec = recibo, aps = aparatos, lug = lugar) {
    const r = analizar(rec, aps);
    setResultado(r);
    setDiag(null);
    setPaso(3);
    if (sesion) setGuardados(guardarRecibo(sesion.correo, { recibo: rec, aparatos: aps, lugar: lug, resultado: r }));
    const id = ++peticion.current;
    setDiagCargando(true);
    try {
      const d = await pedirDiagnostico(paraDiagnostico(r, lug));
      if (id === peticion.current) setDiag(d);
    } catch {
      if (id === peticion.current) setDiag(diagnosticoLocal(r, lug));
    } finally {
      if (id === peticion.current) setDiagCargando(false);
    }
  }

  function abrirGuardado(g) {
    // Los aparatos se vuelven a crear con ids nuevos para poder editarlos.
    const aps = (g.aparatos || []).map((a) => ({ ...aparato(a.nombre, a.valor, a.horas, a.dias, a.activo) }));
    setOrigen("guardado");
    setPreview(null);
    setRecibo(g.recibo);
    setLugar(g.lugar || "");
    setAparatos(aps);
    analizarRecibo(g.recibo, aps, g.lugar || "");
  }

  function quitarGuardado(id) {
    if (sesion) setGuardados(borrarRecibo(sesion.correo, id));
  }

  function nuevo() {
    peticion.current++;
    setRecibo(null); setOrigen(null); setPreview(null); setLugar(""); setAparatos([]);
    setResultado(null); setDiag(null); setDiagCargando(false); setPaso(1);
  }

  function alEntrar(s) {
    setSesion(s);
    setGuardados(misRecibos(s.correo));
    nuevo();
  }

  function cerrarSesion() {
    salir();
    setSesion(null);
    setInvitado(false);
    setGuardados([]);
    nuevo();
  }

  const puedeIr = (n) => n === 1 || (n === 2 && recibo) || (n === 3 && resultado);

  return (
    <div className="min-h-dvh flex flex-col">
      <header className="sticky top-0 z-30 border-b border-line bg-paper/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <button type="button" onClick={nuevo} className="flex shrink-0 items-center gap-2 sm:gap-2.5 rounded-md" aria-label="LuzClara IA, volver al inicio">
            <img src="/favicon.svg" alt="" className="size-8" />
            <span className={`${enBienvenida ? "inline" : "hidden min-[520px]:inline"} whitespace-nowrap font-wide text-base sm:text-lg font-extrabold tracking-tight text-ink`}>LuzClara<span className="font-semibold text-ink-2"> IA</span></span>
          </button>

          {!enBienvenida && (
            <nav aria-label="Pasos" className="entrada">
              <ol className="flex items-center gap-1 sm:gap-2">
                {PASOS.map((nombre, i) => {
                  const n = i + 1;
                  const actual = n === paso;
                  const hecho = n < paso;
                  return (
                    <li key={nombre} className="flex items-center gap-1 sm:gap-2">
                      {i > 0 && <span className={`h-px w-3 sm:w-6 transition-colors duration-500 ${hecho || actual ? "bg-ink" : "bg-line"}`} aria-hidden />}
                      <button type="button" onClick={() => puedeIr(n) && setPaso(n)} disabled={!puedeIr(n)}
                        aria-current={actual ? "step" : undefined}
                        className={`presionable flex items-center gap-1.5 rounded-full py-1 pl-1 pr-1 sm:pr-3 text-sm font-semibold transition-colors duration-300 disabled:cursor-default ${actual ? "bg-ink text-white" : hecho ? "text-ink hover:bg-line-2" : "text-ink-3"}`}>
                        <span className={`grid size-6 place-items-center rounded-full text-[12px] tnum transition-colors duration-300 ${actual ? "bg-medidor text-medidor-ink" : hecho ? "bg-ink text-white" : "border border-line"}`}>{n}</span>
                        <span className={actual ? "pr-2 sm:pr-0" : "hidden sm:inline"}>{nombre}</span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </nav>
          )}

          {sesion && (
            <div className="flex shrink-0 items-center gap-1">
              <span className="grid size-8 place-items-center rounded-full bg-ink text-sm font-bold text-white" title={sesion.correo} aria-label={`Cuenta de ${sesion.nombre}`}>
                {sesion.nombre.charAt(0).toUpperCase()}
              </span>
              <button type="button" onClick={cerrarSesion} aria-label="Cerrar sesión" title="Cerrar sesión"
                className="presionable grid size-9 place-items-center rounded-md text-ink-2 hover:bg-line-2 hover:text-ink">
                <LogOut className="size-[18px]" aria-hidden />
              </button>
            </div>
          )}
          {invitado && !sesion && (
            <button type="button" onClick={() => setInvitado(false)} className="presionable shrink-0 rounded-md px-2.5 min-h-9 text-sm font-semibold text-lago hover:bg-lago-soft">
              Crear cuenta
            </button>
          )}
        </div>
      </header>

      <main ref={mainRef} tabIndex={-1} className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-10 outline-none">
        {enBienvenida ? (
          <Bienvenida onListo={alEntrar} onInvitado={() => { setInvitado(true); nuevo(); }} />
        ) : (
          <div key={paso} className="entrada">
            {paso === 1 && (
              <PasoRecibo nombre={sesion?.nombre} guardados={guardados} onAbrirGuardado={abrirGuardado} onQuitarGuardado={quitarGuardado}
                recibo={recibo} setRecibo={setRecibo} origen={origen} setOrigen={setOrigen}
                preview={preview} setPreview={setPreview} onEjemplo={usarEjemplo} onContinuar={() => setPaso(2)} />
            )}
            {paso === 2 && recibo && (
              <PasoAparatos recibo={recibo} lugar={lugar} setLugar={setLugar} aparatos={aparatos} setAparatos={setAparatos}
                onAtras={() => setPaso(1)} onAnalizar={() => analizarRecibo()} />
            )}
            {paso === 3 && resultado && (
              <Suspense fallback={<p className="py-16 text-center text-ink-2">Preparando tus resultados…</p>}>
                <PasoResultados r={resultado} diag={diag} diagCargando={diagCargando} lugar={lugar} guardado={!!sesion}
                  onAjustar={() => setPaso(2)} onNuevo={nuevo} />
              </Suspense>
            )}
          </div>
        )}
      </main>

      <footer className={`border-t border-line ${paso === 2 && !enBienvenida ? "pb-24 sm:pb-0" : ""}`}>
        <div className="mx-auto max-w-6xl px-4 py-5 sm:px-6 text-[13px] leading-relaxed text-ink-3">
          <p className="max-w-[80ch]">
            El reparto por aparato es una estimación. Las cifras salen de tu recibo; la IA solo lee la foto y redacta. Funciona con Claude, de Anthropic.
          </p>
        </div>
      </footer>
    </div>
  );
}
