// Accès Supabase via son API REST (pas de dépendance npm, compatible Edge runtime).
// Variables d'environnement attendues (Vercel) :
//   SUPABASE_URL              https://xxxx.supabase.co
//   SUPABASE_ANON_KEY         clé publique (lecture)
//   SUPABASE_SERVICE_KEY      clé service_role (écriture serveur, à garder secrète)

const URL = process.env.SUPABASE_URL;
const ANON = process.env.SUPABASE_ANON_KEY;
const SERVICE = process.env.SUPABASE_SERVICE_KEY;

export function supabaseConfigured() {
  return Boolean(URL && ANON);
}

// Lieux proches d'un point, triés par distance (appelle la fonction SQL lieux_proches).
export async function lieuxProches(lat, lng, rayon_m = 5000, limite = 10) {
  if (!URL || !ANON) return [];
  const r = await fetch(`${URL}/rest/v1/rpc/lieux_proches_v2`, {
    method: "POST",
    headers: {
      apikey: ANON,
      Authorization: `Bearer ${ANON}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({ p_lat: lat, p_lng: lng, p_rayon_m: rayon_m, p_limite: limite }),
  });
  if (!r.ok) throw new Error(`Supabase RPC ${r.status}: ${(await r.text()).slice(0, 200)}`);
  return r.json();
}

// Version légère (sans textes) dans un grand rayon, pour la carte et la liste.
export async function lieuxProchesLeger(lat, lng, rayon_m = 12000, limite = 250) {
  if (!URL || !ANON) return [];
  const r = await fetch(`${URL}/rest/v1/rpc/lieux_proches_leger`, {
    method: "POST",
    headers: { apikey: ANON, Authorization: `Bearer ${ANON}`, "content-type": "application/json" },
    body: JSON.stringify({ p_lat: lat, p_lng: lng, p_rayon_m: rayon_m, p_limite: limite }),
  });
  if (!r.ok) throw new Error(`Supabase RPC ${r.status}: ${(await r.text()).slice(0, 200)}`);
  return r.json();
}

// Un lieu complet (avec récits) par titre.
export async function lieuComplet(titre) {
  if (!URL || !ANON) return null;
  const r = await fetch(`${URL}/rest/v1/rpc/lieu_complet`, {
    method: "POST",
    headers: { apikey: ANON, Authorization: `Bearer ${ANON}`, "content-type": "application/json" },
    body: JSON.stringify({ p_titre: titre }),
  });
  if (!r.ok) throw new Error(`Supabase RPC ${r.status}: ${(await r.text()).slice(0, 200)}`);
  const rows = await r.json();
  return rows[0] || null;
}

// Insère ou met à jour un lieu ; renvoie son id.
export async function upsertLieu(lieu) {
  if (!URL || !SERVICE) throw new Error("SUPABASE_SERVICE_KEY requise pour écrire");
  const r = await fetch(`${URL}/rest/v1/lieux?on_conflict=titre`, {
    method: "POST",
    headers: {
      apikey: SERVICE,
      Authorization: `Bearer ${SERVICE}`,
      "content-type": "application/json",
      Prefer: "resolution=merge-duplicates,return=representation",
    },
    body: JSON.stringify(lieu),
  });
  if (!r.ok) throw new Error(`Supabase upsert lieu ${r.status}: ${(await r.text()).slice(0, 200)}`);
  const rows = await r.json();
  return rows[0]?.id;
}

// Insère ou met à jour un récit (lieu_id + niveau unique).
export async function upsertRecit(recit) {
  if (!URL || !SERVICE) throw new Error("SUPABASE_SERVICE_KEY requise pour écrire");
  const r = await fetch(`${URL}/rest/v1/recits?on_conflict=lieu_id,niveau`, {
    method: "POST",
    headers: {
      apikey: SERVICE,
      Authorization: `Bearer ${SERVICE}`,
      "content-type": "application/json",
      Prefer: "resolution=merge-duplicates,return=representation",
    },
    body: JSON.stringify(recit),
  });
  if (!r.ok) throw new Error(`Supabase upsert récit ${r.status}: ${(await r.text()).slice(0, 200)}`);
  return r.json();
}
