import { useEffect } from "react";
import { ChevronLeft, ChevronRight, Clock3 } from "lucide-react";
import imagenesExcel from "../data/imagenes_excel.json";

const BASE = import.meta.env.BASE_URL || "/";
function rutaPublica(ruta) {
  if (!ruta || typeof ruta !== "string") return "";
  if (!ruta.startsWith("/")) return ruta;
  const base = BASE.replace(/\/$/, "");
  if (!base) return `.${ruta}`;
  if (ruta.startsWith(`${base}/`)) return ruta;
  return `${base}${ruta}`;
}

export default function CarruselPrendas({ prendas, indice, onCambio, pausaExterna = false, etiquetaPausa = "" }) {
  const total = prendas.length;
  const pausado = pausaExterna;

  useEffect(() => {
    if (pausado || total < 2) return;
    const reducir = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reducir) return;
    const timer = setInterval(() => {
      onCambio((i) => (i + 1) % total);
    }, 2500);
    return () => clearInterval(timer);
  }, [pausado, total, onCambio]);

  if (!total) {
    return (
      <section className="card carousel-card">
        <div className="card-head">
          <h2>Carrusel de Prendas</h2>
        </div>
        <div className="empty-state">No se encontraron prendas con esa búsqueda.</div>
      </section>
    );
  }

  const actual = prendas[indice];
  const ir = (dir) => onCambio((indice + dir + total) % total);

  return (
    <section className="card carousel-card">
      <div className="card-head">
        <h2>Carrusel de Prendas</h2>
        <div className="head-actions">
          <span className="count-pill">Prenda {indice + 1} de {total}</span>
          {etiquetaPausa && (
            <span className="pause-pill">
              <Clock3 size={12} />
              {etiquetaPausa}
            </span>
          )}
          <div className="nav-arrows">
            <button type="button" className="mini-nav" onClick={() => ir(-1)} aria-label="Anterior">
              <ChevronLeft size={18} />
            </button>
            <button type="button" className="mini-nav" onClick={() => ir(1)} aria-label="Siguiente">
              <ChevronRight size={18} />
            </button>
          </div>
        </div>
      </div>

      <div className="carousel-stage">
        <button type="button" className="float-nav left" onClick={() => ir(-1)} aria-label="Prenda anterior">
          <ChevronLeft size={22} />
        </button>

        <div className="product-image-wrap">
          {actual.imagen ? (
            <img
              key={actual.id}
              src={actual.imagen}
              alt={actual.prenda || "Prenda"}
              className="product-image fade-in"
              loading="eager"
              onError={(e) => {
                const img = e.currentTarget;
                const src = img.getAttribute("src") || "";
                if (!img.dataset.retryLive && src.startsWith("blob:")) {
                  img.dataset.retryLive = "1";
                  const ref = String(actual.referencia ?? "").trim();
                  const local = rutaPublica(ref ? (imagenesExcel[ref] || "") : "");
                  if (local && local !== src) {
                    img.src = local;
                    return;
                  }
                }
                if (!img.dataset.retry && src.startsWith("/")) {
                  img.dataset.retry = "1";
                  img.src = src.replace(/^\//, "");
                  return;
                }
                if (!img.dataset.retry2 && src.includes("/prendas/")) {
                  img.dataset.retry2 = "1";
                  img.src = src.slice(src.indexOf("/prendas/"));
                  return;
                }
                img.style.display = "none";
              }}
            />
          ) : (
            <div key={actual.id} className="product-image-vacio" aria-hidden="true" />
          )}
        </div>

        <button type="button" className="float-nav right" onClick={() => ir(1)} aria-label="Prenda siguiente">
          <ChevronRight size={22} />
        </button>
      </div>

      <div className="carousel-footer-spacer" />
    </section>
  );
}
