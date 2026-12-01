export default function IconoRopero({ size = 20, className = "" }) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {/* corona clásica */}
      <path d="M5 3.5h14l1.6 2.6H3.4L5 3.5Z" />
      <path d="M4.2 7.2h15.6" />
      {/* cuerpo */}
      <rect x="4.4" y="7.2" width="15.2" height="12.8" rx="1" />
      <path d="M12 7.2v12.8" />
      {/* paneles de las puertas */}
      <rect x="6.2" y="9.2" width="4.4" height="8.4" rx="0.6" />
      <rect x="13.4" y="9.2" width="4.4" height="8.4" rx="0.6" />
      {/* perillas */}
      <circle cx="10.7" cy="13.4" r="0.85" fill="currentColor" stroke="none" />
      <circle cx="13.3" cy="13.4" r="0.85" fill="currentColor" stroke="none" />
      {/* base y patas */}
      <path d="M3.8 20h16.4" />
      <path d="M6.5 20v2M17.5 20v2" />
    </svg>
  );
}
