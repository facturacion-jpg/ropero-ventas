import { crearFichaVacia } from "../components/CuadernoFicha.jsx";

// Almacenamiento local de cuadernos privados para entornos sin PHP (GitHub Pages).
// Los datos quedan en el navegador del usuario (localStorage).

function clave(cuaderno, prenda) {
  return `cuaderno:${cuaderno}:${prenda}`;
}
function clavePin(cuaderno) {
  return `cuaderno_pin:${cuaderno}`;
}

export async function pedirCuadernosLocal(body) {
  const { action, cuaderno, prenda, pin, ficha } = body || {};
  const a = String(action || "").toLowerCase().trim();
  console.log("[cuadernosLocal] action:", a, body);

  if (a === "unlock") {
    const guardado = localStorage.getItem(clavePin(cuaderno));
    if (!guardado) {
      if (!/^\d{4,12}$/.test(String(pin || ""))) {
        const e = new Error("PIN inválido.");
        e.status = 400;
        throw e;
      }
      localStorage.setItem(clavePin(cuaderno), String(pin));
      return { ok: true, autorizados: [cuaderno], master: true };
    }
    if (guardado !== String(pin)) {
      const e = new Error("PIN incorrecto.");
      e.status = 403;
      throw e;
    }
    return { ok: true, autorizados: [cuaderno], master: true };
  }

  if (a === "read") {
    const raw = localStorage.getItem(clave(cuaderno, prenda));
    let ficha = null;
    if (raw) {
      try { ficha = JSON.parse(raw); } catch { ficha = null; }
    }
    return { ok: true, ficha: ficha || crearFichaVacia(cuaderno) };
  }

  if (a === "save") {
    localStorage.setItem(clave(cuaderno, prenda), JSON.stringify(ficha));
    return { ok: true };
  }

  const e = new Error("Acción no soportada.");
  e.status = 400;
  throw e;
}

