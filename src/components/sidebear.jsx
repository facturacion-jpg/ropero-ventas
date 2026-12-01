import { Home, Shirt, Archive, Calendar, Settings } from "lucide-react";

const ITEMS = [
  { id: "inicio", Icono: Home, etiqueta: "Inicio" },
  { id: "prendas", Icono: Shirt, etiqueta: "Prendas" },
  { id: "inventario", Icono: Archive, etiqueta: "Inventario" },
  { id: "calendario", Icono: Calendar, etiqueta: "Calendario" },
  { id: "ajustes", Icono: Settings, etiqueta: "Ajustes" },
];

export default function Sidebar({ activo, setActivo }) {
  return (
    <nav className="sidebar" aria-label="Navegación principal">
      {ITEMS.map(({ id, Icono, etiqueta }) => (
        <button
          key={id}
          className={`sidebar-btn ${activo === id ? "activo" : ""}`}
          onClick={() => setActivo(id)}
          aria-label={etiqueta}
          aria-current={activo === id ? "page" : undefined}
          title={etiqueta}
        >
          <Icono size={22} />
        </button>
      ))}
    </nav>
  );
}