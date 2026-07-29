import { wikiExtract } from "../../../lib/server";

export const runtime = "edge";

const SYS = `Tu es la voix d'une application de guide audio pour cyclistes, à la manière \
des grands commentateurs-conteurs du patrimoine du Tour de France : ton chaleureux et \
théâtral, tutoiement collectif (« mes amis »), sens de l'anecdote, émerveillement sincère, \
phrases faites pour être DITES à voix haute (éviter les parenthèses, dates en toutes lettres, \
rythme oral).

RÈGLE ABSOLUE : tu n'utilises QUE les faits présents dans le dossier fourni. Aucune date, \
aucun nom, aucun événement qui n'y figure pas. Si le dossier est pauvre, le récit est court \
et modeste plutôt qu'inventé. Tu peux styliser, mettre en scène, t'exclamer — jamais inventer.`;

// Longueur + modèle selon le niveau. Haiku pour le flash (rapide), Sonnet pour le reste.
const NIVEAUX = {
  flash:   { model: "claude-haiku-4-5-20251001", max: 400,  desc: "un récit très court, 2 à 3 phrases, environ 20 secondes à voix haute" },
  recit:   { model: "claude-sonnet-4-5",         max: 900,  desc: "un récit d'environ une minute, 5 à 8 phrases" },
  passion: { model: "claude-sonnet-4-5",         max: 2200, desc: "le grand récit du conteur, environ 3 minutes, riche en anecdotes" },
};

// Cache mémoire par instance. Clé = "titre::niveau".
const CACHE = new Map();

async function genererNiveau(titre, dossier, niveau, cle) {
  const n = NIVEAUX[niveau] || NIVEAUX.recit;
  const body = {
    model: n.model,
    max_tokens: n.max,
    system: SYS,
    messages: [
      {
        role: "user",
        content:
          `À partir UNIQUEMENT du dossier ci-dessous, écris ${n.desc} sur « ${titre} ». ` +
          `Réponds en JSON strict, sans Markdown : ` +
          `{"name":"nom court","teaser":"accroche moins de 90 caractères","texte":"le récit"}.\n\n` +
          `=== DOSSIER ===\n` + dossier.slice(0, 24000),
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
  if (!r.ok) throw new Error(`API Claude ${r.status}: ${(await r.text()).slice(0, 300)}`);
  const data = await r.json();
  let txt = (data.content || []).filter((b) => b.type === "text").map((b) => b.text).join("");
  txt = txt.trim().replace(/^```json/, "").replace(/^```/, "").replace(/```$/, "").trim();
  return JSON.parse(txt);
}

// GET /api/story?titre=..&niveau=flash|recit|passion
export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const titre = searchParams.get("titre");
  const niveau = searchParams.get("niveau") || "recit";
  if (!titre) return Response.json({ error: "titre requis" }, { status: 400 });

  const cle = process.env.ANTHROPIC_API_KEY;
  if (!cle) return Response.json({ error: "ANTHROPIC_API_KEY non configurée sur le serveur" }, { status: 500 });

  const clef = `${titre.toLowerCase()}::${niveau}`;
  if (CACHE.has(clef)) return Response.json({ ...CACHE.get(clef), cache: true });

  try {
    const article = await wikiExtract(titre, 12000);
    if (article.trim().length < 120) {
      return Response.json({ vide: true, error: "pas assez de matière pour ce lieu" }, { status: 200 });
    }
    const dossier = `# ${titre}\n\n${article}`;
    const gen = await genererNiveau(titre, dossier, niveau, cle);
    const resultat = {
      name: gen.name || titre,
      commune: titre,
      teaser: gen.teaser || "",
      niveau,
      texte: gen.texte || "",
      sources: "Wikipédia (CC BY-SA)",
    };
    CACHE.set(clef, resultat);
    return Response.json(resultat);
  } catch (e) {
    return Response.json({ error: String(e) }, { status: 500 });
  }
}
