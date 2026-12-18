"use client";
import { useEffect, useRef } from "react";
import { POINTS_DE_VUE } from "../lib/scene";
import { conteursPour } from "../lib/deplacements";
import { ecouterApercu } from "../lib/apercu";
import { verifierCors } from "../lib/scene";
import { urlBrique } from "../lib/briques";
import { phraseApercu } from "../lib/apercuPhrase";
import { IcEcouter } from "./Icones";

/** Écran 2 : qui raconte, parmi les conteurs compatibles avec le déplacement ; « Écouter » joue 5 s d'aperçu. */
export default function EcranConteur({ s, onChoisi, onRetour }) {
  const actuel = s.reglages.pointDeVue || "aucun";
  const ids = conteursPour(s.reglages.deplacement);
  const arret = useRef(null);
  const stop = () => { arret.current?.(); arret.current = null; };
  useEffect(() => stop, []);
  useEffect(() => { verifierCors(urlBrique(phraseApercu())); }, []); // sans cela, le premier aperçu jouerait la voix brute
  return (
    <div className="choix">
      <span className="surtitre or">Avant de partir</span>
      <h1 className="page">Qui te raconte ?</h1>
      <div className="tuiles" role="radiogroup" aria-label="Conteur">
        {POINTS_DE_VUE.filter((p) => ids.includes(p.id)).map((p) => (
          <div key={p.id} className="tuile-conteur">
            <button className="tuile" role="radio" aria-checked={actuel === p.id} aria-label={p.nom}
              onClick={() => { stop(); s.reglerReglages({ pointDeVue: p.id }); onChoisi?.(); }}>
              <strong>{p.nom}</strong><small>{p.desc}</small>
            </button>
            <button className="ecouter" aria-label={`Écouter ${p.nom}`} disabled={s.lecture} title={s.lecture ? "Le conteur parle : l'aperçu attend la fin du récit." : undefined}
              onClick={() => { stop(); arret.current = ecouterApercu(p.id); }}>
              <IcEcouter />Écouter
            </button>
          </div>
        ))}
      </div>
      <p className="note">À écouter au casque. L'effet agit sur la voix enregistrée de Julien.</p>
      <button className="lien" onClick={() => { stop(); onRetour?.(); }}>← Retour</button>
    </div>
  );
}
