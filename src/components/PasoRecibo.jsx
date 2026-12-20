import { useEffect, useRef, useState } from "react";
import { Camera, ShieldCheck, Zap, Droplet, PencilLine, ImageOff, RotateCcw, CircleCheck, TriangleAlert, X, ArrowRight } from "lucide-react";
import { Boton, Aviso, Panel } from "./ui.jsx";
import Medidor from "./Medidor.jsx";
import { EJEMPLOS } from "../lib/samples.js";
import { leerRecibo } from "../lib/api.js";
import { prepararImagen } from "../lib/image.js";
import { unidadTexto, fmtSoles, fmtNum } from "../lib/format.js";

const RECIBO_VACIO = (servicio) => ({
  legible: true, motivo: "", servicio, empresa: "", mes_facturado: "", mes_numero: null,
  conexion: servicio === "agua" ? "no_aplica" : "desconocido", tarifa: null,
  modalidad_agua: servicio === "agua" ? "medido" : "no_aplica", consumo: null,
  unidad: servicio === "agua" ? "m3" : "kWh", precio_unitario: null, detalle_cargos: [],
  tiene_fose: false, monto_total: null, historial: [], confianza: "media", notas: "",
});

export default function PasoRecibo({ nombre, guardados = [], onAbrirGuardado, onQuitarGuardado, recibo, setRecibo, origen, setOrigen, preview, setPreview, onEjemplo, onContinuar }) {
  const inputRef = useRef(null);
  const [leyendo, setLeyendo] = useState(false);
  const [error, setError] = useState(null);
  const [ilegible, setIlegible] = useState(null);
  const [arrastrando, setArrastrando] = useState(false);
  const [segundos, setSegundos] = useState(0);
  useEffect(() => {
    if (!leyendo) return;
    setSegundos(0);
    const t = setInterval(() => setSegundos((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [leyendo]);

  async function alElegirArchivo(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError(null);
    setIlegible(null);
    setRecibo(null);
    setLeyendo(true);
    try {
      const img = await prepararImagen(file);
      setPreview(img.preview);
      setOrigen("foto");
      const { recibo: leido } = await leerRecibo(img.base64, img.mediaType);
      if (!leido.legible) {
        setIlegible(leido.motivo || "La foto no se ve con claridad.");
      } else {
        setRecibo(leido);
        mostrarDatos();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLeyendo(false);
    }
  }

  function aMano(servicio = "luz") {
    setError(null);
    setIlegible(null);
    setOrigen("manual");
    setRecibo(RECIBO_VACIO(servicio));
    mostrarDatos();
  }

  // Lleva la vista a los datos leídos para que se vean sin buscarlos.
  function mostrarDatos() {
    setTimeout(() => document.getElementById("lo-que-leimos")?.scrollIntoView({ behavior: "smooth", block: "start" }), 80);
  }

  const listo = recibo && Number(recibo.consumo) > 0 && Number(recibo.monto_total) > 0;
  const conFoto = preview && origen === "foto";

  return (
    <div className="space-y-7">
      <header className="flex flex-wrap items-end justify-between gap-5 pt-1 escalon">
        <div style={{ "--i": 0 }}>
          <h1 className="font-wide text-[2rem] leading-[1.06] sm:text-5xl font-extrabold tracking-tight text-ink">
            {nombre ? `Hola, ${nombre}.` : "Empieza por tu recibo."}
          </h1>
          <p className="mt-2 text-[17px] text-ink-2">Sube una foto y en un minuto ves en qué se va tu plata.</p>
        </div>
        <div style={{ "--i": 1 }} className="inline-flex items-center gap-3">
          <Medidor
            valor={Number(recibo?.consumo) || 0}
            minEnteros={5}
            tamano="text-[2.2rem] sm:text-5xl"
            etiqueta={recibo?.consumo ? `Consumo leído: ${recibo.consumo} ${unidadTexto(recibo.unidad)}` : "Medidor en cero"}
          />
          <span className="text-ink-2 font-semibold text-lg">{unidadTexto(recibo?.unidad)}</span>
        </div>
      </header>

      <section className="entrada" style={{ animationDelay: "160ms" }} aria-label="Subir recibo">
        <input ref={inputRef} type="file" accept="image/*,.heic,.heif" className="sr-only" id="foto-recibo" onChange={alElegirArchivo} disabled={leyendo} />
        <label
          htmlFor="foto-recibo"
          className={`zona-carga group flex cursor-pointer flex-col items-center justify-center gap-4 rounded-2xl border-2 border-dashed bg-sheet px-5 text-center transition-[border-color,background-color,transform] duration-300 ${conFoto ? "py-6" : "py-10 sm:py-14"} ${arrastrando ? "border-lago bg-lago-soft/60 scale-[1.01]" : "border-lago/35 hover:border-lago hover:bg-lago-soft/30"} ${leyendo ? "pointer-events-none" : ""}`}
          onDragOver={(e) => { e.preventDefault(); setArrastrando(true); }}
          onDragLeave={() => setArrastrando(false)}
          onDrop={(e) => {
            e.preventDefault();
            setArrastrando(false);
            const f = e.dataTransfer.files?.[0];
            if (f) alElegirArchivo({ target: { files: [f], value: "" } });
          }}
        >
          {conFoto ? (
            <span className={`block rounded-lg ${leyendo ? "escaner" : ""}`}>
              <img src={preview} alt="Vista previa del recibo" className="max-h-60 rounded-lg border border-line object-contain" />
            </span>
          ) : (
            <span className={`grid size-20 sm:size-24 place-items-center rounded-full bg-lago text-white transition-transform duration-300 group-hover:scale-105 ${recibo || leyendo ? "" : "latido"}`}>
              <Camera className="size-9 sm:size-10" aria-hidden />
            </span>
          )}
          <span className="font-wide text-xl sm:text-2xl font-bold text-ink" aria-live="polite">
            {leyendo ? "Leyendo tu recibo…" : conFoto ? "Cambiar foto" : "Sube la foto de tu recibo"}
          </span>
          {!conFoto && !leyendo && <span className="text-[15px] text-ink-2">Luz o agua. De frente y completo.</span>}
          {leyendo && (
            <span className="text-[15px] text-ink-2 tnum">
              {segundos < 25 ? `${segundos} s` : `${segundos} s. Los recibos con mucho detalle pueden tardar hasta un minuto.`}
            </span>
          )}
        </label>

        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-center gap-2 text-[13px] text-ink-2">
            <ShieldCheck className="size-4 shrink-0 text-ok" aria-hidden />
            Ignoramos tu nombre, DNI y dirección. No guardamos la foto.
          </p>
          <button type="button" onClick={() => aMano("luz")} className="presionable inline-flex items-center gap-2 self-start rounded-md px-1 min-h-10 text-[15px] font-semibold text-lago hover:underline underline-offset-4">
            <PencilLine className="size-4" aria-hidden /> Escribir los datos a mano
          </button>
        </div>
      </section>

      <section className="entrada" style={{ animationDelay: "260ms" }} aria-labelledby="t-ejemplos">
        <h2 id="t-ejemplos" className="text-[15px] font-semibold text-ink-2">¿No tienes tu recibo a la mano? Prueba uno:</h2>
        <ul className="mt-3 flex flex-wrap gap-2.5">
          {EJEMPLOS.map((ej) => {
            const activo = origen === "ejemplo" && recibo?.__ejemplo === ej.id;
            const agua = ej.recibo.servicio === "agua";
            const Icono = agua ? Droplet : Zap;
            return (
              <li key={ej.id}>
                <button
                  type="button"
                  onClick={() => { setError(null); setIlegible(null); onEjemplo(ej); mostrarDatos(); }}
                  aria-pressed={activo}
                  title={ej.resumen}
                  className={`presionable inline-flex items-center gap-2.5 rounded-full border py-1.5 pl-1.5 pr-4 text-[15px] font-semibold ${activo ? "border-lago bg-lago-soft text-ink" : "border-line bg-sheet text-ink hover:border-ink-3"}`}
                >
                  <span className={`grid size-8 place-items-center rounded-full ${agua ? "bg-[#dff1f6] text-[#0f6f8a]" : "bg-[#fdf3d4] text-[#8a6200]"}`}>
                    <Icono className="size-4" aria-hidden />
                  </span>
                  {ej.titulo}
                  {activo && <CircleCheck className="size-4 text-lago" aria-label="Elegido" />}
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      {guardados.length > 0 && (
        <section className="entrada" style={{ animationDelay: "340ms" }} aria-labelledby="t-guardados">
          <h2 id="t-guardados" className="font-wide text-lg font-bold text-ink">Tus recibos</h2>
          <ul className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3 escalon">
            {guardados.map((g, i) => {
              const Icono = g.servicio === "agua" ? Droplet : Zap;
              return (
                <li key={g.id} style={{ "--i": i }} className="relative">
                  <button type="button" onClick={() => onAbrirGuardado(g)}
                    className="presionable flex w-full items-center gap-3 rounded-xl border border-line bg-sheet p-3.5 pr-12 text-left hover:border-ink-3">
                    <Icono className="size-5 shrink-0 text-ink-2" aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold text-ink">{g.mes || "Sin mes"}</span>
                      <span className="block truncate text-sm text-ink-2">{g.empresa || (g.servicio === "agua" ? "Agua" : "Luz")}</span>
                    </span>
                    <span className="shrink-0 text-right tnum">
                      <span className="block font-bold text-ink">{fmtSoles(g.total)}</span>
                      <span className="block text-[13px] text-ink-2">{fmtNum(g.consumo, 0)} {unidadTexto(g.unidad)}</span>
                    </span>
                  </button>
                  <button type="button" onClick={() => onQuitarGuardado(g.id)} aria-label={`Quitar ${g.mes} de tus recibos`}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 grid size-8 place-items-center rounded-md text-ink-3 hover:bg-bad-soft hover:text-bad">
                    <X className="size-4" aria-hidden />
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {error && (
        <div className="entrada">
          <Aviso tono="bad" icono={TriangleAlert} titulo="No pudimos leer el recibo" accion={
            <div className="flex flex-wrap gap-2">
              <Boton variante="secundario" icono={RotateCcw} onClick={() => inputRef.current?.click()}>Otra foto</Boton>
              <Boton variante="fantasma" icono={PencilLine} onClick={() => aMano("luz")}>Escribir a mano</Boton>
            </div>
          }>{error}</Aviso>
        </div>
      )}

      {ilegible && (
        <div className="entrada">
          <Aviso tono="warn" icono={ImageOff} titulo="No se lee bien" accion={
            <div className="flex flex-wrap gap-2">
              <Boton variante="secundario" icono={Camera} onClick={() => inputRef.current?.click()}>Tomar otra foto</Boton>
              <Boton variante="fantasma" icono={PencilLine} onClick={() => aMano("luz")}>Escribir a mano</Boton>
            </div>
          }>
            {ilegible}
          </Aviso>
        </div>
      )}

      {recibo && <div className="entrada"><LoQueLeimos recibo={recibo} setRecibo={setRecibo} origen={origen} /></div>}

      {recibo && (
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between entrada" style={{ animationDelay: "120ms" }}>
          <p className="text-sm text-ink-2">{listo ? "Si algún número salió mal, corrígelo." : "Completa el consumo y el monto total."}</p>
          <Boton onClick={onContinuar} disabled={!listo} icono={ArrowRight} className="sm:min-w-64 min-h-12 text-base">Seguir con mis aparatos</Boton>
        </div>
      )}
    </div>
  );
}

function LoQueLeimos({ recibo, setRecibo, origen }) {
  const set = (campo) => (e) => {
    const v = e.target.value;
    setRecibo({ ...recibo, [campo]: v === "" ? null : Number(v) });
  };
  const u = unidadTexto(recibo.unidad);
  const esAgua = recibo.servicio === "agua";
  const chips = [
    recibo.empresa,
    recibo.mes_facturado,
    !esAgua && recibo.tarifa && `Tarifa ${recibo.tarifa}`,
    !esAgua && recibo.conexion === "trifasico" && "Trifásico",
    !esAgua && recibo.conexion === "monofasico" && "Monofásico",
    recibo.tiene_fose && "Con descuento FOSE",
    esAgua && recibo.modalidad_agua === "asignado" && "Consumo asignado, sin medidor",
    esAgua && recibo.modalidad_agua === "medido" && "Con medidor",
    recibo.historial?.length > 0 && `Historial de ${recibo.historial.length} meses`,
  ].filter(Boolean);

  const cambiarServicio = (servicio) =>
    setRecibo({
      ...recibo,
      servicio,
      unidad: servicio === "agua" ? "m3" : "kWh",
      conexion: servicio === "agua" ? "no_aplica" : "desconocido",
      modalidad_agua: servicio === "agua" ? "medido" : "no_aplica",
    });

  return (
    <Panel className="p-5 sm:p-6 scroll-mt-20" id="lo-que-leimos">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-wide text-lg font-bold">{origen === "manual" ? "Los datos de tu recibo" : "Esto leímos"}</h2>
          {chips.length > 0 && (
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {chips.map((c) => (
                <li key={c} className="rounded-md bg-paper px-2 py-1 text-[13px] font-medium text-ink-2">{c}</li>
              ))}
            </ul>
          )}
        </div>
        {origen === "manual" && (
          <div className="inline-flex rounded-lg border border-line p-1" role="group" aria-label="Tipo de servicio">
            {["luz", "agua"].map((s) => (
              <button key={s} type="button" onClick={() => cambiarServicio(s)} aria-pressed={recibo.servicio === s}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 min-h-9 text-sm font-semibold ${recibo.servicio === s ? "bg-ink text-white" : "text-ink-2"}`}>
                {s === "luz" ? <Zap className="size-4" aria-hidden /> : <Droplet className="size-4" aria-hidden />}
                {s === "luz" ? "Luz" : "Agua"}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-3">
        <CampoNumero id="c-consumo" etiqueta="Consumo del mes" sufijo={u} valor={recibo.consumo} onChange={set("consumo")} paso="0.1" />
        <CampoNumero id="c-total" etiqueta="Monto total" prefijo="S/" valor={recibo.monto_total} onChange={set("monto_total")} paso="0.01" />
        <CampoNumero id="c-precio" etiqueta={`Precio por ${u}`} prefijo="S/" valor={recibo.precio_unitario} onChange={set("precio_unitario")} paso="0.0001"
          ayuda="Opcional." />
      </div>

      {recibo.confianza === "baja" && (
        <p className="mt-4 flex gap-2 text-sm text-warn"><TriangleAlert className="size-4 shrink-0 mt-0.5" aria-hidden />Algunos números se leyeron con poca seguridad. Compáralos con tu recibo.</p>
      )}
    </Panel>
  );
}

function CampoNumero({ id, etiqueta, prefijo, sufijo, valor, onChange, paso, ayuda }) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-semibold text-ink mb-1.5">{etiqueta}</label>
      <div className="flex items-center rounded-lg border border-line bg-sheet focus-within:border-lago focus-within:ring-2 focus-within:ring-lago/20">
        {prefijo && <span className="pl-3 text-ink-2 font-semibold">{prefijo}</span>}
        <input
          id={id}
          type="number"
          inputMode="decimal"
          step={paso}
          min="0"
          value={valor ?? ""}
          onChange={onChange}
          placeholder="0"
          className="tnum w-full min-w-0 bg-transparent px-3 py-2.5 text-xl font-semibold text-ink outline-none"
        />
        {sufijo && <span className="pr-3 text-ink-2 font-semibold">{sufijo}</span>}
      </div>
      {ayuda && <p className="mt-1.5 text-[13px] text-ink-3">{ayuda}</p>}
    </div>
  );
}
