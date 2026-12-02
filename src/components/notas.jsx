import { useCallback, useEffect, useRef, useState } from "react";
import { BookOpen, X } from "lucide-react";
import CuadernosPrivados, { CUADERNOS, clavePrenda, pedirCuadernos } from "./CuadernosPrivados.jsx";

const PRIMER_CUADERNO = CUADERNOS[0][0];

export default function Notas({ prenda, cuadernoAbierto, setCuadernoAbierto }) {
  const [seleccion, setSeleccion] = useState(PRIMER_CUADERNO);
  const [sesion, setSesion] = useState({ autorizados: [], master: false });
  const [prendaModal, setPrendaModal] = useState(prenda);
  const [cargandoSesion, setCargandoSesion] = useState(false);
  const [errorSesion, setErrorSesion] = useState("");
  const [intentoSesion, setIntentoSesion] = useState(0);
  const borradorPrivado = useRef(false);
  const ocupadoPrivado = useRef(false);
  const flushGuardado = useRef(null);
  const saliendo = useRef(false);
  const cuadernoRef = useRef(false);
  const bloqueoPendiente = useRef(Promise.resolve());
  const registrarBorrador = useCallback((valor) => { borradorPrivado.current = valor; }, []);
  const registrarOcupado = useCallback((valor) => { ocupadoPrivado.current = valor; }, []);
  const registrarFlush = useCallback((fn) => { flushGuardado.current = fn; }, []);

  const bloquearSesion = useCallback(() => {
    const bloqueo = bloqueoPendiente.current.then(() => pedirCuadernos({ action: "lock" }, { keepalive: true }));
    bloqueoPendiente.current = bloqueo.catch(() => {});
    return bloqueo;
  }, []);

  useEffect(() => {
    if (!cuadernoAbierto) return;
    let vigente = true;
    setCargandoSesion(true);
    setErrorSesion("");
    bloquearSesion()
      .then(() => {
        if (vigente) setSesion({ autorizados: [], master: false });
      })
      .catch((error) => { if (vigente) setErrorSesion(error.message); })
      .finally(() => { if (vigente) setCargandoSesion(false); });
    return () => { vigente = false; };
  }, [cuadernoAbierto, intentoSesion, bloquearSesion]);

  useEffect(() => {
    if (cuadernoRef.current && !cuadernoAbierto) {
      setSeleccion(PRIMER_CUADERNO);
      setSesion({ autorizados: [], master: false });
      bloquearSesion().catch(() => {});
    }
    cuadernoRef.current = cuadernoAbierto;
  }, [cuadernoAbierto, bloquearSesion]);

  useEffect(() => () => {
    if (cuadernoRef.current) bloquearSesion().catch(() => {});
  }, [bloquearSesion]);

  useEffect(() => {
    if (!cuadernoAbierto) return;
    const atraparFoco = (evento) => {
      if (evento.key !== "Tab") return;
      const modal = document.querySelector(".notebook-modal");
      const controles = modal?.querySelectorAll('button:not(:disabled), input:not(:disabled), textarea:not(:disabled), [href], [tabindex]:not([tabindex="-1"])');
      if (!controles?.length) return;
      const primero = controles[0];
      const ultimo = controles[controles.length - 1];
      if (evento.shiftKey && (document.activeElement === primero || !modal.contains(document.activeElement))) {
        evento.preventDefault();
        ultimo.focus();
      } else if (!evento.shiftKey && (document.activeElement === ultimo || !modal.contains(document.activeElement))) {
        evento.preventDefault();
        primero.focus();
      }
    };
    const modal = document.querySelector(".notebook-modal");
    const focoAnterior = document.activeElement;
    modal?.querySelector('button:not(:disabled)')?.focus();
    document.addEventListener("keydown", atraparFoco);
    return () => {
      document.removeEventListener("keydown", atraparFoco);
      focoAnterior?.focus?.();
    };
  }, [cuadernoAbierto]);

  useEffect(() => {
    if (!cuadernoAbierto) return;
    const advertir = (evento) => {
      if (borradorPrivado.current) {
        evento.preventDefault();
        evento.returnValue = "";
      }
    };
    const bloquearAlSalir = () => {
      pedirCuadernos({ action: "lock" }, { keepalive: true }).catch(() => {});
    };
    window.addEventListener("beforeunload", advertir);
    window.addEventListener("pagehide", bloquearAlSalir);
    return () => {
      window.removeEventListener("beforeunload", advertir);
      window.removeEventListener("pagehide", bloquearAlSalir);
    };
  }, [cuadernoAbierto]);

  const confirmarSalida = async () => {
    if (saliendo.current) return false;
    saliendo.current = true;
    try {
      if (flushGuardado.current && borradorPrivado.current) {
        const ok = await flushGuardado.current();
        if (ok) return true;
        return window.confirm("No se pudieron guardar los cambios pendientes. ¿Deseas salir y descartarlos?");
      }
      if (ocupadoPrivado.current) {
        if (flushGuardado.current) {
          const ok = await flushGuardado.current();
          if (ok) return true;
        }
        window.alert("Espera a que termine la operación del cuaderno.");
        return false;
      }
      return !borradorPrivado.current || window.confirm("Hay cambios sin guardar. ¿Deseas descartarlos?");
    } finally {
      saliendo.current = false;
    }
  };

  const cambiarCuaderno = async (id) => {
    if (id === seleccion || !(await confirmarSalida())) return;
    borradorPrivado.current = false;
    if (clavePrenda(prendaModal) !== clavePrenda(prenda)) setPrendaModal(prenda);
    setSeleccion(id);
  };

  const cerrarCuaderno = async () => {
    if (!(await confirmarSalida())) return;
    borradorPrivado.current = false;
    bloquearSesion().catch(() => {});
    cuadernoRef.current = false;
    setCuadernoAbierto(false);
    setSeleccion(PRIMER_CUADERNO);
    setSesion({ autorizados: [], master: false });
  };

  useEffect(() => {
    if (cuadernoAbierto && clavePrenda(prendaModal) !== clavePrenda(prenda) && (borradorPrivado.current || ocupadoPrivado.current)) return;
    setPrendaModal(prenda);
  }, [prenda?.id, clavePrenda(prenda)]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!cuadernoAbierto) return;
    const overflow = document.body.style.overflow;
    const padding = document.body.style.paddingRight;
    const scrollbar = window.innerWidth - document.documentElement.clientWidth;
    document.body.style.overflow = "hidden";
    if (scrollbar > 0) document.body.style.paddingRight = `${scrollbar}px`;
    return () => {
      document.body.style.overflow = overflow;
      document.body.style.paddingRight = padding;
    };
  }, [cuadernoAbierto]);

  const abrirCuaderno = () => {
    setPrendaModal(prenda);
    setSeleccion(PRIMER_CUADERNO);
    setCuadernoAbierto(true);
  };

  if (!prenda) {
    return (
      <section className="card notes-card">
        <div className="notes-left">
          <h2>Cuadernos</h2>
          <p className="note-text muted">No hay una prenda seleccionada.</p>
        </div>
      </section>
    );
  }

  return (
    <section className="card notes-card">
      <div className="notes-left">
        <div className="notes-title-row">
          <h2>Cuadernos</h2>
        </div>
        <p className="note-text muted">Las notas se escriben y guardan directamente dentro del cuaderno privado de cada área.</p>
      </div>

      <div className="notes-actions">
        <button type="button" className="action-btn notebook-btn" onClick={abrirCuaderno}>
          <BookOpen size={16} /> Abrir cuaderno
        </button>
      </div>

      {cuadernoAbierto && (
        <div className="modal-overlay notebook-overlay" role="presentation" onClick={cerrarCuaderno}>
          <div className="notebook-modal" data-cuaderno={seleccion} onClick={(e) => e.stopPropagation()} onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); cerrarCuaderno(); } }} role="dialog" aria-modal="true" aria-label="Cuaderno de notas">
            <div className="notebook-top">
              <div>
                <div className="notebook-kicker">Cuadernos privados</div>
                <h3>{prendaModal?.prenda}</h3>
                <p>{prendaModal?.referencia} · {prendaModal?.color}</p>
              </div>
              <div className="notebook-top-actions">
                <span className="notebook-lock">Cuaderno privado</span>
                <button type="button" className="icon-btn sm" onClick={cerrarCuaderno} aria-label="Cerrar cuaderno">
                  <X size={18} />
                </button>
              </div>
            </div>

            {clavePrenda(prendaModal) !== clavePrenda(prenda) && (
              <div className="private-error" role="alert">
                La prenda seleccionada cambió. El cuaderno conserva la prenda anterior para proteger tu borrador.{" "}
                <button type="button" className="action-btn" onClick={async () => { if (await confirmarSalida()) { borradorPrivado.current = false; setPrendaModal(prenda); } }}>
                  Cambiar de prenda
                </button>
              </div>
            )}

            <div className="notebook-layout">
              <nav className="notebook-menu" aria-label="Seleccionar cuaderno">
                {CUADERNOS.map(([id, nombre]) => (
                  <button type="button" key={id} data-cuaderno={id} className={`notebook-menu-button ${seleccion === id ? "active" : ""}`} aria-current={seleccion === id ? "page" : undefined} onClick={() => cambiarCuaderno(id)}>{nombre}</button>
                ))}
              </nav>
              <div className="notebook-content">
                {errorSesion && <button type="button" className="action-btn private-retry" onClick={() => setIntentoSesion((n) => n + 1)}>Reintentar sesión</button>}
                <CuadernosPrivados
                  key={`${seleccion}:${clavePrenda(prendaModal)}`}
                  cuaderno={seleccion}
                  prenda={prendaModal}
                  autorizado={sesion.master || sesion.autorizados.includes(seleccion)}
                  cargandoSesion={cargandoSesion}
                  errorSesion={errorSesion}
                  actualizarSesion={setSesion}
                  registrarBorrador={registrarBorrador}
                  registrarOcupado={registrarOcupado}
                  registrarFlush={registrarFlush}
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}