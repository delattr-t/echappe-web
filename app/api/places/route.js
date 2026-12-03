import { lieuxProches, lieuxProchesLeger, supabaseConfigured } from "../../../lib/supabase";

export const runtime = "edge";

// GET /api/places?lat=..&lng=..&rayon=..&limite=..[&leger=1]
// Renvoie le catalogue de lieux proches, triés par distance, avec récits (ou sans, si leger=1).
export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const lat = parseFloat(searchParams.get("lat"));
  const lng = parseFloat(searchParams.get("lng"));
  const rayon = parseInt(searchParams.get("rayon") || "5000", 10);
  const limite = parseInt(searchParams.get("limite") || "10", 10);
  const leger = searchParams.get("leger") === "1";

  if (Number.isNaN(lat) || Number.isNaN(lng)) {
    return Response.json({ error: "lat/lng requis" }, { status: 400 });
  }
  if (!supabaseConfigured()) {
    return Response.json({ error: "Supabase non configuré", lieux: [] }, { status: 200 });
  }

  try {
    const lieux = leger ? await lieuxProchesLeger(lat, lng, rayon, limite) : await lieuxProches(lat, lng, rayon, limite);
    return Response.json(
      { lieux },
      { headers: { "Cache-Control": leger ? "public, max-age=300" : "public, max-age=30" } }
    );
  } catch (e) {
    return Response.json({ error: String(e), lieux: [] }, { status: 200 });
  }
}
