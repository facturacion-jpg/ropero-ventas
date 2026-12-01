import { useEffect } from "react";

// Ejecuta "alCerrar" cuando se hace clic fuera del elemento o se presiona Escape.
export default function useCerrarAfuera(ref, activo, alCerrar) {
  useEffect(() => {
    if (!activo) return;
    const clic = (e) => ref.current && !ref.current.contains(e.target) && alCerrar();
    const tecla = (e) => e.key === "Escape" && alCerrar();
    document.addEventListener("mousedown", clic);
    document.addEventListener("keydown", tecla);
    return () => {
      document.removeEventListener("mousedown", clic);
      document.removeEventListener("keydown", tecla);
    };
  }, [ref, activo, alCerrar]);
}