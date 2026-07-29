import { meilleurLieu } from "../../../lib/server";

export const runtime = "edge";

// GET /api/nearby?lat=..&lng=..&rayon=..
// Renvoie { lieu: { titre, lat, lng, dist_m } } ou { lieu: null }.
// Léger et rapide : l'app l'appelle régulièrement pour savoir quoi anticiper.
export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const lat = parseFloat(searchParams.get("lat"));
  const lng = parseFloat(searchParams.get("lng"));
  const rayon = parseInt(searchParams.get("rayon") || "3000", 10);

  if (Number.isNaN(lat) || Number.isNaN(lng)) {
    return Response.json({ error: "lat/lng requis" }, { status: 400 });
  }

  try {
    const lieu = await meilleurLieu(lat, lng, rayon);
    return Response.json(
      { lieu },
      { headers: { "Cache-Control": "public, max-age=60" } }
    );
  } catch (e) {
    return Response.json({ error: String(e), lieu: null }, { status: 200 });
  }
}
