// Transitions du commentateur, assemblées par l'app à partir de ce que le moteur sait :
// lieu précédent (famille, commune, distance, temps écoulé), lieu actuel (catégorie fine,
// commune), rang dans la sortie. Règles : jamais deux fois la même formule dans une sortie,
// une seule idée par transition, et le silence quand il n'y a rien d'intéressant à dire.

import { categorieFine } from "./categories";
import { formatDist } from "./geo";

// Familles pour les enchaînements (la catégorie fine est trop fine pour écrire 18×18 formules).
const FAMILLE = {
  eglise: "sacre", chateau: "chateau", maison: "chateau", village: "village",
  foret: "nature", parc: "nature", nature: "nature", ile: "eau", lac: "eau", riviere: "eau", eau: "eau", pont: "eau",
  musee: "culture", monument: "culture", evenement: "culture", gare: "technique", moulin: "technique", autre: "autre",
};

// Nom commun avec article, pour les annonces (« un château », « une église »).
const NOM = {
  eglise: "une église", chateau: "un château", maison: "une demeure", village: "un village",
  foret: "une forêt", parc: "un parc", nature: "un site naturel", ile: "une île", lac: "un plan d'eau",
  riviere: "une rivière", eau: "un plan d'eau", pont: "un pont", musee: "un musée", monument: "un monument",
  evenement: "un lieu de mémoire", gare: "une gare", moulin: "un moulin", autre: "un lieu",
};

// --- formules. {prec} nom du lieu précédent, {commune} commune actuelle, {dist} distance, {min} minutes.
const PREMIER = [
  "Première histoire de la sortie.",
  "Pour ouvrir cette sortie,",
  "On commence par là.",
  "",
  "",
];

const ENTREE_COMMUNE = [
  "Nous entrons dans {commune}.",
  "Voici {commune}.",
  "Bienvenue à {commune}.",
  "{commune}, maintenant.",
  "Changement de commune : {commune}.",
  "Nous voilà à {commune}.",
];

const MEME_COMMUNE = [
  "Toujours à {commune},",
  "Sans quitter {commune},",
  "Encore à {commune} :",
  "",
  "",
];

const LONG_SILENCE = [
  "Après {min} minutes de route, une nouvelle histoire.",
  "Il était temps : voici de quoi raconter.",
  "Le paysage a défilé en silence. Voici qui le rompt.",
  "Reprenons le fil.",
  "Après une longue ligne droite sans histoire,",
];

const PROCHE = [ // < 600 m du précédent, tout juste raconté
  "À deux pas,",
  "Juste à côté,",
  "Sans reprendre notre souffle,",
  "Dans la foulée,",
  "Même pas le temps de changer de braquet :",
];

const DISTANCE = [ // 600 m – 3 km
  "{dist} plus loin,",
  "Après {dist},",
  "{dist} ont suffi pour changer d'histoire.",
  "Un peu plus loin,",
];

