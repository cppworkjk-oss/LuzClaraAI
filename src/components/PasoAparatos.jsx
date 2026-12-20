import { useRef, useState } from "react";
import { Minus, Plus, Trash2, Gauge, ListPlus, Wand2, ArrowLeft, TriangleAlert, Info, Sparkles } from "lucide-react";
import { Boton, Aviso, Panel, Titulo } from "./ui.jsx";
import { sugerirAparatos, estimarWatts } from "../lib/api.js";
import { aparato, aparatosDeRespaldo, nuevoId } from "../lib/samples.js";
import { consumoTeorico } from "../lib/calc.js";
import { fmtNum, unidadTexto } from "../lib/format.js";

export default function PasoAparatos({ recibo, lugar, setLugar, aparatos, setAparatos, onAtras, onAnalizar }) {
  const esAgua = recibo.servicio === "agua";
  const u = unidadTexto(recibo.unidad);
  const unidadValor = esAgua ? "L/h" : "W";
  const [sugiriendo, setSugiriendo] = useState(false);
  const [avisoSugerir, setAvisoSugerir] = useState(null);
  const listaRef = useRef(null);

  async function sugerir() {
    if (!lugar.trim()) {
      setAvisoSugerir({ tono: "warn", texto: "Primero escribe qué tipo de lugar es." });
      return;
    }
    setSugiriendo(true);
    setAvisoSugerir(null);
    try {
      const { aparatos: lista } = await sugerirAparatos(lugar, recibo.servicio, recibo.mes_facturado);
      if (!lista?.length) throw new Error("La IA no devolvió aparatos.");
      setAparatos(lista.map((a) => aparato(a.nombre, a.valor, a.horas_dia, Math.min(31, Math.max(1, a.dias_mes)))));
    } catch (err) {
      setAparatos(aparatosDeRespaldo(lugar, recibo.servicio));
      setAvisoSugerir({ tono: "info", texto: `Cargamos una lista base porque la IA no respondió (${String(err.message).replace(/\.\s*$/, "")}). Puedes editarla.` });
    } finally {
      setSugiriendo(false);
    }
  }

  const actualizar = (id, cambios) => setAparatos((prev) => prev.map((a) => (a.id === id ? { ...a, ...cambios } : a)));
  const eliminar = (id) => setAparatos((prev) => prev.filter((a) => a.id !== id));
  function anadir() {
    const id = nuevoId();
    setAparatos((prev) => [...prev, { id, nombre: "", valor: null, horas: 1, dias: 30, activo: true }]);
    requestAnimationFrame(() => document.getElementById(`nombre-${id}`)?.focus());
  }

  const totalTeorico = aparatos.filter((a) => a.activo).reduce((s, a) => s + consumoTeorico(a), 0);
  const consumo = Number(recibo.consumo) || 0;
  const hayActivos = aparatos.some((a) => a.activo && consumoTeorico(a) > 0);

  return (
    <div className="space-y-6 pb-24 sm:pb-0">
      <Titulo sub="Dinos qué lugar es y la IA arma la lista. Luego ajusta las horas.">
        {esAgua ? "¿En qué se usa el agua?" : "¿Qué aparatos tienes?"}
      </Titulo>

      <Panel className="p-5 sm:p-6">
        <label htmlFor="lugar" className="block font-semibold text-ink">¿Qué lugar es?</label>
        <div className="mt-2 flex flex-col gap-3 sm:flex-row">
          <input
            id="lugar"
            value={lugar}
            onChange={(e) => setLugar(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && sugerir()}
            maxLength={160}
            placeholder="Familia de 4, barbería, taller…"
            className="min-h-12 w-full rounded-lg border border-line bg-sheet px-3.5 text-[16px] outline-none focus:border-lago focus:ring-2 focus:ring-lago/20"
          />
          <Boton variante="suave" icono={Wand2} cargando={sugiriendo} onClick={sugerir} className="shrink-0">
            {sugiriendo ? "Sugiriendo…" : esAgua ? "Sugerir usos con IA" : "Sugerir aparatos con IA"}
          </Boton>
        </div>
        {avisoSugerir && <p className={`mt-3 flex gap-2 text-sm ${avisoSugerir.tono === "warn" ? "text-warn" : "text-ink-2"}`}><Info className="size-4 shrink-0 mt-0.5" aria-hidden />{avisoSugerir.texto}</p>}
      </Panel>

      <Panel className="overflow-hidden">
        <div className="hidden md:grid grid-cols-[2.5rem_minmax(0,1fr)_10.5rem_9.5rem_9.5rem_5.5rem_2.75rem] items-center gap-3 border-b border-line bg-paper/60 px-4 py-2.5 text-[13px] font-semibold text-ink-2">
          <span aria-hidden />
          <span className="pl-2">{esAgua ? "Uso" : "Aparato"}</span>
          <span>{esAgua ? "Litros por hora" : "Potencia"}</span>
          <span>Horas al día</span>
          <span>Días al mes</span>
          <span className="text-right">Al mes</span>
          <span aria-hidden />
        </div>

        {aparatos.length === 0 ? (
          <div className="px-5 py-10 text-center">
            <p className="font-semibold text-ink">Tu lista está vacía.</p>
            <p className="mt-1 text-ink-2 text-[15px]">Escribe el lugar arriba y pulsa «Sugerir».</p>
          </div>
        ) : (
          <ul ref={listaRef} className="divide-y divide-line-2 escalon">
            {aparatos.map((a, i) => (
              <FilaAparato key={a.id} i={Math.min(i, 12)} a={a} esAgua={esAgua} u={u} unidadValor={unidadValor} servicio={recibo.servicio}
                onCambio={(c) => actualizar(a.id, c)} onEliminar={() => eliminar(a.id)} />
            ))}
          </ul>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3">
          <Boton variante="secundario" icono={ListPlus} onClick={anadir}>{esAgua ? "Añadir uso" : "Añadir aparato"}</Boton>
          <div className="min-w-[14rem] flex-1 sm:max-w-sm">
            <p className="flex justify-between gap-3 text-sm text-ink-2 tnum">
              <span>Tu lista: <strong className="text-ink">{fmtNum(totalTeorico, 0)} {u}</strong></span>
              <span>Recibo: <strong className="text-ink">{fmtNum(consumo, 0)} {u}</strong></span>
            </p>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-line-2" aria-hidden>
              <div className="h-2 rounded-full bg-lago transition-[width] duration-700" style={{ width: `${consumo > 0 ? Math.min(100, (totalTeorico / consumo) * 100) : 0}%`, transitionTimingFunction: "var(--curva)" }} />
            </div>
          </div>
        </div>
      </Panel>

      <p className="flex gap-2 text-[13px] text-ink-3">
        <Info className="size-4 shrink-0 mt-px" aria-hidden />
        Si no cuadra exacto, ajustamos en proporción al recibo.
      </p>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-sheet/95 p-3 backdrop-blur sm:static sm:border-0 sm:bg-transparent sm:p-0 sm:backdrop-blur-none" style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}>
        <div className="mx-auto flex max-w-6xl gap-3 sm:justify-between">
          <Boton variante="secundario" icono={ArrowLeft} onClick={onAtras} aria-label="Volver al recibo"><span className="hidden sm:inline">Volver al recibo</span></Boton>
          <Boton onClick={onAnalizar} disabled={!hayActivos} icono={Sparkles} className="flex-1 sm:flex-none sm:min-w-72 min-h-12 text-base">Analizar mi recibo</Boton>
        </div>
      </div>
      {!hayActivos && aparatos.length > 0 && (
        <Aviso tono="warn" icono={TriangleAlert}>Activa al menos un aparato con potencia, horas y días para poder analizar.</Aviso>
      )}
    </div>
  );
}

function FilaAparato({ i, a, esAgua, u, unidadValor, servicio, onCambio, onEliminar }) {
  const [estimando, setEstimando] = useState(false);
  const [nota, setNota] = useState(null);
  const kwh = consumoTeorico(a);

  async function estimar() {
    if (!a.nombre?.trim()) {
      setNota({ error: true, texto: "Escribe el nombre del aparato primero." });
      return;
    }
    setEstimando(true);
    setNota(null);
    try {
      const r = await estimarWatts(a.nombre, servicio);
      if (!r.valor) throw new Error(r.nota || "No reconocimos ese aparato.");
      onCambio({ valor: Math.round(r.valor), nombre: r.nombre || a.nombre });
      setNota({ texto: `Entre ${fmtNum(r.minimo, 0)} y ${fmtNum(r.maximo, 0)} ${unidadValor}. ${r.nota}` });
    } catch (err) {
      setNota({ error: true, texto: err.message });
    } finally {
      setEstimando(false);
    }
  }

  const apagado = !a.activo;
  return (
    <li style={{ "--i": i }} className={`px-4 py-3.5 transition-colors duration-300 ${apagado ? "bg-paper/50" : ""}`}>
      <div className="grid grid-cols-[2.5rem_minmax(0,1fr)_2.75rem] gap-x-3 gap-y-3 md:grid-cols-[2.5rem_minmax(0,1fr)_10.5rem_9.5rem_9.5rem_5.5rem_2.75rem] md:items-center">
        <label className="grid size-10 cursor-pointer place-items-center">
          <input type="checkbox" checked={a.activo} onChange={(e) => onCambio({ activo: e.target.checked })}
            className="size-5 accent-[var(--color-lago)] cursor-pointer" aria-label={`Incluir ${a.nombre || "aparato"}`} />
        </label>

        <input
          id={`nombre-${a.id}`}
          value={a.nombre}
          onChange={(e) => onCambio({ nombre: e.target.value })}
          placeholder={esAgua ? "Ej. ducha, riego" : "Ej. calefactor, secadora"}
          aria-label="Nombre"
          className={`min-h-10 w-full min-w-0 rounded-md border border-transparent bg-transparent px-2 text-[16px] font-semibold outline-none hover:border-line focus:border-lago ${apagado ? "text-ink-3 line-through decoration-1" : "text-ink"}`}
        />

        <button type="button" onClick={onEliminar} aria-label={`Eliminar ${a.nombre || "aparato"}`}
          className="grid size-10 place-items-center rounded-md text-ink-3 hover:bg-bad-soft hover:text-bad md:order-last">
          <Trash2 className="size-[18px]" aria-hidden />
        </button>

        <div className="col-span-3 grid grid-cols-2 gap-3 sm:grid-cols-[1.2fr_1fr_1fr_auto] md:contents">
          <div className="col-span-2 sm:col-span-1 md:col-span-1">
            <span className="md:hidden block text-[13px] font-semibold text-ink-2 mb-1">{esAgua ? "Litros por hora" : "Potencia"}</span>
            <div className="flex items-center gap-1.5">
              <div className="flex flex-1 items-center rounded-md border border-line bg-sheet focus-within:border-lago">
                <input type="number" inputMode="numeric" min="0" value={a.valor ?? ""} placeholder="0"
                  onChange={(e) => onCambio({ valor: e.target.value === "" ? null : Number(e.target.value) })}
                  aria-label={esAgua ? "Litros por hora" : "Potencia en watts"}
                  className="tnum w-full min-w-0 bg-transparent px-2.5 min-h-10 text-[16px] font-semibold outline-none" />
                <span className="pr-2.5 text-sm text-ink-2">{unidadValor}</span>
              </div>
              <button type="button" onClick={estimar} disabled={estimando} title={esAgua ? "Estimar litros con IA" : "Estimar watts con IA"}
                aria-label={esAgua ? "Estimar litros con IA" : "Estimar watts con IA"}
                className="grid size-10 shrink-0 place-items-center rounded-md bg-lago-soft text-lago hover:bg-[#d3e1f8] disabled:opacity-60">
                <Gauge className={`size-[18px] ${estimando ? "spin" : ""}`} aria-hidden />
              </button>
            </div>
          </div>

          <Paso etiqueta="Horas al día" valor={a.horas} min={0} max={24} paso={(Number(a.horas) || 0) < 2 ? 0.25 : 0.5}
            onCambio={(v) => onCambio({ horas: v })} decimales={2} />
          <Paso etiqueta="Días al mes" valor={a.dias} min={0} max={31} paso={1} onCambio={(v) => onCambio({ dias: v })} decimales={0} />

          <p className="col-span-2 self-center text-right text-sm text-ink-2 tnum sm:col-span-1 md:col-span-1 md:text-[15px]">
            <span className="md:hidden">Al mes: </span>
            <span className={`font-semibold ${apagado ? "text-ink-3" : "text-ink"}`}>{fmtNum(kwh, 1)}</span> {u}
          </p>
        </div>
      </div>
      {nota && <p className={`mt-2 md:ml-[3.25rem] text-[13px] ${nota.error ? "text-bad" : "text-ink-2"}`}>{nota.texto}</p>}
    </li>
  );
}

function Paso({ etiqueta, valor, min, max, paso, onCambio, decimales }) {
  const v = Number(valor) || 0;
  const fijar = (x) => onCambio(Math.min(max, Math.max(min, Math.round(x * 100) / 100)));
  return (
    <div>
      <span className="md:hidden block text-[13px] font-semibold text-ink-2 mb-1">{etiqueta}</span>
      <div className="flex items-center rounded-md border border-line bg-sheet" role="group" aria-label={etiqueta}>
        <button type="button" onClick={() => fijar(v - paso)} disabled={v <= min} aria-label={`Menos ${etiqueta.toLowerCase()}`}
          className="grid size-10 shrink-0 place-items-center text-ink-2 hover:text-ink disabled:text-line">
          <Minus className="size-4" aria-hidden />
        </button>
        <input type="number" inputMode="decimal" min={min} max={max} step={paso} value={decimales ? v : Math.round(v)}
          onChange={(e) => fijar(Number(e.target.value))} aria-label={etiqueta}
          className="tnum w-full min-w-0 bg-transparent text-center text-[16px] font-semibold outline-none" />
        <button type="button" onClick={() => fijar(v + paso)} disabled={v >= max} aria-label={`Más ${etiqueta.toLowerCase()}`}
          className="grid size-10 shrink-0 place-items-center text-ink-2 hover:text-ink disabled:text-line">
          <Plus className="size-4" aria-hidden />
        </button>
      </div>
    </div>
  );
}
