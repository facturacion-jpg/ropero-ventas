import { useState } from "react";
import { Eye, EyeOff, Lock } from "lucide-react";
import { autorizacionPrecio } from "../data/pines.js";

const VACIOS = new Set(["", "-", "--", "—", "n/a", "na", "(en blanco)", "sin dato", "sin datos"]);
const CLAVE_PRECIO = "ropero-precio-visible";

function valorSeguro(valor) {
  const texto = String(valor ?? "").trim();
  return VACIOS.has(texto.toLowerCase()) ? "" : texto;
}

function precioDesbloqueado() {
  try {
    return sessionStorage.getItem(CLAVE_PRECIO) === "1";
  } catch {
    return false;
  }
}

export default function Referencias({ prenda }) {
  const p = prenda || {};
  const [verPrecio, setVerPrecio] = useState(precioDesbloqueado);
  const [pidiendoPin, setPidiendoPin] = useState(false);
  const [pin, setPin] = useState("");
  const [errorPin, setErrorPin] = useState("");

  const confeccion = valorSeguro(p.precioConfeccion);
  const venta = valorSeguro(p.precioVenta);
  const ventaVisible = verPrecio ? venta : (venta ? "****" : "");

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
    ["Precio confección", confeccion],
    ["Precio venta", ventaVisible],
  ].filter(([, valor]) => valor);

  const hayPrecios = Boolean(venta);

  const desbloquear = (evento) => {
    evento.preventDefault();
    const resultado = autorizacionPrecio(pin);
    if (!resultado.ok) {
      setErrorPin(resultado.error);
      return;
    }
    try {
      sessionStorage.setItem(CLAVE_PRECIO, "1");
    } catch {
      // almacenamiento no disponible
    }
    setVerPrecio(true);
    setPidiendoPin(false);
    setPin("");
    setErrorPin("");
  };

  const ocultar = () => {
    try {
      sessionStorage.removeItem(CLAVE_PRECIO);
    } catch {
      // almacenamiento no disponible
    }
    setVerPrecio(false);
    setPidiendoPin(false);
    setPin("");
    setErrorPin("");
  };

  return (
    <section className="card refs-card">
      <div className="card-head">
        <h2>Referencias</h2>
      </div>
      <div className="refs-body">
        <div className="refs-section">Datos</div>
        {prenda ? (
          filas.length ? (
            <>
              <div className="specs">
                {filas.map(([label, valor]) => (
                  <div className="spec-row" key={label}>
                    <span className="spec-label">{label}</span>
                    <span className={`spec-value ${label === "Precio venta" && !verPrecio ? "spec-oculto" : ""}`}>
                      {valor}
                    </span>
                  </div>
                ))}
              </div>
              {hayPrecios && (
                <div className="precio-candado">
                  {verPrecio ? (
                    <button type="button" className="action-btn" onClick={ocultar}>
                      <EyeOff size={14} aria-hidden="true" /> Ocultar precio
                    </button>
                  ) : pidiendoPin ? (
                    <form className="precio-pin-form" onSubmit={desbloquear}>
                      <Lock size={14} aria-hidden="true" />
                      <input
                        type="password"
                        inputMode="numeric"
                        autoComplete="off"
                        pattern="[0-9]{4,12}"
                        minLength={4}
                        maxLength={12}
                        required
                        placeholder="PIN"
                        aria-label="PIN para ver el precio"
                        value={pin}
                        onChange={(e) => {
                          setPin(e.target.value);
                          setErrorPin("");
                        }}
                        autoFocus
                      />
                      <button type="submit" className="action-btn primary">
                        Ver
                      </button>
                      <button
                        type="button"
                        className="action-btn"
                        onClick={() => {
                          setPidiendoPin(false);
                          setPin("");
                          setErrorPin("");
                        }}
                      >
                        Cancelar
                      </button>
                    </form>
                  ) : (
                    <button type="button" className="action-btn" onClick={() => setPidiendoPin(true)}>
                      <Eye size={14} aria-hidden="true" /> Ver precio con PIN
                    </button>
                  )}
                  {errorPin && (
                    <span className="private-error" role="alert">
                      {errorPin}
                    </span>
                  )}
                </div>
              )}
            </>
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
