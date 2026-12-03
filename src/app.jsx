import { useEffect, useMemo, useRef, useState } from "react";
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
  const cuadernoAbiertoRef = useRef(cuadernoAbierto);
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
    const cargar = async (silencioso = false, mostrarCargando = !silencioso) => {
      try {
        if (mostrarCargando) setCargando(true);
        const { items, errors, origen: origenDatos, hojas: hojasDatos } = await cargarPrendasDesdeSheet();
        if (!vivo) return;
        if (hojasDatos?.length) setHojas(hojasDatos);
        if (items.length) {
          setPrendas((prev) => {
            if (!silencioso) return items;
            const notasPrevias = new Map(prev.map((p) => [String(p.id || p.referencia), p.nota]));
            return items.map((it) => {
              const key = String(it.id || it.referencia);
              return notasPrevias.has(key) ? { ...it, nota: notasPrevias.get(key) } : it;
            });
          });
          setOrigen(origenDatos || "local");
          if (!silencioso) {
            setIndice(0);
            if (errors.length) setErrorCarga(errors[0]);
            else setErrorCarga("");
          } else {
            setErrorCarga("");
          }
        } else if (errors.length && !silencioso) {
          setErrorCarga(errors[0]);
        }
      } catch (e) {
        if (vivo && !silencioso) setErrorCarga(String(e.message || e));
      } finally {
        if (vivo && mostrarCargando) setCargando(false);
      }
    };

    // La copia local ya está en pantalla: la actualización con Google Sheets
    // se hace en segundo plano para no hacer esperar al usuario.
    cargar(false, !HAY_COPIA_LOCAL);
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible" && !cuadernoAbiertoRef.current) {
        cargar(true);
      }
    }, 45000);
    const alVolver = () => {
      if (document.visibilityState === "visible" && !cuadernoAbiertoRef.current) {
        cargar(true);
      }
    };
    document.addEventListener("visibilitychange", alVolver);
    window.addEventListener("focus", alVolver);
    return () => {
      vivo = false;
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", alVolver);
      window.removeEventListener("focus", alVolver);
    };
  }, []);

  const filtradas = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    if (!q) return prendas;
    return prendas.filter((p) =>
      [p.prenda, p.referencia, p.refInterna, p.codigo, p.color, p.material, p.marca, p.evento, p.oc]
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [busqueda, prendas]);

  const pausaRopero = pausaHasta > Date.now();
  const indiceSeguro = filtradas.length === 0 ? 0 : Math.min(indice, filtradas.length - 1);
  const actual = filtradas[indiceSeguro] || null;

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
        prendas={prendas}
        hojas={hojas}
        seleccionada={actual}
        onSeleccionar={seleccionarPrendaDelRopero}
      />
    </div>
  );
}

