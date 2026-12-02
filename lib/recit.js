// Choix du texte à lire et de son amorce (« Sur votre droite, … »).

export const NIVEAUX = [
  { id: "flash", nom: "Flash", duree: "~30 s" },
  { id: "recit", nom: "Récit", duree: "~1 min" },
  { id: "passion", nom: "Passion", duree: "~3 min" },
];

const ORDRE_REPLI = {
  flash: ["flash", "recit", "passion"],
  recit: ["recit", "flash", "passion"],
  passion: ["passion", "recit", "flash"],
};

/** Texte du niveau demandé, ou du plus proche disponible. Renvoie {niveau, texte} ou null. */
export function choisirTexte(lieu, niveauVoulu) {
  const recits = lieu?.recits || {};
  for (const n of ORDRE_REPLI[niveauVoulu] || ORDRE_REPLI.flash) {
    const t = recits[n]?.texte;
    if (t && t.trim()) return { niveau: n, texte: t.trim() };
  }
  return null;
}

/** Niveaux réellement présents dans un lieu. */
export function niveauxDisponibles(lieu) {
  return NIVEAUX.filter((n) => lieu?.recits?.[n.id]?.texte).map((n) => n.id);
}

const AMORCES = {
  droite: ["Sur votre droite,", "À votre droite,"],
  gauche: ["Sur votre gauche,", "À votre gauche,"],
  devant: ["Droit devant,", "Juste devant vous,"],
};

const DETERMINANT = /^(Le|La|Les|L['’]|Un|Une|Ce|Cet|Cette|Ces|Son|Sa|Ses)(\b|(?<=['’]))/;

/**
 * Ajoute l'amorce de côté si on la connaît. Le texte stocké commence par le sujet
 * (« Le château de… ») : on ne baisse la majuscule que devant un déterminant,
 * pour ne pas écrire « sainte-Mesme ».
 */
export function avecAmorce(texte, coteLieu) {
  const choix = AMORCES[coteLieu];
  if (!choix) return texte;
  const amorce = choix[Math.floor(Math.random() * choix.length)];
  const corps = DETERMINANT.test(texte) ? texte[0].toLowerCase() + texte.slice(1) : texte;
  return `${amorce} ${corps}`;
}

/** Lien vers l'article source (obligation de la licence CC BY-SA). */
export function lienWikipedia(titre) {
  return "https://fr.wikipedia.org/wiki/" + encodeURIComponent(titre.replace(/ /g, "_"));
}
