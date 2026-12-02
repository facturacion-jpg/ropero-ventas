// Configuración compartida del libro y del servicio de cuadernos.
//
// La URL del Web App de Apps Script se puede definir de tres formas:
//   1. public/config.js  -> window.ROPERO_CONFIG.cuadernosUrl
//   2. Variable de entorno VITE_CUADERNOS_URL
//   3. En este archivo, como último valor de respaldo.
//
// La URL debe terminar en /exec y el Web App debe estar publicado con
// "Ejecutar como: yo" y acceso "Cualquier persona".

const runtime =
  typeof window !== "undefined" && window.ROPERO_CONFIG
    ? window.ROPERO_CONFIG
    : {};

const env = import.meta.env || {};

export const SHEET_ID = String(
  env.VITE_SHEET_ID ||
    runtime.sheetId ||
    "1xCoPpX-q0Bv3-YUYx6yyZIbUvCmejyASfAHYZ50vZd8"
).trim();

export const SHEET_GID = String(
  env.VITE_SHEET_GID || runtime.sheetGid || "0"
).trim();

export const CUADERNOS_URL = String(
  env.VITE_CUADERNOS_URL || runtime.cuadernosUrl || ""
).trim();

// Envía una acción al Web App de Apps Script.
// Usamos Content-Type "text/plain" para que el navegador no haga el preflight
// CORS (OPTIONS), que Google Apps Script no responde.
export async function llamarAppsScript(body, opciones = {}) {
  if (!CUADERNOS_URL) {
    throw new Error(
      "Falta configurar la URL del Web App de Apps Script en public/config.js."
    );
  }

  let respuesta;
  try {
    respuesta = await fetch(CUADERNOS_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(body),
      redirect: "follow",
      keepalive: Boolean(opciones.keepalive),
    });
  } catch (fallo) {
    throw new Error(
      "No se pudo conectar con Apps Script. Abre la URL del Web App en una ventana privada: " +
        "debe mostrar un JSON, no la pantalla de inicio de sesión de Google. " +
        "En Implementar > Administrar implementaciones, pon 'Quién tiene acceso: Cualquier persona' " +
        "(no 'Cualquier persona con cuenta de Google'). (" +
        (fallo.message || fallo) +
        ")"
    );
  }

  const texto = await respuesta.text();
  let datos;
  try {
    datos = JSON.parse(texto);
  } catch {
    if (/accounts\.google\.com|iniciar sesi[oó]n|sign in/i.test(texto)) {
      throw new Error(
        "Apps Script pidió iniciar sesión. Vuelve a implementar el Web App con acceso 'Cualquier persona'."
      );
    }
    throw new Error(
      "El Web App de Apps Script no devolvió una respuesta válida. Revisa la implementación."
    );
  }

  if (!datos || datos.ok !== true) {
    throw new Error(
      (datos && datos.error) || "El servicio de cuadernos devolvió un error."
    );
  }
  return datos;
}
