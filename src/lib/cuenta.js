// Cuentas locales: viven solo en este navegador (localStorage), sin servidor.
// La contraseña nunca se guarda: se guarda su huella PBKDF2 con sal aleatoria.
// Los recibos guardados son resúmenes ya calculados, sin la foto.

const K_CUENTAS = "luzclara:cuentas";
const K_SESION = "luzclara:sesion";
const kRecibos = (correo) => `luzclara:recibos:${correo}`;
const MAX_RECIBOS = 24;

const leer = (k, def) => {
  try {
    const v = localStorage.getItem(k);
    return v ? JSON.parse(v) : def;
  } catch {
    return def;
  }
};
const escribir = (k, v) => {
  try {
    localStorage.setItem(k, JSON.stringify(v));
    return true;
  } catch {
    return false;
  }
};

const normalizar = (correo) => String(correo || "").trim().toLowerCase();
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
const deHex = (s) => new Uint8Array(s.match(/.{2}/g).map((h) => parseInt(h, 16)));

async function huella(clave, salHex) {
  const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(clave), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt: deHex(salHex), iterations: 150_000, hash: "SHA-256" }, base, 256);
  return hex(bits);
}

function error(mensaje, campo) {
  return Object.assign(new Error(mensaje), { campo });
}

export function validar({ nombre, correo, clave }, modo) {
  if (modo === "crear" && String(nombre || "").trim().length < 2) throw error("Escribe tu nombre.", "nombre");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizar(correo))) throw error("Revisa tu correo.", "correo");
  if (String(clave || "").length < 6) throw error("Usa al menos 6 caracteres.", "clave");
}

export async function crearCuenta({ nombre, correo, clave }) {
  validar({ nombre, correo, clave }, "crear");
  const c = normalizar(correo);
  const cuentas = leer(K_CUENTAS, {});
  if (cuentas[c]) throw error("Ese correo ya tiene cuenta en este dispositivo. Entra con tu contraseña.", "correo");
  const sal = hex(crypto.getRandomValues(new Uint8Array(16)));
  cuentas[c] = { nombre: String(nombre).trim().slice(0, 40), sal, huella: await huella(clave, sal), creada: Date.now() };
  if (!escribir(K_CUENTAS, cuentas)) throw error("Este navegador no deja guardar datos. Prueba sin cuenta.");
  escribir(K_SESION, c);
  return { correo: c, nombre: cuentas[c].nombre };
}

export async function entrar({ correo, clave }) {
  validar({ correo, clave }, "entrar");
  const c = normalizar(correo);
  const cuenta = leer(K_CUENTAS, {})[c];
  if (!cuenta) throw error("No hay una cuenta con ese correo en este dispositivo.", "correo");
  if ((await huella(clave, cuenta.sal)) !== cuenta.huella) throw error("La contraseña no coincide.", "clave");
  escribir(K_SESION, c);
  return { correo: c, nombre: cuenta.nombre };
}

export function sesionActual() {
  const c = leer(K_SESION, null);
  const cuenta = c && leer(K_CUENTAS, {})[c];
  return cuenta ? { correo: c, nombre: cuenta.nombre } : null;
}

export function salir() {
  try {
    localStorage.removeItem(K_SESION);
  } catch {
    /* sin almacenamiento */
  }
}

export const misRecibos = (correo) => (correo ? leer(kRecibos(correo), []) : []);

/** Guarda el análisis (no la foto). Si ya existe el mismo mes y empresa, lo reemplaza. */
export function guardarRecibo(correo, { recibo, aparatos, lugar, resultado }) {
  if (!correo) return [];
  const id = `${resultado.servicio}|${resultado.empresa}|${resultado.mes}`.toLowerCase();
  const item = {
    id,
    fecha: Date.now(),
    servicio: resultado.servicio,
    empresa: resultado.empresa,
    mes: resultado.mes,
    total: resultado.total,
    consumo: resultado.consumo,
    unidad: resultado.unidad,
    lugar,
    recibo,
    aparatos,
  };
  const lista = [item, ...misRecibos(correo).filter((r) => r.id !== id)].slice(0, MAX_RECIBOS);
  escribir(kRecibos(correo), lista);
  return lista;
}

export function borrarRecibo(correo, id) {
  const lista = misRecibos(correo).filter((r) => r.id !== id);
  escribir(kRecibos(correo), lista);
  return lista;
}
