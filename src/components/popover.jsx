import { useRef, useState, useCallback } from "react";
import useCerrarAfuera from "../hooks/useCerrarAfuera.js";

// Botón + panel desplegable. "boton" recibe (abierto, alternar) y devuelve el botón.
export default function Popover({ boton, children, ancho = 260 }) {
  const ref = useRef(null);
  const [abierto, setAbierto] = useState(false);
  const cerrar = useCallback(() => setAbierto(false), []);
  useCerrarAfuera(ref, abierto, cerrar);

  return (
    <div className="popover" ref={ref}>
      {boton(abierto, () => setAbierto((v) => !v))}
      {abierto && (
        <div className="popover-panel" style={{ width: ancho }}>
          {typeof children === "function" ? children(cerrar) : children}
        </div>
      )}
    </div>
  );
}