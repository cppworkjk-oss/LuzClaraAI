// Recibos de ejemplo precargados para probar en un clic, sin subir foto.
// Son datos ilustrativos construidos para la demo, no recibos reales.

let uid = 0;
export const nuevoId = () => `a${Date.now().toString(36)}${(uid++).toString(36)}`;
export const aparato = (nombre, valor, horas, dias, activo = true) => ({ id: nuevoId(), nombre, valor, horas, dias, activo });

export const EJEMPLOS = [
  {
    id: "puno-hogar",
    titulo: "Luz de casa en Puno",
    resumen: "Electro Puno, consumo normal, con cargos fijos y descuento FOSE",
    lugar: "Familia de 4 en Puno",
    recibo: {
      legible: true,
      motivo: "",
      servicio: "luz",
      empresa: "Electro Puno",
      mes_facturado: "Noviembre 2026",
      mes_numero: 11,
      conexion: "monofasico",
      tarifa: "BT5B",
      modalidad_agua: "no_aplica",
      consumo: 98,
      unidad: "kWh",
      precio_unitario: 0.789,
      detalle_cargos: [
        { concepto: "Cargo fijo", monto: 3.42, tipo: "fijo" },
        { concepto: "Mantenimiento y reposición de conexión", monto: 1.15, tipo: "fijo" },
        { concepto: "Consumo de energía (98 kWh)", monto: 77.32, tipo: "consumo" },
        { concepto: "Alumbrado público", monto: 6.2, tipo: "fijo" },
        { concepto: "Descuento FOSE", monto: -18.56, tipo: "descuento" },
        { concepto: "IGV", monto: 12.52, tipo: "impuesto" },
        { concepto: "Aporte de electrificación rural", monto: 0.98, tipo: "impuesto" },
        { concepto: "Redondeo", monto: -0.03, tipo: "otro" },
      ],
      tiene_fose: true,
      monto_total: 83.0,
      historial: [
        { mes: "Mar", consumo: 88 }, { mes: "Abr", consumo: 91 }, { mes: "May", consumo: 99 },
        { mes: "Jun", consumo: 104 }, { mes: "Jul", consumo: 106 }, { mes: "Ago", consumo: 101 },
        { mes: "Set", consumo: 95 }, { mes: "Oct", consumo: 94 },
      ],
      confianza: "alta",
      notas: "",
    },
    aparatos: () => [
      aparato("Refrigeradora", 150, 8, 30),
      aparato("Ducha eléctrica", 3500, 0.4, 30),
      aparato("Televisor LED", 90, 5, 30),
      aparato("Focos LED (8)", 72, 5, 30),
      aparato("Hervidor", 1500, 0.2, 30),
      aparato("Laptop", 65, 4, 22),
      aparato("Plancha", 1200, 0.5, 6),
      aparato("Cargadores de celular (4)", 40, 3, 30),
    ],
  },
  {
    id: "juliaca-taller",
    titulo: "Luz de taller con pico",
    resumen: "Electro Puno trifásico, diciembre, 35 % sobre su promedio",
    lugar: "Taller de soldadura en Juliaca",
    recibo: {
      legible: true,
      motivo: "",
      servicio: "luz",
      empresa: "Electro Puno",
      mes_facturado: "Diciembre 2026",
      mes_numero: 12,
      conexion: "trifasico",
      tarifa: "BT5B",
      modalidad_agua: "no_aplica",
      consumo: 412,
      unidad: "kWh",
      precio_unitario: 0.789,
      detalle_cargos: [
        { concepto: "Cargo fijo", monto: 5.8, tipo: "fijo" },
        { concepto: "Mantenimiento y reposición de conexión", monto: 2.6, tipo: "fijo" },
        { concepto: "Consumo de energía (412 kWh)", monto: 325.07, tipo: "consumo" },
        { concepto: "Alumbrado público", monto: 18.4, tipo: "fijo" },
        { concepto: "IGV", monto: 63.34, tipo: "impuesto" },
        { concepto: "Aporte de electrificación rural", monto: 4.12, tipo: "impuesto" },
        { concepto: "Redondeo", monto: -0.03, tipo: "otro" },
      ],
      tiene_fose: false,
      monto_total: 419.3,
      historial: [
        { mes: "May", consumo: 298 }, { mes: "Jun", consumo: 310 }, { mes: "Jul", consumo: 302 },
        { mes: "Ago", consumo: 295 }, { mes: "Set", consumo: 312 }, { mes: "Oct", consumo: 307 },
        { mes: "Nov", consumo: 315 },
      ],
      confianza: "alta",
      notas: "",
    },
    aparatos: () => [
      aparato("Máquina de soldar", 4500, 2, 22),
      aparato("Compresora", 1500, 1.5, 22),
      aparato("Amoladora", 2000, 1, 22),
      aparato("Taladro de banco", 750, 1, 18),
      aparato("Fluorescentes del taller (6)", 216, 9, 26),
      aparato("Luces navideñas", 60, 10, 20),
      aparato("Calefactor", 1500, 2, 22),
      aparato("Radio", 25, 8, 26),
      aparato("Refrigeradora pequeña", 100, 8, 30),
    ],
  },
  {
    id: "juliaca-agua",
    titulo: "Agua sin medidor",
    resumen: "SEDAJULIACA, consumo asignado de 20 m³",
    lugar: "Familia de 3 en Juliaca",
    recibo: {
      legible: true,
      motivo: "",
      servicio: "agua",
      empresa: "SEDAJULIACA",
      mes_facturado: "Noviembre 2026",
      mes_numero: 11,
      conexion: "no_aplica",
      tarifa: "Doméstico",
      modalidad_agua: "asignado",
      consumo: 20,
      unidad: "m3",
      precio_unitario: 1.67,
      detalle_cargos: [
        { concepto: "Agua potable (20 m³ asignados)", monto: 23.0, tipo: "consumo" },
        { concepto: "Alcantarillado", monto: 10.4, tipo: "consumo" },
        { concepto: "Cargo fijo", monto: 2.1, tipo: "fijo" },
        { concepto: "IGV", monto: 6.4, tipo: "impuesto" },
      ],
      tiene_fose: false,
      monto_total: 41.9,
      historial: [
        { mes: "Jun", consumo: 20 }, { mes: "Jul", consumo: 20 }, { mes: "Ago", consumo: 20 },
        { mes: "Set", consumo: 20 }, { mes: "Oct", consumo: 20 },
      ],
      confianza: "alta",
      notas: "Consumo asignado: el recibo no tiene lecturas de medidor.",
    },
    aparatos: () => [
      aparato("Ducha", 600, 0.5, 30),
      aparato("Inodoro", 360, 0.25, 30),
      aparato("Lavado de platos", 300, 0.5, 30),
      aparato("Lavado de ropa a mano", 120, 1, 8),
      aparato("Limpieza de la casa", 100, 0.5, 15),
    ],
  },
];

