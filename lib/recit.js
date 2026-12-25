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

// Mots ajoutés après le premier enregistrement des noms (voir nomRevu) : leur MP3 d'origine n'a pas d'article.
const mots = (art, liste) => liste.split(" ").map((m) => [m, art]);
const GENERIQUES_2 = Object.fromEntries([
  ...mots("le", `tunnel port bosquet bassin beffroi golf mémorial lycée quartier centre campus boulevard casino collège phare canal
    château-musée moulin-musée pont-aqueduc barrage-écluse barrage plateau seuil festival séisme chevalement chemin nouveau vieux premier
    conseil stade carré groupe marché bailliage secours sanctuaire trésor skit terril mont tumulus restaurant hub salon circuit coup hall
    plan-relief blockhaus terminal mammouth désert rond-point triage péage nymphée conservatoire square parterre vase site massif mail
    castel théâtre potager tapis kiosque gibet technocentre mithraeum vélodrome complexe foyer passage sommet tabernacle gisant plan ru
    commissariat serment main vol grand petit gros polissoir hameau haras retable canton cap centre-ville chêne village pardon camp fleuve
    grand-hôtel 5e massacre combat belvédère triangle`.replace(/\s+/g, " ")),
  ...mots("la", `rue route batterie roche lucarne mosquée carrière cité grotte ville grande petite forteresse colonne verrerie base
    catastrophe butte nécropole citadelle brasserie chartreuse société côte chambre salle crête cloche galerie plateforme fosse
    cave synagogue pointe coupole baie station caserne centrale goutte direction maison-atelier pièce briqueterie papeterie demeure
    propriété pagode cour léproserie communauté mutuelle patinoire faisanderie borne fondation halle prison machine passerelle bergerie
    barque bibliothèque défense sépulture vierge table croix-autel pyramide zone voile grille chaire jungle fête confédération ménagerie
    française grange grand-place chevauchée vieille`.replace(/\s+/g, " ")),
  ...mots("l'", `hôpital hippodrome institut arrondissement unité avenue accident enceinte aéroport aire arboretum aile impasse anneau
    émetteur usine université observatoire école obélisque orangerie autodrome ermitage escalier ascenseur héliport hoverport orphelinat
    immeuble appartement institution hôtel-dieu hermitage-hôtel ancien ancienne avaleresse alignement attaque arbre abreuvoir espace hypogée office
    établissement îlot écoquartier hypercentre académie action opération abbiette aubette`.replace(/\s+/g, " ")),
  ...mots("les", `fonts étangs jardins archives polissoirs bornes parcs caves combats dunes tribunes moulins vestiges fours écuries salles
    pavillons portes terres arcades glacières bâtiments maisons halles pierres châtaigniers grands petits rencontres diaconesses
    dix-sept`.replace(/\s+/g, " ")),
]);
GENERIQUES_2["golf-hôtel"] = "le"; GENERIQUES_2["bain"] = "le"; GENERIQUES_2["avant-port"] = "l'";

// Noms qui prennent un article sans mot générique (rivières, pays, sites) ; "" = surtout pas d'article.
const PARTICULIERS = {
  "Epte": "l'", "Rémarde": "la", "Mauldre": "la", "Drouette": "la", "Guarbecque": "la", "Planquette": "la", "Course": "la",
  "Vaucouleurs": "la", "Rouillon": "le", "Boulonnais": "le", "Calaisis": "le", "Ternois": "le", "Hurepoix": "le", "Gohelle": "la",
  "Artois": "l'", "Essonne": "l'", "Yvelines": "les", "Pas-de-Calais": "le", "Seine-et-Oise": "la", "Osmothèque": "l'",
  "Genoscope": "le", "Généthon": "le", "Rambolitrain": "le", "Poulpaphone": "le", "Challenger": "le", "Je Sers": "le",
  "Louvre-Lens": "le", "Louvre-Lens Vallée": "le", "Royal Picardy": "le", "Atlantic Hôtel": "l'", "Essonne Stadium": "l'",
  "Pays d'Yveline/Haute Vallée de Chevreuse": "le", "Trianon de porcelaine": "le",
  "Cité Europe": "", "Main Square Festival": "le",
};
// « Orphée (réacteur) » → « le réacteur Orphée » ; « Satory (métro de Paris) » → « la station Satory ».
const NATURES = [[/^réacteur$/, "le réacteur"], [/^canon$/, "le canon"], [/^chalutier$/, "le chalutier"], [/métro|Orlyval/, "la station"]];
const GARDE_MAJUSCULE = /^(grande?|petite?|gros)$/;

/** Article et origine de la règle : { nom, revu } ; revu = le nom dit a changé depuis l'enregistrement d'origine. */
function analyser(lieu) {
  const brut = String(lieu?.nom || lieu?.titre || "").trim();
  const n = brut.replace(/\s*\([^)]*\)\s*$/, "").trim();
  if (!n) return { nom: "", revu: false };
  const mot = n.split(/[\s'’]/)[0], premier = mot.toLowerCase(), reste = n.slice(mot.length);
  const colle = (art, corps) => `${art}${art.endsWith("'") ? "" : " "}${corps}`;
  const ancien = GENERIQUES[premier];
  // une commune ne prend pas d'article, même si elle s'appelle « Rivière »
  if (n === lieu?.commune) return { nom: n, revu: !!ancien };
  const paren = /\(([^)]*)\)\s*$/.exec(brut)?.[1] || "";
  for (const [re, nature] of NATURES) if (re.test(paren)) return { nom: `${nature} ${n}`, revu: true };
  if (n in PARTICULIERS) return { nom: PARTICULIERS[n] ? colle(PARTICULIERS[n], n) : n, revu: !!PARTICULIERS[n] };
  if (ancien) return { nom: colle(ancien, premier + reste), revu: false };
  const art = GENERIQUES_2[premier];
  if (art) return { nom: colle(art, (GARDE_MAJUSCULE.test(premier) ? mot : premier) + reste), revu: true };
  return { nom: n, revu: false };
}

/** Nom du lieu tel qu'on le dit : « le château d'Agnou », « l'église Saint-Lubin », « le bassin de Neptune », « Davron ». */
export function nomParle(lieu) { return analyser(lieu).nom; }

/** Le nom dit diffère-t-il de celui du premier enregistrement ? (il faut alors une nouvelle brique MP3) */
export function nomRevu(lieu) { return analyser(lieu).revu; }

/** Le récit commence-t-il par le nom du lieu ? (cœur du nom, sans le générique, en tout début de texte) */
export function citeDeja(texte, lieu) {
  const n = String(lieu?.nom || lieu?.titre || "").replace(/\s*\([^)]*\)\s*$/, "");
  const mots = n.split(/[\s'’]/), m0 = mots[0].toLowerCase();
  const coeur = ((GENERIQUES[m0] || GENERIQUES_2[m0]) && mots.length > 1 ? n.slice(mots[0].length + 1) : n).toLowerCase();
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
