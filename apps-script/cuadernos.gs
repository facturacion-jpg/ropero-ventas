// Google Apps Script: cuadernos privados, datos del libro y fotos incrustadas.
//
// Hoja "Cuadernos" con columnas: Cuaderno | Prenda | PIN | Ficha | Actualizado
//
// Implementar como Web App:
//   - Ejecutar como: yo
//   - Quien tiene acceso: Cualquier persona
// Luego copia la URL que termina en /exec y pégala en public/config.js.
//
// IMPORTANTE: los PIN son fijos. Gerencia (4040), Estefanía / Administradora
// (2028) y Analista (8520) son PIN maestros y abren cualquier cuaderno.
// Ningún otro PIN puede abrir un cuaderno que no sea el suyo.
//
// FOTOS AUTOMÁTICAS:
// El sitio lee las fotos incrustadas directamente del export .xlsx de Google
// Sheets (con CORS abierto), sin temporizadores y sin subir archivos a mano.
// Esta acción opcional "imagenes" es un respaldo: exporta el libro, localiza
// las imágenes por celda ancla y las publica en una carpeta de Drive
// "Ropero_Fotos" para devolver URLs públicas.

const HOJA = "Cuadernos";
const SHEET_ID = "11_xET5Bs31VnfH6ANKCVfcaWthA2Wpg0k8VjwZff8gs";
const CARPETA_FOTOS = "Ropero_Fotos";
const PROP_IMAGENES = "ropero_imagenes_v1";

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
  costos: "5247",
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

    // Lectura del libro para el catálogo + fotos incrustadas (no necesita PIN).
    // Sin caché: siempre lee la versión actual del Excel.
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

      // Las fotos se leen directamente en el navegador desde el export .xlsx
      // de Google Sheets, así que esta lectura se mantiene rápida y ligera.
      return json({ ok: true, hojas: hojas });
    }

    // Acción de diagnóstico/prueba de fotos.
    if (action === "imagenes") {
      var diag = sincronizarImagenes_();
      return json({
        ok: true,
        total: diag.total,
        nuevas: diag.subidas,
        imagenes: diag.imagenes,
      });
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

// ---------------------------------------------------------------------------
// Sincronización automática de imágenes incrustadas en Google Sheets
// ---------------------------------------------------------------------------

function exportarLibroXlsx_() {
  // getBlob() de un Google Sheet devuelve el libro en .xlsx sin permisos extra.
  try {
    var blob = DriveApp.getFileById(SHEET_ID).getBlob();
    var head = blob.getBytes().slice(0, 2);
    if (head.length === 2 && head[0] === 0x50 && head[1] === 0x4b) return blob;
  } catch (e) {
    // Si falla, se intenta exportar por la API de Drive.
  }

  var mime = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
  var url =
    "https://www.googleapis.com/drive/v3/files/" +
    SHEET_ID +
    "/export?mimeType=" +
    encodeURIComponent(mime);
  var resp = UrlFetchApp.fetch(url, {
    headers: { Authorization: "Bearer " + ScriptApp.getOAuthToken() },
    muteHttpExceptions: true,
    followRedirects: true,
  });
  var code = resp.getResponseCode();
  if (code !== 200) {
    throw new Error(
      "No se pudo exportar el libro a .xlsx (" + code + "): " +
        String(resp.getContentText()).slice(0, 300)
    );
  }
  return resp.getBlob();
}

function decodeXml_(s) {
  return String(s == null ? "" : s)
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, function (_, n) {
      return String.fromCharCode(Number(n));
    })
    .replace(/&amp;/g, "&");
}

function normalizarRuta_(target, baseDir) {
  var p = decodeXml_(target);
  var partes = (baseDir + "/" + p).split("/");
  var out = [];
  for (var i = 0; i < partes.length; i++) {
    var parte = partes[i];
    if (parte === "" || parte === ".") continue;
    if (parte === "..") out.pop();
    else out.push(parte);
  }
  return out.join("/");
}

function leerZip_(blob) {
  var archivos = Utilities.unzip(blob);
  var mapa = {};
  for (var i = 0; i < archivos.length; i++) {
    mapa[archivos[i].getName()] = archivos[i];
  }
  return mapa;
}

function celdaACoords_(ref) {
  var m = /^([A-Z]+)(\d+)$/.exec(String(ref || ""));
  if (!m) return null;
  var col = 0;
  for (var i = 0; i < m[1].length; i++) {
    col = col * 26 + (m[1].charCodeAt(i) - 64);
  }
  return { col: col - 1, row: Number(m[2]) - 1 };
}

function leerSharedStrings_(zip) {
  var blob = zip["xl/sharedStrings.xml"];
  if (!blob) return [];
  var xml = blob.getDataAsString();
  var re = /<si\b[^>]*>([\s\S]*?)<\/si>/g;
  var m;
  var lista = [];
  while ((m = re.exec(xml))) {
    var txt = "";
    var rt = /<t\b[^>]*>([\s\S]*?)<\/t>/g;
    var mt;
    while ((mt = rt.exec(m[1]))) txt += mt[1];
    lista.push(decodeXml_(txt));
  }
  return lista;
}

