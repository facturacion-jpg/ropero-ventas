// Google Apps Script: cuadernos privados y datos del libro.
//
// Hoja "Cuadernos" con columnas: Cuaderno | Prenda | PIN | Ficha | Actualizado
//
// Implementar como Web App:
//   - Ejecutar como: yo
//   - Quién tiene acceso: Cualquier persona
// Luego copia la URL que termina en /exec y pégala en public/config.js.
//
// IMPORTANTE: los PIN son fijos. Gerencia (4040), Estefanía / Administradora
// (2028) y Analista (8520) son PIN maestros y abren cualquier cuaderno.
// Ningún otro PIN puede abrir un cuaderno que no sea el suyo.

const HOJA = "Cuadernos";
const SHEET_ID = "11_xET5Bs31VnfH6ANKCVfcaWthA2Wpg0k8VjwZff8gs";

const PINES = {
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
};

const PINES_MAESTROS = ["4040", "2028", "8520"];

function getSpreadsheet() {
  return SpreadsheetApp.openById(SHEET_ID);
}

function getSheet() {
  var ss = getSpreadsheet();
  var sh = ss.getSheetByName(HOJA);
  if (!sh) {
    sh = ss.insertSheet(HOJA);
    sh.appendRow(["Cuaderno", "Prenda", "PIN", "Ficha", "Actualizado"]);
  }
  return sh;
}

function findRow(sh, cuaderno, prenda) {
  var ultima = sh.getLastRow();
  if (ultima < 2) return -1;
  var data = sh.getRange(1, 1, ultima, 2).getValues();
  for (var i = 1; i < data.length; i++) {
    if (String(data[i][0]) === cuaderno && String(data[i][1]) === prenda) {
      return i + 1;
    }
  }
  return -1;
}

function autorizarPin(cuaderno, pin) {
  var valor = String(pin || "").trim();
  if (!/^\d{4,12}$/.test(valor)) {
    return { ok: false, error: "El PIN debe contener entre 4 y 12 dígitos." };
  }
  if (PINES_MAESTROS.indexOf(valor) !== -1) {
    return { ok: true, master: true, autorizados: [cuaderno] };
  }
  if (PINES[cuaderno] && PINES[cuaderno] === valor) {
    return { ok: true, master: false, autorizados: [cuaderno] };
  }
  return { ok: false, error: "PIN incorrecto para este cuaderno." };
}

function doGet() {
  return json({
    ok: true,
    servicio: "Cuadernos Ropero de Ventas",
    mensaje:
      "Web App activa. El sitio usa POST para leer y guardar. No cierres esta pestaña: vuelve al Ropero.",
  });
}

function doPost(e) {
  try {
    var body = JSON.parse((e && e.postData && e.postData.contents) || "{}");
    var action = String(body.action || "").toLowerCase();
    var cuaderno = String(body.cuaderno || "");
    var prenda = String(body.prenda || "");
    var pin = String(body.pin || "");
    var ficha = body.ficha;

    // Apps Script no guarda sesión entre peticiones: bloquear es un no-op.
    if (action === "lock") {
      return json({ ok: true });
    }

    // Lectura del libro para el catálogo (no necesita PIN).
    if (action === "prendas") {
      // Caché opcional: evita volver a leer las 33 hojas en cada consulta.
      // Si algo falla, se sigue leyendo el libro con normalidad.
      var cache = null;
      try {
        cache = CacheService.getScriptCache();
      } catch (ignorado) {
        cache = null;
      }
      var claveCache = "prendas_v1";
      if (cache) {
        try {
          var guardado = cache.get(claveCache);
          if (guardado) {
            var descomprimido = Utilities.ungzip(
              Utilities.newBlob(Utilities.base64Decode(guardado))
            );
            return json(JSON.parse(descomprimido.getDataAsString()));
          }
        } catch (ignorado2) {
          // Caché dañada o vencida: se vuelve a leer el libro.
        }
      }

      var ss = getSpreadsheet();
      var hojas = ss.getSheets().map(function (s) {
        var filas = Math.min(s.getLastRow(), 500);
        var columnas = Math.min(s.getLastColumn(), 30);
        var valores =
          filas > 0 && columnas > 0
            ? s.getRange(1, 1, filas, columnas).getValues()
            : [];
        return {
          nombre: s.getName(),
          gid: String(s.getSheetId()),
          valores: valores,
        };
      });
      var respuesta = { ok: true, hojas: hojas };
      if (cache) {
        try {
          var comprimido = Utilities.gzip(
            Utilities.newBlob(JSON.stringify(respuesta), "application/json")
          );
          cache.put(
            claveCache,
            Utilities.base64Encode(comprimido.getBytes()),
            120
          );
        } catch (ignorado3) {
          // La caché es opcional: si falla, igual devolvemos los datos.
        }
      }
      return json(respuesta);
    }

    if (action === "unlock") {
      var permiso = autorizarPin(cuaderno, pin);
      if (!permiso.ok) return json({ ok: false, error: permiso.error });
      return json({
        ok: true,
        autorizados: permiso.autorizados,
        master: permiso.master,
      });
    }

    var sh = getSheet();

    if (action === "read") {
      var r = findRow(sh, cuaderno, prenda);
      var fichaVal = null;
      if (r !== -1) {
        var raw = sh.getRange(r, 4).getValue();
        if (raw) {
          try {
            fichaVal = JSON.parse(String(raw));
          } catch (err) {
            fichaVal = null;
          }
        }
      }
      return json({ ok: true, ficha: fichaVal });
    }

    if (action === "save") {
      if (!cuaderno || !prenda) {
        throw new Error("Faltan el cuaderno o la prenda.");
      }
      if (!ficha || typeof ficha !== "object" || Array.isArray(ficha)) {
        throw new Error("La ficha que llegó está vacía o es inválida.");
      }

      // Solo el guardado necesita bloqueo; así abrir un cuaderno no espera
      // a otras operaciones.
      var lock = LockService.getScriptLock();
      try {
        lock.waitLock(10000);
        var r2 = findRow(sh, cuaderno, prenda);
        var now = new Date();
        var jsonStr = JSON.stringify(ficha);

        if (r2 === -1) {
          sh.appendRow([cuaderno, prenda, "", jsonStr, now]);
        } else {
          sh.getRange(r2, 4).setValue(jsonStr);
          sh.getRange(r2, 5).setValue(now);
        }
      } finally {
        try {
          lock.releaseLock();
        } catch (ignored) {
          // El bloqueo pudo no haberse adquirido.
        }
      }
      return json({ ok: true });
    }

    return json({ ok: false, error: "Acción no soportada: " + action });
  } catch (err) {
    return json({
      ok: false,
      error: String(err && err.message ? err.message : err),
    });
  }
}

function json(obj) {
  var out = ContentService.createTextOutput(JSON.stringify(obj));
  out.setMimeType(ContentService.MimeType.JSON);
  return out;
}
