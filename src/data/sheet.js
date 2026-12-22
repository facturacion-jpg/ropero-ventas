import prendasExcel from "./prendas_excel.json";
import imagenesExcel from "./imagenes_excel.json";
import { CUADERNOS_URL, SHEET_ID, SHEET_GID, llamarAppsScript } from "./config.js";
import { aplicarImagenesAppsScript, invalidarImagenes } from "./imagenesSheet.js";

const API_KEY = import.meta.env.VITE_GOOGLE_API_KEY || "";
const GIDS = SHEET_GID.split(",").map((gid) => gid.trim()).filter(Boolean);
const GIDS_SEGUROS = GIDS.length ? GIDS : ["0"];
const API_BASE = `https://sheets.googleapis.com/v4/spreadsheets/${SHEET_ID}`;
const RANGO = "A1:Z300";

const BASE = import.meta.env.BASE_URL || "/";

// Adapta las rutas absolutas ("/prendas/...") al subdirectorio donde se publica
// el sitio (por ejemplo "/ropero-ventas/" en GitHub Pages).
function rutaPublica(ruta) {
  if (!ruta || typeof ruta !== "string") return "";
  if (!ruta.startsWith("/")) return ruta;
  const base = BASE.replace(/\/$/, "");
  // En local (base "/") usamos ruta relativa para que tambi?n funcione si se
  // abre dist/ desde una subcarpeta de XAMPP (ej. /ropero_ventas/dist/).
  if (!base) return `.${ruta}`;
  if (ruta.startsWith(`${base}/`)) return ruta;
  return `${base}${ruta}`;
}

const IMAGENES = imagenesExcel || {};
const imagenPara = (referencia) => IMAGENES[String(referencia ?? "").trim()] || "";

const GVIZ = (gid) => `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:json&gid=${gid}`;

