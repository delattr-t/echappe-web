// Catégorie fine d'un lieu + pictogramme associé.
// Le catalogue fournit 8 familles (colonne categorie), parfois trompeuses
// (« Église Sainte-Anne de l'Étang-la-Ville » rangée en nature à cause d'« Étang »).
// Ici, c'est le PREMIER mot-clé du titre qui décide (« Église » avant « Étang »),
// la famille du catalogue ne sert que de repli.
// Les icônes sont des tracés SVG (viewBox 24, trait 2) utilisables en React
// (composant IcCategorie) comme dans le DOM brut (marqueurs MapLibre).

const MOTS = [
  ["autre", /(?<![\wÀ-ÿ-])(?:rue|avenue|boulevard|place|quartier|unité urbaine|arrondissement|zone d'activités?|centre commercial)(?![\wÀ-ÿ-])/i],
  ["nature", /(?<![\wÀ-ÿ-])(?:parc naturel|réserve|reserve)(?![\wÀ-ÿ-])/i],
  ["eglise", /(?<![\wÀ-ÿ-])(?:église|eglise|chapelle|abbaye|prieuré|prieure|cathédrale|cathedrale|basilique|collégiale|collegiale|temple|synagogue|couvent|monastère|monastere|commanderie|fonts baptismaux|tabernacle|vierge|cloche)(?![\wÀ-ÿ-])/i],
  ["chateau", /(?<![\wÀ-ÿ-])(?:château|chateau|donjon|fort|forteresse|citadelle|manoir|palais|trianon|galerie des glaces|salon|aile|grille royale|appartement)(?![\wÀ-ÿ-])/i],
  ["musee", /(?<![\wÀ-ÿ-])(?:musée|musee|muséum|museum)(?![\wÀ-ÿ-])/i],
  ["gare", /(?<![\wÀ-ÿ-])(?:gare|halte|tramway|tunnel)(?![\wÀ-ÿ-])/i],
  ["moulin", /(?<![\wÀ-ÿ-])(?:moulins?)(?![\wÀ-ÿ-])/i],
  ["pont", /(?<![\wÀ-ÿ-])(?:ponts?|viaduc|passerelle|écluse|ecluse|aqueduc)(?![\wÀ-ÿ-])/i],
  ["ile", /(?<![\wÀ-ÿ-])(?:îles?|iles?)(?![\wÀ-ÿ-])/i],
  ["lac", /(?<![\wÀ-ÿ-])(?:lacs?|étangs?|etangs?|plan d'eau|mares?|bassins?|réservoirs?|reservoirs?|fontaine)(?![\wÀ-ÿ-])/i],
  ["riviere", /(?<![\wÀ-ÿ-])(?:rivière|riviere|ruisseau|fleuve|canal|rû|ru|cascade|sources?|confluent|gué|gue|petite venise)(?![\wÀ-ÿ-])/i],
  ["foret", /(?<![\wÀ-ÿ-])(?:forêts?|forets?|bois|futaie|chênaie|hêtraie|arbre|châtaigniers?|chêne)(?![\wÀ-ÿ-])/i],
  ["parc", /(?<![\wÀ-ÿ-])(?:parcs?|jardins?|arboretum|roseraie|potager|allées?|allees?|bosquet|parterre|promenade|golf)(?![\wÀ-ÿ-])/i],
  ["nature", /(?<![\wÀ-ÿ-])(?:réserve|reserve|marais|tourbière|tourbiere|landes?|prairie|site naturel|espace naturel|zone naturelle|carrière|carriere|colline|butte|vallée|vallee|plaine|coteau|plateau|mégalithique|megalithique|menhir|dolmen)(?![\wÀ-ÿ-])/i],
  ["monument", /(?<![\wÀ-ÿ-])(?:monument|statue|cimetière|cimetiere|stèle|stele|mémorial|memorial|colonne|obélisque|obelisque|portes?|pavillons? d'octroi)(?![\wÀ-ÿ-])/i],
  ["maison", /(?<![\wÀ-ÿ-])(?:maison|hôtel|hotel|villa|pavillon|atelier|hospice|hôpital|hopital|école|ecole|lycée|lycee|collège|college|université|universite|mairie|halle|marché|marche|briqueterie|usine|ferme|grange|lavoir)(?![\wÀ-ÿ-])/i],
  ["evenement", /(?<![\wÀ-ÿ-])(?:bataille|siège|siege|sommet|accident|traité|traite|jeux olympiques|assassinat)(?![\wÀ-ÿ-])/i],
];

/** Retourne la clé de catégorie fine (toujours une clé de ICONES). */
export function categorieFine(lieu) {
  const t = String(lieu?.nom || lieu?.titre || "");
  let meilleur = null, pos = Infinity;
  for (const [cle, re] of MOTS) {
    const m = re.exec(t);
    if (m && m.index < pos) { pos = m.index; meilleur = cle; }
  }
  if (meilleur) return meilleur;
  // Un seul mot (éventuellement suivi d'une précision entre parenthèses) : une commune.
  if (/^(le |la |les |l')?[^\s(]+(\s*\(.*\))?$/i.test(t.trim())) return "village";
  const c = lieu?.categorie || "autre";
  return ICONES[c] ? c : "autre";
}

/** Tracés SVG par catégorie fine (viewBox 0 0 24 24, fill none, stroke 2). */
export const ICONES = {
  chateau: { label: "Château", d: "M4 21V9h3V6h3v3h4V6h3v3h3v12z M10 21v-5h4v5" },
  eglise: { label: "Église", d: "M12 2v5 M9 4.5h6 M7 21v-9l5-4 5 4v9z M10 21v-4h4v4" },
  lac: { label: "Lac, étang", d: "M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z" },
  riviere: { label: "Rivière", d: "M3 5c7 0 2 7 9 7s2 7 9 7 M3 11c7 0 2 7 9 7" },
  eau: { label: "Plan d'eau", d: "M3 8c2-2 4-2 6 0s4 2 6 0 4-2 6 0 M3 13c2-2 4-2 6 0s4 2 6 0 4-2 6 0 M3 18c2-2 4-2 6 0s4 2 6 0 4-2 6 0" },
  ile: { label: "Île", d: "M3 20c2-2 4-2 6 0s4 2 6 0 4-2 6 0 M5 16c2-2 4-3 7-3s5 1 7 3 M12 13V9 M8.5 9l3.5-5 3.5 5z" },
  foret: { label: "Forêt, bois", d: "M12 3l5 7h-3l4 6H6l4-6H7z M12 16v5" },
  parc: { label: "Parc, jardin", d: "M12 3a6 6 0 0 1 0 12 6 6 0 0 1 0-12z M12 15v6 M8 21h8" },
  nature: { label: "Espace naturel", d: "M20 4c-9 0-15 5-15 13 8 0 14-6 15-13z M5 19c3-5 7-8 11-10" },
  monument: { label: "Monument", d: "M10 3h4l1 14H9z M6 21h12 M7 17h10" },
  musee: { label: "Musée", d: "M3 9l9-5 9 5 M5 9v9 M9.5 9v9 M14.5 9v9 M19 9v9 M3 20h18" },
  gare: { label: "Gare", d: "M5 5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2z M5 10h14 M9 13h.01 M15 13h.01 M8 16l-2 4 M16 16l2 4" },
  moulin: { label: "Moulin", d: "M12 10l6-6 M12 10l-6-6 M12 10l6 6 M12 10l-6 6 M10 11l-2 10h8l-2-10" },
  pont: { label: "Pont", d: "M3 18c0-6 4-9 9-9s9 3 9 9 M3 18h18 M8 18v-5 M16 18v-5" },
  maison: { label: "Maison, bâtiment", d: "M4 21V9l8-6 8 6v12z M10 21v-6h4v6" },
  village: { label: "Village", d: "M3 21V11l5-5 5 5v10 M13 21v-7l4-4 4 4v7 M3 21h18 M7 21v-5h2v5" },
  evenement: { label: "Événement", d: "M5 22V4a1 1 0 0 1 1-1h11l-1 4 1 4H6" },
  autre: { label: "Lieu", d: "M12 22s7-7 7-12a7 7 0 0 0-14 0c0 5 7 12 7 12z M12 10h.01" },
};

/** SVG brut (chaîne) pour le DOM hors React, ex. marqueurs de la carte. */
export function svgCategorie(cle, taille = 14) {
  const ic = ICONES[cle] || ICONES.autre;
  return `<svg width="${taille}" height="${taille}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ic.d}"/></svg>`;
}
