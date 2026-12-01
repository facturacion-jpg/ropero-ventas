// Google Apps Script: cuadernos privados guardados en una hoja de Google Sheets.
// Crea una hoja llamada "Cuadernos" con columnas: Cuaderno | Prenda | PIN | Ficha | Actualizado
// Despliega como Web App: ejecutar como tú, acceso cualquiera.

const HOJA = "Cuadernos";
const SHEET_ID = "1xCoPpX-q0Bv3-YUYx6yyZIbUvCmejyASfAHYZ50vZd8";

function getSheet() {
  var ss = SpreadsheetApp.openById(SHEET_ID);
  var sh = ss.getSheetByName(HOJA);
  if (!sh) {
    sh = ss.insertSheet(HOJA);
    sh.appendRow(["Cuaderno", "Prenda", "PIN", "Ficha (JSON)", "Resumen", "Actualizado"]);
  } else if (sh.getLastColumn() < 6) {
    sh.getRange(1, 5).setValue("Resumen");
    sh.getRange(1, 6).setValue("Actualizado");
  }
  return sh;
}

function findRow(sh, cuaderno, prenda) {
  var data = sh.getDataRange().getValues();
  for (var i = 1; i < data.length; i++) {
    if (String(data[i][0]) === cuaderno && String(data[i][1]) === prenda) return i + 1;
  }
  return -1;
}

function findPinRow(sh, cuaderno) {
  var data = sh.getDataRange().getValues();
  for (var i = 1; i < data.length; i++) {
    if (String(data[i][0]) === cuaderno && String(data[i][2]) !== "") return i + 1;
  }
  return -1;
}

function doPost(e) {
  try {
    var body = JSON.parse(e.postData.contents || "{}");
    var action = String(body.action || "").toLowerCase();
    var cuaderno = String(body.cuaderno || "");
    var prenda = String(body.prenda || "");
    var pin = String(body.pin || "");
    var ficha = body.ficha;

    var sh = getSheet();

    if (action === "unlock") {
      var row = findPinRow(sh, cuaderno);
      if (row === -1) {
        if (!/^\d{4,12}$/.test(pin)) throw new Error("PIN inválido");
        sh.appendRow([cuaderno, "", pin, "", new Date()]);
        return json({ ok: true, autorizados: [cuaderno], master: true });
      }
      var stored = String(sh.getRange(row, 3).getValue());
      if (stored !== pin) return json({ ok: false, error: "PIN incorrecto." }, 403);
      return json({ ok: true, autorizados: [cuaderno], master: true });
    }

    if (action === "read") {
      var r = findRow(sh, cuaderno, prenda);
      var fichaVal = null;
      if (r !== -1) {
        var raw = sh.getRange(r, 4).getValue();
        if (raw) { try { fichaVal = JSON.parse(String(raw)); } catch (err) { fichaVal = null; } }
      }
      return json({ ok: true, ficha: fichaVal });
    }

    if (action === "save") {
      var r2 = findRow(sh, cuaderno, prenda);
      var now = new Date();
      var jsonStr = JSON.stringify(ficha);
      var resumen = "";
      try {
        var obj = (typeof ficha === "object" && ficha) ? ficha : JSON.parse(jsonStr);
        resumen = Object.keys(obj).map(function (k) { return k + ": " + obj[k]; }).join(" | ");
      } catch (e) { resumen = jsonStr; }
      if (r2 === -1) {
        sh.appendRow([cuaderno, prenda, "", jsonStr, resumen, now]);
      } else {
        sh.getRange(r2, 4).setValue(jsonStr);
        sh.getRange(r2, 5).setValue(resumen);
        sh.getRange(r2, 6).setValue(now);
      }
      return json({ ok: true });
    }

    return json({ ok: false, error: "Acción no soportada." }, 400);
  } catch (err) {
    return json({ ok: false, error: String(err.message || err) }, 500);
  }
}

function json(obj, status) {
  var out = ContentService.createTextOutput(JSON.stringify(obj));
  out.setMimeType(ContentService.MimeType.JSON);
  return out;
}