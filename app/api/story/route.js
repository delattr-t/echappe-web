import { genererRecit } from "../../../lib/generate";
import { upsertLieu, upsertRecit } from "../../../lib/supabase";
import { meilleurLieu } from "../../../lib/server";

export const runtime = "edge";

// POST /api/pregen  { titre, niveau, secret, lat?, lng?, commune?, force? }
// Genere un recit et l'enregistre dans le catalogue Supabase (lieu + recit).
// Protegee par PREGEN_SECRET.
export async function POST(req) {
  let corps;
  try {
    corps = await req.json();
  } catch (_) {
    return Response.json({ error: "corps JSON invalide" }, { status: 400 });
  }
  const { titre, niveau = "recit", secret, lat, lng, commune, force = false } = corps || {};

  if (!process.env.PREGEN_SECRET || secret !== process.env.PREGEN_SECRET) {
    return Response.json({ error: "non autorise" }, { status: 401 });
  }
  if (!titre) return Response.json({ error: "titre requis" }, { status: 400 });

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return Response.json({ error: "ANTHROPIC_API_KEY absente" }, { status: 500 });

  try {
    // Coordonnees : fournies, sinon devinees via Wikipedia geosearch autour du titre.
    let plat = lat, plng = lng;
    if (plat == null || plng == null) {
      // pas de coordonnees : on tente de retrouver le lieu par son titre via une recherche large
      // (si echec, on stocke sans geo precise a 0,0 -> a eviter, donc on signale)
    }

    const recit = await genererRecit(titre, niveau, apiKey);
    if (recit.vide) return Response.json({ titre, niveau, statut: "vide (pas de matiere)" });

    // Enregistre le lieu dans le catalogue (upsert par titre).
    if (plat != null && plng != null) {
      const lieuId = await upsertLieu({
        titre,
        nom: recit.name || titre,
        commune: commune || recit.commune || null,
        teaser: recit.teaser || null,
        lat: plat,
        lng: plng,
      });
      await upsertRecit({
        lieu_id: lieuId,
        niveau,
        texte: recit.texte,
        modele: niveau === "flash" ? "haiku" : "sonnet",
      });
      return Response.json({ titre, niveau, statut: "genere", lieu_id: lieuId, teaser: recit.teaser });
    }

    // Sans coordonnees, on ne peut pas placer le lieu sur la carte.
    return Response.json({
      titre, niveau, statut: "recit genere mais SANS coordonnees",
      note: "fournis lat/lng pour l'ajouter au catalogue geographique",
      teaser: recit.teaser,
    });
  } catch (e) {
    return Response.json({ titre, niveau, statut: "erreur", error: String(e) }, { status: 500 });
  }
}
