import { lieuxProches, supabaseConfigured } from "../../../lib/supabase";

export const runtime = "edge";
export const dynamic = "force-dynamic";

// GET /api/ping — appelé chaque jour par le cron Vercel (vercel.json).
// Une petite requête suffit à empêcher la mise en pause du projet Supabase gratuit
// (pause après 7 jours sans activité), qui rendait /api/places muet.
export async function GET() {
  if (!supabaseConfigured()) return Response.json({ ok: false, raison: "Supabase non configuré" });
  try {
    const lieux = await lieuxProches(48.53, 2.01, 2000, 1);
    return Response.json({ ok: true, lieux: lieux.length, date: new Date().toISOString() });
  } catch (e) {
    return Response.json({ ok: false, erreur: String(e) }, { status: 500 });
  }
}
