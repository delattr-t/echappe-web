import { lieuComplet, supabaseConfigured } from "../../../lib/supabase";

export const runtime = "edge";

// GET /api/place?titre=..  → un lieu complet, avec ses récits (pour « Écouter » un lieu lointain).
export async function GET(req) {
  const titre = new URL(req.url).searchParams.get("titre");
  if (!titre) return Response.json({ error: "titre requis" }, { status: 400 });
  if (!supabaseConfigured()) return Response.json({ error: "Supabase non configuré", lieu: null });
  try {
    const lieu = await lieuComplet(titre);
    return Response.json({ lieu }, { headers: { "Cache-Control": "public, max-age=3600" } });
  } catch (e) {
    return Response.json({ error: String(e), lieu: null });
  }
}
