import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Check, Lock, Save } from "lucide-react";
import CuadernoFicha, {
  crearFichaVacia,
  esFichaValida,
  normalizarFicha,
} from "./CuadernoFicha.jsx";

export const CUADERNOS = [
  ["compras", "Compras"],
  ["integracion", "Integración"],
  ["gerencia", "Gerencia"],
  ["diseno-gus", "Diseño Gustavo"],
  ["diseno-samara", "Diseño Samara"],
  ["diseno-yeny", "Diseño Yeny"],
  ["diseno-julitza", "Diseño Julitza"],
  ["diseno-alex", "Diseño Alex"],
  ["administradora", "Estefania (Administradora)"],
];

export function clavePrenda(prenda) {
  return JSON.stringify([String(prenda?.referencia || "").trim().toLowerCase(), String(prenda?.prenda || "").trim().toLowerCase()]);
}

export async function pedirCuadernos(body, opciones = {}) {
  const urlSheets = import.meta.env.VITE_CUADERNOS_URL;
  // Si hay URL de Google Apps Script configurada, usarla (funciona en cualquier hosting).
  if (urlSheets) {
    try {
      const r = await fetch(urlSheets, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const texto = await r.text();
      console.log("=== RESPUESTA SHEETS ===");
      console.log("status:", r.status);
      console.log("body:", texto);
      const datos = JSON.parse(texto);
      if (!datos || datos.ok !== true) {
        alert("Error del servicio: " + (datos?.error || "respuesta inválida") + " (status " + r.status + ")");
        throw new Error(datos?.error || "respuesta inválida");
      }
      return datos;
    } catch (fallo) {
      alert("Error conectando con Google Sheets: " + fallo.message);
      throw fallo;
    }
  }
  // En GitHub Pages sin URL configurada: usar almacenamiento local.
  if (typeof window !== "undefined" && window.location && !/^(localhost|127\.0\.0\.1)$/i.test(window.location.hostname)) {
    // fallback local
    const { pedirCuadernosLocal } = await import("../data/cuadernosLocal.js");
    return await pedirCuadernosLocal(body);
  }
  let respuesta;
  try {
    respuesta = await fetch(new URL("api/cuadernos.php", document.baseURI), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify(body),
    });
  } catch {
    try {
      const { pedirCuadernosLocal } = await import("../data/cuadernosLocal.js");
      return await pedirCuadernosLocal(body);
    } catch {
      throw new Error("No se pudo conectar con el servicio de cuadernos.");
    }
  }
  if (respuesta.status === 404 || respuesta.status === 405) {
    // Sin servicio PHP (GitHub Pages): usar almacenamiento local del navegador.
    try {
      const { pedirCuadernosLocal } = await import("../data/cuadernosLocal.js");
      return await pedirCuadernosLocal(body);
    } catch (fallo) {
      throw fallo;
    }
  }
  let datos;
  try {
    datos = await respuesta.json();
  } catch {
    throw new Error("El servicio de cuadernos devolvió una respuesta inválida.");
  }
  if (!respuesta.ok || !datos || datos.ok !== true) {
    const error = new Error(typeof datos?.error === "string" ? datos.error : "No se pudo completar la operación del cuaderno.");
    error.status = respuesta.status;
    throw error;
  }
  return datos;
}

