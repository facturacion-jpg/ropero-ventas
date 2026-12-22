// Lee las fotos incrustadas directamente del Google Sheet del Ropero.
//
// Google Sheets permite exportar una sola pestaña a .xlsx con:
//   https://docs.google.com/spreadsheets/d/<ID>/export?format=xlsx&gid=<GID>
// Esa respuesta incluye las imágenes incrustadas (xl/media/*) y permite CORS,
// así que el navegador puede leerlas sin servidor, sin temporizadores y sin
// volver a implementar Apps Script. Cada vez que se recarga el catálogo (al
// abrir, volver a la pestaña, reconectar o cerrar un cuaderno) se consultan
// de nuevo las pestañas visibles, de modo que una foto recién montada aparece
// automáticamente.

import { SHEET_ID } from "./config.js";

const EXPORT_URL = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/export?format=xlsx`;

let estado = { mapa: {}, revision: 0 };
const oyentes = new Set();
const enVuelo = new Map(); // gid -> Promise<Map<ref,url>>
const porGid = new Map(); // gid -> Map<ref,url>
const hechas = new Set(); // gids ya leídos en esta carga del catálogo
const urlsViejas = [];

function notificar() {
  for (const cb of oyentes) cb();
}

function fusionar(entradas) {
  if (!entradas || !Object.keys(entradas).length) return;
  for (const [ref, url] of Object.entries(entradas)) {
    const previa = estado.mapa[ref];
    if (previa && previa !== url) urlsViejas.push(previa);
  }
  while (urlsViejas.length > 150) {
    const vieja = urlsViejas.shift();
    try { URL.revokeObjectURL(vieja); } catch { /* ignorar */ }
  }
  const mapa = { ...estado.mapa, ...entradas };
  estado = { mapa, revision: estado.revision + 1 };
  notificar();
}

export function suscribirImagenes(cb) {
  oyentes.add(cb);
  return () => oyentes.delete(cb);
}

export function getEstadoImagenes() {
  return estado;
}

// Se llama al recargar el Excel: permite volver a leer las pestañas, pero
// conserva las fotos ya visibles hasta que lleguen las nuevas (sin parpadeos).
export function invalidarImagenes() {
  enVuelo.clear();
  hechas.clear();
}

// Acepta el mapa que devuelve Apps Script ({ ref: { url, alt } o string }).
export function aplicarImagenesAppsScript(imagenes) {
  if (!imagenes || typeof imagenes !== "object") return;
  const entradas = {};
  for (const [ref, info] of Object.entries(imagenes)) {
    const url = typeof info === "string" ? info : (info?.url || info?.alt || "");
    if (ref && url) entradas[ref] = url;
  }
  fusionar(entradas);
}

function decodeXml(s) {
  return String(s ?? "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&amp;/g, "&");
}

function normalizarRuta(target, baseDir) {
  const p = decodeXml(target);
  if (p.startsWith("/")) return p.replace(/^\/+/, "");
  const out = [];
  for (const parte of (baseDir + "/" + p).split("/")) {
    if (parte === "" || parte === ".") continue;
    if (parte === "..") out.pop();
    else out.push(parte);
  }
  return out.join("/");
}

function leerZip(buf) {
  const bytes = new Uint8Array(buf);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let eocd = -1;
  const desde = Math.max(0, bytes.length - 65558);
  for (let i = bytes.length - 22; i >= desde; i--) {
    if (view.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error("XLSX sin directorio ZIP");

  const count = view.getUint16(eocd + 10, true);
  let off = view.getUint32(eocd + 16, true);
  const entries = new Map();
  const td = new TextDecoder();
  for (let i = 0; i < count; i++) {
    if (view.getUint32(off, true) !== 0x02014b50) break;
    const method = view.getUint16(off + 10, true);
    const compSize = view.getUint32(off + 20, true);
    const nameLen = view.getUint16(off + 28, true);
    const extraLen = view.getUint16(off + 30, true);
    const commentLen = view.getUint16(off + 32, true);
    const localOff = view.getUint32(off + 42, true);
    const name = td.decode(bytes.subarray(off + 46, off + 46 + nameLen));
    entries.set(name, { method, compSize, localOff });
    off += 46 + nameLen + extraLen + commentLen;
  }

  async function leer(nombre) {
    const e = entries.get(nombre);
    if (!e) return null;
    const lo = e.localOff;
    const nLen = view.getUint16(lo + 26, true);
    const xLen = view.getUint16(lo + 28, true);
    const inicio = lo + 30 + nLen + xLen;
    const raw = bytes.subarray(inicio, inicio + e.compSize);
    if (e.method === 0) return raw;
    if (typeof DecompressionStream === "undefined") throw new Error("Sin DecompressionStream");
    const flujo = new Blob([raw]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
    return new Uint8Array(await new Response(flujo).arrayBuffer());
  }

  return {
    nombres: [...entries.keys()],
    leer,
    texto: async (n) => {
      const b = await leer(n);
      return b ? td.decode(b) : "";
    },
  };
}

async function relsMap(zip, rutaXml) {
  const dir = rutaXml.replace(/\/[^/]+$/, "");
  const nombre = rutaXml.replace(/^.*\//, "");
  const xml = await zip.texto(`${dir}/_rels/${nombre}.rels`);
  const mapa = {};
  for (const m of (xml || "").matchAll(/<Relationship\b([^>]*)\/>/g)) {
    const id = /Id="([^"]+)"/.exec(m[1])?.[1];
    const target = /Target="([^"]+)"/.exec(m[1])?.[1];
    if (id && target) mapa[id] = normalizarRuta(target, dir);
  }
  return mapa;
}

function celdaACoords(ref) {
  const m = /^([A-Z]+)(\d+)$/.exec(String(ref || ""));
  if (!m) return null;
  let col = 0;
  for (const ch of m[1]) col = col * 26 + (ch.charCodeAt(0) - 64);
  return { col: col - 1, row: Number(m[2]) - 1 };
}

async function leerCeldas(zip, rutaSheet) {
  const sharedXml = await zip.texto("xl/sharedStrings.xml");
  const shared = [...(sharedXml || "").matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>/g)].map((m) =>
    decodeXml([...m[1].matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map((t) => t[1]).join(""))
  );
  const xml = await zip.texto(rutaSheet);
  const mapa = new Map();
  for (const m of (xml || "").matchAll(/<c\b([^>]*)\/>|<c\b([^>]*)>([\s\S]*?)<\/c>/g)) {
    const attrs = m[1] || m[2] || "";
    const body = m[3] || "";
    const coords = celdaACoords(/r="([^"]+)"/.exec(attrs)?.[1]);
    if (!coords) continue;
    const t = /t="([^"]+)"/.exec(attrs)?.[1] || "n";
    let valor = "";
    if (t === "inlineStr") {
      valor = decodeXml([...body.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map((x) => x[1]).join(""));
    } else {
      const v = /<v\b[^>]*>([\s\S]*?)<\/v>/.exec(body)?.[1] ?? "";
      valor = t === "s" ? (shared[Number(v)] || "") : decodeXml(v);
    }
    valor = String(valor).trim();
    if (valor) mapa.set(`${coords.row},${coords.col}`, valor);
  }
  return { xml, celdas: mapa };
}

function bloquesDePrenda(celdas) {
  const bloques = [];
  for (let r = 0; r < 400; r++) {
    for (const c of [1, 6, 11]) {
      if (String(celdas.get(`${r},${c}`) || "").toUpperCase() !== "DESCRIPCION DE LA PRENDA:") continue;
      let ref = "";
      for (let rr = r; rr < Math.min(r + 24, 400); rr++) {
        if (String(celdas.get(`${rr},${c}`) || "").toUpperCase() === "REF") {
          ref = String(celdas.get(`${rr},${c + 1}`) || "").trim();
          break;
        }
      }
      if (ref) bloques.push({ row: r, col: c, ref });
    }
  }
  return bloques;
}

function imagenesDelDrawing(xml, mapaRels) {
  const out = [];
  for (const m of (xml || "").matchAll(/<xdr:(twoCellAnchor|oneCellAnchor)([\s\S]*?)<\/xdr:\1>/g)) {
    const body = m[2];
    const from = /<xdr:from>([\s\S]*?)<\/xdr:from>/.exec(body)?.[1] || "";
    const col = Number(/<xdr:col>(\d+)<\/xdr:col>/.exec(from)?.[1] ?? -1);
    const row = Number(/<xdr:row>(\d+)<\/xdr:row>/.exec(from)?.[1] ?? -1);
    const ext = /<xdr:ext cx="(\d+)" cy="(\d+)"/.exec(body);
    // Descarta banners/logos anchos de la cabecera (no son fotos de prendas).
    if (ext && (Number(ext[1]) > 700000 || Number(ext[2]) > 700000)) continue;
    const embed = /r:embed="([^"]+)"/.exec(body)?.[1] || /r:link="([^"]+)"/.exec(body)?.[1];
    if (!embed) continue;
    const media = mapaRels[embed];
    if (!media) continue;
    out.push({ row, col, media });
  }
  return out;
}

function asignarRef(img, bloques) {
  if (!bloques.length) return null;
  const grupo = Math.floor(img.col / 5);
  const candidatos = bloques.filter((b) => Math.floor(b.col / 5) === grupo);
  const lista = candidatos.length ? candidatos : bloques;
  let mejor = null;
  let mejorCosto = Infinity;
  for (const b of lista) {
    // La foto de cada bloque se ancla 2 filas debajo del encabezado; los
    // bloques están ~20 filas aparte, así que se elige el más cercano.
    const costo = Math.abs(img.row - (b.row + 2)) + (img.col < b.col ? 3 : 0);
    if (costo < mejorCosto) { mejorCosto = costo; mejor = b; }
  }
  return mejor;
}

function mimeDe(bytes, nombre) {
  if (bytes[0] === 0x89 && bytes[1] === 0x50) return "image/png";
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return "image/jpeg";
  if (bytes[0] === 0x47 && bytes[1] === 0x49) return "image/gif";
  if (bytes[0] === 0x52 && bytes[1] === 0x49) return "image/webp";
  if (/\.jpe?g$/i.test(nombre)) return "image/jpeg";
  if (/\.gif$/i.test(nombre)) return "image/gif";
  if (/\.webp$/i.test(nombre)) return "image/webp";
  return "image/png";
}

async function extraerDeXlsx(buf) {
  const zip = leerZip(buf);
  const wbXml = await zip.texto("xl/workbook.xml");
  const wbRels = await relsMap(zip, "xl/workbook.xml");
  const hojasXml = [...(wbXml || "").matchAll(/<sheet\b([^>]*)\/>/g)];
  // El export con &gid= trae una sola hoja; sin gid trae todas.
  const rutas = hojasXml
    .map((m) => wbRels[/r:id="([^"]+)"/.exec(m[1])?.[1]])
    .filter((r) => r && zip.nombres.includes(r));
  const hojas = rutas.length ? rutas : zip.nombres.filter((n) => /^xl\/worksheets\/sheet\d+\.xml$/.test(n));

  const salida = {};
  for (const rutaSheet of hojas) {
    const { xml, celdas } = await leerCeldas(zip, rutaSheet);
    const bloques = bloquesDePrenda(celdas);
    if (!bloques.length) continue;
    const drawRid = /<drawing\b[^>]*r:id="([^"]+)"/.exec(xml)?.[1];
    if (!drawRid) continue;
    const rutaDrawing = (await relsMap(zip, rutaSheet))[drawRid];
    if (!rutaDrawing) continue;
    const drawingXml = await zip.texto(rutaDrawing);
    const imagenes = imagenesDelDrawing(drawingXml, await relsMap(zip, rutaDrawing));
    for (const img of imagenes) {
      const bloque = asignarRef(img, bloques);
      if (!bloque) continue;
      const ref = bloque.ref.trim();
      if (!ref || salida[ref]) continue;
      const bytes = await zip.leer(img.media);
      if (!bytes || bytes.length < 100) continue;
      const blob = new Blob([bytes], { type: mimeDe(bytes, img.media) });
      salida[ref] = URL.createObjectURL(blob);
    }
  }
  return salida;
}

// Descarga y lee las fotos de una pestaña (gid). Idempotente: una pestaña se
// lee una sola vez por carga del catálogo y nunca hay dos lecturas a la vez.
// Devuelve { [referencia]: objectURL }.
export async function asegurarImagenesHoja(gid) {
  const clave = String(gid ?? "").trim();
  if (!clave) return {};
  if (hechas.has(clave)) return porGid.get(clave) || {};
  if (enVuelo.has(clave)) return enVuelo.get(clave);

  const promesa = (async () => {
    try {
      const res = await fetch(`${EXPORT_URL}&gid=${encodeURIComponent(clave)}`, { cache: "no-store" });
      if (!res.ok) throw new Error(`Export Excel ${res.status}`);
      const buf = await res.arrayBuffer();
      const imagenes = await extraerDeXlsx(buf);
      porGid.set(clave, imagenes);
      hechas.add(clave);
      fusionar(imagenes);
      return imagenes;
    } catch {
      // Si falla, queda sin marcar para poder reintentar en la próxima apertura.
      return porGid.get(clave) || {};
    } finally {
      enVuelo.delete(clave);
    }
  })();

  enVuelo.set(clave, promesa);
  return promesa;
}

// Descarga el libro completo (todas las pestañas) solo si se pide explícitamente.
export async function asegurarImagenesLibro() {
  if (enVuelo.has("*")) return enVuelo.get("*");
  const promesa = (async () => {
    try {
      const res = await fetch(EXPORT_URL, { cache: "no-store" });
      if (!res.ok) throw new Error(`Export Excel ${res.status}`);
      const imagenes = await extraerDeXlsx(await res.arrayBuffer());
      fusionar(imagenes);
      return imagenes;
    } catch {
      return {};
    } finally {
      enVuelo.delete("*");
    }
  })();
  enVuelo.set("*", promesa);
  return promesa;
}
