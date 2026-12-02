// Transitions du commentateur : phrases écrites à la main (fiables, gratuites, courtes),
// assemblées par l'app selon ce qui vient d'être raconté et ce qui arrive.
// Catégories (colonne `categorie` du catalogue) : village, chateau, eglise, nature, eau, monument, evenement, autre.

import { formatDist } from "./geo";

const NOM_CAT = {
  village: "village", chateau: "château", eglise: "église", nature: "espace naturel",
  eau: "ouvrage d'eau", monument: "monument", evenement: "lieu de mémoire", autre: "lieu",
};

// Ouverture quand le lieu précédent est proche et récent. {prec} = nom du lieu précédent.
const LIAISONS = {
  "chateau>eglise": ["Après le château, son église.", "Le château avait son église : la voici.", "Du château à l'église, il n'y a qu'un pas."],
  "eglise>chateau": ["Après l'église, le château.", "Le clocher derrière vous, place au château."],
  "village>village": ["Un village chasse l'autre.", "Déjà le village suivant.", "Nous changeons de village."],
  "village>eglise": ["Au cœur du village, l'église.", "Et voici l'église du village."],
  "village>chateau": ["Le village a aussi son château.", "À la sortie du village, le château."],
  "nature>nature": ["Autre site naturel, autre histoire.", "Toujours en pleine nature, mais ici, c'est différent."],
  "eau>eau": ["Encore de l'eau, mais celle-ci a sa propre histoire.", "L'eau nous accompagne."],
  "nature>eau": ["L'eau n'est jamais loin dans ce paysage."],
  "eau>nature": ["Nous quittons l'eau pour les bois."],
  "*>evenement": ["Ici, l'histoire s'est écrite dans le sang.", "Un lieu de mémoire, maintenant."],
  "*>monument": ["Un monument marque ce passage."],
  "*>*": ["Restons dans les parages.", "Un peu plus loin.", "Nous n'avons pas fini avec ce coin."],
};

// Annonce du prochain lieu, à la fin d'un récit. {dist} = distance, {nom} = nom du lieu.
const ANNONCES = [
  "Dans {dist}, {nom}.",
  "Prochain rendez-vous dans {dist} : {nom}.",
  "Gardez l'oreille ouverte : {nom} dans {dist}.",
  "{nom} vous attend dans {dist}.",
];

const derniers = []; // formules récentes, pour ne jamais répéter la même
function piocher(liste) {
  const candidats = liste.filter((p) => !derniers.includes(p));
  const choix = (candidats.length ? candidats : liste)[Math.floor(Math.random() * (candidats.length ? candidats.length : liste.length))];
  derniers.push(choix);
  if (derniers.length > 6) derniers.shift();
  return choix;
}

/**
 * Phrase d'ouverture reliant le lieu précédent au lieu actuel, ou "" si pas de lien à faire.
 * precedent : { categorie, distanceM, ilYAMs } ; actuel : { categorie }.
 */
export function liaisonEntree(precedent, actuel) {
  if (!precedent || precedent.distanceM > 2000 || precedent.ilYAMs > 10 * 60 * 1000) return "";
  const a = precedent.categorie || "autre", b = actuel.categorie || "autre";
  const liste = LIAISONS[`${a}>${b}`] || LIAISONS[`*>${b}`] || LIAISONS["*>*"];
  return piocher(liste);
}

/** Annonce du lieu suivant si proche et devant, sinon "". */
export function annonceSuite(suivant) {
  if (!suivant || suivant.d == null || suivant.d > 3000 || suivant.d < 300) return "";
  if (suivant.c !== "devant") return ""; // on n'annonce que ce qu'on va traverser
  const dist = formatDist(Math.round(suivant.d / 100) * 100);
  return piocher(ANNONCES).replace("{dist}", dist).replace("{nom}", suivant.nom || suivant.titre);
}

/** Deux lieux « jumeaux » (même catégorie naturelle, très proches) : on ne les enchaîne pas. */
export function redite(precedent, actuel, distanceM) {
  if (!precedent || !actuel) return false;
  const c = actuel.categorie;
  return (c === "nature" || c === "eau") && precedent.categorie === c && distanceM < 1000;
}

export const nomCategorie = (c) => NOM_CAT[c] || NOM_CAT.autre;
