// Icônes au trait (pas d'emoji : lisibles et nettes à toutes tailles).
import { useId } from "react";
import { ICONES } from "../lib/categories";

const base = { fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true };

export const IcRoute = (p) => (<svg width="24" height="24" viewBox="0 0 24 24" {...base} {...p}><path d="M4 20l5-14 5 10 6-6" /></svg>);
export const IcAutour = (p) => (<svg width="24" height="24" viewBox="0 0 24 24" {...base} {...p}><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="3" /></svg>);
export const IcCarnet = (p) => (<svg width="24" height="24" viewBox="0 0 24 24" {...base} {...p}><path d="M5 3h12a2 2 0 0 1 2 2v16l-4-3-4 3-4-3-4 3V5a2 2 0 0 1 2-2z" /></svg>);
export const IcReglages = (p) => (<svg width="24" height="24" viewBox="0 0 24 24" {...base} {...p}><path d="M4 7h10M18 7h2M4 17h4M12 17h8" /><circle cx="16" cy="7" r="2" /><circle cx="10" cy="17" r="2" /></svg>);
export const IcReecouter = (p) => (<svg width="28" height="28" viewBox="0 0 24 24" {...base} {...p}><path d="M3 12a9 9 0 1 0 3-6.7" /><path d="M3 4v5h5" /></svg>);
export const IcPasser = (p) => (<svg width="28" height="28" viewBox="0 0 24 24" {...base} {...p}><path d="M5 5l10 7-10 7z" /><path d="M19 5v14" /></svg>);
export const IcPause = (p) => (<svg width="36" height="36" viewBox="0 0 24 24" fill="#141413" aria-hidden="true" {...p}><rect x="6" y="5" width="4" height="14" rx="1" /><rect x="14" y="5" width="4" height="14" rx="1" /></svg>);
export const IcLecture = (p) => (<svg width="36" height="36" viewBox="0 0 24 24" fill="#141413" aria-hidden="true" {...p}><path d="M7 5v14l12-7z" /></svg>);
export const IcEpingle = (p) => (<svg width="22" height="22" viewBox="0 0 24 24" {...base} {...p}><path d="M12 22s7-7 7-12a7 7 0 0 0-14 0c0 5 7 12 7 12z" /><circle cx="12" cy="10" r="2.5" /></svg>);
export const IcChevron = (p) => (<svg width="20" height="20" viewBox="0 0 24 24" {...base} {...p}><path d="M9 18l6-6-6-6" /></svg>);
export const IcDrapeau = (p) => (<svg width="18" height="18" viewBox="0 0 24 24" {...base} {...p}><path d="M4 22V4a1 1 0 0 1 1-1h11l-1 4 1 4H5" /></svg>);
export const IcPetitPlay = (p) => (<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...p}><path d="M7 5v14l12-7z" /></svg>);

/** Médaille dorée avec le pictogramme de catégorie fine (clé de lib/categories.js). */
export const IcCategorie = ({ cle, taille = 28, ...p }) => {
  const ic = ICONES[cle] || ICONES.autre;
  const id = useId();
  return (
    <svg width={taille} height={taille} viewBox="0 0 48 48" aria-hidden="true" {...p}>
      <title>{ic.label}</title>
      <defs>
        <radialGradient id={`${id}o`} cx="35%" cy="28%" r="75%"><stop offset="0" stopColor="#F6DC7A" /><stop offset=".55" stopColor="#C9A227" /><stop offset="1" stopColor="#8E6B12" /></radialGradient>
        <linearGradient id={`${id}b`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#A98415" /><stop offset="1" stopColor="#5E4508" /></linearGradient>
      </defs>
      <circle cx="24" cy="24" r="24" fill={`url(#${id}b)`} />
      <circle cx="24" cy="24" r="21.5" fill={`url(#${id}o)`} />
      <circle cx="24" cy="24" r="18.5" fill="none" stroke="#FFF1B3" strokeOpacity=".55" strokeWidth="1.2" />
      <circle cx="24" cy="24" r="17.3" fill="none" stroke="#6E5208" strokeOpacity=".45" strokeWidth=".8" />
      <g transform="translate(8.4 8.4) scale(1.3)"><path d={ic.d} fill="#3A2A05" fillRule="evenodd" /></g>
    </svg>
  );
};
