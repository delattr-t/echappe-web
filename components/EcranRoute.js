"use client";
import { useRef } from "react";
import { formatDist } from "../lib/geo";
import { NIVEAUX, choisirTexte } from "../lib/recit";
import { categorieFine } from "../lib/categories";
import dynamic from "next/dynamic";
const Carte = dynamic(() => import("./Carte"), { ssr: false, loading: () => <div className="carte" /> });
import { IcReecouter, IcPasser, IcPause, IcLecture, IcCategorie, IcChevron } from "./Icones";
import { DEPLACEMENTS } from "../lib/deplacements";
import { POINTS_DE_VUE } from "../lib/scene";

const RAYONS = [150, 200, 250, 300, 350, 400, 450, 500, 600, 700, 800, 1000, 1200, 1500];
const fmtRayon = (m) => (m >= 1000 ? `${(m / 1000).toFixed(1).replace(".0", "")} km` : `${m} m`);
const ONDES = [18,30,44,26,40,34,20,46,38,34,24,40,44,28,16,36,42,30,22,44,40,32,20,42,36,26,44,30,18,40];
const COTE = { droite: "sur votre droite", gauche: "sur votre gauche", devant: "droit devant" };

export default function EcranRoute({ s, ouvrirSortie }) {
  const { enCours, aVenir, file, suivi, mode } = s;
  const r = s.reglages;
  const lues = Math.round(s.progression * ONDES.length);
  const refListe = useRef(null);

  // lieux autour : proches avec un texte dans le niveau choisi, plus les lointains (texte à la demande)
  const tous = s.lieuxCarte.filter((l) => l.loin || choisirTexte(l, r.niveau));
  const liste = tous.slice(0, 60);

  const ecouter = (l) => { s.ecouter(l); window.scrollTo({ top: 0, behavior: "smooth" }); };
  const rayon = r.rayon || 450;
  const regler = (sens) => {
    const i = RAYONS.findIndex((v) => v >= rayon);
    const j = Math.min(RAYONS.length - 1, Math.max(0, (i < 0 ? RAYONS.length - 1 : i) + sens));
    s.reglerReglages({ rayon: RAYONS[j] });
  };

  return (
    <div className={`route ${s.lecture ? "lecture" : ""}`}>
      {/* ---- déplacement · conteur : rouvre le choix d'entrée sans couper la sortie */}
      <button className="bandeau" aria-label="Changer de sortie" onClick={() => ouvrirSortie?.()}>
        <span>{DEPLACEMENTS.find((d) => d.id === r.deplacement)?.nom || "Vélo"} · {POINTS_DE_VUE.find((p) => p.id === (r.pointDeVue || "aucun"))?.nom}</span>
        <IcChevron />
      </button>
      {/* ---- niveau de lecture, toujours accessible */}
      <div className="pilules" role="radiogroup" aria-label="Longueur des récits">
        {NIVEAUX.map((n) => (
          <button key={n.id} role="radio" aria-checked={r.niveau === n.id} onClick={() => s.reglerReglages({ niveau: n.id })}>
            {n.nom}<small>{n.duree}</small>
          </button>
        ))}
      </div>

      {/* ---- scène : récit en cours, ou départ */}
      <section className="scene" aria-live="polite">
        {enCours ? (
          <>
            <div className="scene-haut">
              <span className="surtitre or">{s.enPause ? "En pause" : s.lecture ? "En cours" : "Dernier récit"}</span>
              <span className="etiquette">{NIVEAUX.find((n) => n.id === enCours.niveau)?.nom}</span>
            </div>
            <h2>
              <IcCategorie cle={categorieFine(enCours.lieu)} taille={34} className="ic-titre" />
              {enCours.lieu.nom || enCours.lieu.titre}
            </h2>
            <div className="lieu-sous">
              {[enCours.lieu.commune, enCours.cote && COTE[enCours.cote]].filter(Boolean).join(" · ") || " "}
            </div>
            <div className="ondes" aria-hidden="true">
              {ONDES.map((h, i) => <span key={i} className={i < lues ? "lu" : ""} style={{ height: h }} />)}
            </div>
            <div className="barre" role="progressbar" aria-label="Progression du récit"
              aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(s.progression * 100)}>
              <div style={{ width: `${s.progression * 100}%` }} />
            </div>
          </>
        ) : suivi ? (
          <>
            <span className="surtitre">À l'écoute</span>
            <p className="silence">Le commentateur attend le prochain lieu. Roulez, il prendra la parole tout seul.</p>
          </>
        ) : (
          <div className="depart-bloc">
            <p className="silence">Appuyez sur Départ et autorisez la localisation. Ensuite, plus besoin de regarder l'écran.</p>
            {s.simulationVisible && <div className="segment" role="radiogroup" aria-label="Source de position" style={{ "--n": 2 }}>
              {[["gps", "GPS réel"], ["simulation", "Simulation"]].map(([k, l]) => (
                <button key={k} role="radio" aria-checked={mode === k} onClick={() => s.choisirMode(k)}>{l}</button>
              ))}
            </div>}
            <button className="bouton or grand" onClick={s.demarrer}>Départ</button>
            {mode === "simulation" && (
              <p className="note">Simulation : un cycliste virtuel roule de Dourdan à Rambouillet (accéléré ×6) pour tester la voix sans sortir.</p>
            )}
          </div>
        )}

        {s.suite && !s.lecture && (
          <button className="bouton or suite" onClick={s.continuer}
            aria-label={`Continuer l'histoire de ${s.suite.lieu.nom || s.suite.lieu.titre}`}>
            Continuer l'histoire
            <small>{NIVEAUX.find((n) => n.id === s.suite.niveau)?.nom} · {NIVEAUX.find((n) => n.id === s.suite.niveau)?.duree}</small>
          </button>
        )}

        {(suivi || enCours) && (
          <div className="commandes">
            <button className="rond" onClick={s.reecouter} disabled={!enCours && !s.carnet.length} aria-label="Réécouter">
              <IcReecouter />
            </button>
            <button className="rond principal" onClick={s.lecturePause} disabled={!enCours} aria-label={s.lecture ? "Mettre en pause" : "Lire"}>
              {s.lecture ? <IcPause /> : <IcLecture />}
            </button>
            <button className="rond" onClick={s.passer} disabled={!s.lecture && !s.enPause} aria-label="Passer ce lieu">
              <IcPasser />
            </button>
          </div>
        )}

        {aVenir && (
          <div className="avenir">
            <span className="surtitre">À venir · {formatDist(aVenir.d)}{aVenir.c && aVenir.c !== "devant" ? ` · ${aVenir.c}` : ""}</span>
            <strong>{aVenir.nom || aVenir.titre}</strong>
            {file.length > 0 && <small>{file.length === 1 ? "1 autre lieu en attente" : `${file.length} autres lieux en attente`}</small>}
          </div>
        )}
        {s.erreur && <div className="alerte" role="status">{s.erreur}</div>}
      </section>

      {/* ---- carte et lieux autour */}
      {s.position && (
        <section className="autour">
          <div className="autour-haut">
            <h3>Autour de vous</h3>
            <span className="note">{liste.length ? `${liste.length} lieux` : ""}</span>
          </div>
          {r.eco ? (
            <div className="carte-off">Carte désactivée par le mode économie de batterie (Réglages).</div>
          ) : (
            <div className="carte-cadre">
              <Carte position={s.position} capRoute={s.capRoute} lieux={tous} rayon={rayon} trace={s.trace}
                enCoursTitre={enCours?.lieu.titre} entendus={s.entendus} surLieu={ecouter} />
              <div className="rayon" role="group" aria-label="Rayon de déclenchement">
                <button onClick={() => regler(-1)} disabled={rayon <= RAYONS[0]} aria-label="Réduire le rayon">−</button>
                <span><small>Rayon</small><b>{fmtRayon(rayon)}</b></span>
                <button onClick={() => regler(1)} disabled={rayon >= RAYONS[RAYONS.length - 1]} aria-label="Agrandir le rayon">+</button>
              </div>
            </div>
          )}
          {!liste.length && (
            <p className="vide">Aucun lieu raconté à moins de 12 km. Le catalogue couvre pour l'instant les Yvelines, l'Essonne et le Pas-de-Calais.</p>
          )}
          <div className="liste" ref={refListe}>
            {liste.map((l) => {
              const ici = enCours?.lieu.titre === l.titre;
              const entendu = s.entendus.has(l.titre);
              const [val, unite] = formatDist(l.d).split(" ");
              return (
                <button key={l.titre} className={"ligne" + (l.loin ? " loin" : "") + (ici ? " ici" : "")} onClick={() => ecouter(l)}
                  aria-label={`Écouter ${l.nom || l.titre}, à ${formatDist(l.d)}`}>
                  <IcCategorie cle={categorieFine(l)} taille={34} className={"ic-ligne" + (entendu && !ici ? " gris" : "")} />
                  <span className="corps">
                    <strong>{l.nom || l.titre}</strong>
                    <span>{[l.commune, l.c && l.c !== "derriere" ? l.c : null].filter(Boolean).join(" · ") || " "}</span>
                  </span>
                  <span className="dist">
                    <b>{val}</b><small>{unite}</small>
                    {ici ? <em className="or">en cours</em> : entendu ? <em>entendu</em> : null}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {suivi && (
        <button className="bouton discret arreter" onClick={s.arreter}>Arrêter la sortie</button>
      )}
    </div>
  );
}
