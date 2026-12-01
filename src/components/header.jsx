import {
  Check,
  ChevronDown,
  LayoutGrid,
  Monitor,
  Moon,
  Palette,
  Search,
  Sun,
} from "lucide-react";
import IconoRopero from "./IconoRopero.jsx";
import Popover from "./popover.jsx";

const THEMAS = [
  { id: "light", label: "Claro", Icon: Sun },
  { id: "dark", label: "Oscuro", Icon: Moon },
  { id: "system", label: "Sistema", Icon: Monitor },
];

export default function Header({
  busqueda,
  onBusqueda,
  onAbrirRopero,
  cantidadRopero = 0,
  tema = "system",
  onCambiarTema,
}) {
  const temaActual = THEMAS.find((t) => t.id === tema) || THEMAS[2];
  const TemaIcono = temaActual.Icon;

  return (
    <header className="header">
      <div className="header-left">
        <div className="brand-mark" title="Ropero de Ventas" aria-label="Ropero de Ventas">
          <IconoRopero size={22} />
        </div>

        <label className="search" aria-label="Buscar por prenda">
          <Search size={18} className="search-icon" />
          <input
            value={busqueda}
            onChange={(e) => onBusqueda(e.target.value)}
            placeholder="Buscar por prenda..."
          />
        </label>

        <button type="button" className="ropero-btn" onClick={onAbrirRopero} aria-label="Abrir ropero">
          <LayoutGrid size={18} />
          <span>Ropero</span>
          {cantidadRopero > 0 && <span className="ropero-count">{cantidadRopero}</span>}
        </button>
      </div>

      <div className="header-right">
        <Popover
          ancho={220}
          boton={(abierto, alternar) => (
            <button
              type="button"
              className={`appearance-btn ${abierto ? "open" : ""}`}
              onClick={alternar}
              aria-haspopup="menu"
              aria-expanded={abierto}
              aria-label={`Apariencia: ${temaActual.label}`}
            >
              <TemaIcono size={16} />
              <span>Apariencia</span>
              <ChevronDown size={14} className={`appearance-caret ${abierto ? "open" : ""}`} />
            </button>
          )}
        >
          {(cerrar) => (
            <div className="appearance-menu" role="menu" aria-label="Apariencia">
              <div className="appearance-head">
                <Palette size={15} />
                <span>Apariencia</span>
              </div>
              <div className="theme-options" role="group" aria-label="Tema">
                {THEMAS.map(({ id, label, Icon }) => (
                  <button
                    key={id}
                    type="button"
                    className={`theme-option ${tema === id ? "active" : ""}`}
                    onClick={() => {
                      onCambiarTema?.(id);
                      cerrar();
                    }}
                  >
                    <Icon size={15} />
                    <span>{label}</span>
                    {tema === id && <Check size={14} className="theme-check" />}
                  </button>
                ))}
              </div>
            </div>
          )}
        </Popover>
      </div>
    </header>
  );
}
