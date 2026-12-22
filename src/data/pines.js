// PIN fijo de cada cuaderno. No se registran PIN nuevos: solo estos abren.
// Gerencia (4040), Estefanía / Administradora (2028) y Analista (8520) son
// PIN maestros: abren cualquier cuaderno, pero ningún otro PIN puede abrir
// uno ajeno.
export const PINES_CUADERNOS = {
  compras: "2123",
  corte: "6574",
  integracion: "3036",
  gerencia: "4040",
  "diseno-gus": "4569",
  "diseno-samara": "2130",
  "diseno-yeny": "5236",
  "diseno-julitza": "0147",
  "diseno-alex": "7896",
  administradora: "2028",
  analista: "8520",
  costos: "5247",
};

export const PINES_MAESTROS = ["4040", "2028", "8520"];

// PINs que permiten ver los precios del carrusel.
// Dalia (0278) solo desbloquea precios: NO abre cuadernos.
export const PINES_PRECIO = {
  administradora: PINES_CUADERNOS.administradora,
  gerencia: PINES_CUADERNOS.gerencia,
  analista: PINES_CUADERNOS.analista,
  costos: PINES_CUADERNOS.costos,
  dalia: "0278",
};

// Devuelve la autorización para un cuaderno o un error claro.
export function autorizacionPorPin(cuaderno, pin) {
  const valor = String(pin || "").trim();
  if (!/^\d{4,12}$/.test(valor)) {
    return {
      ok: false,
      error: "El PIN debe contener entre 4 y 12 dígitos.",
    };
  }

  if (PINES_MAESTROS.includes(valor)) {
    return { ok: true, master: true, autorizados: [cuaderno] };
  }

  if (PINES_CUADERNOS[cuaderno] === valor) {
    return { ok: true, master: false, autorizados: [cuaderno] };
  }

  return {
    ok: false,
    error: "PIN incorrecto para este cuaderno.",
  };
}

// Devuelve la autorización para ver precios o un error claro.
export function autorizacionPrecio(pin) {
  const valor = String(pin || "").trim();
  if (!/^\d{4,12}$/.test(valor)) {
    return { ok: false, error: "El PIN debe contener entre 4 y 12 dígitos." };
  }
  const usuario = Object.keys(PINES_PRECIO).find((clave) => PINES_PRECIO[clave] === valor);
  if (!usuario) {
    return { ok: false, error: "PIN incorrecto." };
  }
  return { ok: true, usuario };
}
