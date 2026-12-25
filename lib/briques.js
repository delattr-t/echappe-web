// Briques audio : chaque phrase fixe dite par l'app (amorce, transition, annonce, bienvenue) a une clé
// stable ; si un MP3 existe sur R2 sous briques/<clé>.mp3, l'app le joue avec la voix du conteur,
// sinon la synthèse lit le texte. Le script voix.py --briques produit ces MP3 à partir de ce fichier.

import { nomRevu } from "./recit.js";

export function slug(t) {
  return String(t).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
}

/** Brique d'une phrase fixe. */
export const P = (texte) => ({ cle: `p-${slug(texte)}`, texte });
/** Brique du nom parlé d'un lieu (« le château d'Agnou. »). */
export const L = (lieu, nomParle) => {
  const cle = `l-${lieu.id ?? slug(lieu.titre)}`, texte = `${nomParle[0].toUpperCase()}${nomParle.slice(1)}.`;
  // nom corrigé depuis le premier enregistrement (article ajouté) : nouveau MP3 « l-<id>-a », et l'ancien tant qu'il n'est pas en ligne
  return nomRevu(lieu) ? { cle: `${cle}-a`, texte, repli: cle } : { cle, texte };
};
/** Brique d'entrée dans une commune. */
export const C = (commune) => ({ cle: `c-${slug(commune)}`, texte: `Nous entrons dans ${commune}.` });
/** Brique du département pour la bienvenue. */
export const D = (departement) => ({ cle: `d-${slug(departement)}`, texte: `Aujourd'hui, nous traversons ${departement}.` });

// URL publique des MP3 (Cloudflare R2) : connue d'avance pour que la bienvenue parte avec la voix du conteur ;
// réajustée si les audio_url du catalogue pointent ailleurs.
let base = "https://pub-aebbb5194e2b499e88d9b3d9d4e91f84.r2.dev";
export function reglerBaseAudio(urlRecit) {
  if (!urlRecit) return;
  const m = /^(https?:\/\/[^/]+)\/\d{2,3}\//.exec(urlRecit); // https://…r2.dev/78/… ou /62/…
  if (m) base = m[1];
}
export function urlBrique(b) {
  return base && b?.cle ? `${base}/briques/${b.cle}.mp3` : null;
}

const manquantes = new Set(); // briques dont le MP3 a échoué : on ne réessaie pas dans la sortie
export function briqueManquante(cle) { manquantes.add(cle); }
export function briqueDisponible(cle) { return !manquantes.has(cle); }

/** Le MP3 d'une brique a échoué : on le note et on renvoie de quoi redire la même chose (ancien enregistrement s'il existe, sinon synthèse). */
export function apresEchec(item) {
  if (item.cle) briqueManquante(item.cle);
  return sequence([{ ...item, cle: item.repli || null, repli: null }])[0];
}

/** Séquence prête pour le narrateur : [{texte, url}], url null quand on sait qu'il faut la synthèse. */
export function sequence(briques) {
  return briques.filter((b) => b && b.texte).map((b) => {
    if (b.repli && !briqueDisponible(b.cle)) b = { texte: b.texte, cle: b.repli };
    return { texte: b.texte, cle: b.cle, repli: b.repli || null, url: b.cle && briqueDisponible(b.cle) ? urlBrique(b) : null };
  });
}

/** Précharge quelques briques précises (ex. : celles de la bienvenue) et attend qu'elles soient là. */
export async function prechargerCes(briques) {
  if (!base || typeof window === "undefined") return;
  await Promise.all(briques.filter((b) => b?.cle).map((b) => fetch(urlBrique(b), { cache: "force-cache" }).catch(() => {})));
}

/** Préchauffe le cache : toutes les phrases fixes (une fois), puis les briques des lieux donnés. */
let fixesChargees = false;
export async function prechargerBriques(lieux, phrasesFixes, nomParle) {
  if (!base || typeof window === "undefined") return;
  const urls = [];
  if (!fixesChargees) { fixesChargees = true; for (const t of phrasesFixes) urls.push(urlBrique(P(t))); }
  for (const l of lieux) {
    const n = nomParle(l);
    if (n) { const b = L(l, n); urls.push(urlBrique(b)); if (b.repli) urls.push(urlBrique({ cle: b.repli })); }
    if (l.commune) urls.push(urlBrique(C(l.commune)));
  }
  // par petits paquets pour ne pas saturer la connexion
  for (let i = 0; i < urls.length; i += 6) {
    await Promise.all(urls.slice(i, i + 6).map((u) => fetch(u, { cache: "force-cache" })
      .then((r) => { if (r.status === 404) briqueManquante(u.split("/").pop().replace(/\.mp3$/, "")); }).catch(() => {})));
  }
}
