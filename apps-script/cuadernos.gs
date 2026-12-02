// Google Apps Script: cuadernos privados y datos del libro.
//
// Hoja "Cuadernos" con columnas: Cuaderno | Prenda | PIN | Ficha | Actualizado
//
// Implementar como Web App:
//   - Ejecutar como: yo
//   - Quién tiene acceso: Cualquier persona
// Luego copia la URL que termina en /exec y pégala en public/config.js.

const HOJA = "Cuadernos";
const SHEET_ID = "1xCoPpX-q0Bv3-YUYx6yyZIbUvCmejyASfAHYZ50vZd8";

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
  var data = sh.getDataRange().getValues();
  for (var i = 1; i < data.length; i++) {
    if (String(data[i][0]) === cuaderno && String(data[i][1]) === prenda) {
      return i + 1;
    }
  }
  return -1;
}

function findPinRow(sh, cuaderno) {
  var data = sh.getDataRange().getValues();
  for (var i = 1; i < data.length; i++) {
    if (String(data[i][0]) === cuaderno && String(data[i][2]) !== "") {
      return i + 1;
    }
  }
  return -1;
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
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);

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
      return json({ ok: true, hojas: hojas });
    }

    var sh = getSheet();

    if (action === "unlock") {
      var row = findPinRow(sh, cuaderno);
      if (row === -1) {
        if (!/^\d{4,12}$/.test(pin)) {
          throw new Error("PIN inválido: deben ser entre 4 y 12 dígitos.");
        }
        sh.appendRow([cuaderno, "", pin, "", new Date()]);
        return json({ ok: true, autorizados: [cuaderno], master: true });
      }
      var stored = String(sh.getRange(row, 3).getValue());
      if (stored !== pin) {
        return json({ ok: false, error: "PIN incorrecto." });
      }
      return json({ ok: true, autorizados: [cuaderno], master: true });
    }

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

      var r2 = findRow(sh, cuaderno, prenda);
      var now = new Date();
      var jsonStr = JSON.stringify(ficha);

      if (r2 === -1) {
        sh.appendRow([cuaderno, prenda, "", jsonStr, now]);
      } else {
        sh.getRange(r2, 4).setValue(jsonStr);
        sh.getRange(r2, 5).setValue(now);
      }
      return json({ ok: true });
    }

    return json({ ok: false, error: "Acción no soportada: " + action });
  } catch (err) {
    return json({
      ok: false,
      error: String(err && err.message ? err.message : err),
    });
  } finally {
    try {
      lock.releaseLock();
    } catch (ignored) {
      // El bloqueo pudo no haberse adquirido.
    }
  }
}

function json(obj) {
  var out = ContentService.createTextOutput(JSON.stringify(obj));
  out.setMimeType(ContentService.MimeType.JSON);
  return out;
}
