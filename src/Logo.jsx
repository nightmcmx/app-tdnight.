// Logo de TDNight: luna creciente limpia + un orbe pequeño ("el compañero").
// Un solo degradado, sin blur ni destellos: se ve nítido a 40 px y a 1024 px.
// Uso: <TDLogo size={40} />
import { useId } from "react";

export function TDLogo({ size = 40, className = "", title = "TDNight" }) {
  const k = useId().replace(/[^a-zA-Z0-9]/g, "");
  const ids = { moon: `m${k}`, cres: `c${k}`, orb: `o${k}` };
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 1024 1024"
      role="img"
      aria-label={title}
      style={{ flexShrink: 0 }}
    >
      <defs>
        <linearGradient id={ids.moon} x1="0.15" y1="0" x2="0.85" y2="1">
          <stop offset="0" stopColor="#E9DDFF" />
          <stop offset="1" stopColor="#7C3AED" />
        </linearGradient>
        <linearGradient id={ids.orb} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FFC6DA" />
          <stop offset="1" stopColor="#FF4F86" />
        </linearGradient>
        <mask id={ids.cres}>
          <rect width="1024" height="1024" fill="#000" />
          <circle cx="470" cy="520" r="340" fill="#fff" />
          <circle cx="610" cy="430" r="290" fill="#000" />
        </mask>
      </defs>
      <g mask={`url(#${ids.cres})`}>
        <rect width="1024" height="1024" fill={`url(#${ids.moon})`} />
      </g>
      <circle cx="700" cy="365" r="86" fill={`url(#${ids.orb})`} />
    </svg>
  );
}
