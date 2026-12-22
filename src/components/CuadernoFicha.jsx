import { Check } from "lucide-react";

const OPCIONES_SI_NO = [
  { valor: "si", texto: "SI", tono: "ok" },
  { valor: "no", texto: "NO", tono: "no" },
];

const OPCIONES_HOJA_COMPRAS = [
  { valor: "ok", texto: "OK", tono: "ok" },
  { valor: "en_proceso", texto: "EN PROCESO", tono: "warn" },
  { valor: "pendiente", texto: "PENDIENTE", tono: "pending" },
];

export const ESQUEMAS_CUADERNOS = {
  administradora: [
    { tipo: "opciones", campo: "liberado", etiqueta: "LIBERADO", opciones: OPCIONES_SI_NO },
    { tipo: "booleano", campo: "compraTela", etiqueta: "COMPRA DE TELA", texto: "OK", tono: "ok" },
    { tipo: "booleano", campo: "compraInsumos", etiqueta: "COMPRA DE INSUMOS", texto: "OK", tono: "ok" },
    { tipo: "fecha_ok", campoFecha: "fechaEntregaFotos", campoOk: "entregaFotosOk", etiqueta: "FECHA DE ENTREGA DE FOTOS" },
    { tipo: "textarea", campo: "observaciones", etiqueta: "OBSERVACIONES:", placeholder: "Escribe observaciones de esta prenda…" },
  ],
  "diseno-samara": [
    { tipo: "fecha", campo: "fechaLiberacion", etiqueta: "FECHA DE LIBERACION" },
    { tipo: "booleano", campo: "envioFotos", etiqueta: "ENVIO DE FOTOS", texto: "OK", tono: "ok" },
    { tipo: "textarea", campo: "observaciones", etiqueta: "OBSERVACIONES:", placeholder: "Escribe observaciones de esta prenda…" },
  ],
  "diseno-gus": [
    { tipo: "opciones", campo: "aprobadoCliente", etiqueta: "APROBADO CLIENTE", opciones: OPCIONES_SI_NO },
    { tipo: "booleano", campo: "liberado", etiqueta: "LIBERADO", texto: "OK", tono: "ok" },
    { tipo: "opciones", campo: "hojasCompras", etiqueta: "HOJA DE COMPRAS", opciones: OPCIONES_HOJA_COMPRAS },
    { tipo: "fecha", campo: "fechaLiberacionProcesos", etiqueta: "FECHA DE LIBERACION DE LOS PROCESOS" },
    { tipo: "textarea", campo: "observaciones", etiqueta: "OBSERVACIONES:", placeholder: "Escribe observaciones de esta prenda…" },
  ],
  "diseno-yeny": [
    { tipo: "texto", campo: "fechasPrototipos", etiqueta: "FECHAS DE LOS PROTOTIPOS", placeholder: "Ej. 05/12, 12/12…" },
    { tipo: "fecha", campo: "fechaFotos", etiqueta: "FECHA DE LAS FOTOS" },
    { tipo: "textarea", campo: "seguimientoSolicitudes", etiqueta: "SEGUIMIENTO DE SOLICITUDES", placeholder: "Estado y seguimiento de solicitudes…", rows: 3 },
    { tipo: "textarea", campo: "apuntesTelas", etiqueta: "APUNTES DE TELAS", placeholder: "Apuntes sobre telas…", rows: 3 },
    { tipo: "textarea", campo: "apuntesInsumos", etiqueta: "APUNTES DE INSUMOS", placeholder: "Apuntes sobre insumos…", rows: 3 },
    { tipo: "textarea", campo: "observaciones", etiqueta: "OBSERVACIONES:", placeholder: "Escribe observaciones de esta prenda…" },
  ],
  "diseno-julitza": [
    {
      tipo: "opciones",
      campo: "aprobadoRepetir",
      etiqueta: "APROBADO - REPETIR",
      opciones: [
        { valor: "aprobado", texto: "APROBADO", tono: "ok" },
        { valor: "repetir", texto: "REPETIR", tono: "no" },
      ],
    },
    { tipo: "booleano", campo: "fotosConfeccion", etiqueta: "FOTOS EN CONFECCION", texto: "OK", tono: "ok" },
    { tipo: "booleano", campo: "fotosCorte", etiqueta: "FOTOS EN CORTE", texto: "OK", tono: "ok" },
    { tipo: "opciones", campo: "aprobacionTela", etiqueta: "APROBACION DE TELA", opciones: OPCIONES_SI_NO },
    { tipo: "opciones", campo: "aprobacionInsumos", etiqueta: "APROBACION DE INSUMOS", opciones: OPCIONES_SI_NO },
    {
      tipo: "opciones",
      campo: "aprobacionEstampados",
      etiqueta: "APROBACION ESTAMPADOS",
      opciones: [...OPCIONES_SI_NO, { valor: "no_aplica", texto: "NO APLICA", tono: "na" }],
    },
    { tipo: "opciones", campo: "hojasCompras", etiqueta: "HOJAS DE COMPRAS", opciones: OPCIONES_HOJA_COMPRAS },
    { tipo: "textarea", campo: "observaciones", etiqueta: "OBSERVACIONES:", placeholder: "Escribe observaciones de esta prenda…" },
  ],
  integracion: [
    { tipo: "textarea", campo: "pedidos", etiqueta: "PEDIDOS", placeholder: "Detalle de pedidos para esta prenda…", rows: 4 },
    { tipo: "textarea", campo: "observaciones", etiqueta: "OBSERVACIONES:", placeholder: "Escribe observaciones de esta prenda…" },
  ],
  gerencia: [
    { tipo: "texto", campo: "quienTieneRef", etiqueta: "QUIEN TIENE LA REF", placeholder: "Persona o área…" },
    { tipo: "texto", campo: "cuandoEntregaPlanta", etiqueta: "CUANDO ENTREGA PLANTA", placeholder: "Fecha o estimación de entrega…" },
    { tipo: "ok_nota", campoOk: "liberacionDesarrolloOk", campoNota: "liberacionDesarrolloNota", etiqueta: "LIBERACION DESARROLLO", placeholder: "Fecha o detalle…" },
    { tipo: "ok_nota", campoOk: "liberacionTelaOk", campoNota: "liberacionTelaNota", etiqueta: "LIBERACION TELA", placeholder: "Fecha o detalle…" },
    { tipo: "fecha", campo: "fechaCorte", etiqueta: "FECHA DE CORTE" },
    { tipo: "fecha", campo: "fechaProceso", etiqueta: "FECHA DE PROCESO" },
    { tipo: "ok_nota", campoOk: "integracionOk", campoNota: "integracionNota", etiqueta: "INTEGRACION", placeholder: "Fecha o detalle…" },
    { tipo: "textarea", campo: "observaciones", etiqueta: "OBSERVACIONES:", placeholder: "Escribe observaciones de esta prenda…" },
    { tipo: "ok_nota", campoOk: "entregadoPlantaOk", campoNota: "entregadoPlantaNota", etiqueta: "ENTREGADO A PLANTA", placeholder: "Fecha o detalle…" },
  ],
  compras: [
    { tipo: "texto", campo: "nombreTela", etiqueta: "NOMBRE DE LA TELA" },
    { tipo: "texto", campo: "oc", etiqueta: "OC" },
    { tipo: "fecha", campo: "fechaEsperada", etiqueta: "FECHA CUANDO LLEGA" },
    { tipo: "texto", campo: "proveedor", etiqueta: "NOMBRE DE PROVEEDOR" },
    { tipo: "numero", campo: "metrosPedidos", etiqueta: "METROS PEDIDOS" },
    { tipo: "numero", campo: "metrosLlegaron", etiqueta: "METROS QUE LLEGARON" },
    { tipo: "fecha", campo: "fechaLlegada", etiqueta: "FECHA DE LLEGADA" },
    { tipo: "textarea", campo: "observaciones", etiqueta: "OBSERVACIONES:", placeholder: "Escribe observaciones de esta prenda…" },
  ],
  corte: [
    { tipo: "textarea", campo: "observaciones", etiqueta: "OBSERVACIONES:", placeholder: "Escribe observaciones de esta prenda…" },
  ],
  "diseno-alex": [
    { tipo: "textarea", campo: "observaciones", etiqueta: "OBSERVACIONES:", placeholder: "Escribe observaciones de esta prenda…" },
  ],
  analista: [
    { tipo: "textarea", campo: "observaciones", etiqueta: "OBSERVACIONES:", placeholder: "Escribe observaciones de esta prenda…" },
  ],
  costos: [
    { tipo: "textarea", campo: "observaciones", etiqueta: "OBSERVACIONES:", placeholder: "Escribe observaciones de esta prenda…" },
  ],
};

