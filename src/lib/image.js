// Reduce la foto en el navegador antes de enviarla: viaja más rápido y
// cabe en el límite de las funciones serverless. No se guarda en ningún lado.
const MAX_LADO = 1800;

export async function prepararImagen(file) {
  if (!file) throw new Error("No se eligió ningún archivo.");
  if (!file.type.startsWith("image/") && !/\.(heic|heif)$/i.test(file.name)) {
    throw new Error("Sube una foto (JPG, PNG o WEBP) del recibo.");
  }
  if (file.size > 25 * 1024 * 1024) throw new Error("La foto pesa más de 25 MB. Prueba con otra.");

  let bitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new Error("No pudimos abrir esa imagen. Si es HEIC, cámbiala a JPG o toma una captura de pantalla.");
  }
  const escala = Math.min(1, MAX_LADO / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * escala);
  const h = Math.round(bitmap.height * escala);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close?.();
  const dataUrl = canvas.toDataURL("image/jpeg", 0.86);
  return { base64: dataUrl.split(",")[1], mediaType: "image/jpeg", preview: dataUrl };
}
