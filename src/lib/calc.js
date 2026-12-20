// Todos los cálculos de dinero y consumo se hacen aquí, en código.
// La IA nunca inventa cifras: solo lee el recibo y redacta el diagnóstico.
import { round2, fmtSoles, fmtNum, unidadTexto } from "./format.js";

const n = (v) => (Number.isFinite(Number(v)) && v !== null && v !== "" ? Number(v) : null);

export const UMBRAL_ALERTA = 20; // % sobre el promedio histórico
export const UMBRAL_ATENCION = 10;

/** Consumo teórico mensual: (Potencia_W × Horas_día × Días_mes) / 1000. */
export const consumoTeorico = (a) => (Math.max(0, n(a.valor) || 0) * Math.max(0, n(a.horas) || 0) * Math.max(0, n(a.dias) || 0)) / 1000;

/** Redondea a 2 decimales manteniendo que la suma sea exacta (método del mayor residuo). */
function repartirCentimos(valores, total) {
  const cents = Math.round(total * 100);
  const base = valores.map((v) => Math.floor(v * 100));
  let resto = cents - base.reduce((s, v) => s + v, 0);
  const orden = valores.map((v, i) => [v * 100 - Math.floor(v * 100), i]).sort((a, b) => b[0] - a[0]);
  for (let k = 0; resto > 0 && orden.length; k = (k + 1) % orden.length, resto--) base[orden[k][1]] += 1;
  return base.map((c) => c / 100);
}

export function estadoPorVariacion(pct) {
  if (!Number.isFinite(pct)) return "normal";
  if (pct > UMBRAL_ALERTA) return "pico";
  if (pct > UMBRAL_ATENCION) return "atencion";
  return "normal";
}

