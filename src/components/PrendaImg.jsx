const FORMAS = {
  sueter: "M36 14Q50 24 64 14L89 33 80 63 70 57 72 90H28L30 57 20 63 11 33Z",
  camisa: "M30 14 8 30l12 16 8-5v49h44V41l8 5 12-16-22-16q-20 14-40 0z",
  chaqueta: "M32 12 6 32l6 48 14-3 2-30v43h44V47l2 30 14 3 6-48-26-20-18 14z",
  pantalon: "M28 8h44l4 84H56L50 42l-6 50H24z",
};

export default function PrendaImg({ prenda }) {
  if (prenda.foto) return <img className="prenda-foto" src={prenda.foto} alt={prenda.nombre} />;
  return (
    <svg className="prenda-svg" viewBox="0 0 100 100" role="img" aria-label={prenda.nombre}>
      <path d={FORMAS[prenda.tipo]} fill={prenda.hex} stroke="rgba(0,0,0,.16)" strokeWidth="1" strokeLinejoin="round" />
      {prenda.tipo === "sueter" && (
        <>
          <path d="M40 15Q50 27 60 15" fill="none" stroke="rgba(0,0,0,.2)" strokeWidth="2.2" />
          <path d="M28 82h44" stroke="rgba(0,0,0,.14)" strokeWidth="1.2" strokeDasharray="1.5 1.5" />
        </>
      )}
      {prenda.tipo === "camisa" && <path d="M50 27v62" stroke="rgba(0,0,0,.15)" strokeWidth="1" />}
      {prenda.tipo === "chaqueta" && <path d="M50 26v64" stroke="rgba(0,0,0,.25)" strokeWidth="1.2" />}
    </svg>
  );
}