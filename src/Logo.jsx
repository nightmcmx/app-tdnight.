// Logo de TDNight: luna creciente + el "compañero" luminoso de la app + tres destellos que suben
// (un paso a la vez). Es un SVG dentro del código (no depende de ningún archivo de imagen).
// Uso: <TDLogo size={44} />  (size = alto en píxeles).
import { useId } from "react";

export function TDLogo({ size = 40, className = "", title = "TDNight" }) {
  const k = useId().replace(/[^a-zA-Z0-9]/g, "");
  const ids = { moon: `m${k}`, orb: `o${k}`, glow: `g${k}`, glowS: `s${k}`, cres: `c${k}` };
  return (
    <svg className={className} width={(size * 900) / 760} height={size} viewBox="60 100 900 760" role="img" aria-label={title} style={{ flexShrink: 0 }}>
      <defs>
        <linearGradient id={ids.moon} x1="0.1" y1="0" x2="0.8" y2="1"><stop offset="0" stopColor="#FFFFFF" /><stop offset="0.45" stopColor="#DDD0FF" /><stop offset="1" stopColor="#8B5CF6" /></linearGradient>
        <radialGradient id={ids.orb} cx="0.36" cy="0.32" r="0.8"><stop offset="0" stopColor="#FFF4F8" /><stop offset="0.35" stopColor="#FFB3CC" /><stop offset="1" stopColor="#FF4F86" /></radialGradient>
        <filter id={ids.glow} x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="22" /></filter>
        <filter id={ids.glowS} x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="14" /></filter>
        <mask id={ids.cres}><rect width="1024" height="1024" fill="#000" /><circle cx="470" cy="520" r="318" fill="#fff" /><circle cx="598" cy="440" r="268" fill="#000" /></mask>
      </defs>
      <g mask={`url(#${ids.cres})`} filter={`url(#${ids.glow})`} opacity="0.75"><rect width="1024" height="1024" fill="#8B5CF6" /></g>
      <g mask={`url(#${ids.cres})`}><rect width="1024" height="1024" fill={`url(#${ids.moon})`} /></g>
      <circle cx="668" cy="408" r="118" fill="#FF7A9C" opacity="0.55" filter={`url(#${ids.glowS})`} />
      <circle cx="668" cy="408" r="150" fill="none" stroke="#FFB3CC" strokeOpacity="0.35" strokeWidth="5" />
      <circle cx="668" cy="408" r="104" fill={`url(#${ids.orb})`} />
      <path d="M742 700 l11 30 30 11 -30 11 -11 30 -11 -30 -30 -11 30 -11z" fill="#FFF4F8" opacity="0.95" />
      <path d="M818 612 l8 22 22 8 -22 8 -8 22 -8 -22 -22 -8 22 -8z" fill="#E9D5FF" opacity="0.9" />
      <path d="M868 520 l6 16 16 6 -16 6 -6 16 -6 -16 -16 -6 16 -6z" fill="#C4B5FD" opacity="0.85" />
    </svg>
  );
}
