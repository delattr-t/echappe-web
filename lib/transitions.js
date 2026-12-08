// Transitions du commentateur, assemblées par l'app à partir de ce que le moteur sait :
// lieu précédent (famille, commune, distance, temps écoulé), lieu actuel (catégorie fine,
// commune), rang dans la sortie. Chaque phrase est une BRIQUE (lib/briques.js) : fixe, sans
// variable, pour pouvoir être enregistrée une fois avec la voix du conteur.
// Règles : jamais deux fois la même formule dans une sortie, une ou deux idées par transition,
// et le silence quand il n'y a rien d'intéressant à dire.

import { categorieFine } from "./categories";
import { P, C, L } from "./briques";
import { nomParle } from "./recit";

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

export const AMORCES = {
  droite: ["Sur votre droite,", "À votre droite,"],
  gauche: ["Sur votre gauche,", "À votre gauche,"],
  devant: ["Droit devant,", "Juste devant vous,"],
};

const PREMIER = ["Première histoire de la sortie.", "Pour ouvrir cette sortie,", "On commence par là.", "", ""];

const LONG_SILENCE = [
  "Après un long moment de route, une nouvelle histoire.",
  "Il était temps : voici de quoi raconter.",
  "Le paysage a défilé en silence. Voici qui le rompt.",
  "Reprenons le fil.",
  "Après une longue ligne droite sans histoire,",
];

const PROCHE = ["À deux pas,", "Juste à côté,", "Sans reprendre notre souffle,", "Dans la foulée,", "Même pas le temps de changer de braquet :"];

const DISTANCE = ["Un peu plus loin,", "Quelques coups de pédale plus loin,", "Il a suffi de quelques centaines de mètres pour changer d'histoire."];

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

// Annonce du prochain lieu : préfixe fixe (selon sa nature) + brique du nom du lieu
const ANNONCES = [
  "Prochaine histoire, {quoi} :",
  "Prochain rendez-vous, {quoi} :",
  "Gardez l'oreille ouverte, {quoi} arrive :",
  "Un peu plus loin vous attend {quoi} :",
];

export const SUITE = "La suite de l'histoire ? Bouton suivant.";
export const ACCUEIL = {
  bienvenues: [
    "Bienvenue sur Échappée, l'application qui vous fait découvrir l'histoire du patrimoine le long de vos trajets.",
    "Bienvenue sur Échappée. Pendant que vous pédalez, je vous raconte les villages, les châteaux et les forêts que vous traversez.",
    "Échappée vous accompagne : à chaque lieu qui a une histoire, je prends la parole, et vous gardez les yeux sur la route.",
    "Bienvenue à bord. Ici, chaque clocher, chaque étang et chaque château a quelque chose à raconter, et je m'en charge.",
    "Bienvenue sur Échappée. Le paysage défile, et moi, je vous en livre les secrets.",
  ],
  moi: ["Je suis Julien.", "Je suis Léa."],
  bonneRoute: "Bonne route.",
};
export function bienvenue() { return ACCUEIL.bienvenues[Math.floor(Math.random() * ACCUEIL.bienvenues.length)]; }

/** Toutes les phrases fixes, pour les enregistrer (voix.py --briques). */
export function phrasesFixes() {
  const out = new Set();
  for (const l of Object.values(AMORCES)) l.forEach((p) => out.add(p));
  [...PREMIER, ...LONG_SILENCE, ...PROCHE, ...DISTANCE].forEach((p) => p && out.add(p));
  for (const l of Object.values(ENCHAINEMENT)) l.forEach((p) => out.add(p));
  for (const a of ANNONCES) for (const q of new Set(Object.values(NOM))) out.add(a.replace("{quoi}", q));
  out.add(SUITE); ACCUEIL.bienvenues.forEach((p) => out.add(p)); ACCUEIL.moi.forEach((p) => out.add(p)); out.add(ACCUEIL.bonneRoute);
  return [...out];
}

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

/**
 * Briques d'introduction avant un récit déclenché automatiquement (peut être vide).
 * ctx : { precedent: { lieu, fin } | null, actuel, distanceM, ilYAMs, rang }
 */
export function transition(ctx) {
  const { precedent, actuel, distanceM, ilYAMs, rang } = ctx;
  const catA = categorieFine(actuel);
  const communeA = actuel.commune && actuel.commune !== (actuel.nom || actuel.titre) ? actuel.commune : null;

  if (!precedent || rang === 0) { const p = piocher(PREMIER); return p ? [P(p)] : []; }

  const lieuP = precedent.lieu;
  const famA = FAMILLE[catA] || "autre", famP = FAMILLE[categorieFine(lieuP)] || "autre";
  const changeCommune = communeA && lieuP.commune && lieuP.commune !== actuel.commune && catA !== "village";
  const parts = [];

  // 1. le temps ou l'espace
  if (ilYAMs > 15 * 60000) parts.push(P(piocher(LONG_SILENCE)));
  else if (distanceM < 600 && ilYAMs < 4 * 60000) parts.push(P(piocher(PROCHE)));
  else if (distanceM < 3000 && Math.random() < 0.5) parts.push(P(piocher(DISTANCE)));

  // 2. le lieu : entrée dans une commune, ou lien entre familles
  if (changeCommune) parts.push(C(actuel.commune));
  else if (distanceM < 2500 && ilYAMs < 12 * 60000) {
    const liste = ENCHAINEMENT[`${famP}>${famA}`] || ENCHAINEMENT[`*>${famA}`] || ENCHAINEMENT[`${famP}>*`] || ENCHAINEMENT["*>*"];
    if (Math.random() < 0.67 || parts.length === 0) parts.push(P(piocher(liste)));
  }
  return parts.filter((b) => b.texte).slice(0, 2);
}

/** Amorce de côté + nom du lieu : [« Sur votre droite, », « Le château d'Agnou. »] */
export function amorce(lieu, coteLieu) {
  const nom = nomParle(lieu);
  const choix = AMORCES[coteLieu];
  const out = [];
  if (choix) out.push(P(piocher(choix)));
  if (nom) out.push(L(lieu, nom));
  return out;
}

/** Annonce du lieu suivant si proche et devant, sinon []. */
export function annonceSuite(suivant) {
  if (!suivant || suivant.d == null || suivant.d > 3000 || suivant.d < 300) return [];
  if (suivant.c !== "devant") return [];
  const quoi = NOM[categorieFine(suivant)] || NOM.autre;
  const nom = nomParle(suivant);
  return [P(piocher(ANNONCES).replace("{quoi}", quoi)), L(suivant, nom)];
}

/** Deux lieux « jumeaux » (même famille naturelle, très proches) : on ne les enchaîne pas. */
export function redite(precedent, actuel, distanceM) {
  if (!precedent || !actuel) return false;
  const a = FAMILLE[categorieFine(actuel)], p = FAMILLE[categorieFine(precedent)];
  return (a === "nature" || a === "eau") && p === a && distanceM < 1000;
}

export const nomCategorie = (c) => (NOM[c] || NOM.autre).replace(/^une? /, "");
