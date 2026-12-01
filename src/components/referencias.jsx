const VACIOS = new Set(["", "-", "--", "—", "n/a", "na", "(en blanco)", "sin dato", "sin datos"]);

function valorSeguro(valor) {
  const texto = String(valor ?? "").trim();
  return VACIOS.has(texto.toLowerCase()) ? "" : texto;
}

export default function Referencias({ prenda }) {
  const p = prenda || {};
  const filas = [
    ["Referencia", valorSeguro(p.referencia)],
    ["Código", valorSeguro(p.codigo)],
    ["Ref. interna", valorSeguro(p.refInterna)],
    ["Descripción", valorSeguro(p.prenda)],
    ["Evento", valorSeguro(p.evento)],
    ["Marca", valorSeguro(p.marca)],
    ["Material", valorSeguro(p.material)],
    ["Color", valorSeguro(p.color)],
    ["Tallas", valorSeguro(p.tallas)],
    ["Unidades", valorSeguro(p.inventario)],
    ["OC", valorSeguro(p.oc)],
    ["Fecha entrega", valorSeguro(p.fechaEntrega)],
    ["Precio confección", valorSeguro(p.precioConfeccion)],
    ["Precio venta", valorSeguro(p.precioVenta)],
  ].filter(([, valor]) => valor);

  return (
    <section className="card refs-card">
      <div className="card-head">
        <h2>Referencias</h2>
      </div>
      <div className="refs-body">
        <div className="refs-section">Datos</div>
        {prenda ? (
          filas.length ? (
            <div className="specs">
              {filas.map(([label, valor]) => (
                <div className="spec-row" key={label}>
                  <span className="spec-label">{label}</span>
                  <span className="spec-value">{valor}</span>
                </div>
              ))}
            </div>
          ) : (
            <div className="empty-state small">Esta prenda no tiene datos cargados en el Excel.</div>
          )
        ) : (
          <div className="empty-state small">Selecciona una prenda para ver sus datos.</div>
        )}
      </div>
    </section>
  );
}
