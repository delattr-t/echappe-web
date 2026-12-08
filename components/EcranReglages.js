"use client";
import { useEffect, useState } from "react";
import { voixFrancaises, nomVoix, essayerVoix, voixDisponible } from "../lib/voix";
import { CONTEURS } from "../lib/useSortie";
import { NIVEAUX } from "../lib/recit";
import { VERSION, DATE_VERSION } from "../lib/version";

export default function EcranReglages({ s }) {
  const r = s.reglages;
  const [voix, setVoix] = useState([]);
  useEffect(() => {
    if (!voixDisponible()) return;
    const maj = () => setVoix(voixFrancaises());
    maj();
    window.speechSynthesis.addEventListener("voiceschanged", maj);
    const t = setTimeout(maj, 800);
    return () => { window.speechSynthesis.removeEventListener("voiceschanged", maj); clearTimeout(t); };
  }, []);
  return (
    <div>
      <h1 className="page">Réglages</h1>

      <div className="groupe">
        <span className="surtitre">Longueur des récits</span>
        <div className="niveaux" role="radiogroup" aria-label="Longueur des récits">
          {NIVEAUX.map((n) => (
            <button key={n.id} role="radio" aria-checked={r.niveau === n.id} onClick={() => s.reglerReglages({ niveau: n.id })}>
              <strong>{n.nom}</strong><small>{n.duree}</small>
            </button>
          ))}
        </div>
        <p className="note">Si un lieu n'a pas encore la longueur choisie, l'app lit la plus proche disponible. Aujourd'hui, le catalogue est surtout en Flash.</p>
      </div>

      <div className="groupe">
        <span className="surtitre">Narration</span>
        <div className="reglage">
          <div className="corps">
            <label htmlFor="auto">Déclenchement automatique</label>
            <small>La voix se lance en approchant d'un lieu</small>
          </div>
          <input id="auto" type="checkbox" checked={r.auto} onChange={(e) => s.reglerReglages({ auto: e.target.checked })} />
        </div>
        <div className="reglage">
          <div className="corps">
            <label htmlFor="accueil">Message de bienvenue au départ</label>
            <small>« Bienvenue sur Échappée… je suis {(CONTEURS.find((c) => c.id === (r.conteur || "julien")) || CONTEURS[0]).nom}, nous traversons les Yvelines »</small>
          </div>
          <input id="accueil" type="checkbox" checked={r.accueil !== false} onChange={(e) => s.reglerReglages({ accueil: e.target.checked })} />
        </div>
        <div className="reglage">
          <div className="corps">
            <label htmlFor="suite">Proposer la suite de l'histoire</label>
            <small>Après un Flash, la voix propose le récit plus long du même lieu (bouton suivant)</small>
          </div>
          <input id="suite" type="checkbox" checked={r.proposerSuite !== false} onChange={(e) => s.reglerReglages({ proposerSuite: e.target.checked })} />
        </div>
        <div className="reglage" style={{ flexDirection: "column", alignItems: "stretch", gap: 10, paddingBottom: 14 }}>
          <div className="corps">
            <label>Narrateur</label>
            <small>La voix qui raconte, et qui se présente au départ</small>
          </div>
          <div className="niveaux" role="radiogroup" aria-label="Narrateur" style={{ gridTemplateColumns: "repeat(2,minmax(0,1fr))" }}>
            {CONTEURS.map((c) => (
              <button key={c.id} role="radio" aria-checked={(r.conteur || "julien") === c.id} onClick={() => s.reglerReglages({ conteur: c.id })}>
                <strong>{c.nom}</strong><small>{c.enregistre ? "voix enregistrée" : "synthèse du téléphone"}</small>
              </button>
            ))}
          </div>
          <small className="note">{(CONTEURS.find((c) => c.id === (r.conteur || "julien")) || CONTEURS[0]).description}</small>
        </div>
        <div className="reglage">
          <div className="corps">
            <label htmlFor="voix">Voix de Léa (synthèse)</label>
            <small>{voix.length ? `${voix.length} voix françaises sur ce téléphone · les voix « en ligne » sont plus naturelles · sert aux annonces et en secours` : "Aucune voix française trouvée : installez « Synthèse vocale Google » et une voix fr-FR dans les réglages Android"}</small>
          </div>
          <div className="voix-choix">
            <select id="voix" className="champ" value={r.voix || ""} onChange={(e) => s.reglerReglages({ voix: e.target.value || null })}>
              <option value="">Automatique{voix[0] ? ` (${nomVoix(voix[0])})` : ""}</option>
              {voix.map((v) => <option key={v.voiceURI} value={v.voiceURI}>{nomVoix(v)}</option>)}
            </select>
            <button type="button" className="bouton petit-bouton" onClick={() => essayerVoix(r.voix)}>Essayer</button>
          </div>
        </div>
        <div className="reglage">
          <div className="corps">
            <label htmlFor="debit">Débit de la voix</label>
            <small>{r.debit < 0.95 ? "Posé" : r.debit > 1.05 ? "Rapide" : "Normal"}</small>
          </div>
          <input id="debit" type="range" min="0.8" max="1.25" step="0.05" value={r.debit}
            onChange={(e) => s.reglerReglages({ debit: parseFloat(e.target.value) })} />
        </div>
        <div className="reglage">
          <div className="corps">
            <label htmlFor="rayon">Rayon de déclenchement</label>
            <small>{r.rayon >= 1000 ? `${(r.rayon / 1000).toFixed(1)} km` : `${r.rayon} m`} · un lieu se lance quand il entre dans ce cercle</small>
          </div>
          <input id="rayon" type="range" min="200" max="1500" step="50" value={r.rayon || 450}
            onChange={(e) => s.reglerReglages({ rayon: parseInt(e.target.value, 10) })} />
        </div>
      </div>

      <div className="groupe">
        <span className="surtitre">Batterie</span>
        <div className="reglage">
          <div className="corps">
            <label htmlFor="eco">Mode économie</label>
            <small>Désactive la carte, le GPS passe en précision réduite (relevé toutes les 15 s), plus d'animation. À activer dès que la sortie dépasse 3 h.</small>
          </div>
          <input id="eco" type="checkbox" checked={r.eco} onChange={(e) => s.reglerReglages({ eco: e.target.checked })} />
        </div>
        <p className="note">Le mode GPS prend effet au prochain Départ.</p>
      </div>

      <div className="groupe">
        <span className="surtitre">Mains libres</span>
        <p className="note">
          Pendant une sortie, les boutons de votre casque ou d'une télécommande Bluetooth de guidon pilotent la voix :
          lecture/pause, suivant pour passer un lieu, précédent pour réécouter. Les mêmes commandes apparaissent sur l'écran verrouillé.
        </p>
        <p className="note">
          Limite du web : un téléphone verrouillé finit par couper le GPS d'une page web, et donc le déclenchement.
          Gardez l'écran allumé (l'app empêche la mise en veille) ; la future appli Android lèvera cette limite.
        </p>
      </div>

      <div className="groupe">
        <span className="surtitre">Carnet</span>
        <button className="bouton fantome" onClick={() => { if (confirm("Effacer le carnet et réentendre tous les lieux ?")) s.viderCarnet(); }}>
          Effacer le carnet
        </button>
      </div>

      <p className="note" style={{ marginTop: 28 }}>
        Récits rédigés à partir de Wikipédia (CC BY-SA 4.0), vérifiés automatiquement contre leur source.
      </p>
      <p className="note" style={{ marginTop: 10 }}>
        Échappée <strong>v{VERSION}</strong> · {DATE_VERSION} ·{" "}
        <a href="https://github.com/delattr-t/echappe-web/blob/main/CHANGELOG.md" target="_blank" rel="noopener noreferrer">historique des versions</a>
      </p>
    </div>
  );
}