const ENCHAINEMENT = {
  "chateau>sacre": ["Le château avait son église.", "Après le château, son église.", "Les seigneurs d'ici priaient là.", "Du château à l'église, il n'y a qu'un pas."],
  "sacre>chateau": ["Le clocher derrière vous, place au château.", "Après l'église, les seigneurs.", "De l'église au château : les deux pouvoirs du village."],
  "sacre>sacre": ["Autre clocher, autre histoire.", "Les églises se suivent et ne se ressemblent pas.", "Encore une église, mais celle-ci a sa propre histoire."],
  "chateau>chateau": ["Un château peut en cacher un autre.", "Les châteaux ne manquent pas par ici.", "Autre château, autres maîtres."],
  "village>village": ["Un village chasse l'autre.", "Déjà le village suivant.", "Nous changeons de village.", "Les villages se succèdent."],
  "village>sacre": ["Au cœur du village, l'église.", "Voici l'église du village."],
  "village>chateau": ["Le village a aussi son château.", "À la sortie du village, le château."],
  "sacre>village": ["Le village qui va avec.", "Autour de l'église, le village."],
  "chateau>village": ["Le village qui vivait du château.", "Au pied du château, le village."],
  "nature>nature": ["Autre site naturel, autre histoire.", "Toujours en pleine nature, mais ici c'est différent.", "Le paysage continue, l'histoire change."],
  "eau>eau": ["L'eau nous accompagne.", "Encore de l'eau, mais celle-ci a sa propre histoire.", "Nous suivons l'eau."],
  "nature>eau": ["L'eau n'est jamais loin dans ce paysage.", "Des bois à l'eau."],
  "eau>nature": ["Nous quittons l'eau pour les bois.", "De l'eau aux arbres."],
  "nature>chateau": ["Au bord de ces bois, un château.", "Les seigneurs chassaient ici : voici leur château."],
  "chateau>nature": ["Le château avait ses terres : les voici.", "Après les pierres, les arbres."],
  "nature>village": ["Le village après les bois.", "Nous sortons des bois."],
  "village>nature": ["Le village derrière vous, place à la nature.", "Nous quittons les maisons pour les arbres."],
  "eau>village": ["Le village s'est installé près de l'eau.", "Au bord de l'eau, le village."],
  "village>eau": ["Le village avait son eau.", "À la sortie du village, l'eau."],
  "*>culture": ["Un lieu de mémoire, maintenant.", "Ici, l'histoire a laissé une trace.", "Arrêt sur une mémoire."],
  "*>technique": ["Une autre histoire : celle du travail.", "Place à la technique."],
  "culture>*": ["Après la mémoire, le présent.", "Revenons au paysage."],
  "*>*": ["Restons dans les parages.", "Un peu plus loin.", "Nous n'avons pas fini avec ce coin.", "Autre lieu, autre histoire.", "Poursuivons."],
};

const ANNONCES = [
  "Dans {dist}, {nom}.",
  "Prochain rendez-vous dans {dist} : {nom}.",
  "Gardez l'oreille ouverte : {nom} dans {dist}.",
  "{nom} vous attend dans {dist}.",
  "Dans {dist}, {quoi} : {nom}.",
  "Prochaine histoire dans {dist}, {quoi}.",
  "Encore {dist} avant {nom}.",
  "{quoi} dans {dist}, {nom}.",
];

// --- tirage sans répétition sur la sortie
let utilisees = new Set();
export function reinitialiserTransitions() { utilisees = new Set(); }

function piocher(liste) {
  const candidats = liste.filter((p) => !utilisees.has(p));
  const source = candidats.length ? candidats : liste;
  const choix = source[Math.floor(Math.random() * source.length)];
  if (choix) utilisees.add(choix);
  return choix || "";
}

function remplir(phrase, v) {
  return phrase.replace("{prec}", v.prec || "").replace("{commune}", v.commune || "")
    .replace("{dist}", v.dist || "").replace("{min}", v.min || "").replace("{nom}", v.nom || "")
    .replace("{quoi}", v.quoi || "");
}

const majuscule = (t) => (t ? t[0].toUpperCase() + t.slice(1) : t);

/**
 * Phrase(s) d'introduction avant un récit déclenché automatiquement, ou "".
 * ctx : { precedent: { lieu, fin } | null, actuel, distanceM, ilYAMs, rang }
 *   rang = nombre de récits déjà racontés dans la sortie (0 pour le premier).
 */