export function analizar(recibo, aparatos) {
  const unidad = recibo.unidad === "m3" ? "m3" : "kWh";
  const esAgua = recibo.servicio === "agua";
  const asignado = esAgua && recibo.modalidad_agua === "asignado";
  const consumo = Math.max(0, n(recibo.consumo) || 0);
  const total = Math.max(0, n(recibo.monto_total) || 0);

  // 1. Separar gasto por consumo de cargos fijos e impuestos.
  let precio = n(recibo.precio_unitario);
  const lineasConsumo = (recibo.detalle_cargos || []).filter((c) => c.tipo === "consumo").reduce((s, c) => s + (n(c.monto) || 0), 0);
  let gastoConsumo;
  // Sin precio unitario ni detalle no se pueden separar los cargos fijos del consumo.
  const fijosSeparados = (precio && precio > 0) || lineasConsumo > 0;
  if (precio && precio > 0) gastoConsumo = consumo * precio;
  else if (lineasConsumo > 0) gastoConsumo = lineasConsumo;
  else gastoConsumo = total;
  gastoConsumo = round2(Math.min(gastoConsumo, total));
  const fijos = round2(total - gastoConsumo);
  const costoUnitario = consumo > 0 ? gastoConsumo / consumo : 0;
  if (!precio && consumo > 0) precio = costoUnitario;

  // 2. Consumo teórico por aparato y ajuste proporcional a lo facturado.
  const activos = aparatos
    .filter((a) => a.activo && consumoTeorico(a) > 0)
    .map((a) => ({ ...a, teorico: consumoTeorico(a) }));
  const sumaTeorica = activos.reduce((s, a) => s + a.teorico, 0);
  const factor = sumaTeorica > 0 && consumo > 0 ? consumo / sumaTeorica : 0;

  let filas = activos.map((a) => ({
    id: a.id,
    nombre: a.nombre?.trim() || "Aparato sin nombre",
    valor: n(a.valor),
    horas: n(a.horas),
    dias: n(a.dias),
    teorico: a.teorico,
    consumo: a.teorico * factor,
  }));

  if (filas.length === 0 && gastoConsumo > 0) {
    filas = [{ id: "sin-asignar", nombre: "Consumo sin asignar", teorico: 0, consumo, valor: null, horas: null, dias: null }];
  }
  const solesExactos = filas.map((f) => (filas.length === 1 && f.id === "sin-asignar" ? gastoConsumo : f.consumo * costoUnitario));
  const solesRedondeados = repartirCentimos(solesExactos, gastoConsumo);
  filas = filas
    .map((f, i) => ({ ...f, soles: solesRedondeados[i], pct: total > 0 ? (solesRedondeados[i] / total) * 100 : 0 }))
    .sort((a, b) => b.soles - a.soles);

  let notaAjuste = "";
  if (factor > 1.6) {
    notaAjuste = `Tu lista explica solo el ${fmtNum(100 / factor, 0)} % de lo facturado. Puede faltar un aparato, las horas están bajas o hay una fuga.`;
  } else if (factor > 0 && factor < 0.6) {
    notaAjuste = `Las horas que pusiste suman ${fmtNum(sumaTeorica, 0)} ${unidadTexto(unidad)}, más de lo facturado. Ajustamos todo en proporción.`;
  }

  // 3. Historial, variación y semáforo.
  const historial = (recibo.historial || [])
    .map((h) => ({ mes: String(h.mes || "").slice(0, 10), consumo: n(h.consumo) }))
    .filter((h) => h.consumo !== null && h.consumo >= 0);
  const validos = historial.filter((h) => h.consumo > 0);
  const promedio = validos.length ? validos.reduce((s, h) => s + h.consumo, 0) / validos.length : null;
  const variacion = promedio && consumo > 0 ? ((consumo - promedio) / promedio) * 100 : null;
  const etiquetaActual = (recibo.mes_facturado || "Actual").split(" ")[0].slice(0, 3) || "Actual";
  const serie = [
    ...historial.map((h) => ({ ...h, actual: false })),
    { mes: etiquetaActual, consumo, actual: true },
  ].map((h) => ({
    ...h,
    estado: promedio ? estadoPorVariacion(((h.consumo - promedio) / promedio) * 100) : "normal",
  }));

  // 4. Top 3 de ahorro, calculado aquí.
  // Se evalúa una acción por aparato y se quedan las tres que más ahorran.
  const ahorros = filas
    .filter((fila) => fila.id !== "sin-asignar")
    .map((fila) => accionDeAhorro(fila, { factor, costoUnitario, esAgua, asignado, unidad }))
    .filter((accion) => accion && accion.ahorroConsumo > 0.05)
    .sort((a, b) => b.ahorroConsumo - a.ahorroConsumo)
    .slice(0, 3);

  return {
    servicio: esAgua ? "agua" : "luz",
    unidad,
    asignado,
    empresa: recibo.empresa || "",
    mes: recibo.mes_facturado || "",
    mesNumero: n(recibo.mes_numero),
    conexion: recibo.conexion,
    tarifa: recibo.tarifa,
    tieneFose: !!recibo.tiene_fose,
    consumo,
    total,
    precio,
    gastoConsumo,
    fijos,
    fijosSeparados,
    costoUnitario,
    factor,
    sumaTeorica,
    notaAjuste,
    filas,
    promedio,
    variacion,
    alerta: Number.isFinite(variacion) && variacion > UMBRAL_ALERTA,
    serie,
    ahorros,
    detalle: recibo.detalle_cargos || [],
  };
}

const minutos = (h) => Math.round(h * 60);

