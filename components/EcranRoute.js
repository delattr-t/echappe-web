"use client";
import { formatDist } from "../lib/geo";
import { NIVEAUX } from "../lib/recit";
import dynamic from "next/dynamic";
const Carte = dynamic(() => import("./Carte"), { ssr: false });
import { IcReecouter, IcPasser, IcPause, IcLecture, IcEpingle, IcChevron } from "./Icones";

const ONDES = [18,30,44,26,40,34,20,46,38,34,24,40,44,28,16,36,42,30,22,44,40,32,20,42,36,26,44,30,18,40];
const COTE = { droite: "sur votre droite", gauche: "sur votre gauche", devant: "droit devant" };

export default function EcranRoute({ s, versAutour }) {
  const { enCours, aVenir, file, suivi, mode } = s;
  const niveauNom = enCours ? NIVEAUX.find((n) => n.id === enCours.niveau)?.nom : null;
  const lues = Math.round(s.progression * ONDES.length);

  return (
    <div className={`route ${s.lecture ? "lecture" : ""}`}>
      <div className="scene" aria-live="polite">
        {enCours ? (
          <>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <span className="surtitre or">{s.enPause ? "En pause" : s.lecture ? "En cours" : "Dernier récit"}</span>
              {niveauNom && <span className="etiquette">{niveauNom}</span>}
            </div>
            <h2>{enCours.lieu.nom || enCours.lieu.titre}</h2>
            <div className="lieu-sous">
              {[enCours.lieu.commune, enCours.cote && COTE[enCours.cote]].filter(Boolean).join(" · ") || " "}
            </div>
            <div className="ondes" aria-hidden="true">
              {ONDES.map((h, i) => <span key={i} className={i < lues ? "lu" : ""} style={{ height: h }} />)}
            </div>
            <div className="barre" role="progressbar" aria-label="Progression du récit"
              aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(s.progression * 100)}>
              <div style={{ width: `${s.progression * 100}%` }} />
            </div>
          </>
        ) : (
          <>
            <span className="surtitre">{suivi ? "À l'écoute" : "Prêt au départ"}</span>
            <p className="silence">
              {suivi
                ? "Le commentateur attend le prochain lieu. Roulez, il prendra la parole tout seul."
                : "Choisissez GPS ou simulation, puis Départ. Ensuite, plus besoin de regarder l'écran."}
            </p>
          </>
        )}

        {suivi && s.position && !s.reglages.eco && (
          <button className="mini-carte" onClick={versAutour} aria-label="Voir la carte">
            <Carte compact position={s.position} capRoute={s.capRoute} lieux={s.lieuxCarte.slice(0, 60)} rayon={s.reglages.rayon}
              trace={s.trace} enCoursTitre={s.enCours?.lieu.titre} entendus={s.entendus} surLieu={() => {}} />
          </button>
        )}
        {aVenir && (
          <button className="carte-avenir" onClick={versAutour}>
            <IcEpingle style={{ color: "var(--or)" }} />
            <span className="txt">
              <span className="surtitre">À venir · {formatDist(aVenir.d)}{aVenir.c && aVenir.c !== "devant" ? ` · ${aVenir.c}` : ""}</span>
              <strong>{aVenir.nom || aVenir.titre}</strong>
            </span>
            <IcChevron style={{ color: "var(--gris)" }} />
          </button>
        )}
        {file.length > 0 && (
          <div className="file">
            {file.length === 1 ? "1 lieu en attente : " : `${file.length} lieux en attente : `}
            {file.map((l) => l.nom || l.titre).join(", ")}
          </div>
        )}
        {s.erreur && <div className="alerte" role="status">{s.erreur}</div>}
      </div>

      {suivi || enCours ? (
        <>
          {s.suite && !s.lecture && (
            <button className="bouton or suite" onClick={s.continuer}
              aria-label={`Continuer l'histoire de ${s.suite.lieu.nom || s.suite.lieu.titre}`}>
              Continuer l'histoire
              <small>{NIVEAUX.find((n) => n.id === s.suite.niveau)?.nom} · {NIVEAUX.find((n) => n.id === s.suite.niveau)?.duree}</small>
            </button>
          )}
          <div className="commandes">
            <button className="rond" onClick={s.reecouter} disabled={!enCours && !s.carnet.length} aria-label="Réécouter">
              <IcReecouter />
            </button>
            <button className="rond principal" onClick={s.lecturePause} disabled={!enCours}
              aria-label={s.lecture ? "Mettre en pause" : "Lire"}>
              {s.lecture ? <IcPause /> : <IcLecture />}
            </button>
            <button className="rond" onClick={s.passer} disabled={!s.lecture && !s.enPause} aria-label="Passer ce lieu">
              <IcPasser />
            </button>
          </div>
          <div className="legende-cmd" aria-hidden="true">
            <span>Réécouter</span><span>{s.lecture ? "Pause" : "Lecture"}</span><span>Passer</span>
          </div>
        </>
      ) : null}

      <div className="depart">
        {!suivi && (
          <div className="segment" role="radiogroup" aria-label="Source de position" style={{ "--n": 2 }}>
            {[["gps", "GPS réel"], ["simulation", "Simulation"]].map(([k, l]) => (
              <button key={k} role="radio" aria-checked={mode === k} onClick={() => s.choisirMode(k)}>{l}</button>
            ))}
          </div>
        )}
        {suivi ? (
          <button className="bouton discret" onClick={s.arreter}>Arrêter la sortie</button>
        ) : (
          <button className="bouton or" onClick={s.demarrer}>Départ</button>
        )}
        {!suivi && mode === "simulation" && (
          <p className="note">Simulation : un cycliste virtuel roule de Dourdan à Rambouillet (accéléré ×6) pour tester la voix sans sortir.</p>
        )}
      </div>
    </div>
  );
}
