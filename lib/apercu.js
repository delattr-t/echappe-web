// Aperçu audio d'un conteur : 5 s de la bienvenue de Julien dans le point de vue demandé, puis retour au point de vue courant.
import { choisirPointDeVue, deverrouillerScene, nouveauRecit, creerAudio, brancher, parole, pointDeVue } from "./scene";
import { urlBrique } from "./briques";
import { phraseApercu } from "./apercuPhrase";

const DUREE_MS = 5000;
let arreter = null;

/** Joue l'aperçu du point de vue `id` ; renvoie une fonction d'arrêt. Un nouvel appel arrête le précédent. */
export function ecouterApercu(id) {
  arreter?.();
  const avant = pointDeVue();
  choisirPointDeVue(id);   // avant deverrouillerScene : avec « aucun », celle-ci ne construit rien
  deverrouillerScene();
  nouveauRecit();
  const url = urlBrique(phraseApercu());
  if (!url) { choisirPointDeVue(avant); return () => {}; }
  const a = creerAudio(url);
  let fini = false;
  const fin = () => {
    if (fini) return; fini = true;
    clearTimeout(minuteur);
    a.onended = a.onerror = null;
    try { a.pause(); } catch {}
    parole(false);
    choisirPointDeVue(avant);
    if (arreter === fin) arreter = null;
  };
  const minuteur = setTimeout(fin, DUREE_MS);
  a.onended = fin;
  a.onerror = fin; // pas de repli en synthèse : l'aperçu est facultatif
  brancher(a); parole(true);
  a.play().catch(fin);
  arreter = fin;
  return fin;
}
