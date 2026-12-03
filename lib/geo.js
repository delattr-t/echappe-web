// Géométrie de base : distances, caps, côté de la route.

const R = 6371000;
export const toRad = (d) => (d * Math.PI) / 180;

/** Distance en mètres entre deux points {lat, lng}. */
export function distM(a, b) {
  const dLat = toRad(b.lat - a.lat), dLng = toRad(b.lng - a.lng);
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

/** Cap de a vers b, en degrés (0 = nord, 90 = est). */
export function cap(a, b) {
  const y = Math.sin(toRad(b.lng - a.lng)) * Math.cos(toRad(b.lat));
  const x =
    Math.cos(toRad(a.lat)) * Math.sin(toRad(b.lat)) -
    Math.sin(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.cos(toRad(b.lng - a.lng));
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

/** Écart signé entre deux caps, dans ]-180, 180]. Positif = vers la droite. */
export function ecartCap(capRoute, capLieu) {
  let d = (capLieu - capRoute) % 360;
  if (d > 180) d -= 360;
  if (d <= -180) d += 360;
  return d;
}

/**
 * Où se trouve le lieu par rapport au cycliste ?
 * Renvoie "devant", "droite", "gauche", "derriere" ou null (cap inconnu, trop près).
 */
export function cote(capRoute, position, lieu) {
  if (capRoute == null) return null;
  const d = distM(position, lieu);
  if (d < 40) return null; // on est dessus : le côté ne veut plus rien dire
  const e = ecartCap(capRoute, cap(position, lieu));
  if (Math.abs(e) <= 30) return "devant";
  if (Math.abs(e) >= 150) return "derriere";
  return e > 0 ? "droite" : "gauche";
}

/** « 450 m », « 1,2 km ». */
export function formatDist(m) {
  if (m == null) return "—";
  return m < 950
    ? Math.round(m / 10) * 10 + " m"
    : (m / 1000).toFixed(1).replace(".", ",") + " km";
}

/** Polygone GeoJSON approchant un cercle de `rayonM` mètres autour de {lat, lng}. */
export function cercleGeoJSON(centre, rayonM, n = 64) {
  const latR = (centre.lat * Math.PI) / 180;
  const dLat = rayonM / 111320, dLng = rayonM / (111320 * Math.cos(latR));
  const coords = [];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * 2 * Math.PI;
    coords.push([centre.lng + dLng * Math.cos(a), centre.lat + dLat * Math.sin(a)]);
  }
  return { type: "Feature", geometry: { type: "Polygon", coordinates: [coords] } };
}
