// Extrae las imágenes incrustadas en un archivo .xlsx del Ropero y las
// vincula con la REFERENCIA de cada prenda.
//
// Uso:
//   node scripts/extraer_imagenes_excel.mjs "ruta/al/Excel.xlsx"
//   node scripts/extraer_imagenes_excel.mjs            (busca *.xlsx en la raíz)
//
// No requiere instalar paquetes: lee el .xlsx (ZIP) con Node puro.
// Actualiza:
//   - public/prendas/<REF>__excel.<ext>
//   - src/data/imagenes_excel.json
//   - src/data/prendas_excel.json (campo "imagen" de las prendas locales)

import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIR_IMG = path.join(ROOT, "public", "prendas");
const MAPA = path.join(ROOT, "src", "data", "imagenes_excel.json");
const PRENDAS = path.join(ROOT, "src", "data", "prendas_excel.json");

function readZip(file) {
  const buf = fs.readFileSync(file);
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65558); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error("El archivo no es un .xlsx válido (sin directorio ZIP).");
  const count = buf.readUInt16LE(eocd + 10);
  let off = buf.readUInt32LE(eocd + 16);
  const entries = new Map();
  for (let i = 0; i < count; i++) {
    if (buf.readUInt32LE(off) !== 0x02014b50) break;
    const method = buf.readUInt16LE(off + 10);
    const compSize = buf.readUInt32LE(off + 20);
    const nameLen = buf.readUInt16LE(off + 28);
    const extraLen = buf.readUInt16LE(off + 30);
    const commentLen = buf.readUInt16LE(off + 32);
    const localOff = buf.readUInt32LE(off + 42);
    const name = buf.toString("utf8", off + 46, off + 46 + nameLen);
    entries.set(name, { method, compSize, localOff });
    off += 46 + nameLen + extraLen + commentLen;
  }
  return {
    names: [...entries.keys()],
    read(name) {
      const e = entries.get(name);
      if (!e) return null;
      const lo = e.localOff;
      const nLen = buf.readUInt16LE(lo + 26);
      const xLen = buf.readUInt16LE(lo + 28);
      const start = lo + 30 + nLen + xLen;
      const raw = buf.subarray(start, start + e.compSize);
      return e.method === 0 ? raw : zlib.inflateRawSync(raw);
    },
  };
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
  let p = decodeXml(target);
  if (p.startsWith("/")) return p.replace(/^\/+/, "");
  const parts = (baseDir + "/" + p).split("/");
  const out = [];
  for (const part of parts) {
    if (part === "" || part === ".") continue;
    if (part === "..") out.pop();
    else out.push(part);
  }
  return out.join("/");
}

function extPorContenido(buf, nombre) {
  if (buf[0] === 0x89 && buf[1] === 0x50) return "png";
  if (buf[0] === 0xff && buf[1] === 0xd8) return "jpg";
  if (buf[0] === 0x47 && buf[1] === 0x49) return "gif";
  if (buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") return "webp";
  const ext = String(path.extname(nombre) || ".png").replace(/^\./, "").toLowerCase();
  return ext || "png";
}

function celdaACoords(ref) {
  const m = /^([A-Z]+)(\d+)$/.exec(String(ref || ""));
  if (!m) return null;
  let col = 0;
  for (const ch of m[1]) col = col * 26 + (ch.charCodeAt(0) - 64);
  return { col: col - 1, row: Number(m[2]) - 1 };
}

function leerSharedStrings(zip) {
  const xml = zip.read("xl/sharedStrings.xml")?.toString("utf8");
  if (!xml) return [];
  return [...xml.matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>/g)].map((m) =>
    decodeXml([...m[1].matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map((t) => t[1]).join(""))
  );
}

function leerCeldas(xml, shared) {
  const map = new Map(); // "r,c" -> string
  for (const m of xml.matchAll(/<c\b([^>]*)\/>|<c\b([^>]*)>([\s\S]*?)<\/c>/g)) {
    const attrs = m[1] || m[2] || "";
    const body = m[3] || "";
    const rAttr = /r="([^"]+)"/.exec(attrs)?.[1];
    const coords = celdaACoords(rAttr);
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
    if (valor) map.set(`${coords.row},${coords.col}`, valor);
  }
  return map;
}