export default function CuadernosPrivados({
  cuaderno,
  prenda,
  autorizado,
  cargandoSesion,
  errorSesion,
  actualizarSesion,
  registrarBorrador,
  registrarOcupado,
  registrarFlush,
}) {
  const [pin, setPin] = useState("");
  const [contenido, setContenido] = useState(null);
  const [draft, setDraft] = useState(() => crearFichaVacia(cuaderno));
  const [ocupado, setOcupado] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [guardado, setGuardado] = useState(false);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  const vigente = useRef(0);
  const ultimoContenidoRef = useRef(null);
  const ultimoDraftRef = useRef(draft);
  const temporizadorRef = useRef(null);
  const promesaGuardadoRef = useRef(null);
  const nombre = CUADERNOS.find(([id]) => id === cuaderno)?.[1] || "Cuaderno";
  const clave = clavePrenda(prenda);

  ultimoDraftRef.current = draft;

  const sucio = contenido !== null &&
    JSON.stringify(normalizarFicha(cuaderno, draft, true)) !== JSON.stringify(normalizarFicha(cuaderno, contenido, true));

  useLayoutEffect(() => {
    registrarBorrador(sucio);
    return () => registrarBorrador(false);
  }, [sucio, registrarBorrador]);

  useLayoutEffect(() => {
    registrarOcupado(ocupado || guardando);
    return () => registrarOcupado(false);
  }, [ocupado, guardando, registrarOcupado]);

  const ejecutarGuardado = useCallback(() => {
    if (temporizadorRef.current) {
      window.clearTimeout(temporizadorRef.current);
      temporizadorRef.current = null;
    }
    if (promesaGuardadoRef.current) return promesaGuardadoRef.current;
    if (ultimoContenidoRef.current === null) return Promise.resolve(true);

    const turno = vigente.current;
    const tarea = (async () => {
      setGuardando(true);
      setGuardado(false);
      setError("");
      let exito = true;
      try {
        while (vigente.current === turno) {
          const objetivo = normalizarFicha(cuaderno, ultimoDraftRef.current, true);
          const guardadoActual = normalizarFicha(cuaderno, ultimoContenidoRef.current, true);
          if (JSON.stringify(objetivo) === JSON.stringify(guardadoActual)) break;
          // Llamar al servicio (Google Sheets o local)
          try {
            const res = await pedirCuadernos({ action: "save", cuaderno, prenda: clave, ficha: objetivo });
            if (vigente.current !== turno) return false;
            ultimoContenidoRef.current = objetivo;
            setContenido(objetivo);
          } catch (fallo) {
            exito = false;
            if (vigente.current === turno) {
              setError(fallo.message || "Error guardando en el cuaderno.");
            }
          }
          if (vigente.current !== turno) return false;
        }
      } catch (fallo) {
        exito = false;
        if (vigente.current === turno) {
          setError(fallo.message || "Error guardando en el cuaderno.");
        }
      } finally {
        promesaGuardadoRef.current = null;
        if (vigente.current === turno) {
          setGuardando(false);
          if (exito) setGuardado(true);
        }
      }
      return exito;
    })();

    promesaGuardadoRef.current = tarea;
    return tarea;
  }, [cuaderno, clave, actualizarSesion, pedirCuadernos]);

  useEffect(() => {
    if (!registrarFlush) return;
    const flush = async () => {
      if (ocupado) return false;
      if (ultimoContenidoRef.current === null) return true;
      return ejecutarGuardado();
    };
    registrarFlush(flush);
    return () => registrarFlush(null);
  }, [registrarFlush, ejecutarGuardado, ocupado]);

  useEffect(() => {
    const turno = ++vigente.current;
    if (temporizadorRef.current) {
      window.clearTimeout(temporizadorRef.current);
      temporizadorRef.current = null;
    }
    promesaGuardadoRef.current = null;
    ultimoContenidoRef.current = null;
    const vacia = crearFichaVacia(cuaderno);
    ultimoDraftRef.current = vacia;
    setContenido(null);
    setDraft(vacia);
    setGuardando(false);
    setGuardado(false);
    setError("");
    setPin("");
    setOcupado(false);
    if (!autorizado || cargandoSesion) return () => { vigente.current++; };
    setOcupado(true);
    pedirCuadernos({ action: "read", cuaderno, prenda: clave })
      .then((datos) => {
        if (vigente.current !== turno) return;
        if (!esFichaValida(cuaderno, datos.ficha)) {
          throw new Error("El servicio devolvió una ficha inválida.");
        }
        const normalizada = normalizarFicha(cuaderno, datos.ficha, true);
        ultimoContenidoRef.current = normalizada;
        ultimoDraftRef.current = normalizada;
        setContenido(normalizada);
        setDraft(normalizada);
        // Restaurar notas libres si vienen del JSON guardado
        if (typeof normalizada.notasLibres === "string") {
          setNotasLibres(normalizada.notasLibres);
        }
      })
      .catch((fallo) => {
        if (vigente.current !== turno) return;
        if (fallo.status === 403) actualizarSesion({ autorizados: [], master: false });
        else setError(fallo.message);
      })
      .finally(() => { if (vigente.current === turno) setOcupado(false); });
    return () => { vigente.current++; };
  }, [cuaderno, clave, autorizado, cargandoSesion, revision]);

  useEffect(() => {
    // Sin autosave: solo se guarda al presionar el botón Guardar.
    return;
  }, [autorizado, contenido, sucio, draft, ejecutarGuardado]);

  const desbloquear = async (evento) => {
    evento.preventDefault();
    if (!/^\d{4,12}$/.test(pin)) {
      setError("El PIN debe contener entre 4 y 12 dígitos.");
      return;
    }
    const turno = vigente.current;
    registrarOcupado(true);
    setOcupado(true);
    setError("");
    try {
      const datos = await pedirCuadernos({ action: "unlock", cuaderno, pin });
      if (vigente.current !== turno) return;
      if (!Array.isArray(datos.autorizados) || typeof datos.master !== "boolean") throw new Error("La respuesta de autorización es inválida.");
      actualizarSesion(datos);
      setPin("");
      if (!datos.master && !datos.autorizados.includes(cuaderno)) setError("El cuaderno no quedó autorizado.");
    } catch (fallo) {
      if (vigente.current === turno) setError(fallo.message);
    } finally {
      if (vigente.current === turno) setOcupado(false);
    }
  };

  const descartar = () => {
    if (temporizadorRef.current) {
      window.clearTimeout(temporizadorRef.current);
      temporizadorRef.current = null;
    }
    const base = normalizarFicha(cuaderno, contenido, true);
    ultimoDraftRef.current = base;
    setDraft(base);
    setError("");
  };

  // --- NUEVO: estado para el panel de notas ---
  const [notasLibres, setNotasLibres] = useState("");
  const [mostrarNotas, setMostrarNotas] = useState(false);
  // -------------------

  return (
    <section aria-label={`Cuaderno ${nombre}`}>
      <div className="notebook-book">
        <div className="notebook-spine" aria-hidden="true" />
        <div className="notebook-page">
          <div className="page-head"><span>{nombre}</span><span>Privado</span></div>
          <div className="page-lines">
            {cargandoSesion ? <p className="page-empty" role="status">Consultando permisos…</p> : errorSesion ? (
              <p className="private-error" role="alert">{errorSesion}</p>
            ) : !autorizado ? (
              <form className="private-unlock" onSubmit={desbloquear}>
                <Lock size={22} aria-hidden="true" />
                <p>Introduce el PIN</p>
                <label htmlFor="cuaderno-pin">PIN (4 dijitos)</label>
                <input id="cuaderno-pin" type="password" inputMode="numeric" autoComplete="off" pattern="[0-9]{4,12}" minLength={4} maxLength={12} required value={pin} onChange={(e) => setPin(e.target.value)} disabled={ocupado} />
                <button className="action-btn primary" type="submit" disabled={ocupado}>{ocupado ? "Comprobando…" : "Desbloquear"}</button>
              </form>
            ) : ocupado && !contenido ? (
              <p className="page-empty" role="status">Cargando ficha…</p>
            ) : contenido ? (
              <CuadernoFicha
                cuaderno={cuaderno}
                ficha={draft}
                onChange={(nuevaFicha) => {
                  setGuardado(false);
                  ultimoDraftRef.current = nuevaFicha;
                  setDraft(nuevaFicha);
                }}
                disabled={ocupado}
              />
            ) : !ocupado && <button type="button" className="action-btn" onClick={() => setRevision((n) => n + 1)}>Reintentar lectura</button>}
            {error && <p className="private-error" role="alert">{error}</p>}
          </div>
        </div>
      </div>
      {autorizado && contenido && <div className="notebook-controls private-controls">
        <span className="autosave-status" role="status">
          {guardando
            ? "Guardando…"
            : sucio
              ? "Guardando automáticamente…"
              : guardado
                ? <><Check size={14} aria-hidden="true" /> Guardado en tu cuaderno</>
                : "Guardado automático activo"}
        </span>
        <div className="notebook-controls-right">
          {sucio && (
            <button type="button" className="action-btn" disabled={ocupado || guardando} onClick={descartar}>
              Descartar
            </button>
          )}
          <button type="button" className="action-btn primary" disabled={ocupado || guardando || (!sucio && !error)} onClick={() => ejecutarGuardado()}>
            <Save size={16} /> Guardar
          </button>
          {/* Botón de Notas flotante */}
          <button
            type="button"
            className="action-btn"
            style={{ marginLeft: "0.5rem" }}
            onClick={() => setMostrarNotas(true)}
          >
            Nota
          </button>
        </div>
      </div>}
      {/* Panel flotante de notas - amarillo pastel, sin azul }>
      {autorizado && contenido && mostrarNotas && (
        <div style={{
          position: "fixed",
          top: "12%",
          right: "1.25rem",
          width: "340px",
          background: "#FFFBEA",
          border: "1px solid #F2E6B8",
          borderRadius: "12px",
          padding: "1rem 1.1rem",
          boxShadow: "0 12px 32px rgba(120, 90, 30, .12)",
          zIndex: 1000,
          color: "#3B3420",
        }}>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: ".6rem" }}>
            <strong style={{ fontSize: ".95rem", color: "#3B3420" }}>Notas libres</strong>
            <button type="button" onClick={() => setMostrarNotas(false)} style={{ border: "0", background: "transparent", color: "#6B7280", fontSize: "1.1rem", padding: "2px 6px" }}>&times;</button>
          </div>
          <textarea
            value={notasLibres}
            onChange={(e) => setNotasLibres(e.target.value)}
            style={{
              width: "100%",
              minHeight: "160px",
              resize: "vertical",
              border: "1px solid #E8D9A0",
              borderRadius: "8px",
              padding: ".6rem .7rem",
              background: "#FFFDF2",
              color: "#3B3420",
              font: "inherit",
              marginBottom: ".5rem",
            }}
            placeholder="Escribe lo que quieras…"
          />
          <div style={{ display: "flex", justifyContent: "flex-end" }}>
            <button
              type="button"
              style={{
                marginTop: ".5rem",
                padding: ".4rem .8rem",
                fontSize: ".85rem",
              }}
              disabled={ocupado || guardando}
              onClick={() => ejecutarGuardado()}
            >
              Guardar
            </button>
          </div>
        </div>
      )}
    </section>
  );
}