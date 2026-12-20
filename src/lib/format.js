const soles = new Intl.NumberFormat("es-PE", { style: "currency", currency: "PEN", minimumFractionDigits: 2, maximumFractionDigits: 2 });
const num = (d) => new Intl.NumberFormat("es-PE", { minimumFractionDigits: 0, maximumFractionDigits: d });

export const fmtSoles = (v) => (Number.isFinite(v) ? soles.format(v).replace(/\u00a0/g, " ") : "—");
export const fmtNum = (v, d = 1) => (Number.isFinite(v) ? num(d).format(v) : "—");
export const fmtPct = (v) => (Number.isFinite(v) ? `${v > 0 ? "+" : ""}${num(0).format(v)} %` : "—");
export const unidadTexto = (u) => (u === "m3" ? "m³" : "kWh");
export const round2 = (v) => Math.round(v * 100) / 100;