function rels(zip, rutaXml) {
  const dir = path.posix.dirname(rutaXml);
  const rutaRels = path.posix.join(dir, "_rels", path.posix.basename(rutaXml) + ".rels");
  const xml = zip.read(rutaRels)?.toString("utf8");
  const map = new Map();
  if (!xml) return map;
  for (const m of xml.matchAll(/<Relationship\b([^>]*)\/>/g)) {
    const id = /Id="([^"]+)"/.exec(m[1])?.[1];
    const target = /Target="([^"]+)"/.exec(m[1])?.[1];
    if (id && target) map.set(id, normalizarRuta(target, dir));
  }
  return map;
}

function bloquesDePrenda(celdas) {
  const bloques = [];
  for (let r = 0; r < 400; r++) {
    for (const c of [1, 6, 11]) {
      if (String(celdas.get(`${r},${c}`) || "").trim().toUpperCase() !== "DESCRIPCION DE LA PRENDA:") continue;
      let ref = "";
      for (let rr = r; rr < Math.min(r + 24, 400); rr++) {
        if (String(celdas.get(`${rr},${c}`) || "").trim().toUpperCase() === "REF") {
          ref = String(celdas.get(`${rr},${c + 1}`) || "").trim();
          break;
        }
      }
      if (ref) bloques.push({ row: r, col: c, ref });
    }
  }
  return bloques;
}

function imagenesDelDrawing(zip, rutaDrawing) {
  const xml = zip.read(rutaDrawing)?.toString("utf8");
  if (!xml) return [];
  const mapaRels = rels(zip, rutaDrawing);
  const out = [];
  for (const m of xml.matchAll(/<xdr:(twoCellAnchor|oneCellAnchor)([\s\S]*?)<\/xdr:\1>/g)) {
    const body = m[2];
    const from = /<xdr:from>([\s\S]*?)<\/xdr:from>/.exec(body)?.[1] || "";
    const col = Number(/<xdr:col>(\d+)<\/xdr:col>/.exec(from)?.[1] ?? -1);
    const row = Number(/<xdr:row>(\d+)<\/xdr:row>/.exec(from)?.[1] ?? -1);
    const ext = /<xdr:ext cx="(\d+)" cy="(\d+)"/.exec(body);
    // Descarta banners/logos anchos de la cabecera (no son fotos de prendas).
    if (ext && (Number(ext[1]) > 700000 || Number(ext[2]) > 700000)) continue;
    const embed = /r:embed="([^"]+)"/.exec(body)?.[1] || /r:link="([^"]+)"/.exec(body)?.[1];
    if (!embed) continue;
    const media = mapaRels.get(embed);
    if (!media) continue;
    out.push({ row, col, media });
  }
  return out;
}

function asignarRef(img, bloques) {
  if (!bloques.length) return null;
  const grupo = Math.floor(img.col / 5);
  const mismos = bloques.filter((b) => Math.floor(b.col / 5) === grupo);
  const candidatos = mismos.length ? mismos : bloques;
  let mejor = null;
  let mejorCosto = Infinity;
  for (const b of candidatos) {
    // La foto de cada bloque se ancla 2 filas debajo de "DESCRIPCION DE LA PRENDA:".
    // Se elige el bloque más cercano (los bloques están ~20 filas aparte).
    const costo = Math.abs(img.row - (b.row + 2)) + (img.col < b.col ? 3 : 0);
    if (costo < mejorCosto) { mejorCosto = costo; mejor = b; }
  }
  return mejor;
}

