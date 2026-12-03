"use client";
import { IcCategorie } from "./Icones";
import { categorieFine } from "../lib/categories";
import { formatDist } from "../lib/geo";
import { choisirTexte } from "../lib/recit";
import dynamic from "next/dynamic";

const Carte = dynamic(() => import("./Carte"), { ssr: false, loading: () => <div className="carte" /> });

export default function EcranAutour({ s, versRoute }) {
  const lieux = s.lieux.filter((l) => choisirTexte(l, s.reglages.niveau)).slice(0, 40);

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 10 }}>
        <h1 className="page">Autour de moi</h1>
        <span className="note">{lieux.length ? `${lieux.length} lieux` : ""}</span>
      </div>

      {s.reglages.eco ? (
        <div className="carte-off">Carte désactivée par le mode économie de batterie (Réglages).</div>
      ) : (
        <Carte position={s.position} capRoute={s.capRoute} lieux={lieux} rayon={s.reglages.rayon} enCoursTitre={s.enCours?.lieu.titre}
          entendus={s.entendus} surLieu={(l) => { s.ecouter(l); versRoute(); }} />
      )}

      {!s.position && (
        <p className="vide">Lancez une sortie (GPS ou simulation) pour voir les lieux autour de vous, triés par distance.</p>
      )}
      {s.position && !lieux.length && (
        <p className="vide">Aucun lieu raconté à moins de 3 km. Le catalogue couvre pour l'instant les Yvelines et quelques lieux voisins.</p>
      )}

      <div className="liste">
        {lieux.map((l) => {
          const enCours = s.enCours?.lieu.titre === l.titre;
          const entendu = s.entendus.has(l.titre);
          const [val, unite] = formatDist(l.d).split(" ");
          return (
            <button key={l.titre} className="ligne" onClick={() => { s.ecouter(l); versRoute(); }}
              aria-label={`Écouter ${l.nom || l.titre}, à ${formatDist(l.d)}`}>
              <span className="pastille-dist" style={{ color: enCours ? "var(--or)" : undefined }}>
                {val}<small>{unite}</small>
              </span>
              <span className="corps">
                <strong><IcCategorie cle={categorieFine(l)} taille={22} className="ic-cat" />{l.nom || l.titre}</strong>
                <span>{[l.commune, l.c && l.c !== "derriere" ? l.c : null].filter(Boolean).join(" · ") || " "}</span>
              </span>
              <span className={`etat ${enCours ? "or" : entendu ? "gris" : ""}`}>
                {enCours ? "EN COURS" : entendu ? "ENTENDU" : ""}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