function leerCeldas_(xml, shared) {
  var mapa = {};
  var re = /<c\b([^>]*)\/>|<c\b([^>]*)>([\s\S]*?)<\/c>/g;
  var m;
  while ((m = re.exec(xml))) {
    var attrs = m[1] || m[2] || "";
    var body = m[3] || "";
    var rAttr = /r="([^"]+)"/.exec(attrs);
    var coords = rAttr ? celdaACoords_(rAttr[1]) : null;
    if (!coords) continue;
    var tAttr = /t="([^"]+)"/.exec(attrs);
    var t = tAttr ? tAttr[1] : "n";
    var valor = "";
    if (t === "inlineStr") {
      var ri = /<t\b[^>]*>([\s\S]*?)<\/t>/g;
      var mi;
      while ((mi = ri.exec(body))) valor += mi[1];
      valor = decodeXml_(valor);
    } else {
      var v = /<v\b[^>]*>([\s\S]*?)<\/v>/.exec(body);
      var crudo = v ? v[1] : "";
      valor = t === "s" ? (shared[Number(crudo)] || "") : decodeXml_(crudo);
    }
    valor = String(valor).trim();
    if (valor) mapa[coords.row + "," + coords.col] = valor;
  }
  return mapa;
}

function rels_(zip, rutaXml) {
  var dir = rutaXml.replace(/\/[^/]+$/, "");
  var nombre = rutaXml.replace(/^.*\//, "");
  var rutaRels = dir + "/_rels/" + nombre + ".rels";
  var blob = zip[rutaRels];
  var mapa = {};
  if (!blob) return mapa;
  var xml = blob.getDataAsString();
  var re = /<Relationship\b([^>]*)\/>/g;
  var m;
  while ((m = re.exec(xml))) {
    var id = /Id="([^"]+)"/.exec(m[1]);
    var target = /Target="([^"]+)"/.exec(m[1]);
    if (id && target) mapa[id[1]] = normalizarRuta_(target[1], dir);
  }
  return mapa;
}

function bloquesDePrenda_(celdas) {
  var bloques = [];
  for (var r = 0; r < 400; r++) {
    for (var ci = 0; ci < 3; ci++) {
      var c = [1, 6, 11][ci];
      if (String(celas[r + "," + c] || "").toUpperCase() !== "DESCRIPCION DE LA PRENDA:") continue;
      var ref = "";
      for (var rr = r; rr < Math.min(r + 24, 400); rr++) {
        if (String(celas[rr + "," + c] || "").toUpperCase() === "REF") {
          ref = String(celas[rr + "," + (c + 1)] || "").trim();
          break;
        }
      }
      if (ref) bloques.push({ row: r, col: c, ref: ref });
    }
  }
  return bloques;
}

function imagenesDelDrawing_(zip, rutaDrawing) {
  var blob = zip[rutaDrawing];
  if (!blob) return [];
  var xml = blob.getDataAsString();
  var mapaRels = rels_(zip, rutaDrawing);
  var out = [];
  var re = /<xdr:(twoCellAnchor|oneCellAnchor)([\s\S]*?)<\/xdr:\1>/g;
  var m;
  while ((m = re.exec(xml))) {
    var body = m[2];
    var from = /<xdr:from>([\s\S]*?)<\/xdr:from>/.exec(body);
    var fromBody = from ? from[1] : "";
    var cM = /<xdr:col>(\d+)<\/xdr:col>/.exec(fromBody);
    var rM = /<xdr:row>(\d+)<\/xdr:row>/.exec(fromBody);
    var col = cM ? Number(cM[1]) : -1;
    var row = rM ? Number(rM[1]) : -1;
    var ext = /<xdr:ext cx="(\d+)" cy="(\d+)"/.exec(body);
    // Descarta banners/logos anchos de la cabecera (no son fotos de prendas).
    if (ext && (Number(ext[1]) > 700000 || Number(ext[2]) > 700000)) continue;
    var emb = /r:embed="([^"]+)"/.exec(body) || /r:link="([^"]+)"/.exec(body);
    if (!emb) continue;
    var media = mapaRels[emb[1]];
    if (!media) continue;
    out.push({ row: row, col: col, media: media });
  }
  return out;
}

function asignarRef_(img, bloques) {
  if (!bloques.length) return null;
  var grupo = Math.floor(img.col / 5);
  var candidatos = [];
  for (var i = 0; i < bloques.length; i++) {
    if (Math.floor(bloques[i].col / 5) === grupo) candidatos.push(bloques[i]);
  }
  if (!candidatos.length) candidatos = bloques;
  var mejor = null;
  var mejorCosto = 1e9;
  for (var j = 0; j < candidatos.length; j++) {
    var b = candidatos[j];
    // La foto de cada bloque se ancla 2 filas debajo del encabezado; los
    // bloques están ~20 filas aparte, así que se elige el más cercano.
    var costo = Math.abs(img.row - (b.row + 2)) + (img.col < b.col ? 3 : 0);
    if (costo < mejorCosto) {
      mejorCosto = costo;
      mejor = b;
    }
  }
  return mejor;
}

