import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Check, GripHorizontal, Lock, Save, StickyNote, X } from "lucide-react";
import CuadernoFicha, { crearFichaVacia, normalizarFicha } from "./CuadernoFicha.jsx";
import { CUADERNOS_URL, llamarAppsScript } from "../data/config.js";
import { autorizacionPorPin } from "../data/pines.js";

export const CUADERNOS = [
  ["compras", "Compras"],
  ["corte", "Corte"],
  ["integracion", "Integración"],
  ["costos", "Costos"],
  ["gerencia", "Gerencia"],
  ["diseno-gus", "Diseño Gustavo"],
  ["diseno-samara", "Diseño Samara"],
  ["diseno-yeny", "Diseño Yeny"],
  ["diseno-julitza", "Diseño Julitza"],
  ["diseno-alex", "Diseño Alex"],
  ["analista", "Analista"],
  ["administradora", "Estefania (Administradora)"],
];

export function clavePrenda(prenda) {
  return JSON.stringify([String(prenda?.referencia || "").trim().toLowerCase(), String(prenda?.prenda || "").trim().toLowerCase()]);
}

// Mantiene la ventana de notas dentro de la pantalla al arrastrarla.
function limitarPosicionNota(x, y, ancho, alto) {
  const margen = 8;
  const maxX = Math.max(margen, window.innerWidth - ancho - margen);
  const maxY = Math.max(margen, window.innerHeight - alto - margen);
  return {
    x: Math.min(Math.max(margen, x), maxX),
    y: Math.min(Math.max(margen, y), maxY),
  };
}

// Guarda una copia local de la última ficha leída. Así el cuaderno muestra su
// contenido al instante mientras Google Sheets confirma los datos.
const CACHE_FICHA = "ropero-cuaderno-ficha:";

function leerFichaCache(cuaderno, clave) {
  try {
    if (typeof localStorage === "undefined") return null;
    const crudo = localStorage.getItem(`${CACHE_FICHA}${cuaderno}:${clave}`);
    if (!crudo) return null;
    const datos = JSON.parse(crudo);
    return datos && typeof datos === "object" && !Array.isArray(datos) ? datos : null;
  } catch {
    return null;
  }
}

