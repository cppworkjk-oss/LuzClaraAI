import { useEffect, useState } from "react";
import { OctagonAlert, Droplet, ArrowLeft, RotateCcw, Info, PiggyBank, Table2, ChartColumn, BookmarkCheck } from "lucide-react";
import { Boton, Aviso, Panel, useContar } from "./ui.jsx";
import Medidor from "./Medidor.jsx";
import { GraficoDesglose, GraficoHistorial, ESTADOS } from "./Graficos.jsx";
import { fmtSoles, fmtNum, fmtPct, unidadTexto } from "../lib/format.js";
import { estadoPorVariacion } from "../lib/calc.js";

function useAngosto() {
  const q = "(max-width: 639px)";
  const [v, setV] = useState(() => typeof window !== "undefined" && window.matchMedia(q).matches);
  useEffect(() => {
    const m = window.matchMedia(q);
    const f = () => setV(m.matches);
    m.addEventListener("change", f);
    return () => m.removeEventListener("change", f);
  }, []);
  return v;
}

export default function PasoResultados({ r, diag, diagCargando, lugar, guardado, onAjustar, onNuevo }) {
  const angosto = useAngosto();
  const u = unidadTexto(r.unidad);
  const estado = ESTADOS[estadoPorVariacion(r.variacion)];
  const IconoEstado = estado.icono;
  const [verTabla, setVerTabla] = useState(false);
  const variacion = useContar(r.variacion ?? 0);
  const ahorroTotal = r.ahorros.reduce((s, a) => s + (a.soloConMedidor ? 0 : a.ahorroSoles), 0);
  const ahorroAnimado = useContar(ahorroTotal);

  return (
    <div className="space-y-6">
      <header>
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-ink-2 text-[15px]">
          <span>{[r.empresa, r.mes, lugar].filter(Boolean).join(", ")}</span>
          {guardado && <span className="inline-flex items-center gap-1 text-ok font-medium"><BookmarkCheck className="size-4" aria-hidden />Guardado en tus recibos</span>}
        </p>
        {diagCargando ? (
          <div className="mt-2 h-9 w-3/4 max-w-xl animate-pulse rounded-md bg-line-2" aria-label="Preparando el diagnóstico" />
        ) : (
          <h1 className="entrada mt-1 font-wide text-[1.75rem] leading-tight sm:text-4xl font-extrabold tracking-tight text-ink max-w-[28ch]">
            {diag?.titular || "Así se reparte lo que pagas"}
          </h1>
        )}
      </header>

      {/* Tres datos resumen en una sola tira, como la ventanilla del medidor. */}
      <Panel className="grid divide-y divide-line sm:grid-cols-3 sm:divide-x sm:divide-y-0 escalon" as="section" aria-label="Resumen">
        <Resumen etiqueta="Total a pagar">
          <span className="flex items-center gap-2">
            <span className="text-xl font-bold text-ink-2">S/</span>
            <Medidor valor={r.total} decimales={2} tamano="text-[2.1rem] lg:text-[2.5rem]" etiqueta={fmtSoles(r.total)} />
          </span>
          <span className="text-sm text-ink-2 tnum">
            {r.fijosSeparados ? `${fmtSoles(r.gastoConsumo)} por consumo y ${fmtSoles(r.fijos)} fijos` : "Incluye cargos fijos e impuestos sin separar"}
          </span>
        </Resumen>
        <Resumen etiqueta="Consumo del mes" i={1}>
          <span className="flex items-center gap-2">
            <Medidor valor={r.consumo} minEnteros={r.unidad === "m3" ? 3 : 4} tamano="text-[2.1rem] lg:text-[2.5rem]" etiqueta={`${fmtNum(r.consumo, 1)} ${u}`} />
            <span className="text-xl font-bold text-ink-2">{u}</span>
          </span>
          <span className="text-sm text-ink-2 tnum">{r.precio ? `${fmtSoles(r.precio)} por ${u}` : ""}</span>
        </Resumen>
        <Resumen etiqueta="Frente a tu promedio" i={2}>
          {Number.isFinite(r.variacion) ? (
            <>
              <span className="flex items-center gap-2.5">
                <span className="font-narrow tnum text-[2.6rem] lg:text-5xl font-bold leading-none" style={{ color: estado.color }}>{fmtPct(Math.round(variacion))}</span>
              </span>
              <span className="flex items-center gap-1.5 text-sm font-medium text-ink">
                <IconoEstado className="size-4" style={{ color: estado.color }} aria-hidden />
                {estado.nombre}, promedio de {fmtNum(r.promedio, 0)} {u}
              </span>
            </>
          ) : (
            <>
              <span className="font-narrow text-4xl font-bold text-ink-3 leading-none">Sin datos</span>
              <span className="text-sm text-ink-2">El recibo no trae historial de meses anteriores.</span>
            </>
          )}
        </Resumen>
      </Panel>

      {r.alerta && (
        <Aviso tono="bad" icono={OctagonAlert} titulo={`Consumiste ${fmtNum(r.variacion, 0)} % más que tu promedio`}>
          {diag?.alerta || "Puede ser un hábito nuevo o una fuga a tierra."} Prueba rápida: baja todas las llaves del tablero y mira si el disco o los números del medidor siguen avanzando. Si avanzan, llama a un electricista certificado.
        </Aviso>
      )}
      {r.asignado && (
        <Aviso tono="info" icono={Droplet} titulo="Tu monto de agua es fijo porque no tienes medidor">
          Pagas los {fmtNum(r.consumo, 0)} m³ asignados aunque uses menos. Ahorrar agua igual cuida tu tanque y tu bolsillo a futuro, y si en casa usan menos de lo asignado, conviene pedir a tu EPS la instalación de un medidor.
        </Aviso>
      )}

      <div className="grid gap-5 lg:grid-cols-12">
        <Panel className="lg:col-span-7 p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-wide text-lg font-bold">{r.servicio === "agua" ? "¿En qué se va tu agua?" : "¿En qué se va tu plata?"}</h2>
            </div>
            <button type="button" onClick={() => setVerTabla((v) => !v)} aria-pressed={verTabla}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 min-h-10 text-sm font-semibold text-ink-2 hover:bg-line-2 hover:text-ink">
              {verTabla ? <ChartColumn className="size-4" aria-hidden /> : <Table2 className="size-4" aria-hidden />}
              {verTabla ? "Ver gráfico" : "Ver tabla"}
            </button>
          </div>
          <div className="mt-4">
            {verTabla ? <TablaDesglose r={r} /> : angosto ? <BarrasCompactas r={r} /> : <GraficoDesglose r={r} angosto={angosto} />}
          </div>
          {r.fijosSeparados ? (
            <div className="mt-3 flex items-center gap-2 text-[13px] text-ink-2">
              <span className="inline-block h-3 w-5 rounded-sm textura-fijos border border-ink-3/40" aria-hidden />
              Cargos fijos e impuestos: no dependen de tus aparatos.
            </div>
          ) : (
            <p className="mt-3 flex gap-2 text-[13px] text-ink-2">
              <Info className="size-4 shrink-0 mt-0.5" aria-hidden />
              Sin el precio por {u} los cargos fijos e impuestos van repartidos dentro de cada aparato. Escríbelo en el paso 1 para separarlos.
            </p>
          )}
          {r.notaAjuste && <p className="mt-3 flex gap-2 text-sm text-ink-2"><Info className="size-4 shrink-0 mt-0.5" aria-hidden />{r.notaAjuste}</p>}
        </Panel>

        <Panel className="lg:col-span-5 p-5 sm:p-6 flex flex-col gap-5">
          <div>
            <h2 className="font-wide text-lg font-bold">Diagnóstico</h2>
            {diagCargando ? (
              <div className="mt-3 space-y-2" aria-label="Redactando el diagnóstico">
                {[95, 88, 92, 60].map((w, i) => <div key={i} className="h-4 animate-pulse rounded bg-line-2" style={{ width: `${w}%` }} />)}
              </div>
            ) : (
              <p className="mt-2 text-[15px] leading-relaxed text-ink">{diag?.diagnostico}</p>
            )}
            {diag?.origen === "local" && !diagCargando && (
              <p className="mt-2 text-[13px] text-ink-3">Diagnóstico armado sin IA porque el servicio no respondió. Las cifras son las mismas.</p>
            )}
          </div>

          <div>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-wide text-lg font-bold flex items-center gap-2"><PiggyBank className="size-5 text-ok" aria-hidden />Top 3 para ahorrar</h2>
              {ahorroTotal > 0 && <span className="text-sm text-ink-2 tnum">hasta <strong className="text-ok text-base">{fmtSoles(ahorroAnimado)}</strong> al mes</span>}
            </div>
            {r.ahorros.length === 0 ? (
              <p className="mt-2 text-sm text-ink-2">Añade aparatos con sus horas de uso para calcular acciones de ahorro.</p>
            ) : (
              <ol className="mt-3 space-y-3 escalon">
                {r.ahorros.map((a, i) => {
                  const texto = diag?.acciones?.[i];
                  return (
                    <li key={a.aparato + i} style={{ "--i": i + 2 }} className="grid grid-cols-[2rem_1fr] gap-3 rounded-xl bg-paper p-3.5">
                      <span className="grid size-8 place-items-center rounded-full bg-ink text-sm font-bold text-white tnum">{i + 1}</span>
                      <div className="min-w-0">
                        <p className="font-semibold text-ink leading-snug">{texto?.titulo || a.accion}</p>
                        {texto?.detalle && <p className="mt-1 text-sm leading-relaxed text-ink-2 entrada">{texto.detalle}</p>}
                        <p className="mt-2 text-sm tnum">
                          {a.soloConMedidor ? (
                            <span className="font-semibold text-ink">{fmtNum(a.ahorroConsumo * 1000, 0)} litros al mes</span>
                          ) : (
                            <span className="font-bold text-ok">{fmtSoles(a.ahorroSoles)} al mes</span>
                          )}
                          <span className="text-ink-2"> en {a.aparato.charAt(0).toLowerCase() + a.aparato.slice(1)}</span>
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </div>
        </Panel>
      </div>

      <Panel className="p-5 sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-wide text-lg font-bold">Tu consumo mes a mes</h2>
            <p className="text-sm text-ink-2 mt-1">La barra con borde es este mes.</p>
          </div>
          <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-[13px] text-ink-2">
            {Object.values(ESTADOS).map((e) => {
              const I = e.icono;
              return (
                <li key={e.nombre} className="flex items-center gap-1.5" title={e.detalle}>
                  <span className="size-3 rounded-sm" style={{ background: e.color }} aria-hidden />
                  <I className="size-3.5" style={{ color: e.color }} aria-hidden />
                  <span><span className="font-semibold text-ink">{e.nombre}</span>, {e.detalle}</span>
                </li>
              );
            })}
          </ul>
        </div>
        <div className="mt-4">
          {r.serie.length > 1 ? <GraficoHistorial r={r} /> : <p className="py-8 text-center text-ink-2">Este recibo no trae historial de consumo para comparar.</p>}
        </div>
      </Panel>

      {r.detalle.length > 0 && (
        <Panel className="p-5 sm:p-6">
          <h2 className="font-wide text-lg font-bold">Detalle del recibo</h2>
          <table className="mt-3 w-full text-[15px] tnum">
            <tbody className="divide-y divide-line-2">
              {r.detalle.map((c, i) => (
                <tr key={i}>
                  <td className="py-2 pr-3 text-ink">{c.concepto}</td>
                  <td className={`py-2 text-right font-semibold whitespace-nowrap ${c.monto < 0 ? "text-ok" : "text-ink"}`}>{fmtSoles(c.monto)}</td>
                </tr>
              ))}
              <tr className="border-t-2 border-ink">
                <td className="py-2.5 font-bold">Total a pagar</td>
                <td className="py-2.5 text-right font-bold whitespace-nowrap">{fmtSoles(r.total)}</td>
              </tr>
            </tbody>
          </table>
        </Panel>
      )}

      <div className="flex flex-col gap-3 sm:flex-row">
        <Boton variante="secundario" icono={ArrowLeft} onClick={onAjustar}>Ajustar mis aparatos</Boton>
        <Boton variante="fantasma" icono={RotateCcw} onClick={onNuevo}>Analizar otro recibo</Boton>
      </div>
    </div>
  );
}

function Resumen({ etiqueta, children, i = 0 }) {
  return (
    <div style={{ "--i": i }} className="flex flex-col gap-2.5 p-5 sm:p-6">
      <h2 className="text-[15px] font-semibold text-ink-2">{etiqueta}</h2>
      {children}
    </div>
  );
}

function TablaDesglose({ r }) {
  const u = unidadTexto(r.unidad);
  return (
    <table className="w-full text-[15px] tnum">
      <thead>
        <tr className="text-left text-[13px] text-ink-2">
          <th className="py-2 font-semibold">Concepto</th>
          <th className="py-2 text-right font-semibold">{u}</th>
          <th className="py-2 text-right font-semibold">Soles</th>
          <th className="py-2 text-right font-semibold">%</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-line-2">
        {r.filas.map((f) => (
          <tr key={f.id}>
            <td className="py-2 pr-2">{f.nombre}</td>
            <td className="py-2 text-right text-ink-2">{fmtNum(f.consumo, 1)}</td>
            <td className="py-2 text-right font-semibold whitespace-nowrap">{fmtSoles(f.soles)}</td>
            <td className="py-2 text-right text-ink-2">{fmtNum(f.pct, 1)}</td>
          </tr>
        ))}
        <tr>
          <td className="py-2 pr-2">Cargos fijos e impuestos</td>
          <td className="py-2 text-right text-ink-2">—</td>
          <td className="py-2 text-right font-semibold whitespace-nowrap">{fmtSoles(r.fijos)}</td>
          <td className="py-2 text-right text-ink-2">{fmtNum(r.total > 0 ? (r.fijos / r.total) * 100 : 0, 1)}</td>
        </tr>
      </tbody>
    </table>
  );
}

/** En pantallas angostas: nombre y monto arriba, barra debajo. Se lee mejor que un eje con nombres cortados. */
function BarrasCompactas({ r }) {
  const filas = [
    ...r.filas.map((f) => ({ nombre: f.nombre, soles: f.soles, pct: f.pct, fijo: false })),
    ...(r.fijos > 0 ? [{ nombre: "Cargos fijos e impuestos", soles: r.fijos, pct: r.total > 0 ? (r.fijos / r.total) * 100 : 0, fijo: true }] : []),
  ];
  const max = Math.max(...filas.map((f) => f.soles), 0.01);
  return (
    <ul className="space-y-3">
      {filas.map((f, i) => (
        <li key={f.nombre}>
          <div className="flex items-baseline justify-between gap-3 text-[15px]">
            <span className="min-w-0 truncate text-ink">{f.nombre}</span>
            <span className="shrink-0 tnum"><strong className="text-ink">{fmtSoles(f.soles)}</strong> <span className="text-ink-2">{fmtNum(f.pct, 0)} %</span></span>
          </div>
          <div className="mt-1.5 h-3 rounded-r bg-line-2">
            <div className={`barra-crece h-3 rounded-r ${f.fijo ? "textura-fijos" : "bg-lago"}`} style={{ "--i": i, width: `${Math.max(1.5, (f.soles / max) * 100)}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