function hashBytes_(bytes) {
  return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, bytes));
}

function extensionDeBytes_(bytes, nombre) {
  if (bytes[0] === 0x89 && bytes[1] === 0x50) return "png";
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return "jpg";
  if (bytes[0] === 0x47 && bytes[1] === 0x49) return "gif";
  if (bytes[0] === 0x52 && bytes[1] === 0x49) return "webp";
  var ext = String(nombre).toLowerCase();
  if (ext.indexOf(".jpg") !== -1 || ext.indexOf(".jpeg") !== -1) return "jpg";
  if (ext.indexOf(".gif") !== -1) return "gif";
  if (ext.indexOf(".webp") !== -1) return "webp";
  return "png";
}

function carpetaFotos_() {
  var it = DriveApp.getFoldersByName(CARPETA_FOTOS);
  return it.hasNext() ? it.next() : DriveApp.createFolder(CARPETA_FOTOS);
}

function sincronizarImagenes_() {
  var zip = leerZip_(exportarLibroXlsx_());
  var shared = leerSharedStrings_(zip);
  var wbBlob = zip["xl/workbook.xml"];
  if (!wbBlob) throw new Error("El .xlsx exportado no contiene workbook.xml");
  var wbRels = rels_(zip, "xl/workbook.xml");
  var wbXml = wbBlob.getDataAsString();

  var porRef = {};
  var sheetRe = /<sheet\b([^>]*)\/>/g;
  var ms;
  while ((ms = sheetRe.exec(wbXml))) {
    var rid = /r:id="([^"]+)"/.exec(ms[1]);
    if (!rid) continue;
    var rutaSheet = wbRels[rid[1]];
    if (!rutaSheet || !zip[rutaSheet]) continue;
    var xmlSheet = zip[rutaSheet].getDataAsString();
    var celdas = leerCeldas_(xmlSheet, shared);
    var bloques = bloquesDePrenda_(celdas);
    var sheetRels = rels_(zip, rutaSheet);
    var drawRid = /<drawing\b[^>]*r:id="([^"]+)"/.exec(xmlSheet);
    if (!drawRid) continue;
    var rutaDrawing = sheetRels[drawRid[1]];
    if (!rutaDrawing || !zip[rutaDrawing]) continue;

    var imagenes = imagenesDelDrawing_(zip, rutaDrawing);
    for (var j = 0; j < imagenes.length; j++) {
      var img = imagenes[j];
      var bloque = asignarRef_(img, bloques);
      if (!bloque) continue;
      var mediaBlob = zip[img.media];
      if (!mediaBlob) continue;
      var ref = String(bloque.ref).trim();
      if (!ref || porRef[ref]) continue;
      var bytes = mediaBlob.getBytes();
      porRef[ref] = {
        bytes: bytes,
        hash: hashBytes_(bytes),
        nombre: img.media,
      };
    }
  }

  var props = PropertiesService.getScriptProperties();
  var guardado = {};
  try {
    guardado = JSON.parse(props.getProperty(PROP_IMAGENES) || "{}");
  } catch (e) {
    guardado = {};
  }

  var folder = null;
  var mapa = {};
  var subidas = 0;
  for (var key in porRef) {
    var info = porRef[key];
    if (guardado[key] && guardado[key].hash === info.hash && guardado[key].id) {
      mapa[key] = guardado[key];
      continue;
    }
    if (!folder) folder = carpetaFotos_();
    var ext = extensionDeBytes_(info.bytes, info.nombre);
    var mime = ext === "jpg" ? "image/jpeg" : "image/" + ext;
    var nombre = String(key).replace(/[\\/:*?"<>|]/g, "_") + "__excel." + ext;
    var blob = Utilities.newBlob(info.bytes, mime, nombre);
    var file = folder.createFile(blob);
    try {
      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    } catch (e) {
      // Si la política de Drive bloquea compartir, se reintenta en la próxima consulta.
    }
    var id = file.getId();
    guardado[key] = {
      id: id,
      hash: info.hash,
      url: "https://lh3.googleusercontent.com/d/" + id,
      alt: "https://drive.google.com/thumbnail?id=" + id + "&sz=w1200",
    };
    mapa[key] = guardado[key];
    subidas++;
  }

  try {
    props.setProperty(PROP_IMAGENES, JSON.stringify(guardado));
  } catch (e) {
    // Propiedades llenas: las URLs ya devueltas siguen funcionando.
  }

  return { imagenes: mapa, total: Object.keys(porRef).length, subidas: subidas };
}
