import { useEffect, useMemo, useState } from "react";
import { ChevronDown, Play, Search, X } from "lucide-react";

const HOJAS_EXCEL = [
  "PROYECCION ABRIL 2",
  "PROYECCION",
  "ENERO ARKITECT POSITANO (EXTRA)",
  "ENERO BRONZINI PROMO",
  "ENERO BRONZINI MODA",
  "ENERO PEOPLE MODA",
  "ENERO PEOPLE PROMO",
  "ENERO PEOPLE PROMO 2",
  "ENERO ARKITECT MODA",
  "ENERO ARKITECT PROMO",
  "FEBRERO BRONZINI",
  "FEBRERO ARKITECT MASCULINO",
  "FEBRERO PEOPLE ",
  "FEBRERO PEOPLE KIDS",
  "FEBRERO ARKITEC REVISTA 1",
  "FEBRERO ARKITEC REVISTA 2",
  "FEBRERO ARKITEC REVISTA 3",
  "FEBRERO ARKITEC REVISTA 4",
  "MARZO ARKITEC MEN",
  "MARZO BRONZINI ",
  "MARZO ARKITECT",
  "MARZO PEOPLE",
  "ABRIL ARKITECT MADRES 1",
  "ABRIL ARKITECT MADRES 2",
  "ABRIL ARKITECT MADRES 3",
  "ABRIL ARKITECT MADRES 4",
  "PLANTILLA  NACIONAL",
  "PLANTILLA  IMPORTADO",
];

export default function Ropero({ abierto, onCerrar, prendas, hojas, seleccionada, onSeleccionar }) {
  const listaHojas = useMemo(
    () => (Array.isArray(hojas) && hojas.length ? hojas : HOJAS_EXCEL),
    [hojas]
  );

  const grupos = useMemo(() => {
    const map = new Map();
    for (const p of prendas || []) {
      const h = p.hoja || "Sin hoja";
      if (!map.has(h)) map.set(h, []);
      map.get(h).push(p);
    }
    return listaHojas.map((hoja) => ({ hoja, items: map.get(hoja) || [] }));
  }, [prendas, listaHojas]);

  const [hojaActiva, setHojaActiva] = useState(listaHojas[0]);
  const [verHojas, setVerHojas] = useState(true);
  const [filtroHoja, setFiltroHoja] = useState("");

  useEffect(() => {
    if (abierto) {
      const primeraConDatos = grupos.find((g) => g.items.length)?.hoja || listaHojas[0] || "";
      setHojaActiva((prev) =>
        listaHojas.includes(prev) && grupos.find((g) => g.hoja === prev)?.items.length
          ? prev
          : primeraConDatos
      );
      setVerHojas(true);
      setFiltroHoja("");
    }
  }, [abierto, grupos, listaHojas]);

  useEffect(() => {
    if (!abierto) return;
    const overflow = document.body.style.overflow;
    const padding = document.body.style.paddingRight;
    const scrollbar = window.innerWidth - document.documentElement.clientWidth;
    document.body.style.overflow = "hidden";
    if (scrollbar > 0) document.body.style.paddingRight = `${scrollbar}px`;
    return () => {
      document.body.style.overflow = overflow;
      document.body.style.paddingRight = padding;
    };
  }, [abierto]);

  const itemsHoja = useMemo(() => grupos.find((g) => g.hoja === hojaActiva)?.items || [], [grupos, hojaActiva]);
  const visibles = itemsHoja.slice(0, 6);
  const qHoja = filtroHoja.trim().toLowerCase();
  const gruposVisibles = useMemo(() => {
    if (!qHoja) return grupos;
    return grupos.filter((g) => g.hoja.toLowerCase().includes(qHoja));
  }, [grupos, qHoja]);

  if (!abierto) return null;

  return (
    <div className="modal-overlay ropero-overlay" role="presentation" onClick={onCerrar}>
      <div className="ropero-modal" role="dialog" aria-modal="true" aria-label="Ropero" onClick={(e) => e.stopPropagation()}>
        <div className="ropero-head">
          <div>
            <div className="notebook-kicker">Ropero</div>
            <h3>Vista tipo Excel</h3>
            <p>{hojaActiva} · {itemsHoja.length} prendas</p>
          </div>
          <button type="button" className="icon-btn sm" onClick={onCerrar} aria-label="Cerrar ropero">
            <X size={18} />
          </button>
        </div>

        <div className="ropero-body">
          <div className="sheets-picker">
            <button type="button" className="sheets-picker-toggle" onClick={() => setVerHojas((v) => !v)}>
              <span>Plantillas del Excel</span>
              <ChevronDown size={16} style={{ transform: verHojas ? "rotate(180deg)" : "none", transition: "transform .15s" }} />
            </button>
            {verHojas && (
              <div className="sheets-picker-panel">
                <label className="sheets-picker-search" aria-label="Filtrar plantillas">
                  <Search size={15} />
                  <input
                    value={filtroHoja}
                    onChange={(e) => setFiltroHoja(e.target.value)}
                    placeholder="Buscar plantilla..."
                  />
                </label>
                <div className="sheets-picker-list">
                  {gruposVisibles.map((g) => (
                    <button
                      key={g.hoja}
                      type="button"
                      className={`sheet-name-btn ${hojaActiva === g.hoja ? "active" : ""}`}
                      onClick={() => setHojaActiva(g.hoja)}
                      title={g.hoja}
                    >
                      {g.hoja}
                    </button>
                  ))}
                  {!gruposVisibles.length && <div className="sheets-picker-empty">Sin plantillas</div>}
                </div>
              </div>
            )}
          </div>

          <div className="ropero-grid">
            {visibles.map((p, i) => {
              const esActual = seleccionada && (seleccionada.id || seleccionada.referencia) === (p.id || p.referencia);
              return (
                <button
                  type="button"
                  className={`ropero-cell ropero-cell-btn ${esActual ? "selected" : ""}`}
                  key={p.id || i}
                  onClick={() => onSeleccionar?.(p)}
                  title={`Ver "${p.prenda}" en el carrusel`}
                >
                  <div className="ropero-cell-top">
                    <span className="ropero-cell-ref">{p.referencia || "Sin REF"}</span>
                    <span className="ropero-cell-action">
                      <Play size={11} fill="currentColor" />
                      {esActual ? "En pantalla" : "Ver"}
                    </span>
                  </div>
                  <div className="ropero-cell-imgwrap">
                    {p.imagen && <img src={p.imagen} alt={p.prenda} className="ropero-cell-img" referrerPolicy="no-referrer" />}
                    <span className="ropero-cell-play"><Play size={16} fill="currentColor" /></span>
                  </div>
                  <div className="ropero-cell-body">
                    <div className="ropero-cell-name">{p.prenda}</div>
                    <div className="ropero-cell-hint">Clic para mostrar en el carrusel</div>
                  </div>
                </button>
              );
            })}
            {Array.from({ length: Math.max(0, 6 - visibles.length) }).map((_, i) => (
              <div className="ropero-cell empty" key={`e-${i}`}><div className="ropero-cell-empty">Vacío</div></div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