export function transition(ctx) {
  const { precedent, actuel, distanceM, ilYAMs, rang } = ctx;
  const catA = categorieFine(actuel);
  const communeA = actuel.commune && actuel.commune !== (actuel.nom || actuel.titre) ? actuel.commune : null;

  // premier récit de la sortie
  if (!precedent || rang === 0) return piocher(PREMIER);

  const lieuP = precedent.lieu;
  const catP = categorieFine(lieuP);
  const famA = FAMILLE[catA] || "autre", famP = FAMILLE[catP] || "autre";
  const min = Math.round(ilYAMs / 60000);
  const changeCommune = communeA && lieuP.commune && lieuP.commune !== actuel.commune && catA !== "village";
  const parts = [];

  // 1. le temps ou l'espace
  if (ilYAMs > 15 * 60000) {
    parts.push(remplir(piocher(LONG_SILENCE), { min }));
  } else if (distanceM < 600 && ilYAMs < 4 * 60000) {
    parts.push(piocher(PROCHE));
  } else if (distanceM < 3000 && Math.random() < 0.5) {
    parts.push(remplir(piocher(DISTANCE), { dist: formatDist(Math.round(distanceM / 100) * 100) }));
  }

  // 2. le lieu : entrée dans une commune, ou lien entre familles
  if (changeCommune) {
    parts.push(remplir(piocher(ENTREE_COMMUNE), { commune: actuel.commune }));
  } else if (distanceM < 2500 && ilYAMs < 12 * 60000) {
    const liste = ENCHAINEMENT[`${famP}>${famA}`] || ENCHAINEMENT[`*>${famA}`] || ENCHAINEMENT[`${famP}>*`] || ENCHAINEMENT["*>*"];
    // une fois sur trois, on se tait plutôt que de meubler
    if (Math.random() < 0.67 || parts.length === 0) parts.push(piocher(liste));
  } else if (communeA && lieuP.commune === actuel.commune && Math.random() < 0.4) {
    parts.push(remplir(piocher(MEME_COMMUNE), { commune: actuel.commune }));
  }

  // au plus deux idées et douze mots : l'histoire doit arriver vite
  let idees = parts.filter(Boolean).slice(0, 2);
  if (idees.length === 2 && idees.join(" ").split(/\s+/).length > 12) idees = [idees[0].replace(/,$/, ".")];
  let out = "";
  for (const idee of idees) {
    if (!out) { out = majuscule(idee); continue; }
    // après une virgule, la suite continue en minuscule, sauf si elle commence par un nom propre
    const suite = /,$/.test(out) && !idee.startsWith(actuel.commune || "\u0000") ? idee[0].toLowerCase() + idee.slice(1) : majuscule(idee);
    out = `${out} ${suite}`;
  }
  return out.trim();
}

/** Annonce du lieu suivant si proche et devant, sinon "". */
export function annonceSuite(suivant) {
  if (!suivant || suivant.d == null || suivant.d > 3000 || suivant.d < 300) return "";
  if (suivant.c !== "devant") return "";
  const dist = formatDist(Math.round(suivant.d / 100) * 100);
  const quoi = NOM[categorieFine(suivant)] || NOM.autre;
  return majuscule(remplir(piocher(ANNONCES), { dist, nom: suivant.nom || suivant.titre, quoi }));
}

/** Deux lieux « jumeaux » (même famille naturelle, très proches) : on ne les enchaîne pas. */
export function redite(precedent, actuel, distanceM) {
  if (!precedent || !actuel) return false;
  const a = FAMILLE[categorieFine(actuel)], p = FAMILLE[categorieFine(precedent)];
  return (a === "nature" || a === "eau") && p === a && distanceM < 1000;
}

const DEBUT_MINUSCULABLE = /^(Sur |À |Droit |Juste |Le |La |Les |L['’]|Un |Une |Ce |Cet |Cette |Ces |Son |Sa |Ses )/;

/** Colle l'introduction au récit : si elle finit par une virgule, le récit continue en minuscule. */
export function recoller(intro, texte) {
  if (!intro) return texte;
  if (/,$/.test(intro) && DEBUT_MINUSCULABLE.test(texte)) return `${intro} ${texte[0].toLowerCase()}${texte.slice(1)}`;
  return `${intro} ${texte}`;
}

export const nomCategorie = (c) => (NOM[c] || NOM.autre).replace(/^une? /, "");