function guardarFichaCache(cuaderno, clave, ficha) {
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem(`${CACHE_FICHA}${cuaderno}:${clave}`, JSON.stringify(ficha));
  } catch {
    // El navegador puede tener el almacenamiento bloqueado o lleno.
  }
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
  const [posNota, setPosNota] = useState(null);
  const [arrastrandoNota, setArrastrandoNota] = useState(false);
  const notaRef = useRef(null);
  const arrastreNotaRef = useRef(null);
  const vigente = useRef(0);
  const ultimoContenidoRef = useRef(null);
  const ultimoDraftRef = useRef(draft);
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

  // Guarda únicamente cuando el usuario presiona "Guardar". No hay
  // temporizadores ni reintentos automáticos.
  const ejecutarGuardado = useCallback(() => {
    if (promesaGuardadoRef.current) return promesaGuardadoRef.current;
    if (ultimoContenidoRef.current === null) return Promise.resolve(false);

    const ficha = normalizarFicha(cuaderno, ultimoDraftRef.current, true);
    if (JSON.stringify(ficha) === JSON.stringify(ultimoContenidoRef.current)) {
      setGuardado(true);
      return Promise.resolve(true);
    }

    const turno = vigente.current;
    setGuardando(true);
    setGuardado(false);
    setError("");

    const tarea = (async () => {
      try {
        await pedirCuadernos({
          action: "save",
          cuaderno,
          prenda: clave,
          ficha,
        });
        if (vigente.current !== turno) return false;
        ultimoContenidoRef.current = ficha;
        setContenido(ficha);
        guardarFichaCache(cuaderno, clave, ficha);
        setGuardado(true);
        return true;
      } catch (fallo) {
        if (vigente.current === turno) {
          setError(fallo.message || "Error guardando.");
        }
        return false;
      } finally {
        promesaGuardadoRef.current = null;
        if (vigente.current === turno) setGuardando(false);
      }
    })();

    promesaGuardadoRef.current = tarea;
    return tarea;
  }, [cuaderno, clave]);

  // Al cerrar el cuaderno, solo espera un guardado que ya está en curso.
  useEffect(() => {
    if (!registrarFlush) return;
    const esperarGuardado = () => promesaGuardadoRef.current || Promise.resolve(true);
    registrarFlush(esperarGuardado);
    return () => registrarFlush(null);
  }, [registrarFlush]);

  // Mantiene informado a Notas para bloquear el cierre con cambios pendientes.
  useEffect(() => {
    registrarBorrador(sucio);
  }, [sucio, registrarBorrador]);

  useEffect(() => {
    registrarOcupado(ocupado || guardando);
  }, [ocupado, guardando, registrarOcupado]);

  // Posiciona la ventana de notas la primera vez que se abre y la mantiene
  // visible si cambia el tamaño de la pantalla.
  useLayoutEffect(() => {
    if (!mostrarNotas) return;
    const el = notaRef.current;
    if (!el) return;
    const ancho = el.offsetWidth || 340;
    const alto = el.offsetHeight || 260;
    setPosNota((prev) =>
      prev
        ? limitarPosicionNota(prev.x, prev.y, ancho, alto)
        : limitarPosicionNota(
            window.innerWidth - ancho - 20,
            Math.max(12, window.innerHeight * 0.12),
            ancho,
            alto
          )
    );
  }, [mostrarNotas]);

  useEffect(() => {
    if (!mostrarNotas) return;
    const alRedimensionar = () => {
      const el = notaRef.current;
      if (!el) return;
      setPosNota((prev) =>
        prev ? limitarPosicionNota(prev.x, prev.y, el.offsetWidth, el.offsetHeight) : prev
      );
    };
    window.addEventListener("resize", alRedimensionar);
    return () => window.removeEventListener("resize", alRedimensionar);
  }, [mostrarNotas]);

  const empezarArrastreNota = (evento) => {
    if (evento.button !== 0) return;
    if (evento.target.closest("button, textarea, input, a")) return;
    const el = notaRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    arrastreNotaRef.current = {
      puntero: evento.pointerId,
      dx: evento.clientX - rect.left,
      dy: evento.clientY - rect.top,
    };
    setArrastrandoNota(true);
    evento.currentTarget.setPointerCapture?.(evento.pointerId);
    evento.preventDefault();
  };

  const moverArrastreNota = (evento) => {
    const arrastre = arrastreNotaRef.current;
    const el = notaRef.current;
    if (!arrastre || !el || arrastre.puntero !== evento.pointerId) return;
    setPosNota(
      limitarPosicionNota(
        evento.clientX - arrastre.dx,
        evento.clientY - arrastre.dy,
        el.offsetWidth,
        el.offsetHeight
      )
    );
  };

  const terminarArrastreNota = (evento) => {
    if (!arrastreNotaRef.current) return;
    arrastreNotaRef.current = null;
    setArrastrandoNota(false);
    try {
      evento.currentTarget.releasePointerCapture?.(evento.pointerId);
    } catch {
      // El puntero pudo haberse liberado antes.
    }
  };

  // Permite mover la ventana con el teclado (flechas) cuando el encabezado
  // tiene el foco.
  const moverNotaConTeclado = (evento) => {
    const paso = evento.shiftKey ? 48 : 16;
    const desplazamiento = {
      ArrowUp: [0, -paso],
      ArrowDown: [0, paso],
      ArrowLeft: [-paso, 0],
      ArrowRight: [paso, 0],
    }[evento.key];
    if (!desplazamiento) return;
    const el = notaRef.current;
    if (!el) return;
    evento.preventDefault();
    evento.stopPropagation();
    const rect = el.getBoundingClientRect();
    setPosNota(
      limitarPosicionNota(
        rect.left + desplazamiento[0],
        rect.top + desplazamiento[1],
        el.offsetWidth,
        el.offsetHeight
      )
    );
  };

  useEffect(() => {
    const turno = ++vigente.current;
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
    // Muestra de inmediato la última copia guardada en este navegador.
    const cache = leerFichaCache(cuaderno, clave);
    if (cache) {
      const fichaCache = normalizarFicha(cuaderno, cache, true);
      ultimoContenidoRef.current = fichaCache;
      setContenido(fichaCache);
      setDraft(fichaCache);
      setNotasLibres(typeof fichaCache.notasLibres === "string" ? fichaCache.notasLibres : "");
    }
    setOcupado(true);
    pedirCuadernos({ action: "read", cuaderno, prenda: clave })
      .then((datos) => {
        if (vigente.current !== turno) return;
        const ficha = normalizarFicha(cuaderno, datos.ficha, true);
        ultimoContenidoRef.current = ficha;
        setContenido(ficha);
        setDraft(ficha);
        setNotasLibres(typeof ficha.notasLibres === "string" ? ficha.notasLibres : "");
        guardarFichaCache(cuaderno, clave, ficha);
      })
      .catch((fallo) => {
        if (vigente.current !== turno) return;
        if (fallo.status === 403) actualizarSesion({ autorizados: [], master: false });
        else setError(fallo.message);
      })
      .finally(() => { if (vigente.current === turno) setOcupado(false); });
    return () => { vigente.current++; };
  }, [cuaderno, clave, autorizado, cargandoSesion, revision]);

  // El PIN se valida en el navegador: es instantáneo y no depende de la red.
  const desbloquear = (evento) => {
    evento.preventDefault();
    const resultado = autorizacionPorPin(cuaderno, pin);
    if (!resultado.ok) {
      setError(resultado.error);
      return;
    }
    setError("");
    setPin("");
    actualizarSesion({
      autorizados: resultado.autorizados,
      master: resultado.master,
    });
  };

  const descartar = () => {
    const base = ultimoContenidoRef.current || crearFichaVacia(cuaderno);
    ultimoDraftRef.current = base;
    setDraft(base);
    setNotasLibres(typeof base.notasLibres === "string" ? base.notasLibres : "");
    setGuardado(false);
    setError("");
  };

  return (
    <section aria-label={`Cuaderno ${nombre}`} data-cuaderno={cuaderno}>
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
                <small className="private-hint">Cada área usa su PIN. Gerencia, Administradora y Analista abren todos.</small>
              </form>
            ) : ocupado && !contenido ? (
              <>
                <p className="page-empty" role="status">Cargando datos guardados…</p>
                <CuadernoFicha
                  cuaderno={cuaderno}
                  ficha={draft}
                  onChange={() => {}}
                  disabled
                />
              </>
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
          {ocupado ? "Actualizando…" : guardando ? "Guardando…" : sucio ? "Cambios sin guardar" : guardado ? <><Check size={14} aria-hidden="true" /> Guardado en {CUADERNOS_URL ? "Google Sheets" : "este navegador"}</> : "Presiona Guardar para guardar los cambios"}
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
        <div
          ref={notaRef}
          className={`note-float${arrastrandoNota ? " is-dragging" : ""}`}
          style={posNota ? { left: posNota.x, top: posNota.y, right: "auto", bottom: "auto" } : undefined}
          role="dialog"
          aria-label="Notas libres"
          onKeyDown={(evento) => {
            if (evento.key === "Escape") {
              evento.stopPropagation();
              setMostrarNotas(false);
            }
          }}
        >
          <div
            className="note-float-head"
            title="Arrastra para mover · o usa las flechas"
            role="button"
            tabIndex={0}
            aria-label="Mover ventana de notas"
            onPointerDown={empezarArrastreNota}
            onPointerMove={moverArrastreNota}
            onPointerUp={terminarArrastreNota}
            onPointerCancel={terminarArrastreNota}
            onKeyDown={moverNotaConTeclado}
          >
            <span className="note-float-icon" aria-hidden="true"><StickyNote size={18} /></span>
            <div className="note-float-title">
              <strong>Notas libres</strong>
              <span>Arrastra esta ventana · se guarda con el botón Guardar</span>
            </div>
            <GripHorizontal className="note-float-grip" size={18} aria-hidden="true" />
            <button type="button" className="note-float-close" onClick={() => setMostrarNotas(false)} aria-label="Cerrar notas">
              <X size={16} />
            </button>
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
            placeholder="Escribe aquí tus notas…"
            aria-label="Notas libres de la prenda"
            disabled={ocupado}
          />
          <div className="note-float-actions">
            <span className="note-float-meta">
              {notasLibres.trim() ? `${notasLibres.length} caracteres` : "Sin notas todavía"}
            </span>
            <button
              type="button"
              className="action-btn primary"
              disabled={ocupado || guardando}
              onClick={() => ejecutarGuardado()}
            >
              <Save size={14} /> Guardar
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
