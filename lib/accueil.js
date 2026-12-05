// Message de bienvenue au départ d'une sortie.
// Le département vient de geo.api.gouv.fr (gratuit, sans clé) ; un seul appel par sortie.

const ARTICLE = { // « nous traversons les Yvelines », « l'Essonne », « le Loiret »
  "01":"l'Ain","02":"l'Aisne","03":"l'Allier","04":"les Alpes-de-Haute-Provence","05":"les Hautes-Alpes","06":"les Alpes-Maritimes",
  "07":"l'Ardèche","08":"les Ardennes","09":"l'Ariège","10":"l'Aube","11":"l'Aude","12":"l'Aveyron","13":"les Bouches-du-Rhône",
  "14":"le Calvados","15":"le Cantal","16":"la Charente","17":"la Charente-Maritime","18":"le Cher","19":"la Corrèze","2A":"la Corse-du-Sud",
  "2B":"la Haute-Corse","21":"la Côte-d'Or","22":"les Côtes-d'Armor","23":"la Creuse","24":"la Dordogne","25":"le Doubs","26":"la Drôme",
  "27":"l'Eure","28":"l'Eure-et-Loir","29":"le Finistère","30":"le Gard","31":"la Haute-Garonne","32":"le Gers","33":"la Gironde",
  "34":"l'Hérault","35":"l'Ille-et-Vilaine","36":"l'Indre","37":"l'Indre-et-Loire","38":"l'Isère","39":"le Jura","40":"les Landes",
  "41":"le Loir-et-Cher","42":"la Loire","43":"la Haute-Loire","44":"la Loire-Atlantique","45":"le Loiret","46":"le Lot","47":"le Lot-et-Garonne",
  "48":"la Lozère","49":"le Maine-et-Loire","50":"la Manche","51":"la Marne","52":"la Haute-Marne","53":"la Mayenne","54":"la Meurthe-et-Moselle",
  "55":"la Meuse","56":"le Morbihan","57":"la Moselle","58":"la Nièvre","59":"le Nord","60":"l'Oise","61":"l'Orne","62":"le Pas-de-Calais",
  "63":"le Puy-de-Dôme","64":"les Pyrénées-Atlantiques","65":"les Hautes-Pyrénées","66":"les Pyrénées-Orientales","67":"le Bas-Rhin",
  "68":"le Haut-Rhin","69":"le Rhône","70":"la Haute-Saône","71":"la Saône-et-Loire","72":"la Sarthe","73":"la Savoie","74":"la Haute-Savoie",
  "75":"Paris","76":"la Seine-Maritime","77":"la Seine-et-Marne","78":"les Yvelines","79":"les Deux-Sèvres","80":"la Somme","81":"le Tarn",
  "82":"le Tarn-et-Garonne","83":"le Var","84":"le Vaucluse","85":"la Vendée","86":"la Vienne","87":"la Haute-Vienne","88":"les Vosges",
  "89":"l'Yonne","90":"le Territoire de Belfort","91":"l'Essonne","92":"les Hauts-de-Seine","93":"la Seine-Saint-Denis","94":"le Val-de-Marne",
  "95":"le Val-d'Oise",
};

/** Nom du département avec son article (« les Yvelines ») pour une position, ou null. */
export async function departementDe(position) {
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 4000);
    const r = await fetch(`https://geo.api.gouv.fr/communes?lat=${position.lat}&lon=${position.lng}&fields=codeDepartement&limit=1`, { signal: ctrl.signal });
    clearTimeout(t);
    const [c] = await r.json();
    return c?.codeDepartement ? ARTICLE[c.codeDepartement] || null : null;
  } catch (_) {
    return null;
  }
}

/** Phrase de bienvenue. narrateur : nom de la voix (peut être vide) ; departement : « les Yvelines » ou null. */
export function phraseAccueil(narrateur, departement) {
  const parts = ["Bienvenue sur Échappée, l'application qui vous fait découvrir l'histoire du patrimoine le long de vos trajets."];
  const moi = narrateur ? `Je suis ${narrateur}` : null;
  const ou = departement ? `nous traversons ${departement}` : null;
  if (moi && ou) parts.push(`${moi}, et aujourd'hui ${ou}.`);
  else if (moi) parts.push(`${moi}.`);
  else if (ou) parts.push(`Aujourd'hui, ${ou[0].toUpperCase()}${ou.slice(1)}.`);
  parts.push("Bonne route.");
  return parts.join(" ");
}