function main() {
  const arg = process.argv[2];
  let archivo = arg;
  if (!archivo) {
    const candidatos = fs.readdirSync(ROOT).filter((f) => /\.xlsx$/i.test(f));
    if (!candidatos.length) {
      console.error("No se encontró ningún .xlsx en la raíz del proyecto.");
      console.error('Uso: node scripts/extraer_imagenes_excel.mjs "ruta/al/archivo.xlsx"');
      process.exit(1);
    }
    archivo = path.join(ROOT, candidatos[0]);
  }
  archivo = path.resolve(archivo);
  if (!fs.existsSync(archivo)) { console.error("No existe:", archivo); process.exit(1); }

  const zip = readZip(archivo);
  const shared = leerSharedStrings(zip);
  const wbXml = zip.read("xl/workbook.xml")?.toString("utf8") || "";
  const wbRels = rels(zip, "xl/workbook.xml");

  const mapa = JSON.parse(fs.readFileSync(MAPA, "utf8"));
  fs.mkdirSync(DIR_IMG, { recursive: true });

  let totalImgs = 0, vinculadas = 0, guardadas = 0, sinBloque = 0;
  const porRef = new Map();

  for (const m of wbXml.matchAll(/<sheet\b([^>]*)\/>/g)) {
    const attrs = m[1];
    const nombre = decodeXml(/name="([^"]+)"/.exec(attrs)?.[1] || "");
    const rid = /r:id="([^"]+)"/.exec(attrs)?.[1];
    const rutaSheet = wbRels.get(rid);
    if (!rutaSheet || !zip.names.includes(rutaSheet)) continue;

    const xml = zip.read(rutaSheet).toString("utf8");
    const celdas = leerCeldas(xml, shared);
    const bloques = bloquesDePrenda(celdas);
    const sheetRels = rels(zip, rutaSheet);
    const drawingRid = /<drawing\b[^>]*r:id="([^"]+)"/.exec(xml)?.[1];
    if (!drawingRid) continue;
    const rutaDrawing = sheetRels.get(drawingRid);
    if (!rutaDrawing) continue;

    const imagenes = imagenesDelDrawing(zip, rutaDrawing);
    totalImgs += imagenes.length;
    for (const img of imagenes) {
      const bloque = asignarRef(img, bloques);
      if (!bloque) { sinBloque++; continue; }
      const ref = bloque.ref.replace(/[\\/:*?"<>|]/g, "_");
      if (!porRef.has(ref)) porRef.set(ref, img.media);
    }
  }

  for (const [ref, media] of porRef) {
    const data = zip.read(media);
    if (!data || !data.length) continue;
    const ext = extPorContenido(data, media);
    const nombre = `${ref}__excel.${ext}`;
    const destino = path.join(DIR_IMG, nombre);
    fs.writeFileSync(destino, data);
    mapa[ref] = `/prendas/${nombre}`;
    guardadas++;
  }
  vinculadas = porRef.size;

  // Orden estable del mapa
  const ordenado = Object.fromEntries(Object.keys(mapa).sort().map((k) => [k, mapa[k]]));
  fs.writeFileSync(MAPA, JSON.stringify(ordenado, null, 2) + "\n", "utf8");

  // Actualiza también la copia local de prendas si existe
  if (fs.existsSync(PRENDAS)) {
    const prendas = JSON.parse(fs.readFileSync(PRENDAS, "utf8"));
    for (const p of prendas) {
      const ref = String(p.referencia ?? "").trim();
      if (ordenado[ref]) p.imagen = ordenado[ref];
    }
    fs.writeFileSync(PRENDAS, JSON.stringify(prendas, null, 2) + "\n", "utf8");
  }

  console.log(`Excel: ${archivo}`);
  console.log(`Imágenes incrustadas encontradas: ${totalImgs}`);
  console.log(`Referencias con imagen: ${vinculadas}`);
  console.log(`Archivos guardados en public/prendas: ${guardadas}`);
  console.log(`Imágenes sin bloque REF identificable: ${sinBloque}`);
  console.log(`Total entradas en imagenes_excel.json: ${Object.keys(ordenado).length}`);
}

main();
