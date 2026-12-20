import { useEffect, useState } from "react";
import { LoaderCircle } from "lucide-react";

export function Boton({ variante = "primario", cargando = false, icono: Icono, children, className = "", ...props }) {
  const estilos = {
    primario: "bg-lago text-white hover:bg-lago-hover disabled:bg-ink-3",
    secundario: "bg-sheet text-ink border border-line hover:border-ink-3 disabled:text-ink-3",
    suave: "bg-lago-soft text-lago hover:bg-[#d3e1f8] disabled:text-ink-3",
    fantasma: "text-ink-2 hover:text-ink hover:bg-line-2",
  };
  return (
    <button
      type="button"
      className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 min-h-11 text-[15px] font-semibold presionable disabled:cursor-not-allowed ${estilos[variante]} ${className}`}
      disabled={cargando || props.disabled}
      {...props}
    >
      {cargando ? <LoaderCircle className="size-4 spin" aria-hidden /> : Icono ? <Icono className="size-4" aria-hidden /> : null}
      {children}
    </button>
  );
}

export function Aviso({ tono = "info", icono: Icono, titulo, children, accion }) {
  const tonos = {
    info: "bg-lago-soft text-ink border-lago/20",
    ok: "bg-ok-soft text-ink border-ok/25",
    warn: "bg-warn-soft text-ink border-warn/25",
    bad: "bg-bad-soft text-ink border-bad/25",
  };
  const iconColor = { info: "text-lago", ok: "text-ok", warn: "text-warn", bad: "text-bad" };
  return (
    <div className={`flex gap-3 rounded-xl border p-4 ${tonos[tono]}`} role={tono === "bad" ? "alert" : "status"}>
      {Icono && <Icono className={`size-5 shrink-0 mt-0.5 ${iconColor[tono]}`} aria-hidden />}
      <div className="min-w-0 flex-1 text-[15px] leading-relaxed">
        {titulo && <p className="font-semibold">{titulo}</p>}
        {children && <div className="text-ink-2">{children}</div>}
        {accion && <div className="mt-3">{accion}</div>}
      </div>
    </div>
  );
}

export function Panel({ children, className = "", as: Tag = "section", ...props }) {
  return (
    <Tag className={`rounded-2xl bg-sheet border border-line ${className}`} {...props}>
      {children}
    </Tag>
  );
}

export function Titulo({ children, sub, className = "" }) {
  return (
    <div className={className}>
      <h2 className="font-wide text-xl sm:text-2xl font-bold tracking-tight text-ink">{children}</h2>
      {sub && <p className="mt-1.5 text-ink-2 text-[15px] leading-relaxed max-w-[62ch]">{sub}</p>}
    </div>
  );
}

/** Cifra que cuenta desde 0 hasta su valor. Con "reducir movimiento" aparece directo. */
export function useContar(valor, ms = 900) {
  const [v, setV] = useState(0);
  useEffect(() => {
    const objetivo = Number.isFinite(valor) ? valor : 0;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      setV(objetivo);
      return;
    }
    let raf;
    const t0 = performance.now();
    const paso = (t) => {
      const p = Math.min(1, (t - t0) / ms);
      setV(objetivo * (1 - Math.pow(1 - p, 3)));
      if (p < 1) raf = requestAnimationFrame(paso);
    };
    raf = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(raf);
  }, [valor, ms]);
  return v;
}
