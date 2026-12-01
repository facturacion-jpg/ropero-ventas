// Google Apps Script: backend para cuadernos privados.
// Despliega como Web App (ejecutar como tú, acceso: cualquiera).
// Guarda en PropertiesService (Script Properties) por cuaderno+prenda.

function doPost(e) {
  try {
    var body = JSON.parse(e.postData.contents || "{}");
    var action = String(body.action || "").toLowerCase();
    var cuaderno = String(body.cuaderno || "");
    var prenda = String(body.prenda || "");
    var pin = String(body.pin || "");
    var ficha = body.ficha;

    var props = PropertiesService.getScriptProperties();

    if (action === "unlock") {
      var pinKey = "pin:" + cuaderno;
      var stored = props.getProperty(pinKey);
      if (!stored) {
        if (!/^\d{4,12}$/.test(pin)) throw new Error("PIN inválido");
        props.setProperty(pinKey, pin);
        return json({ ok: true, autorizados: [cuaderno], master: true });
      }
      if (stored !== pin) {
        return json({ ok: false, error: "PIN incorrecto." }, 403);
      }
      return json({ ok: true, autorizados: [cuaderno], master: true });
    }

    if (action === "read") {
      var key = "ficha:" + cuaderno + ":" + prenda;
      var raw = props.getProperty(key);
      var fichaVal = null;
      if (raw) { try { fichaVal = JSON.parse(raw); } catch (err) { fichaVal = null; } }
      return json({ ok: true, ficha: fichaVal });
    }

    if (action === "save") {
      var key2 = "ficha:" + cuaderno + ":" + prenda;
      props.setProperty(key2, JSON.stringify(ficha));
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