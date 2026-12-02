"use client";
import { useState } from "react";
import { lienWikipedia, NIVEAUX } from "../lib/recit";
import { IcPetitPlay, IcDrapeau } from "./Icones";

const heure = (t) => new Date(t).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
const jour = (t) => new Date(t).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });

export default function EcranCarnet({ s, versRoute }) {
  const [ouvert, setOuvert] = useState(null);
  const entrees = s.carnet;

  // regroupement par jour de sortie
  const jours = [];
  for (const e of entrees) {
    const j = jour(e.date);
    if (!jours.length || jours[jours.length - 1].j !== j) jours.push({ j, e: [] });
    jours[jours.length - 1].e.push(e);
  }

  return (
    <div>
      <h1 className="page">Carnet de sortie</h1>
      <p className="note" style={{ marginTop: 6 }}>Ce que vous avez entendu. Relisez, réécoutez, ou signalez un récit raté pour qu'il soit réécrit.</p>
      {!entrees.length && <p className="vide">Rien encore : le carnet se remplit tout seul pendant vos sorties.</p>}

      {jours.map(({ j, e }) => (
        <div key={j} style={{ marginTop: 22 }}>
          <span className="surtitre">{j} · {e.length} lieu{e.length > 1 ? "x" : ""}</span>
          {e.map((x) => {
            const cle = x.titre + x.date;
            const signale = s.signales.has(x.titre);
            return (
              <div key={cle} className="fiche">
                <div className="haut">
                  <h3>{x.nom}</h3>
                  <span className="etiquette">{NIVEAUX.find((n) => n.id === x.niveau)?.nom || x.niveau}</span>
                </div>
                <span className="source">{[heure(x.date), x.commune].filter(Boolean).join(" · ")}</span>
                {ouvert === cle && <p>{x.texte}</p>}
                <div className="actions">
                  <button className="petit plein" onClick={() => { s.relireCarnet(x); versRoute(); }}>
                    <IcPetitPlay /> Réécouter
                  </button>
                  <button className="petit" onClick={() => setOuvert(ouvert === cle ? null : cle)} aria-expanded={ouvert === cle}>
                    {ouvert === cle ? "Masquer le texte" : "Lire le texte"}
                  </button>
                  <button className={`petit ${signale ? "actif" : ""}`} onClick={() => s.signaler(x.titre)} aria-pressed={signale}
                    aria-label={signale ? "Retirer le signalement" : "Signaler ce récit"}>
                    <IcDrapeau /> {signale ? "Signalé" : "Signaler"}
                  </button>
                </div>
                <a className="source" href={lienWikipedia(x.titre)} target="_blank" rel="noopener noreferrer">
                  Source : Wikipédia « {x.titre} », CC BY-SA 4.0
                </a>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
