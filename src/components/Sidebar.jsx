import { Boxes, CalendarDays, Home, Settings, Shirt } from "lucide-react";

const items = [
  { id: "home", icon: Home, label: "Inicio" },
  { id: "catalogo", icon: Shirt, label: "Catálogo", active: true },
  { id: "referencias", icon: Boxes, label: "Referencias" },
  { id: "agenda", icon: CalendarDays, label: "Agenda" },
  { id: "config", icon: Settings, label: "Configuración" },
];

export default function Sidebar() {
  return (
    <aside className="sidebar" aria-label="Navegación lateral">
      <nav className="sidebar-nav">
        {items.map(({ id, icon: Icon, label, active }) => (
          <button
            key={id}
            type="button"
            className={`side-btn ${active ? "active" : ""}`}
            aria-label={label}
            title={label}
          >
            <Icon size={22} strokeWidth={1.8} />
          </button>
        ))}
      </nav>
    </aside>
  );
}
