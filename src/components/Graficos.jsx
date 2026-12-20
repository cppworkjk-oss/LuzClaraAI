import { BarChart, Bar, XAxis, YAxis, Tooltip, Cell, ResponsiveContainer, ReferenceLine, LabelList, CartesianGrid } from "recharts";
import { CircleCheck, TriangleAlert, OctagonAlert } from "lucide-react";
import { fmtSoles, fmtNum, unidadTexto } from "../lib/format.js";

const C = {
  barra: "#1f57c3",
  fijos: "#8a93a5",
  texto: "#18233a",
  texto2: "#546076",
  grid: "#e6eaef",
  normal: "#1d7f4a",
  atencion: "#d99a00",
  pico: "#c4382a",
};

export const ESTADOS = {
  normal: { color: C.normal, nombre: "Normal", icono: CircleCheck, detalle: "hasta 10 % sobre tu promedio" },
  atencion: { color: C.atencion, nombre: "Atención", icono: TriangleAlert, detalle: "de 10 % a 20 % sobre tu promedio" },
  pico: { color: C.pico, nombre: "Pico anómalo", icono: OctagonAlert, detalle: "más de 20 %: posible fuga o hábito nuevo" },
};

const reducir = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
const corto = (s, max) => (s.length > max ? `${s.slice(0, max - 1)}…` : s);

function CajaTooltip({ children }) {
  return <div className="rounded-lg border border-line bg-sheet px-3 py-2 text-sm shadow-[0_6px_24px_rgb(24_35_58/0.12)] tnum">{children}</div>;
}

/** Desglose en soles por aparato + barra diferenciada de cargos fijos e impuestos. */
export function GraficoDesglose({ r, angosto }) {
  const datos = [
    ...r.filas.map((f) => ({ nombre: f.nombre, soles: f.soles, pct: f.pct, consumo: f.consumo, fijo: false })),
    ...(r.fijos > 0 ? [{ nombre: "Cargos fijos e impuestos", soles: r.fijos, pct: r.total > 0 ? (r.fijos / r.total) * 100 : 0, fijo: true }] : []),
  ];
  const alto = datos.length * 44 + 16;
  const anchoNombres = angosto ? 112 : 190;

  return (
    <div style={{ height: alto }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={datos} layout="vertical" margin={{ top: 4, right: angosto ? 92 : 118, bottom: 4, left: 0 }} barCategoryGap={10}>
          <defs>
            <pattern id="rayas-fijos" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="6" height="6" fill="#c9cfd9" />
              <rect width="2.2" height="6" fill={C.fijos} />
            </pattern>
          </defs>
          <XAxis type="number" hide domain={[0, "dataMax"]} />
          <YAxis
            type="category"
            dataKey="nombre"
            width={anchoNombres}
            tickLine={false}
            axisLine={false}
            interval={0}
            tick={{ fill: C.texto, fontSize: angosto ? 13 : 14, fontWeight: 500 }}
            tickFormatter={(v) => corto(v, angosto ? 15 : 26)}
          />
          <Tooltip
            cursor={{ fill: "rgb(31 87 195 / 0.06)" }}
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const d = payload[0].payload;
              return (
                <CajaTooltip>
                  <p className="font-semibold text-ink">{d.nombre}</p>
                  <p className="text-ink-2">{fmtSoles(d.soles)} ({fmtNum(d.pct, 1)} % del total)</p>
                  {d.fijo ? <p className="text-ink-2">No dependen de tus aparatos</p> : <p className="text-ink-2">{fmtNum(d.consumo, 1)} {unidadTexto(r.unidad)} al mes</p>}
                </CajaTooltip>
              );
            }}
          />
          <Bar dataKey="soles" radius={[0, 4, 4, 0]} isAnimationActive={!reducir()} animationDuration={900} animationEasing="ease-out" maxBarSize={26}>
            {datos.map((d) => <Cell key={d.nombre} fill={d.fijo ? "url(#rayas-fijos)" : C.barra} />)}
            <LabelList
              dataKey="soles"
              position="right"
              content={({ x, y, width, height, index }) => {
                const d = datos[index];
                return (
                  <text x={x + width + 8} y={y + height / 2} dominantBaseline="central" fontSize={angosto ? 13 : 14} fill={C.texto} style={{ fontFeatureSettings: '"tnum" 1' }}>
                    <tspan fontWeight={700}>{fmtSoles(d.soles)}</tspan>
                    <tspan fill={C.texto2}>{`  ${fmtNum(d.pct, 0)} %`}</tspan>
                  </text>
                );
              }}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Evolución mensual reconstruida del recibo, con semáforo. */
export function GraficoHistorial({ r }) {
  const u = unidadTexto(r.unidad);
  return (
    <div className="h-64 sm:h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={r.serie} margin={{ top: 24, right: 8, bottom: 0, left: -8 }} barCategoryGap="22%">
          <CartesianGrid vertical={false} stroke={C.grid} />
          <XAxis dataKey="mes" tickLine={false} axisLine={{ stroke: C.grid }} tick={{ fill: C.texto2, fontSize: 13 }} interval={0} />
          <YAxis tickLine={false} axisLine={false} tick={{ fill: C.texto2, fontSize: 12 }} width={44} />
          <Tooltip
            cursor={{ fill: "rgb(24 35 58 / 0.05)" }}
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const d = payload[0].payload;
              const e = ESTADOS[d.estado];
              const Icono = e.icono;
              const dif = r.promedio ? ((d.consumo - r.promedio) / r.promedio) * 100 : null;
              return (
                <CajaTooltip>
                  <p className="font-semibold text-ink">{d.actual ? `${d.mes} (este recibo)` : d.mes}</p>
                  <p className="text-ink-2">{fmtNum(d.consumo, 1)} {u}</p>
                  {Number.isFinite(dif) && <p className="text-ink-2">{dif > 0 ? "+" : ""}{fmtNum(dif, 0)} % vs. promedio</p>}
                  <p className="mt-1 flex items-center gap-1.5 font-medium text-ink"><Icono className="size-4" style={{ color: e.color }} aria-hidden />{e.nombre}</p>
                </CajaTooltip>
              );
            }}
          />
          {r.promedio && (
            <ReferenceLine y={r.promedio} stroke={C.texto} strokeDasharray="4 4" strokeWidth={1.5}
              label={{ value: `Promedio ${fmtNum(r.promedio, 0)} ${u}`, position: "insideTopLeft", fill: C.texto, fontSize: 12, fontWeight: 600, dy: -18 }} />
          )}
          <Bar dataKey="consumo" radius={[4, 4, 0, 0]} isAnimationActive={!reducir()} animationDuration={900} animationEasing="ease-out" maxBarSize={40}>
            {r.serie.map((d, i) => (
              <Cell key={i} fill={ESTADOS[d.estado].color} fillOpacity={d.actual ? 1 : 0.55} stroke={d.actual ? C.texto : "none"} strokeWidth={d.actual ? 1.5 : 0} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
