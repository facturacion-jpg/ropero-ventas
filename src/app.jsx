import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Header from "./components/header.jsx";
import CarruselPrendas from "./components/CarruselPrendas.jsx";
import Referencias from "./components/referencias.jsx";
import Notas from "./components/notas.jsx";
import Ropero from "./components/Ropero.jsx";
import { prendas as prendasIniciales } from "./data/prendas.js";
import {
  cargarPrendasDesdeSheet,
  hojasLocales,
  HAY_COPIA_LOCAL,
  prendasLocales,
  SHEET_URL,
} from "./data/sheet.js";
import {
  asegurarImagenesHoja,
  getEstadoImagenes,
  suscribirImagenes,
} from "./data/imagenesSheet.js";

export default function App() {
  const [busqueda, setBusqueda] = useState("");
  const [indice, setIndice] = useState(0);
  const [prendas, setPrendas] = useState(() =>
    HAY_COPIA_LOCAL ? prendasLocales() : prendasIniciales
  );
  const [hojas, setHojas] = useState(hojasLocales);
  const [cuadernoAbierto, setCuadernoAbierto] = useState(false);
  const [roperoAbierto, setRoperoAbierto] = useState(false);
  const [pausaHasta, setPausaHasta] = useState(0);
  const [segundosPausa, setSegundosPausa] = useState(0);
  const [cargando, setCargando] = useState(false);
  const [origen, setOrigen] = useState(HAY_COPIA_LOCAL ? "excel-local" : "local");
  const [errorCarga, setErrorCarga] = useState("");
  const { mapa: imagenesLive, revision: revisionImagenes } = useSyncExternalStore(
    suscribirImagenes,
    getEstadoImagenes
  );
  const cuadernoAbiertoRef = useRef(cuadernoAbierto);
  const cargaEnCursoRef = useRef(false);
  const [tema, setTema] = useState(() => {
    try {
      const guardado = localStorage.getItem("ropero-tema");
      return ["light", "dark", "system"].includes(guardado) ? guardado : "system";
    } catch {
      return "system";
    }
  });

  useEffect(() => {
    const media = window.matchMedia?.("(prefers-color-scheme: dark)");
    const aplicar = () => {
      const oscuro = tema === "dark" || (tema === "system" && media?.matches);
      document.documentElement.dataset.theme = oscuro ? "dark" : "light";
    };
    aplicar();
    if (!media?.addEventListener) return;
    media.addEventListener("change", aplicar);
    return () => media.removeEventListener("change", aplicar);
  }, [tema]);

  useEffect(() => {
    try {
      localStorage.setItem("ropero-tema", tema);
    } catch {
      // almacenamiento no disponible
    }
  }, [tema]);

  useEffect(() => {
    cuadernoAbiertoRef.current = cuadernoAbierto;
  }, [cuadernoAbierto]);

  useEffect(() => {
    if (!pausaHasta) {
      setSegundosPausa(0);
      return;
    }
    const actualizar = () => {
      const restante = Math.max(0, Math.ceil((pausaHasta - Date.now()) / 1000));
      setSegundosPausa(restante);
      if (restante === 0) setPausaHasta(0);
    };
    actualizar();
    const id = window.setInterval(actualizar, 250);
    return () => window.clearInterval(id);
  }, [pausaHasta]);

  useEffect(() => {
    let vivo = true;

    const cargar = async ({ silencioso = false, mostrarCargando = !silencioso } = {}) => {
      // Evita lecturas simult?neas (focus + visibilitychange + reconexi?n).
      if (cargaEnCursoRef.current) return;
      // No interrumpimos al usuario mientras escribe en un cuaderno.
      if (cuadernoAbiertoRef.current && silencioso) return;

      cargaEnCursoRef.current = true;
      try {
        if (mostrarCargando) setCargando(true);
        const { items, errors, origen: origenDatos, hojas: hojasDatos } = await cargarPrendasDesdeSheet();
        if (!vivo) return;

        if (Array.isArray(hojasDatos) && hojasDatos.length) setHojas(hojasDatos);

        if (Array.isArray(items) && items.length) {
          setPrendas((prev) => {
            // Conserva notas editadas en memoria y evita reinicios visuales.
            const notasPrevias = new Map(
              (prev || []).map((p) => [String(p.id || p.referencia), p.nota])
            );
            const siguiente = items.map((it) => {
              const key = String(it.id || it.referencia);
              const notaPrevia = notasPrevias.get(key);
              if (Array.isArray(notaPrevia) && notaPrevia.length) {
                return { ...it, nota: notaPrevia };
              }
              return it;
            });

            // Si no cambi? nada relevante, no forzamos un re-render.
            const mismoContenido =
              prev.length === siguiente.length &&
              prev.every((p, i) => {
                const n = siguiente[i];
                return (
                  String(p.id || p.referencia) === String(n.id || n.referencia) &&
                  String(p.referencia || "") === String(n.referencia || "") &&
                  String(p.refInterna || "") === String(n.refInterna || "") &&
                  String(p.prenda || "") === String(n.prenda || "") &&
                  String(p.color || "") === String(n.color || "") &&
                  String(p.tallas || "") === String(n.tallas || "") &&
                  String(p.inventario || "") === String(n.inventario || "") &&
                  String(p.imagen || "") === String(n.imagen || "") &&
                  String(p.hoja || "") === String(n.hoja || "")
                );
              });
            return mismoContenido ? prev : siguiente;
          });

          setOrigen(origenDatos || "local");
          // No reiniciamos el ?ndice en recargas autom?ticas para no "saltar" la prenda.
          if (!silencioso) setIndice(0);
          setErrorCarga(silencioso ? "" : (errors?.[0] || ""));
        } else if (!silencioso && errors?.length) {
          setErrorCarga(errors[0]);
        }
      } catch (e) {
        if (vivo && !silencioso) setErrorCarga(String(e.message || e));
      } finally {
        cargaEnCursoRef.current = false;
        if (vivo && mostrarCargando) setCargando(false);
      }
    };

    // Carga inicial: muestra copia local al instante y confirma con el Excel.
    cargar({ silencioso: false, mostrarCargando: !HAY_COPIA_LOCAL });

    // Sin temporizador: se actualiza autom?ticamente al volver a la pesta?a/app
    // o cuando vuelve la conexi?n. Esto evita recargas constantes y parpadeos.
    const alVolver = () => {
      if (document.visibilityState === "visible") {
        cargar({ silencioso: true, mostrarCargando: false });
      }
    };
    const alReconectar = () => cargar({ silencioso: true, mostrarCargando: false });

    document.addEventListener("visibilitychange", alVolver);
    window.addEventListener("focus", alVolver);
    window.addEventListener("online", alReconectar);

    return () => {
      vivo = false;
      document.removeEventListener("visibilitychange", alVolver);
      window.removeEventListener("focus", alVolver);
      window.removeEventListener("online", alReconectar);
    };
  }, []);

  // Cuando se cierra el cuaderno, aplicamos la ?ltima versi?n del Excel.
  useEffect(() => {
    if (cuadernoAbierto) return;
    if (!HAY_COPIA_LOCAL) return;
    let cancelado = false;
    const recargar = async () => {
      if (cancelado || cargaEnCursoRef.current) return;
      cargaEnCursoRef.current = true;
      try {
        const { items, origen: origenDatos, hojas: hojasDatos } = await cargarPrendasDesdeSheet();
        if (cancelado) return;
        if (Array.isArray(hojasDatos) && hojasDatos.length) setHojas(hojasDatos);
        if (Array.isArray(items) && items.length) {
          setPrendas((prev) => {
            const notasPrevias = new Map((prev || []).map((p) => [String(p.id || p.referencia), p.nota]));
            const siguiente = items.map((it) => {
              const key = String(it.id || it.referencia);
              const notaPrevia = notasPrevias.get(key);
              return Array.isArray(notaPrevia) && notaPrevia.length ? { ...it, nota: notaPrevia } : it;
            });
            const mismo =
              prev.length === siguiente.length &&
              prev.every((p, i) => String(p.id || p.referencia) === String(siguiente[i].id || siguiente[i].referencia) && String(p.imagen || "") === String(siguiente[i].imagen || "") && String(p.prenda || "") === String(siguiente[i].prenda || ""));
            return mismo ? prev : siguiente;
          });
          setOrigen(origenDatos || "local");
          setErrorCarga("");
        }
      } catch {
        // silencioso: no interrumpir al usuario al cerrar el cuaderno
      } finally {
        cargaEnCursoRef.current = false;
      }
    };
    recargar();
    return () => {
      cancelado = true;
    };
  }, [cuadernoAbierto]);

  // Las fotos leídas del Excel en vivo reemplazan a las guardadas en el proyecto.
  const prendasVisibles = useMemo(() => {
    if (!Object.keys(imagenesLive).length) return prendas;
    return prendas.map((p) => {
      const ref = String(p.referencia ?? "").trim();
      const live = ref ? imagenesLive[ref] : "";
      return live && live !== p.imagen ? { ...p, imagen: live } : p;
    });
  }, [prendas, imagenesLive]);

  const filtradas = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    if (!q) return prendasVisibles;
    return prendasVisibles.filter((p) =>
      [p.prenda, p.referencia, p.refInterna, p.codigo, p.color, p.material, p.marca, p.evento, p.oc]
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [busqueda, prendas]);

  const pausaRopero = pausaHasta > Date.now();
  const indiceSeguro = filtradas.length === 0 ? 0 : Math.min(indice, filtradas.length - 1);
  const actual = filtradas[indiceSeguro] || null;

  useEffect(() => {
    const gid = actual?._gid;
    if (gid) asegurarImagenesHoja(gid);
  }, [actual?._gid, revisionImagenes]);

  const cambiarIndice = (valor) => {
    setIndice((prev) => {
      const base = filtradas.length === 0 ? 0 : Math.min(prev, filtradas.length - 1);
      const next = typeof valor === "function" ? valor(base) : valor;
      if (!filtradas.length) return 0;
      return ((next % filtradas.length) + filtradas.length) % filtradas.length;
    });
  };

  const seleccionarPrendaDelRopero = (prenda) => {
    if (!prenda) return;
    const indiceEncontrado = prendas.findIndex(
      (p) => (p.id || p.referencia) === (prenda.id || prenda.referencia)
    );
    if (indiceEncontrado >= 0) setIndice(indiceEncontrado);
    if (busqueda) setBusqueda("");
    setRoperoAbierto(false);
    setSegundosPausa(30);
    setPausaHasta(Date.now() + 30000);
  };

  return (
    <div className="app">
      <Header
        busqueda={busqueda}
        onBusqueda={setBusqueda}
        onAbrirRopero={() => setRoperoAbierto(true)}
        cantidadRopero={prendas.length}
        tema={tema}
        onCambiarTema={setTema}
      />
      <div className="layout">
        <main className="main">
          <div className="source-bar">
            <span className={`source-pill ${origen === "sheet" || origen === "api" || origen === "apps-script" || origen === "excel-local" ? "ok" : ""}`}>
              {cargando
                ? "Cargando Excel..."
                : origen === "apps-script"
                  ? `Conectado al Excel · ${prendas.length} prendas`
                  : origen === "api"
                    ? `Google Sheets API · ${prendas.length} prendas`
                    : origen === "sheet"
                      ? `Conectado al Excel · ${prendas.length} prendas`
                      : origen === "excel-local"
                        ? `Copia local del Excel · ${prendas.length} prendas`
                        : "Datos de ejemplo"}
            </span>
            <a className="source-link" href={SHEET_URL} target="_blank" rel="noreferrer">Ver Excel</a>
            {errorCarga && <span className="source-error">No se pudo leer el Excel: {errorCarga}</span>}
          </div>
          <div className="grid-top">
            <CarruselPrendas
              prendas={filtradas}
              indice={indiceSeguro}
              onCambio={cambiarIndice}
              pausaExterna={cuadernoAbierto || roperoAbierto || pausaRopero}
              etiquetaPausa={pausaRopero ? `Pausa ${segundosPausa || 30} s · elegida desde Ropero` : ""}
            />
            <Referencias prenda={actual} />
          </div>
          <Notas
            prenda={actual}
            cuadernoAbierto={cuadernoAbierto}
            setCuadernoAbierto={setCuadernoAbierto}
          />
        </main>
      </div>
      <Ropero
        abierto={roperoAbierto}
        onCerrar={() => setRoperoAbierto(false)}
        prendas={prendasVisibles}
        hojas={hojas}
        seleccionada={actual}
        onSeleccionar={seleccionarPrendaDelRopero}
      />
    </div>
  );
}

