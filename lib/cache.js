// Cache partagé et persistant des récits.
// Si les variables KV_REST_API_URL / KV_REST_API_TOKEN existent (Vercel KV / Upstash),
// on stocke durablement là-bas. Sinon on retombe sur un cache mémoire (non persistant).

const URL_KV = process.env.KV_REST_API_URL;
const TOKEN_KV = process.env.KV_REST_API_TOKEN;
const memoire = new Map();

export function cleRecit(titre, niveau) {
  return `story:${titre.toLowerCase().trim()}::${niveau}`;
}

export async function lireCache(cle) {
  if (URL_KV && TOKEN_KV) {
    try {
      const r = await fetch(`${URL_KV}/get/${encodeURIComponent(cle)}`, {
        headers: { Authorization: `Bearer ${TOKEN_KV}` },
      });
      if (!r.ok) return null;
      const data = await r.json();
      // L'API renvoie { result: "<chaîne JSON ou null>" }
      if (!data || data.result == null) return null;
      return typeof data.result === "string" ? JSON.parse(data.result) : data.result;
    } catch (_) {
      return null;
    }
  }
  return memoire.has(cle) ? memoire.get(cle) : null;
}

export async function ecrireCache(cle, valeur) {
  if (URL_KV && TOKEN_KV) {
    try {
      await fetch(`${URL_KV}/set/${encodeURIComponent(cle)}`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${TOKEN_KV}`,
          "content-type": "application/json",
        },
        body: JSON.stringify(valeur),
      });
      return true;
    } catch (_) {
      return false;
    }
  }
  memoire.set(cle, valeur);
  return true;
}