function parseGviz(text) {
  const json = JSON.parse(text.replace(/^[^(]*\(/, "").replace(/\);?\s*$/, ""));
  return json.table.rows.map((r) => (r.c || []).map((c) => (c == null ? "" : String(c.f ?? c.v ?? "").trim())));
}

function normalizarFilasApi(valores, ancho = 26) {
  return (valores || []).map((fila) =>
    Array.from({ length: Math.max(ancho, fila.length) }, (_, i) => String(fila[i] ?? "").trim())
  );
}

const VALORES_VACIOS = new Set(["", "-", "--", "—", "N/A", "NA", "(EN BLANCO)", "EN BLANCO", "SIN DATO"]);

function limpiar(valor) {
  const texto = String(valor ?? "").trim();
  return VALORES_VACIOS.has(texto.toUpperCase()) ? "" : texto;
}

function sinDatoEnNota(nota) {
  const texto = limpiar(nota);
  if (!texto) return false;
  if (/:\s*[-—]$/.test(texto)) return false;
  if (/^Marca:\s*\(en blanco\)$/i.test(texto)) return false;
  return true;
}

function normalizarPrenda(p) {
  const nota = Array.isArray(p.nota) ? p.nota.map(limpiar).filter(sinDatoEnNota) : [];
  return {
    ...p,
    referencia: limpiar(p.referencia),
    refInterna: limpiar(p.refInterna),
    codigo: limpiar(p.codigo),
    imagen: rutaPublica(imagenPara(p.referencia) || p.imagen || ""),
    prenda: limpiar(p.prenda),
    color: limpiar(p.color),
    tallas: limpiar(p.tallas),
    material: limpiar(p.material),
    inventario: limpiar(p.inventario),
    evento: limpiar(p.evento),
    marca: limpiar(p.marca),
    oc: limpiar(p.oc),
    fechaEntrega: limpiar(p.fechaEntrega),
    precioConfeccion: limpiar(p.precioConfeccion),
    precioVenta: limpiar(p.precioVenta),
    nota,
  };
}

function getField(rows, r, c, label, maxDown = 22) {
  const target = label.toUpperCase();
  for (let rr = r; rr < Math.min(rows.length, r + maxDown); rr++) {
    if (String(rows[rr][c] || "").trim().toUpperCase() === target) {
      return limpiar(rows[rr][c + 1]);
    }
  }
  return "";
}

function collectColors(rows, r, c, maxDown = 22) {
  for (let rr = r; rr < Math.min(rows.length, r + maxDown); rr++) {
    if (String(rows[rr][c] || "").trim().toUpperCase() === "COLORES") {
      const vals = [];
      for (let k = rr; k < Math.min(rows.length, rr + 6); k++) {
        const v = limpiar(rows[k][c + 1]);
        const n = limpiar(rows[k][c + 2]) || limpiar(rows[k][c + 3]);
        if (v && v.toUpperCase() !== "COLORES" && !/^DESCRIPCION/i.test(v)) {
          vals.push(n && n !== "0" ? `${v} (${n})` : v);
        }
      }
      return vals;
    }
  }
  return [];
}

function parseRows(rows, gid, hoja = "") {
  const cols = [1, 6, 11];
  const items = [];
  const seen = new Set();
  for (let r = 0; r < rows.length; r++) {
    for (const c of cols) {
      const cell = String(rows[r][c] || "").trim().toUpperCase();
      if (cell !== "DESCRIPCION DE LA PRENDA:") continue;
      const desc = limpiar(rows[r][c + 1]);
      const ref = getField(rows, r, c, "REF");
      const refInterna = getField(rows, r, c, "REF INTERNA");
      const evento = getField(rows, r, c, "EVENTO");
      const marca = getField(rows, r, c, "MARCA");
      const tallas = getField(rows, r, c, "TALLAS");
      const precioConf = getField(rows, r, c, "PRECIO CONFECCION");
      const fecha = getField(rows, r, c, "FECHA DE ENTREGA");
      const precioVenta = getField(rows, r, c, "PRECIO VENTA");
      const oc = getField(rows, r, c, "OC");
      const unidades = getField(rows, r, c, "UNIDADES");
      const colores = collectColors(rows, r, c);
      const notasRaw = getField(rows, r, c, "NOTAS:");
      if (!ref && !desc) continue;
      const key = `${gid}-${ref}-${desc}-${c}-${r}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const notas = [];
      if (evento) notas.push(`Evento: ${evento}`);
      if (marca) notas.push(`Marca: ${marca}`);
      if (oc) notas.push(`OC: ${oc}`);
      if (fecha) notas.push(`Fecha de entrega: ${fecha}`);
      if (precioConf) notas.push(`Precio confección: ${precioConf}`);
      if (precioVenta) notas.push(`Precio venta: ${precioVenta}`);
      if (notasRaw) notas.push(notasRaw);
      items.push({
        id: key,
        referencia: ref,
        refInterna,
        codigo: refInterna || ref,
        prenda: desc,
        color: colores.join(", "),
        tallas,
        material: marca ? `Marca: ${marca}` : "",
        inventario: unidades && unidades !== "0" ? `${unidades} unidades` : "",
        imagen: imagenPara(ref),
        evento,
        marca,
        oc,
        fechaEntrega: fecha,
        precioConfeccion: precioConf,
        precioVenta,
        nota: notas.length ? notas : [],
        hoja,
        _gid: gid,
      });
    }
  }
  return items;
}

function clave(it) {
  return `${it.referencia || ""}|${it.prenda || ""}`.toLowerCase();
}

function mergeDatos(base, extra) {
  const map = new Map();
  for (const it of base) map.set(clave(it), it);
  for (const it of extra) {
    const k = clave(it);
    const previo = map.get(k);
    if (!previo) {
      map.set(k, it);
      continue;
    }
    map.set(k, {
      ...previo,
      ...it,
      id: previo.id || it.id,
      // Conserva la imagen local si el Excel aún no trae una imagen asociada.
      imagen: it.imagen || previo.imagen || "",
      nota: it.nota?.length ? it.nota : previo.nota,
      hoja: it.hoja || previo.hoja,
    });
  }
  return [...map.values()];
}

// Copia local del Excel. Se muestra de inmediato al abrir la aplicación para
// que el catálogo esté disponible sin esperar la respuesta de Google Sheets.
const LOCAL = (Array.isArray(prendasExcel) ? prendasExcel : []).map(normalizarPrenda);
const HOJAS_LOCALES = [...new Set(LOCAL.map((p) => p.hoja).filter(Boolean))];

// Último catálogo completo leído de Google Sheets. Se guarda en el navegador
// para que las siguientes entradas muestren todas las prendas al instante.
const CACHE_CATALOGO = "ropero-catalogo-v1";

function leerCatalogoCache() {
  try {
    if (typeof localStorage === "undefined") return null;
    const crudo = localStorage.getItem(CACHE_CATALOGO);
    if (!crudo) return null;
    const datos = JSON.parse(crudo);
    if (!datos || !Array.isArray(datos.items) || !datos.items.length) return null;
    return {
      items: datos.items,
      hojas: Array.isArray(datos.hojas) ? datos.hojas : [],
    };
  } catch {
    return null;
  }
}

function guardarCatalogoCache(items, hojas) {
  try {
    if (typeof localStorage === "undefined" || !Array.isArray(items) || !items.length) return;
    localStorage.setItem(
      CACHE_CATALOGO,
      JSON.stringify({ items, hojas: Array.isArray(hojas) ? hojas : [], at: Date.now() })
    );
  } catch {
    // El navegador puede tener el almacenamiento bloqueado o lleno.
  }
}

const CACHE_INICIAL = leerCatalogoCache();
const INICIALES = CACHE_INICIAL ? CACHE_INICIAL.items : LOCAL;
const HOJAS_INICIALES =
  CACHE_INICIAL && CACHE_INICIAL.hojas.length ? CACHE_INICIAL.hojas : HOJAS_LOCALES;

export const HAY_COPIA_LOCAL = INICIALES.length > 0;

export function prendasLocales() {
  // Normaliza tambi?n la copia cacheada para que las rutas de imagen siempre
  // coincidan con la base actual (local o GitHub Pages).
  return INICIALES.map((p) => normalizarPrenda({ ...p, nota: Array.isArray(p.nota) ? [...p.nota] : [] }));
}

export function hojasLocales() {
  return [...HOJAS_INICIALES];
}

const CACHE_MS = 0; // Sin cache: siempre leerá fresh de Google Sheets
let cacheApi = null;
let apiBloqueadaHasta = 0;

async function cargarDesdeApi() {
  const ahora = Date.now();
  if (cacheApi && ahora - cacheApi.at < CACHE_MS) return cacheApi.datos;

  const metaRes = await fetch(
    `${API_BASE}?fields=sheets(properties(sheetId,title))&key=${encodeURIComponent(API_KEY)}`,
    { cache: "no-store" }
  );
  if (!metaRes.ok) throw new Error(`Sheets API ${metaRes.status}`);
  const meta = await metaRes.json();
  const hojas = (meta.sheets || [])
    .map((s) => s.properties)
    .filter((p) => p && p.title);

  const rangos = hojas.map((p) => `'${String(p.title).replace(/'/g, "''")}'!${RANGO}`);
  const query = rangos.map((r) => `ranges=${encodeURIComponent(r)}`).join("&");
  const res = await fetch(
    `${API_BASE}/values:batchGet?${query}&key=${encodeURIComponent(API_KEY)}`,
    { cache: "no-store" }
  );
  if (!res.ok) throw new Error(`Sheets API batch ${res.status}`);
  const data = await res.json();
  const porRango = new Map(
    (data.valueRanges || []).map((v) => [String(v.range || ""), v.values || []])
  );

  const items = hojas.flatMap((prop) => {
    const titulo = String(prop.title);
    const rango = `'${titulo.replace(/'/g, "''")}'!${RANGO}`;
    let valores = porRango.get(rango);
    if (!valores) {
      const buscado = titulo.replace(/'/g, "''");
      const entrada = [...porRango.entries()].find(([k]) => k.includes(buscado));
      valores = entrada?.[1] || [];
    }
    return parseRows(normalizarFilasApi(valores), String(prop.sheetId), titulo);
  });

  const datos = { items, hojas: hojas.map((p) => p.title), errors: [] };
  cacheApi = { at: ahora, datos };
  return datos;
}

async function cargarDesdeAppsScript() {
  const datos = await llamarAppsScript({ action: "prendas" });
  const imagenesLive = datos.imagenes || {};
  if (Object.keys(imagenesLive).length) aplicarImagenesAppsScript(imagenesLive);
  const items = [];
  const hojas = [];

  for (const hoja of datos.hojas || []) {
    const nombre = String(hoja?.nombre || "");
    const valores = normalizarFilasApi(hoja?.valores, 26);
    if (!valores.length) continue;
    const encontradas = parseRows(valores, String(hoja?.gid ?? ""), nombre).map((p) => {
      const info = imagenesLive[String(p.referencia || "").trim()];
      const urlImg = typeof info === "string" ? info : (info?.url || info?.alt || "");
      return urlImg && !p.imagen ? { ...p, imagen: urlImg } : p;
    });
    if (encontradas.length) {
      hojas.push(nombre);
      items.push(...encontradas);
    }
  }

  return { items, hojas };
}

async function cargarPrendasDesdeSheetInterno() {
  const local = LOCAL;
  const hojasLocales = HOJAS_LOCALES;
  let errorApi = "";

  // Preferimos Apps Script: lee el libro sin necesidad de hacerlo público
  // y sin exponer una API key en el navegador.
  if (CUADERNOS_URL) {
    try {
      const app = await cargarDesdeAppsScript();
      if (app.items.length) {
        const items = mergeDatos(local, app.items).map(normalizarPrenda);
        return { items, errors: [], origen: "apps-script", hojas: app.hojas };
      }
      errorApi = "Apps Script no devolvi? prendas del libro.";
    } catch (e) {
      errorApi = `Apps Script: ${e.message || e}`;
    }
    // Si Apps Script falla, seguimos con API/gviz como respaldo y, si nada
    // responde, mostramos la copia local en vez de dejar la pantalla vac?a.
  }

  if (API_KEY && Date.now() >= apiBloqueadaHasta) {
    try {
      const api = await cargarDesdeApi();
      if (api.items.length) {
        const items = mergeDatos(local, api.items).map(normalizarPrenda);
        return { items, errors: [], origen: "api", hojas: api.hojas };
      }
    } catch (e) {
      // Si la API falla, se usa la copia local + gviz.
      errorApi = String(e.message || e);
      if (/429|quota|rate limit|demasiadas/i.test(errorApi)) {
        apiBloqueadaHasta = Date.now() + CACHE_MS;
      }
    }
  }

  try {
    const results = await Promise.allSettled(
      GIDS_SEGUROS.map(async (gid) => {
        const res = await fetch(GVIZ(gid), { cache: "no-store" });
        if (!res.ok) throw new Error(`HTTP ${res.status} gid ${gid}`);
        const text = await res.text();
        return parseRows(parseGviz(text), gid);
      })
    );
    const live = results
      .flatMap((r) => (r.status === "fulfilled" ? r.value : []))
      .map(normalizarPrenda);
    const errors = results.filter((r) => r.status === "rejected").map((r) => String(r.reason));
    if (errorApi) errors.unshift(`API: ${errorApi}`);
    const items = mergeDatos(local, live);
    return {
      items,
      errors: items.length ? [] : errors,
      origen: items.length ? "excel-local" : "local",
      hojas: hojasLocales,
    };
  } catch (e) {
    return {
      items: local,
      errors: local.length ? [] : [errorApi ? `API: ${errorApi}` : String(e.message || e)],
      origen: local.length ? "excel-local" : "local",
      hojas: hojasLocales,
    };
  }
}

export async function cargarPrendasDesdeSheet() {
  invalidarImagenes();
  const resultado = await cargarPrendasDesdeSheetInterno();
  if (
    resultado &&
    resultado.items?.length &&
    (resultado.origen === "apps-script" || resultado.origen === "api")
  ) {
    guardarCatalogoCache(resultado.items, resultado.hojas);
  }
  return resultado;
}

export const SHEET_URL = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/edit?gid=${GIDS_SEGUROS[0]}#gid=${GIDS_SEGUROS[0]}`;