function camposDeEsquema(cuaderno) {
  return ESQUEMAS_CUADERNOS[cuaderno] || ESQUEMAS_CUADERNOS.compras;
}

export function crearFichaVacia(cuaderno) {
  const ficha = {};
  for (const item of camposDeEsquema(cuaderno)) {
    if (item.tipo === "booleano") {
      ficha[item.campo] = false;
    } else if (item.tipo === "fecha_ok") {
      ficha[item.campoFecha] = "";
      ficha[item.campoOk] = false;
    } else if (item.tipo === "ok_nota") {
      ficha[item.campoOk] = false;
      ficha[item.campoNota] = "";
    } else {
      ficha[item.campo] = "";
    }
  }
  return ficha;
}

export function esFichaValida(cuaderno, valor) {
  if (!valor || typeof valor !== "object" || Array.isArray(valor)) return false;
  for (const item of camposDeEsquema(cuaderno)) {
    if (item.tipo === "booleano") {
      if (typeof valor[item.campo] !== "boolean") return false;
    } else if (item.tipo === "fecha_ok") {
      if (typeof valor[item.campoFecha] !== "string" || typeof valor[item.campoOk] !== "boolean") return false;
    } else if (item.tipo === "ok_nota") {
      if (typeof valor[item.campoOk] !== "boolean" || typeof valor[item.campoNota] !== "string") return false;
    } else if (item.tipo === "opciones") {
      const permitidos = new Set(["", ...item.opciones.map((o) => o.valor)]);
      if (typeof valor[item.campo] !== "string" || !permitidos.has(valor[item.campo])) return false;
    } else {
      if (typeof valor[item.campo] !== "string") return false;
    }
  }
  return true;
}

