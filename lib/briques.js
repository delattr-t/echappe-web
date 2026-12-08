// Briques audio : chaque phrase fixe dite par l'app (amorce, transition, annonce, bienvenue) a une clé
// stable ; si un MP3 existe sur R2 sous briques/<clé>.mp3, l'app le joue avec la voix du conteur,
// sinon la synthèse lit le texte. Le script voix.py --briques produit ces MP3 à partir de ce fichier.

export function slug(t) {
  return String(t).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
}

/** Brique d'une phrase fixe. */
export const P = (texte) => ({ cle: `p-${slug(texte)}`, texte });
/** Brique du nom parlé d'un lieu (« le château d'Agnou. »). */
export const L = (lieu, nomParle) => ({ cle: `l-${lieu.id ?? slug(lieu.titre)}`, texte: `${nomParle[0].toUpperCase()}${nomParle.slice(1)}.` });
/** Brique d'entrée dans une commune. */
export const C = (commune) => ({ cle: `c-${slug(commune)}`, texte: `Nous entrons dans ${commune}.` });
/** Brique du département pour la bienvenue. */
export const D = (departement) => ({ cle: `d-${slug(departement)}`, texte: `Aujourd'hui, nous traversons ${departement}.` });

let base = null; // URL de base des MP3 (dossier contenant briques/), déduite des audio_url du catalogue
export function reglerBaseAudio(urlRecit) {
  if (base || !urlRecit) return;
  const i = urlRecit.indexOf("/78/");
  if (i > 0) base = urlRecit.slice(0, i);
}
export function urlBrique(b) {
  return base && b?.cle ? `${base}/briques/${b.cle}.mp3` : null;
}

const manquantes = new Set(); // briques dont le MP3 a échoué : on ne réessaie pas dans la sortie
export function briqueManquante(cle) { manquantes.add(cle); }
export function briqueDisponible(cle) { return !manquantes.has(cle); }

/** Séquence prête pour le narrateur : [{texte, url}], url null quand on sait qu'il faut la synthèse. */
export function sequence(briques) {
  return briques.filter((b) => b && b.texte).map((b) => ({ texte: b.texte, cle: b.cle, url: briqueDisponible(b.cle) ? urlBrique(b) : null }));
}

/** Préchauffe le cache : toutes les phrases fixes (une fois), puis les briques des lieux donnés. */
let fixesChargees = false;
export async function prechargerBriques(lieux, phrasesFixes, nomParle) {
  if (!base || typeof window === "undefined") return;
  const urls = [];
  if (!fixesChargees) { fixesChargees = true; for (const t of phrasesFixes) urls.push(urlBrique(P(t))); }
  for (const l of lieux) {
    const n = nomParle(l); if (n) urls.push(urlBrique(L(l, n)));
    if (l.commune) urls.push(urlBrique(C(l.commune)));
  }
  // par petits paquets pour ne pas saturer la connexion
  for (let i = 0; i < urls.length; i += 6) {
    await Promise.all(urls.slice(i, i + 6).map((u) => fetch(u, { cache: "force-cache" }).catch(() => {})));
  }
}
