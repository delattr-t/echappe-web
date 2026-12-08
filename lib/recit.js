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
    if (t && t.trim()) return { niveau: n, texte: t.trim(), audio: recits[n]?.audio_url || null };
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
// Mots génériques en tête d'un titre, avec leur article : « Château d'Agnou » → « le château d'Agnou ».
const GENERIQUES = {
  "château": "le", "chateau": "le", "domaine": "le", "manoir": "le", "donjon": "le", "fort": "le", "palais": "le",
  "église": "l'", "eglise": "l'", "chapelle": "la", "abbaye": "l'", "prieuré": "le", "collégiale": "la", "basilique": "la",
  "cathédrale": "la", "temple": "le", "couvent": "le", "monastère": "le", "commanderie": "la",
  "forêt": "la", "bois": "le", "parc": "le", "jardin": "le", "étang": "l'", "lac": "le", "mare": "la", "marais": "le",
  "réserve": "la", "plaine": "la", "vallée": "la", "colline": "la", "île": "l'", "rivière": "la", "source": "la",
  "musée": "le", "monument": "le", "statue": "la", "cimetière": "le", "gare": "la", "moulin": "le", "pont": "le",
  "viaduc": "le", "aqueduc": "l'", "lavoir": "le", "fontaine": "la", "maison": "la", "villa": "la", "hôtel": "l'",
  "pavillon": "le", "ferme": "la", "tour": "la", "porte": "la", "place": "la", "bataille": "la", "siège": "le",
  "camp": "le", "site": "le", "allée": "l'", "menhir": "le", "dolmen": "le", "pierre": "la", "croix": "la",
};

/** Nom du lieu tel qu'on le dit : « le château d'Agnou », « l'église Saint-Lubin », « Davron ». */
export function nomParle(lieu) {
  let n = String(lieu?.nom || lieu?.titre || "").replace(/\s*\([^)]*\)\s*$/, "").trim();
  if (!n) return "";
  const premier = n.split(/[\s']/)[0].toLowerCase();
  const art = GENERIQUES[premier];
  if (!art) return n;
  const reste = n.slice(n.split(/[\s']/)[0].length);
  return `${art}${art.endsWith("'") ? "" : " "}${premier}${reste}`;
}

/** Le récit commence-t-il par le nom du lieu ? (cœur du nom, sans le générique, en tout début de texte) */
export function citeDeja(texte, lieu) {
  const n = String(lieu?.nom || lieu?.titre || "").replace(/\s*\([^)]*\)\s*$/, "");
  const mots = n.split(/[\s']/);
  const coeur = (GENERIQUES[mots[0].toLowerCase()] && mots.length > 1 ? n.slice(mots[0].length + 1) : n).toLowerCase();
  const pos = texte.slice(0, 14 + coeur.length).toLowerCase().indexOf(coeur);
  return coeur.length >= 3 && pos >= 0 && pos <= 14; // « Le château de… », « L'abbaye des… »
}

/** Récit précédé de l'amorce de côté et du nom du lieu : « Sur votre droite, le château d'Agnou. » */
export function avecAmorce(texte, coteLieu, lieu = null) {
  const choix = AMORCES[coteLieu];
  const nom = lieu ? nomParle(lieu) : "";
  if (!choix) {
    // côté inconnu : on annonce quand même le lieu
    return nom && !citeDeja(texte, lieu) ? `${nom[0].toUpperCase()}${nom.slice(1)}. ${texte}` : texte;
  }
  const amorce = choix[Math.floor(Math.random() * choix.length)];
  if (nom && !citeDeja(texte, lieu)) return `${amorce} ${nom}. ${texte}`;
  const corps = DETERMINANT.test(texte) ? texte[0].toLowerCase() + texte.slice(1) : texte;
  return `${amorce} ${corps}`;
}

/** Lien vers l'article source (obligation de la licence CC BY-SA). */
export function lienWikipedia(titre) {
  return "https://fr.wikipedia.org/wiki/" + encodeURIComponent(titre.replace(/ /g, "_"));
}