function accionDeAhorro(f, { factor, costoUnitario, esAgua, asignado, unidad }) {
  const nombre = f.nombre;
  const t = nombre.toLowerCase();
  // Minúscula solo la primera letra, para no estropear siglas como LED o TV.
  const min = nombre.charAt(0).toLowerCase() + nombre.slice(1);
  const h = f.horas || 0;
  const d = f.dias || 0;
  let pct = 0; // fracción del consumo del aparato que se ahorra
  let base = "";
  const u = unidadTexto(unidad);

  const reducirHoras = (menos, texto) => {
    const nuevo = Math.max(0, h - menos);
    pct = h > 0 ? (h - nuevo) / h : 0;
    base = texto;
  };

  if (esAgua) {
    if (/ducha|baño|bañ/.test(t)) {
      const menos = Math.min(h * 0.3, 0.25);
      reducirHoras(menos, `Reducir ${minutos(menos)} min al día de ${min}`);
    } else if (/inodoro|wáter|water|baño/.test(t)) {
      pct = 0.3;
      base = `Poner una botella llena dentro del tanque del ${min} y revisar fugas`;
    } else if (/riego|jard|planta/.test(t)) {
      pct = 0.35;
      base = `Regar temprano o de noche y solo cuando la tierra esté seca`;
    } else if (/lavadora|ropa/.test(t)) {
      pct = 0.25;
      base = `Lavar solo con carga completa en ${min}`;
    } else {
      pct = 0.2;
      base = `Reducir 20 % el uso de agua en ${min}`;
    }
  } else if (/refri|congel|frigo|conservadora|vitrina|frigobar/.test(t)) {
    pct = 0.1;
    base = `Revisar el empaque de la ${min} y separarla 10 cm de la pared`;
  } else if (/navide|árbol|arbol|decorat/.test(t)) {
    if (h > 3) reducirHoras(h - 3, `Prender las ${min} solo 3 horas por noche`);
    else reducirHoras(1, `Prender las ${min} 1 hora menos por noche`);
  } else if (/foco|fluoresc|lámpara|lampara|ilumina|luces|luz/.test(t) && !/led/.test(t)) {
    pct = 0.75;
    base = `Cambiar ${min} por focos LED`;
  } else if (/ducha/.test(t)) {
    const menos = Math.min(h * 0.3, 0.25);
    reducirHoras(menos, `Reducir ${minutos(menos)} min al día el uso de la ${min}`);
  } else if (/terma|therma|calentador|tanque/.test(t)) {
    pct = 0.35;
    base = `Apagar la ${min} después de bañarse o ponerle temporizador`;
  } else if (/calefac|estufa|radiador|caloventor/.test(t)) {
    reducirHoras(Math.min(1, h * 0.4), `Usar el ${min} ${minutos(Math.min(1, h * 0.4))} min menos al día y cerrar rendijas`);
  } else if (/soldad|compres|torno|amolad|esmeril|sierra|cortadora|taladro|máquina|maquina|motor|bomba/.test(t)) {
    const menosDias = Math.max(1, Math.round(d * 0.15));
    pct = d > 0 ? Math.min(menosDias, d) / d : 0;
    base = `Agrupar los trabajos para usar la ${min} ${menosDias} ${menosDias === 1 ? "día" : "días"} menos al mes`;
  } else if (/plancha/.test(t)) {
    pct = 0.3;
    base = `Planchar toda la ropa de la semana en una sola tanda`;
  } else if (/hervidor|microondas|horno|cocina|olla|arrocera|cafetera|sanguchera/.test(t)) {
    pct = 0.3;
    base = `Usar el ${min} solo con lo que se va a consumir`;
  } else if (/tele|tv|televisor|computadora|pc|consola|monitor|laptop|decodificador|equipo de sonido/.test(t)) {
    if (h >= 2) reducirHoras(1, `Usar el ${min} 1 hora menos al día y desenchufarlo al terminar`);
    else { pct = 0.2; base = `Desenchufar el ${min} en vez de dejarlo en reposo`; }
  } else if (/secadora|lavadora|lustradora|aspiradora/.test(t)) {
    pct = 0.25;
    base = `Usar la ${min} solo con carga completa`;
  } else if (h >= 2) {
    reducirHoras(Math.min(1, h * 0.25), `Usar ${min} ${minutos(Math.min(1, h * 0.25))} min menos al día`);
  } else {
    pct = 0.2;
    base = `Reducir 20 % el uso de ${min}`;
  }

  const ahorroConsumo = round2(f.consumo * pct);
  const ahorroSoles = round2(f.consumo * pct * costoUnitario);
  const cifra = asignado
    ? `ahorra aprox. ${fmtNum(ahorroConsumo * 1000, 0)} litros al mes (con medidor serían ${fmtSoles(ahorroSoles)})`
    : `ahorra aprox. ${fmtSoles(ahorroSoles)} al mes`;
  return {
    aparato: nombre,
    accion: base,
    texto: `${base} ${cifra}.`,
    cifra,
    ahorroConsumo,
    ahorroSoles,
    unidad: u,
    soloConMedidor: asignado,
  };
}

