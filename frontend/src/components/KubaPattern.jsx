import { useId } from "react";

/** Motif géométrique inspiré des tissus Kuba : décor du bandeau d'accueil. */
export default function KubaPattern({ className }) {
  const id = useId();
  return (
    <svg className={className} aria-hidden="true" focusable="false" width="100%" height="100%">
      <defs>
        <pattern id={id} width="64" height="64" patternUnits="userSpaceOnUse">
          <g fill="none" stroke="currentColor" strokeWidth="1.5">
            <path d="M32 2 62 32 32 62 2 32Z" />
            <path d="M32 16 48 32 32 48 16 32Z" />
            <path d="M0 0 8 8M64 0 56 8M0 64 8 56M64 64 56 56" />
            <path d="M26 32h12M32 26v12" />
          </g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}

export function LogoMark({ size = 36 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <rect x="2" y="2" width="60" height="60" rx="30" fill="#fff" />
      <clipPath id="drc-emblem-clip"><circle cx="32" cy="32" r="27" /></clipPath>
      <g clipPath="url(#drc-emblem-clip)">
        <rect x="5" y="5" width="54" height="54" fill="#007FFF" />
        <path d="M-4 46 47-4h18L14 63H-4Z" fill="#F7D618" />
        <path d="M-2 44 45-3h14L12 63H-2Z" fill="#CE1021" />
        <path d="m21 15 2.1 5.4 5.7.3-4.4 3.6 1.5 5.5-4.9-3.1-4.8 3.1 1.4-5.5-4.4-3.6 5.7-.3Z" fill="#F7D618" />
      </g>
      <circle cx="32" cy="32" r="27" fill="none" stroke="#d8e3f4" strokeWidth="2" />
    </svg>
  );
}
