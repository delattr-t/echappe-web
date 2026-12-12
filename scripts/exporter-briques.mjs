// Exporte la liste des briques à enregistrer (voix.py --briques) à partir des modules de l'app
// et du catalogue : phrases fixes, nom parlé de chaque lieu, communes, départements.
//
//   npx --yes tsx scripts/exporter-briques.mjs --cles ../tdf/cles.env --deja ../tdf/voix/briques.json --sortie ../tdf/voix/briques_nouvelles.json
//
// --deja : briques déjà enregistrées (on n'exporte que les nouvelles) ; sans --deja, tout est exporté.
// Les clés ne quittent pas le PC : le script lit cles.env et interroge Supabase directement.
import { readFileSync, writeFileSync } from "node:fs";
import { P, L, C, D } from "../lib/briques.js";
import { phrasesFixes } from "../lib/transitions.js";
import { nomParle } from "../lib/recit.js";

const ARTICLE = {
  "27": "l'Eure", "28": "l'Eure-et-Loir", "45": "le Loiret", "60": "l'Oise", "75": "Paris", "77": "la Seine-et-Marne",
  "78": "les Yvelines", "91": "l'Essonne", "92": "les Hauts-de-Seine", "93": "la Seine-Saint-Denis", "94": "le Val-de-Marne", "95": "le Val-d'Oise",
};

const arg = (n, d = null) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; };
const cles = Object.fromEntries(readFileSync(arg("--cles", "cles.env"), "utf8").split(/\r?\n/)
  .filter((l) => l.includes("=") && !l.startsWith("#")).map((l) => { const [k, ...v] = l.split("="); return [k.trim(), v.join("=").trim().replace(/^["']|["']$/g, "")]; }));
const url = cles.SUPABASE_URL, key = cles.SUPABASE_SERVICE_KEY;
if (!url || !key) { console.error("SUPABASE_URL / SUPABASE_SERVICE_KEY manquants"); process.exit(1); }

const lieux = [];
for (let debut = 0; ; debut += 1000) {
  const r = await fetch(`${url}/rest/v1/lieux?select=id,titre,nom,commune,departement&order=id`, {
    headers: { apikey: key, Authorization: `Bearer ${key}`, "Range-Unit": "items", Range: `${debut}-${debut + 999}` } });
  const page = await r.json();
  lieux.push(...page);
  if (page.length < 1000) break;
}

const briques = new Map();
for (const p of phrasesFixes()) { const b = P(p); briques.set(b.cle, b.texte); }
for (const l of lieux) { const np = nomParle(l); if (np) { const b = L(l, np); briques.set(b.cle, b.texte); } }
for (const c of new Set(lieux.map((l) => l.commune).filter(Boolean))) { const b = C(c); briques.set(b.cle, b.texte); }
for (const d of new Set(lieux.map((l) => l.departement).filter(Boolean))) { if (ARTICLE[d]) { const b = D(ARTICLE[d]); briques.set(b.cle, b.texte); } }

let deja = new Set();
const fDeja = arg("--deja");
if (fDeja) deja = new Set(JSON.parse(readFileSync(fDeja, "utf8")).map((b) => b.cle));
const nouvelles = [...briques].filter(([cle]) => !deja.has(cle)).map(([cle, texte]) => ({ cle, texte }));
writeFileSync(arg("--sortie", "briques_nouvelles.json"), JSON.stringify(nouvelles, null, 1), "utf8");
console.log(`${lieux.length} lieux · ${briques.size} briques au total · ${deja.size} déjà enregistrées · ${nouvelles.length} nouvelles → ${arg("--sortie", "briques_nouvelles.json")}`);