/** Paquete compacto que se envía a Claude para redactar el diagnóstico. */
export function paraDiagnostico(r, lugar) {
  return {
    lugar: lugar || "No indicado",
    servicio: r.servicio,
    empresa: r.empresa,
    mes_facturado: r.mes,
    conexion: r.conexion,
    tarifa: r.tarifa,
    tiene_fose: r.tieneFose,
    agua_asignada_sin_medidor: r.asignado,
    consumo: `${fmtNum(r.consumo, 1)} ${unidadTexto(r.unidad)}`,
    total_a_pagar: fmtSoles(r.total),
    gasto_por_consumo: fmtSoles(r.gastoConsumo),
    cargos_fijos_e_impuestos: r.fijosSeparados ? fmtSoles(r.fijos) : "no se pudieron separar (falta el precio unitario)",
    promedio_historico: r.promedio ? `${fmtNum(r.promedio, 1)} ${unidadTexto(r.unidad)}` : "sin historial",
    variacion_vs_promedio: Number.isFinite(r.variacion) ? `${r.variacion > 0 ? "+" : ""}${fmtNum(r.variacion, 0)} %` : "sin historial",
    nota_ajuste: r.notaAjuste || "",
    desglose: r.filas.map((f) => ({
      aparato: f.nombre,
      soles: fmtSoles(f.soles),
      porcentaje_del_total: `${fmtNum(f.pct, 1)} %`,
      consumo: `${fmtNum(f.consumo, 1)} ${unidadTexto(r.unidad)}`,
      uso: f.horas != null ? `${fmtNum(f.horas, 2)} h/día, ${f.dias} días/mes` : "",
    })),
    acciones: r.ahorros.map((a) => ({ aparato: a.aparato, accion: a.accion, ahorro: a.texto })),
  };
}

/** Diagnóstico de respaldo, escrito en código, por si la IA no responde. */
export function diagnosticoLocal(r, lugar) {
  const top = r.filas[0];
  const u = unidadTexto(r.unidad);
  const partes = [];
  if (r.asignado) {
    partes.push(`Tu recibo de agua es de consumo asignado: pagas ${fmtNum(r.consumo, 0)} ${u} fijos al mes porque no hay medidor, uses más o menos.`);
    partes.push("Si en casa usan menos agua que lo asignado, pedir la instalación de un medidor a tu EPS puede bajar el recibo.");
  } else if (top) {
    partes.push(`${top.nombre} es lo que más pesa en tu recibo: ${fmtSoles(top.soles)}, el ${fmtNum(top.pct, 0)} % del total.`);
  }
  if (r.fijosSeparados) {
    partes.push(`Los cargos fijos e impuestos suman ${fmtSoles(r.fijos)} y no dependen de tus aparatos.`);
  } else {
    partes.push(`Sin el precio por ${u} no pudimos separar los cargos fijos e impuestos, así que el reparto los incluye dentro de cada aparato.`);
  }
  if (r.alerta) {
    partes.push(`Este mes consumiste ${fmtNum(r.variacion, 0)} % más que tu promedio. Puede ser un hábito nuevo o una fuga a tierra: baja todas las llaves y revisa si el medidor sigue girando.`);
  }
  return {
    titular: r.alerta ? "Tu consumo subió más de lo normal este mes" : `${lugar || "Tu recibo"}: así se reparte lo que pagas`,
    diagnostico: partes.join(" "),
    acciones: r.ahorros.map((a) => ({
      titulo: a.accion,
      detalle: `${a.cifra.charAt(0).toUpperCase()}${a.cifra.slice(1)}, según el precio por ${unidadTexto(r.unidad)} de tu recibo y las horas que indicaste.`,
    })),
    alerta: r.alerta ? "Revisa primero si el medidor gira con todo apagado." : "",
    origen: "local",
  };
}
