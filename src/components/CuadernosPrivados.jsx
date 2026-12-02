import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Check, Lock, Save } from "lucide-react";
import CuadernoFicha, { crearFichaVacia, normalizarFicha } from "./CuadernoFicha.jsx";
import { CUADERNOS_URL, llamarAppsScript } from "../data/config.js";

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
  // Si hay Web App configurado, TODAS las operaciones van a Google Sheets.
  if (CUADERNOS_URL) {
    return await llamarAppsScript(body, opciones);
  }

  const { pedirCuadernosLocal } = await import("../data/cuadernosLocal.js");

  // En GitHub Pages no hay PHP: el respaldo es el almacenamiento del navegador.
  if (
    typeof window !== "undefined" &&
    window.location &&
    !/^(localhost|127\.0\.0\.1)$/i.test(window.location.hostname)
  ) {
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
    return await pedirCuadernosLocal(body);
  }
  // Sin PHP disponible (por ejemplo con `vite preview`) usamos el navegador.
  if (!respuesta.ok) {
    return await pedirCuadernosLocal(body);
  }
  let datos;
  try {
    datos = await respuesta.json();
  } catch {
    throw new Error("El servicio de cuadernos devolvió una respuesta inválida.");
  }
  if (!datos || datos.ok !== true) {
    const error = new Error(
      typeof datos?.error === "string"
        ? datos.error
        : "No se pudo completar la operación del cuaderno."
    );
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
  const [notasLibres, setNotasLibres] = useState("");
  const [mostrarNotas, setMostrarNotas] = useState(false);
  const vigente = useRef(0);
  const ultimoContenidoRef = useRef(null);
  const ultimoDraftRef = useRef(draft);
  const temporizadorRef = useRef(null);
  const promesaGuardadoRef = useRef(null);
  const nombre = CUADERNOS.find(([id]) => id === cuaderno)?.[1] || "Cuaderno";
  const clave = clavePrenda(prenda);
  const esLocal =
    typeof window !== "undefined" &&
    /^(localhost|127\.0\.0\.1)$/i.test(window.location.hostname);
  const usaNavegador = !CUADERNOS_URL && !esLocal;

  ultimoDraftRef.current = draft;

  const sucio =
    contenido !== null &&
    JSON.stringify(normalizarFicha(cuaderno, draft, true)) !==
      JSON.stringify(contenido);

  useLayoutEffect(() => {
    return () => registrarBorrador(false);
  }, []);

  useLayoutEffect(() => {
    return () => registrarOcupado(false);
  }, []);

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
        // Guarda la ficha real. Si el usuario sigue escribiendo mientras
        // se envía, el bucle vuelve a guardar la versión más reciente.
        while (vigente.current === turno) {
          const ficha = normalizarFicha(cuaderno, ultimoDraftRef.current, true);
          if (JSON.stringify(ficha) === JSON.stringify(ultimoContenidoRef.current)) break;

          try {
            await pedirCuadernos({
              action: "save",
              cuaderno,
              prenda: clave,
              ficha,
            });
          } catch (fallo) {
            exito = false;
            if (vigente.current === turno) {
              setError(fallo.message || "Error guardando.");
            }
            break;
          }

          if (vigente.current !== turno) return false;
          ultimoContenidoRef.current = ficha;
          setContenido(ficha);
        }
      } catch (fallo) {
        exito = false;
        if (vigente.current === turno) {
          setError(fallo.message || "Error guardando.");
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
  }, [cuaderno, clave]);

  useEffect(() => {
    if (!registrarFlush) return;
    const flush = async () => {
      if (ocupado) return false;
      return ejecutarGuardado();
    };
    registrarFlush(flush);
    return () => registrarFlush(null);
  }, [registrarFlush, ejecutarGuardado, ocupado]);

  // Mantiene informado a Notas para bloquear el cierre con cambios pendientes.
  useEffect(() => {
    registrarBorrador(sucio);
  }, [sucio, registrarBorrador]);

  useEffect(() => {
    registrarOcupado(ocupado || guardando);
  }, [ocupado, guardando, registrarOcupado]);

  // Guardado automático con un pequeño retraso después de escribir.
  useEffect(() => {
    if (!autorizado || contenido === null || !sucio) return;
    if (temporizadorRef.current) {
      window.clearTimeout(temporizadorRef.current);
    }
    temporizadorRef.current = window.setTimeout(() => {
      temporizadorRef.current = null;
      ejecutarGuardado();
    }, 800);
    return () => {
      if (temporizadorRef.current) {
        window.clearTimeout(temporizadorRef.current);
        temporizadorRef.current = null;
      }
    };
  }, [autorizado, contenido, sucio, draft, ejecutarGuardado]);

  useEffect(() => {
    const turno = ++vigente.current;
    if (temporizadorRef.current) {
      window.clearTimeout(temporizadorRef.current);
      temporizadorRef.current = null;
    }
    promesaGuardadoRef.current = null;
    ultimoContenidoRef.current = null;
    setContenido(null);
    setDraft(crearFichaVacia(cuaderno));
    setNotasLibres("");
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
        const ficha = normalizarFicha(cuaderno, datos.ficha, true);
        ultimoContenidoRef.current = ficha;
        setContenido(ficha);
        setDraft(ficha);
        setNotasLibres(typeof ficha.notasLibres === "string" ? ficha.notasLibres : "");
      })
      .catch((fallo) => {
        if (vigente.current !== turno) return;
        if (fallo.status === 403) actualizarSesion({ autorizados: [], master: false });
        else setError(fallo.message);
      })
      .finally(() => { if (vigente.current === turno) setOcupado(false); });
    return () => { vigente.current++; };
  }, [cuaderno, clave, autorizado, cargandoSesion, revision]);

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
    const base = ultimoContenidoRef.current || crearFichaVacia(cuaderno);
    ultimoDraftRef.current = base;
    setDraft(base);
    setNotasLibres(typeof base.notasLibres === "string" ? base.notasLibres : "");
    setGuardado(false);
    setError("");
  };

  return (
    <section aria-label={`Cuaderno ${nombre}`}>
      <div className="notebook-book">
        <div className="notebook-spine" aria-hidden="true" />
        <div className="notebook-page">
          <div className="page-head"><span>{nombre}</span><span>Privado</span></div>
          <div className="page-lines">
            {usaNavegador && (
              <p className="private-error" role="status">
                Modo local: los cambios se guardan solo en este navegador. Configura la URL del Web App de Apps Script en public/config.js para guardar en la hoja.
              </p>
            )}
            {cargandoSesion ? <p className="page-empty" role="status">Consultando permisos…</p> : errorSesion ? (
              <p className="private-error" role="alert">{errorSesion}</p>
            ) : !autorizado ? (
              <form className="private-unlock" onSubmit={desbloquear}>
                <Lock size={22} aria-hidden="true" />
                <p>Introduce el PIN</p>
                <label htmlFor="cuaderno-pin">PIN (4 a 12 dígitos)</label>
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
          {guardando ? "Guardando…" : sucio ? "Guardando automáticamente…" : guardado ? <><Check size={14} aria-hidden="true" /> Guardado en {CUADERNOS_URL ? "Google Sheets" : "este navegador"}</> : "Guardado automático activo"}
        </span>
        <div className="notebook-controls-right">
          {sucio && <button type="button" className="action-btn" disabled={ocupado || guardando} onClick={descartar}>Descartar</button>}
          <button type="button" className="action-btn primary" disabled={ocupado || guardando || (!sucio && !error)} onClick={() => ejecutarGuardado()}>
            <Save size={16} /> Guardar
          </button>
          <button type="button" className="action-btn" style={{ marginLeft: "0.5rem" }} onClick={() => setMostrarNotas(true)}>Nota</button>
        </div>
      </div>}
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
            <button type="button" onClick={() => setMostrarNotas(false)} style={{ border: "0", background: "transparent", color: "#6B7280", fontSize: "1.1rem", padding: "2px 6x" }}>&times;</button>
          </div>
          <textarea
            value={notasLibres}
            onChange={(e) => {
              const valor = e.target.value;
              setNotasLibres(valor);
              const nueva = { ...ultimoDraftRef.current, notasLibres: valor };
              ultimoDraftRef.current = nueva;
              setGuardado(false);
              setDraft(nueva);
            }}
            placeholder="Escribe lo que quieras…"
          />
          <div style={{ display: "flex", justifyContent: "flex-end" }}>
            <button type="button" style={{ marginTop: ".5rem", padding: ".4rem .8rem", fontSize: ".85rem" }} disabled={ocupado || guardando} onClick={() => ejecutarGuardado()}>Guardar</button>
          </div>
        </div>
      )}
    </section>
  );
}