import { crearFichaVacia } from "../components/CuadernoFicha.jsx";
import { autorizacionPorPin } from "./pines.js";

// Almacenamiento local de cuadernos privados para entornos sin PHP (GitHub Pages).
// Los datos quedan en el navegador del usuario (localStorage).

function clave(cuaderno, prenda) {
  return `cuaderno:${cuaderno}:${prenda}`;
}

export async function pedirCuadernosLocal(body) {
  const { action, cuaderno, prenda, pin, ficha } = body || {};
  const a = String(action || "").toLowerCase().trim();

  if (a === "unlock") {
    const resultado = autorizacionPorPin(cuaderno, pin);
    if (!resultado.ok) {
      const e = new Error(resultado.error);
      e.status = 403;
      throw e;
    }
    return {
      ok: true,
      autorizados: resultado.autorizados,
      master: resultado.master,
    };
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

  // Acción desconocida: no bloquear la UI.
  return { ok: true };
}