export function normalizarFicha(cuaderno, valor, paraGuardar = false) {
  const base = crearFichaVacia(cuaderno);
  if (!valor || typeof valor !== "object" || Array.isArray(valor)) return base;
  const camposCompraAntiguos = {
    nombreTela: "tela",
    oc: "oc",
    fechaEsperada: "fechaEsperada",
    proveedor: "proveedor",
    metrosPedidos: "metrosPedidos",
    metrosLlegaron: "metrosLlegaron",
    fechaLlegada: "fechaLlegada",
  };
  const comprasAnteriores = cuaderno === "compras" && Array.isArray(valor.pedidosTela)
    ? valor.pedidosTela.map((pedido) => Object.fromEntries(
      ["tela", "oc", "fechaEsperada", "proveedor", "metrosPedidos", "metrosLlegaron", "fechaLlegada"]
        .map((campo) => [campo, typeof pedido?.[campo] === "string" ? pedido[campo] : ""])
    ))
    : null;
  // Preservar campos extra (ej. notasLibres)
  for (const k of Object.keys(valor)) {
    if (base[k] === undefined && typeof valor[k] === "string") base[k] = valor[k];
  }
  if (comprasAnteriores) base.pedidosTela = comprasAnteriores;
  for (const item of camposDeEsquema(cuaderno)) {
    if (item.tipo === "booleano") {
      base[item.campo] = Boolean(valor[item.campo]);
    } else if (item.tipo === "fecha_ok") {
      const fecha = typeof valor[item.campoFecha] === "string" ? valor[item.campoFecha] : "";
      base[item.campoFecha] = paraGuardar ? fecha.trim() : fecha;
      base[item.campoOk] = Boolean(valor[item.campoOk]);
    } else if (item.tipo === "ok_nota") {
      base[item.campoOk] = Boolean(valor[item.campoOk]);
      const nota = typeof valor[item.campoNota] === "string" ? valor[item.campoNota] : "";
      base[item.campoNota] = paraGuardar ? nota.trim() : nota;
    } else if (item.tipo === "opciones") {
      const permitidos = new Set(["", ...item.opciones.map((o) => o.valor)]);
      if (typeof valor[item.campo] === "string" && permitidos.has(valor[item.campo])) {
        base[item.campo] = valor[item.campo];
      }
    } else {
      const campoAnterior = camposCompraAntiguos[item.campo];
      const texto = typeof valor[item.campo] === "string"
        ? valor[item.campo]
        : (comprasAnteriores?.[0]?.[campoAnterior] || "");
      base[item.campo] = paraGuardar ? texto.trim() : texto;
    }
  }
  if (comprasAnteriores?.length && paraGuardar) {
    base.pedidosTela[0] = {
      ...base.pedidosTela[0],
      tela: base.nombreTela,
      oc: base.oc,
      fechaEsperada: base.fechaEsperada,
      proveedor: base.proveedor,
      metrosPedidos: base.metrosPedidos,
      metrosLlegaron: base.metrosLlegaron,
      fechaLlegada: base.fechaLlegada,
    };
  }
  return base;
}

