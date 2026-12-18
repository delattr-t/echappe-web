"use client";
import { DEPLACEMENTS } from "../lib/deplacements";
import { IcPied, IcVelo, IcMoto, IcVoiture } from "./Icones";

const ICONES = { pied: IcPied, velo: IcVelo, moto: IcMoto, voiture: IcVoiture };

/** Écran 1 : comment on se déplace. Pose le préréglage puis passe au choix du conteur. */
export default function EcranSortie({ s, onChoisi, onRetour }) {
  const actuel = s.reglages.deplacement;
  return (
    <div className="choix">
      <span className="surtitre or">Avant de partir</span>
      <h1 className="page">Quelle sortie ?</h1>
      <div className="tuiles" role="radiogroup" aria-label="Déplacement">
        {DEPLACEMENTS.map((d) => { const Ic = ICONES[d.id]; return (
          <button key={d.id} className="tuile" role="radio" aria-checked={actuel === d.id} aria-label={d.nom}
            onClick={() => { s.choisirDeplacement(d.id); onChoisi?.(); }}>
            <Ic /><strong>{d.nom}</strong><small>{d.desc}</small>
          </button>); })}
      </div>
      <p className="note">Le rayon, la longueur des récits et leur cadence en découlent. Tout reste réglable ensuite.</p>
      {actuel && <button className="lien" aria-label="Retour à la carte" onClick={() => onRetour?.()}>← Retour à la carte</button>}
    </div>
  );
}