/** Listas de respaldo por palabras clave, por si la IA no está disponible. */
export function aparatosDeRespaldo(lugar, servicio) {
  const t = (lugar || "").toLowerCase();
  if (servicio === "agua") {
    return [
      aparato("Ducha", 600, 0.5, 30),
      aparato("Inodoro", 360, 0.25, 30),
      aparato("Lavado de platos", 300, 0.5, 30),
      aparato("Lavadora", 70, 1, 8),
      aparato("Limpieza", 100, 0.5, 15),
    ];
  }
  if (/barber|peluq|salón|salon|spa/.test(t)) {
    return [
      aparato("Secadora de pelo", 1800, 3, 26), aparato("Máquinas de cortar (3)", 45, 6, 26),
      aparato("Plancha de cabello", 400, 2, 26), aparato("Focos LED (10)", 90, 10, 26),
      aparato("Televisor", 100, 8, 26), aparato("Terma eléctrica", 1500, 1, 26), aparato("Equipo de sonido", 60, 8, 26),
    ];
  }
  if (/soldad|taller|mecán|mecan|carpint|metal/.test(t)) {
    return [
      aparato("Máquina de soldar", 4500, 2, 22), aparato("Compresora", 1500, 1.5, 22), aparato("Amoladora", 2000, 1, 22),
      aparato("Taladro", 750, 1, 18), aparato("Fluorescentes (6)", 216, 9, 26), aparato("Radio", 25, 8, 26),
    ];
  }
  if (/tienda de luces|luces|navide|decora/.test(t)) {
    return [
      aparato("Luces de exhibición", 600, 10, 30), aparato("Luces navideñas de prueba", 300, 6, 30),
      aparato("Focos LED del local (12)", 108, 11, 30), aparato("Caja registradora y POS", 60, 11, 30), aparato("Televisor", 100, 8, 30),
    ];
  }
  if (/empresa|oficina|negocio grande|corporat/.test(t)) {
    return [
      aparato("Computadoras (15)", 2250, 9, 22), aparato("Aire acondicionado", 3500, 6, 22), aparato("Iluminación LED", 900, 10, 22),
      aparato("Servidor y red", 400, 24, 30), aparato("Impresoras", 600, 2, 22), aparato("Hervidor y microondas", 2500, 0.8, 22),
    ];
  }
  if (/estudiante|solo|sola|cuarto|depa/.test(t)) {
    return [
      aparato("Laptop", 65, 6, 30), aparato("Focos LED (2)", 18, 5, 30), aparato("Hervidor", 1500, 0.15, 30),
      aparato("Cargador de celular", 15, 3, 30), aparato("Frigobar", 80, 8, 30), aparato("Ducha eléctrica", 3500, 0.25, 30),
    ];
  }
  return [
    aparato("Refrigeradora", 150, 8, 30), aparato("Ducha eléctrica", 3500, 0.4, 30), aparato("Televisor", 90, 5, 30),
    aparato("Focos LED (8)", 72, 5, 30), aparato("Hervidor", 1500, 0.2, 30), aparato("Plancha", 1200, 0.5, 6),
    aparato("Lavadora", 500, 1, 8), aparato("Cargadores (4)", 40, 3, 30),
  ];
}
