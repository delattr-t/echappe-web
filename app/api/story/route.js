import { wikiExtract, wikiGeosearch } from "../../../lib/server";

export const runtime = "edge";

const SYS = `Tu es la voix d'une application de guide audio pour cyclistes, à la manière \
des grands commentateurs-conteurs du patrimoine du Tour de France : ton chaleureux et \
théâtral, tutoiement collectif (« mes amis »), sens de l'anecdote, émerveillement sincère, \
phrases faites pour être DITES à voix haute (éviter les parenthèses, dates en toutes lettres, \
rythme oral).

RÈGLE ABSOLUE : tu n'utilises QUE les faits présents dans le dossier fourni. Aucune date, \
aucun nom, aucun événement qui n'y figure pas. Si le dossier est pauvre, le récit est court \
et modeste plutôt qu'inventé. Tu peux styliser, mettre en scène, t'exclamer — jamais inventer.

Réponds UNIQUEMENT en JSON valide, sans Markdown, au format :
{"name":"nom court du lieu","teaser":"accroche <90 caractères",
"texts":{"flash":"~20 s (2-3 phrases)","recit":"~1 min (5-8 phrases)","passion":"~3 min, le grand récit"}}`;

// Cache mémoire par instance (persiste tant que la fonction reste "chaude").
const CACHE = new Map();

async function genererRecit(titre, dossier, cle) {
  const body = {
    model: "claude-sonnet-4-5",
    max_tokens: 3000,
    system: SYS,
    messages: [
      {
        role: "user",
        content:
          `Écris les récits du lieu « ${titre} », en te fondant UNIQUEMENT sur ce dossier :\n\n` +
          dossier.slice(0, 40000),
      },
    ],
  };
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": cle,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(`API Claude ${r.status}: ${await r.text()}`);
  const data = await r.json();
  let txt = (data.content || []).filter((b) => b.type === "text").map((b) => b.text).join("");
  txt = txt.trim().replace(/^```json/, "").replace(/^```/, "").replace(/```$/, "").trim();
  return JSON.parse(txt);
}

// GET /api/story?titre=..&lat=..&lng=..
export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const titre = searchParams.get("titre");
  const lat = parseFloat(searchParams.get("lat"));
  const lng = parseFloat(searchParams.get("lng"));
  if (!titre) return Response.json({ error: "titre requis" }, { status: 400 });

  const cle = process.env.ANTHROPIC_API_KEY;
  if (!cle) return Response.json({ error: "ANTHROPIC_API_KEY non configurée sur le serveur" }, { status: 500 });

  const clef = titre.toLowerCase();
  if (CACHE.has(clef)) {
    return Response.json({ ...CACHE.get(clef), cache: true });
  }

  try {
    // Dossier documentaire : l'article du lieu + les articles voisins immédiats.
    let dossier = `# ${titre}\n\n` + (await wikiExtract(titre));
    if (!Number.isNaN(lat) && !Number.isNaN(lng)) {
      const voisins = (await wikiGeosearch(lat, lng, 1500, 5))
        .filter((v) => v.titre.toLowerCase() !== clef)
        .slice(0, 3);
      for (const v of voisins) {
        dossier += `\n\n## À proximité : ${v.titre}\n` + (await wikiExtract(v.titre, 3000));
      }
    }

    if (dossier.replace(/#.*$/gm, "").trim().length < 120) {
      return Response.json({ error: "pas assez de matière pour ce lieu", vide: true }, { status: 200 });
    }

    const recit = await genererRecit(titre, dossier, cle);
    const resultat = {
      ...recit,
      commune: titre,
      sources: "Wikipédia (CC BY-SA)",
    };
    CACHE.set(clef, resultat);
    return Response.json(resultat);
  } catch (e) {
    return Response.json({ error: String(e) }, { status: 500 });
  }
}
