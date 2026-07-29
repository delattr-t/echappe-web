// Utilitaires serveur : recherche du lieu le plus pertinent autour d'un point,
// via Wikipédia FR (geosearch + extraits). Aucune clé requise pour cette partie.

const UA = { "User-Agent": "Echappee/0.2 (guide audio cyclable)" };
const WIKI = "https://fr.wikipedia.org/w/api.php";

const R = 6371000;
const toRad = (d) => (d * Math.PI) / 180;
export function distM(a, b) {
  const dLat = toRad(b.lat - a.lat), dLng = toRad(b.lng - a.lng);
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

// Mots-clés qui trahissent un lieu "racontable" (patrimoine, nature, mémoire).
const INTERESSANT = /château|abbaye|église|basilique|cathédrale|prieuré|chapelle|donjon|forteresse|tour|moulin|lavoir|pont|viaduc|menhir|dolmen|cimetière|mémorial|monument|musée|parc|jardin|cascade|grotte|source|étang|forêt|réserve|site|ruine|vestige|manoir|castel|fort|citadelle|remparts|halle/i;

// Articles à écarter (trop génériques, homonymies, listes…).
const EXCLURE = /^(liste|gare de|ligne \d|canton de|communauté|arrondissement|catégorie)/i;

export async function wikiGeosearch(lat, lng, rayon = 3000, limite = 20) {
  const url = `${WIKI}?action=query&list=geosearch&gscoord=${lat}|${lng}&gsradius=${Math.min(rayon, 10000)}&gslimit=${limite}&format=json&origin=*`;
  const r = await fetch(url, { headers: UA });
  if (!r.ok) return [];
  const data = await r.json();
  return (data?.query?.geosearch || []).map((g) => ({
    titre: g.title, lat: g.lat, lng: g.lon, dist_m: g.dist,
  }));
}

export async function wikiExtract(titre, maxChars = 9000) {
  const url = `${WIKI}?action=query&prop=extracts&explaintext=1&redirects=1&titles=${encodeURIComponent(titre)}&format=json&origin=*`;
  const r = await fetch(url, { headers: UA });
  if (!r.ok) return "";
  const pages = (await r.json())?.query?.pages || {};
  const first = Object.values(pages)[0];
  return (first?.extract || "").slice(0, maxChars);
}

// Choisit le lieu le plus intéressant : bonus si mot-clé patrimoine, malus si loin.
export async function meilleurLieu(lat, lng, rayon = 3000) {
  const cands = await wikiGeosearch(lat, lng, rayon);
  const notes = cands
    .filter((c) => !EXCLURE.test(c.titre))
    .map((c) => {
      let score = 1000 - c.dist_m; // plus c'est proche, mieux c'est
      if (INTERESSANT.test(c.titre)) score += 1500; // gros bonus patrimoine
      return { ...c, score };
    })
    .sort((a, b) => b.score - a.score);
  return notes[0] || null;
}