function CasillaOpcion({ texto, marcado, tono, disabled, onToggle, ariaLabel }) {
  return (
    <label className={`julitza-option tone-${tono} ${marcado ? "checked" : ""} ${disabled ? "disabled" : ""}`}>
      <input
        type="checkbox"
        className="julitza-checkbox-native"
        checked={marcado}
        onChange={onToggle}
        disabled={disabled}
        aria-label={ariaLabel}
      />
      <span className="julitza-checkbox" aria-hidden="true">
        {marcado && <Check size={12} strokeWidth={3} />}
      </span>
      <span className="julitza-option-text">{texto}</span>
    </label>
  );
}

function agruparCampos(campos) {
  const bloques = [];
  let filaActual = null;
  for (const item of campos) {
    if (item.tipo === "textarea") {
      filaActual = null;
      bloques.push({ tipo: "textarea", item });
    } else {
      if (!filaActual) {
        filaActual = { tipo: "grupo", items: [] };
        bloques.push(filaActual);
      }
      filaActual.items.push(item);
    }
  }
  return bloques;
}

export default function CuadernoFicha({ cuaderno, ficha, onChange, disabled }) {
  const campos = camposDeEsquema(cuaderno);
  const bloques = agruparCampos(campos);
  const tieneItems = campos.some((c) => c.tipo !== "textarea");

  const actualizar = (campo, valor) => onChange({ ...ficha, [campo]: valor });

  const renderFila = (item) => {
    const idControl = `ficha-${cuaderno}-${item.campo || item.campoFecha || item.campoNota}`;
    if (item.tipo === "booleano") {
      return (
        <CasillaOpcion
          texto={item.texto}
          marcado={Boolean(ficha[item.campo])}
          tono={item.tono}
          disabled={disabled}
          onToggle={() => actualizar(item.campo, !ficha[item.campo])}
          ariaLabel={`${item.etiqueta}: ${item.texto}`}
        />
      );
    }
    if (item.tipo === "opciones") {
      return item.opciones.map((op) => (
        <CasillaOpcion
          key={op.valor}
          texto={op.texto}
          marcado={ficha[item.campo] === op.valor}
          tono={op.tono}
          disabled={disabled}
          onToggle={() => actualizar(item.campo, ficha[item.campo] === op.valor ? "" : op.valor)}
          ariaLabel={`${item.etiqueta}: ${op.texto}`}
        />
      ));
    }
    if (item.tipo === "fecha") {
      return (
        <input
          id={idControl}
          type="date"
          className="ficha-input ficha-date"
          value={ficha[item.campo] || ""}
          onChange={(e) => actualizar(item.campo, e.target.value)}
          disabled={disabled}
        />
      );
    }
    if (item.tipo === "texto") {
      return (
        <input
          id={idControl}
          type="text"
          maxLength={500}
          className="ficha-input"
          value={ficha[item.campo] || ""}
          onChange={(e) => actualizar(item.campo, e.target.value)}
          placeholder={item.placeholder || ""}
          disabled={disabled}
        />
      );
    }
    if (item.tipo === "numero") {
      return (
        <input
          id={idControl}
          type="number"
          min="0"
          step="0.01"
          className="ficha-input"
          value={ficha[item.campo] || ""}
          onChange={(e) => actualizar(item.campo, e.target.value)}
          disabled={disabled}
        />
      );
    }
    if (item.tipo === "fecha_ok") {
      return (
        <div className="ficha-inline-pair">
          <input
            id={idControl}
            type="date"
            className="ficha-input ficha-date"
            value={ficha[item.campoFecha] || ""}
            onChange={(e) => actualizar(item.campoFecha, e.target.value)}
            aria-label={item.etiqueta}
            disabled={disabled}
          />
          <CasillaOpcion
            texto="OK"
            marcado={Boolean(ficha[item.campoOk])}
            tono="ok"
            disabled={disabled}
            onToggle={() => actualizar(item.campoOk, !ficha[item.campoOk])}
            ariaLabel={`${item.etiqueta}: OK`}
          />
        </div>
      );
    }
    if (item.tipo === "ok_nota") {
      return (
        <div className="ficha-inline-pair">
          <CasillaOpcion
            texto="OK"
            marcado={Boolean(ficha[item.campoOk])}
            tono="ok"
            disabled={disabled}
            onToggle={() => actualizar(item.campoOk, !ficha[item.campoOk])}
            ariaLabel={`${item.etiqueta}: OK`}
          />
          <input
            id={idControl}
            type="text"
            maxLength={500}
            className="ficha-input"
            value={ficha[item.campoNota] || ""}
            onChange={(e) => actualizar(item.campoNota, e.target.value)}
            placeholder={item.placeholder || ""}
            aria-label={`${item.etiqueta} detalle`}
            disabled={disabled}
          />
        </div>
      );
    }
    return null;
  };

  return (
    <div className="julitza-sheet">
      {tieneItems && <div className="julitza-section-title">ITEMS</div>}

      {bloques.map((bloque, idx) => {
        if (bloque.tipo === "grupo") {
          return (
            <div className="julitza-items" key={`grupo-${idx}`}>
              {bloque.items.map((item) => {
                const key = item.campo || item.campoFecha || item.campoNota;
                const labelFor =
                  item.tipo === "fecha" || item.tipo === "texto" || item.tipo === "numero" || item.tipo === "fecha_ok" || item.tipo === "ok_nota"
                    ? `ficha-${cuaderno}-${key}`
                    : undefined;
                return (
                  <div className="julitza-row" key={key}>
                    {labelFor ? (
                      <label className="julitza-label" htmlFor={labelFor}>{item.etiqueta}</label>
                    ) : (
                      <span className="julitza-label">{item.etiqueta}</span>
                    )}
                    <div className="julitza-options">{renderFila(item)}</div>
                  </div>
                );
              })}
            </div>
          );
        }

        const item = bloque.item;
        const idArea = `ficha-${cuaderno}-${item.campo}`;
        return (
          <div className="julitza-notes-block" key={item.campo}>
            <label className="julitza-notes-label" htmlFor={idArea}>
              {item.etiqueta}
            </label>
            <textarea
              id={idArea}
              className="julitza-textarea"
              rows={item.rows || 3}
              maxLength={10000}
              value={ficha[item.campo] || ""}
              onChange={(e) => actualizar(item.campo, e.target.value)}
              placeholder={item.placeholder || ""}
              disabled={disabled}
            />
          </div>
        );
      })}
    </div>
  );
}
