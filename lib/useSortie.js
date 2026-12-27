"use client";
// Le moteur d'une sortie : position, lieux du catalogue, file d'attente, narration.

import { useCallback, useEffect, useRef, useState } from "react";
import { distM, cap, cote } from "./geo";
import { choisirTexte, NIVEAUX, citeDeja } from "./recit";
import { creerNarrateur, deverrouillerVoix, choisirVoix, prechargerAudio } from "./voix";
import { choisirPointDeVue, deverrouillerScene, nouveauRecit, verifierCors } from "./scene";
import { prereglage, pointDeVueValide } from "./deplacements";
import { transition, annonceSuite, amorce, redite, reinitialiserTransitions, SUITE, ACCUEIL, bienvenue } from "./transitions";
import { P, D, sequence, reglerBaseAudio, prechargerBriques, prechargerCes } from "./briques";
import { phrasesFixes } from "./transitions";
import { nomParle } from "./recit";
import { departementDe } from "./accueil";
import { activerMainsLibres, desactiverMainsLibres, afficherEnCours, garderEcranAllume } from "./mainsLibres";

const RAYON_RECHERCHE_M = 3000;   // on charge les lieux (avec récits) dans ce rayon
const DEPLACEMENT_RECHARGE_M = 400; // on recharge après ce déplacement
const RAYON_CARTE_M = 12000;       // carte et liste : lieux légers (sans textes) dans ce rayon
const LIMITE_CARTE = 250;
const DEPLACEMENT_CARTE_M = 2500;  // rechargement des lieux légers après ce déplacement
export const RAYON_DEFAUT_M = 450; // rayon de déclenchement d'un lieu (sauf rayon_m propre)
const PAUSE_ENTRE_RECITS_MS = 10000;   // respiration entre deux récits qui s'enchaînent (retour terrain : 1,5 s était trop sec)
const DEPLACEMENT_CAP_M = 15;      // déplacement minimal pour calculer un cap fiable

// Trajet de démonstration : Dourdan → Sainte-Mesme → Saint-Arnoult → Rambouillet.
export const TRAJET_SIMULATION = [
  { lat: 48.5297, lng: 2.0116 },
  { lat: 48.5310, lng: 1.9590 },
  { lat: 48.5711, lng: 1.9395 },
  { lat: 48.6449, lng: 1.8255 },
];
const SIM_VITESSE_KMH = 20;
const SIM_ACCELERATION = 6;

const CLE_REGLAGES = "echappee.reglages";
const CLE_CARNET = "echappee.carnet";
const CLE_SIGNALES = "echappee.signales";
const CLE_ENTENDUS = "echappee.entendus"; // par sortie (sessionStorage)
const CLE_TRACE = "echappee.trace";       // trace GPS de la sortie (sessionStorage)
const PAS_TRACE_M = 25;                    // un point de trace tous les 25 m

const lireJSON = (stockage, cle, defaut) => {
  try { const v = stockage.getItem(cle); return v ? JSON.parse(v) : defaut; } catch (_) { return defaut; }
};
const ecrireJSON = (stockage, cle, v) => { try { stockage.setItem(cle, JSON.stringify(v)); } catch (_) {} };

export const REGLAGES_DEFAUT = { niveau: "flash", auto: true, debit: 1, eco: false, rayon: RAYON_DEFAUT_M, proposerSuite: true, accueil: true, narrateur: "", voix: null, voixConteur: true, pointDeVue: "aucun", repitDetailMs: 30000, detailsMuets: false };
// pas de `deplacement` par défaut : son absence signale un premier lancement (écran « Quelle sortie ? »)

/** Rayon de déclenchement effectif : le réglage de l'utilisateur prime sur le rayon propre du lieu. */
// Le réglage « rayon » est celui d'un lieu de campagne (450 m par défaut) ; un lieu de ville a un rayon_m court
// en base (120–350 m selon la densité) qui suit le réglage proportionnellement.
function rayonDe(s, l) { return Math.round((l.rayon_m || RAYON_DEFAUT_M) * ((s.reglages.rayon || RAYON_DEFAUT_M) / RAYON_DEFAUT_M)); }
const ZONE_DENSE = 3;            // à partir de ce nombre de lieux en attente, seuls les importants parlent
function estDetail(l) { return (l.importance ?? 2) <= 1; }

function prochainLieu(s) {
  const p = s.position;
  let meilleur = null;
  for (const l of s.lieux.values()) {
    if (s.entendus.has(l.titre) || s.enCours?.lieu.titre === l.titre || !choisirTexte(l, s.reglages.niveau)) continue;
    if (s.reglages.detailsMuets && estDetail(l)) continue;
    const d = distM(p, l), c = cote(s.capRoute, p, l);
    if (d <= rayonDe(s, l) || c === "derriere") continue;
    if (s.dernier && redite(s.dernier.lieu, l, distM(s.dernier.lieu, l))) continue;
    if (!meilleur || d < meilleur.d) meilleur = { ...l, d, c };
  }
  return meilleur;
}

export function useSortie() {
  const [, setRendu] = useState(0);
  const rafraichir = useCallback(() => setRendu((n) => n + 1), []);

  // État mutable du moteur (lu par les callbacks GPS sans fermeture périmée)
  const m = useRef({
    reglages: REGLAGES_DEFAUT,
    pret: false,
    mode: "gps",
    suivi: false,
    position: null,
    precedente: null,
    capRoute: null,
    vitesse: null,            // m/s
    lieux: new Map(),         // titre → lieu du catalogue (avec récits, rayon 3 km)
    lieuxLoin: new Map(),     // titre → lieu léger (sans récits, rayon 12 km) pour la carte
    derniereRecharge: null,
    derniereRechargeLoin: null,
    suite: null,              // { lieu, niveau } : récit plus long proposé après le récit en cours
    chargement: false,
    erreur: null,
    file: [],                 // titres en attente
    enCours: null,            // { lieu, niveau, texte, cote }
    dernier: null,            // { lieu, fin: horodatage } du dernier récit terminé
    annonce: null,            // titre du lieu annoncé en fin de récit
    progression: 0,
    entendus: new Set(),
    sautes: new Set(),        // détails de ville écartés en zone dense : restent sur la carte, à écouter d'un toucher
    carnet: [],
    signales: new Set(),
    statut: "GPS coupé",
    gpsId: null,
    simTimer: null,
    sim: { i: 0, t: 0 },
    relance: null,
  });

  const narrateur = useRef(null);

  // ---------------------------------------------------------------- persistance
  useEffect(() => {
    const s = m.current;
    const enregistres = lireJSON(localStorage, CLE_REGLAGES, {});
    s.reglages = { ...REGLAGES_DEFAUT, ...enregistres };
    // ancien utilisateur (réglages sans déplacement) : son premier choix « Vélo » garde son rayon et sa longueur
    s.ancienSansDeplacement = !enregistres.deplacement && Object.keys(enregistres).length > 0;
    choisirVoix(s.reglages.voix);
    choisirPointDeVue(s.reglages.pointDeVue);
    s.carnet = lireJSON(localStorage, CLE_CARNET, []);
    s.signales = new Set(lireJSON(localStorage, CLE_SIGNALES, []));
    s.entendus = new Set(lireJSON(sessionStorage, CLE_ENTENDUS, []));
    s.trace = lireJSON(sessionStorage, CLE_TRACE, []);
    s.simulationVisible = new URLSearchParams(window.location.search).get("simulation") === "1"; // outil de test, caché aux utilisateurs
    s.pret = true;
    rafraichir();
  }, [rafraichir]);

  const reglerReglages = useCallback((maj) => {
    const s = m.current;
    s.reglages = { ...s.reglages, ...maj };
    ecrireJSON(localStorage, CLE_REGLAGES, s.reglages);
    narrateur.current?.reglerDebit(s.reglages.debit);
    choisirVoix(s.reglages.voix);
    choisirPointDeVue(s.reglages.pointDeVue);
    rafraichir();
  }, [rafraichir]);

  /** Choix du déplacement : pose le préréglage (rayon, niveau, répit, détails) ; un conteur incompatible retombe sur « aucun ». */
  const choisirDeplacement = useCallback((id) => {
    const s = m.current, r = s.reglages;
    const pre = prereglage(id);
    if (s.ancienSansDeplacement && id === "velo") { pre.rayon = r.rayon; pre.niveau = r.niveau; } // vélo était son mode de fait : rien ne change
    s.ancienSansDeplacement = false;
    reglerReglages({ deplacement: id, ...pre, pointDeVue: pointDeVueValide(id, r.pointDeVue) });
  }, [reglerReglages]);

  // crochet des tests de parcours (?test=1) : pas d'interface pour l'utilisateur
  useEffect(() => {
    if (typeof window !== "undefined" && window.location.search.includes("test=1")) {
      window.__echappee = { choisirDeplacement };
      const audio = new URLSearchParams(window.location.search).get("audio");
      if (audio) reglerBaseAudio(`${audio}/78/x.mp3`); // serveur audio local des tests de parcours
    }
  }, [choisirDeplacement]);

  // ---------------------------------------------------------------- narration
  const lancerSuivant = useCallback(() => {
    const s = m.current;
    if (narrateur.current?.occupe) return;
    while (s.file.length) {
      const titre = s.file.shift();
      const lieu = s.lieux.get(titre);
      if (!lieu || s.entendus.has(titre)) continue;
      if (s.reglages.detailsMuets && estDetail(lieu)) { s.sautes.add(titre); continue; }
      // Trop loin maintenant (on a dépassé le lieu en attendant) : on l'abandonne.
      if (s.position && distM(s.position, lieu) > 1.6 * rayonDe(s, lieu)) continue;
      if (s.dernier && redite(s.dernier.lieu, lieu, distM(s.dernier.lieu, lieu))) { s.entendus.add(titre); continue; }
      // Un détail de ville juste après un autre récit : on le laisse sur la carte plutôt que d'enchaîner sans répit.
      if (estDetail(lieu) && s.dernier && Date.now() - s.dernier.fin < (s.reglages.repitDetailMs ?? 30000) && s.file.length) { s.sautes.add(titre); continue; }
      raconter(lieu, { auto: true });
      return;
    }
    rafraichir();
  }, [rafraichir]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Briques prêtes à lire : avec Léa (voix du téléphone), aucune n'est jouée en MP3, tout passe par la synthèse. */
  const briquesPour = (s, b) => (s.reglages.voixConteur === false ? sequence(b).map((x) => ({ ...x, url: null })) : sequence(b));

  const raconter = useCallback((lieu, { auto = false, sansAmorce = false, niveau = null } = {}) => {
    const s = m.current;
    const choix = choisirTexte(lieu, niveau || s.reglages.niveau);
    if (!choix) return false;
    clearTimeout(s.expireSuite);
    s.suite = null;
    nouveauRecit(); // l'hélico repart d'un autre point du ciel
    const c = auto && !sansAmorce && s.position ? cote(s.capRoute, s.position, lieu) : null;
    // introduction en briques : transition, puis côté + nom du lieu (sauf si le récit commence par le nom)
    let briques = [];
    if (auto && s.annonce !== lieu.titre) {
      briques = transition({
        precedent: s.dernier, actuel: lieu, rang: s.nbRecits || 0,
        distanceM: s.dernier ? distM(s.dernier.lieu, lieu) : Infinity,
        ilYAMs: s.dernier ? Date.now() - s.dernier.fin : Infinity,
      });
    }
    // la suite d'une histoire (Flash → Récit du même lieu) enchaîne sans redire le nom ni le côté
    if (!sansAmorce) briques = briques.concat(amorce(lieu, c !== "derriere" ? c : null).filter((b) => !(b.cle.startsWith("l-") && citeDeja(choix.texte, lieu))));
    const texte = `${briques.map((b) => b.texte).join(" ")} ${choix.texte}`.trim();
    s.nbRecits = (s.nbRecits || 0) + 1;
    s.enCours = { lieu, niveau: choix.niveau, texte, cote: c };
    s.annonce = null;
    s.progression = 0;
    s.file = s.file.filter((t) => t !== lieu.titre);
    s.entendus.add(lieu.titre);
    ecrireJSON(sessionStorage, CLE_ENTENDUS, [...s.entendus]);
    // carnet : une entrée par lieu et par sortie, la plus récente en tête
    s.carnet = [
      {
        titre: lieu.titre, nom: lieu.nom || lieu.titre, commune: lieu.commune || null,
        niveau: choix.niveau, texte: choix.texte, lat: lieu.lat, lng: lieu.lng, date: Date.now(),
      },
      ...s.carnet.filter((e) => !(e.titre === lieu.titre && Date.now() - e.date < 6 * 3600e3)),
    ].slice(0, 300);
    ecrireJSON(localStorage, CLE_CARNET, s.carnet);
    afficherEnCours(lieu.nom || lieu.titre, lieu.commune, true);
    narrateur.current.reglerDebit(s.reglages.debit);
    choisirVoix(s.reglages.voix);
    reglerBaseAudio(choix.audio);
    const conteur = s.reglages.voixConteur !== false;
    if (choix.audio && conteur) {
      // briques (voix du conteur si enregistrées, sinon synthèse), puis le MP3 du récit
      narrateur.current.lire(briquesPour(s, briques), { audioUrl: choix.audio });
      narrateur.current.secoursAudio(choix.texte);
    } else {
      narrateur.current.lire(conteur ? briquesPour(s, briques).concat([{ texte: choix.texte, url: null }]) : texte);
    }
    rafraichir();
    return true;
  }, [rafraichir]);

  useEffect(() => {
    narrateur.current = creerNarrateur({
      surFinSuite: () => { const s = m.current; s.accueilJusqua = 0; if (s.suivi && s.reglages.auto && s.file.length) setTimeout(lancerSuivant, PAUSE_ENTRE_RECITS_MS); },
      surPhrase: (i, n) => { m.current.progression = i / n; rafraichir(); },
      surFin: ({ terminee }) => {
        const s = m.current;
        s.progression = 1;
        if (s.enCours) s.dernier = { lieu: s.enCours.lieu, fin: Date.now() };
        // la suite de l'histoire : le niveau plus long suivant, s'il existe pour ce lieu
        let offre = null;
        if (terminee && s.enCours && s.reglages.proposerSuite) {
          const ids = NIVEAUX.map((n) => n.id);
          const plusLong = ids.slice(ids.indexOf(s.enCours.niveau) + 1).find((n) => s.enCours.lieu.recits?.[n]?.texte);
          if (plusLong) {
            s.suite = { lieu: s.enCours.lieu, niveau: plusLong };
            clearTimeout(s.expireSuite);
            s.expireSuite = setTimeout(() => { s.suite = null; rafraichir(); }, 90e3);
            offre = P(SUITE);
          }
        }
        if (terminee && s.suivi && s.reglages.auto && !s.file.length && s.position) {
          const prochain = prochainLieu(s);
          const phrase = annonceSuite(prochain);
          if (phrase.length) { s.annonce = prochain.titre; narrateur.current?.lireSuite(briquesPour(s, [offre, ...phrase])); return; }
        }
        if (offre) { narrateur.current?.lireSuite(briquesPour(s, [offre])); afficherEnCours("Échappée", "En route", true); rafraichir(); return; }
        afficherEnCours("Échappée", "En route", true);
        rafraichir();
        clearTimeout(s.relance);
        if (s.suivi && s.reglages.auto) s.relance = setTimeout(lancerSuivant, PAUSE_ENTRE_RECITS_MS);
      },
    });
    return () => narrateur.current?.arreter();
  }, [lancerSuivant, rafraichir]);

  // ---------------------------------------------------------------- catalogue
  const reevaluer = useRef(null); // surPosition, défini plus bas
  const recharger = useCallback(async (p) => {
    const s = m.current;
    if (s.chargement) return;
    s.chargement = true;
    s.derniereRecharge = p;
    try {
      const r = await fetch(`/api/places?lat=${p.lat}&lng=${p.lng}&rayon=${RAYON_RECHERCHE_M}&limite=60`);
      const data = await r.json();
      if (data.error) throw new Error(data.error);
      let premierAudio = null;
      for (const l of data.lieux || []) { s.lieux.set(l.titre, l); for (const r of Object.values(l.recits || {})) { reglerBaseAudio(r?.audio_url); premierAudio ||= r?.audio_url; } }
      // le point de vue n'agit que si le serveur audio répond en CORS ; vérifié une fois, sur un vrai fichier
      if (premierAudio) verifierCors(premierAudio).then((ok) => { if (ok === false && s.reglages.pointDeVue !== "aucun") console.warn("Point de vue : serveur audio sans CORS, voix brute."); });
      // les MP3 du conteur des 12 lieux les plus proches partent en cache dès maintenant
      if (s.reglages.voixConteur !== false) {
        for (const l of (data.lieux || []).slice(0, 12)) prechargerAudio(l.recits?.[s.reglages.niveau]?.audio_url);
        prechargerBriques((data.lieux || []).slice(0, 12), phrasesFixes(), nomParle);
      }
      // on garde la mémoire raisonnable : on oublie ce qui est loin derrière
      if (s.lieux.size > 400) {
        for (const [t, l] of s.lieux) if (distM(p, l) > 4 * RAYON_RECHERCHE_M) s.lieux.delete(t);
      }
      s.erreur = null;
    } catch (e) {
      s.erreur = "Catalogue injoignable — nouvel essai au prochain déplacement";
      s.derniereRecharge = null;
    } finally {
      s.chargement = false;
      rafraichir();
    }
    // les lieux arrivent après la position : on réévalue tout de suite, sinon un utilisateur immobile attendrait le point GPS suivant
    if (!s.erreur && s.suivi && s.position) reevaluer.current?.(s.position.lat, s.position.lng);
  }, [rafraichir]);

  // lieux légers dans un grand rayon, pour la carte et la liste (réseau minime, rafraîchi rarement)
  const rechargerLoin = useCallback(async (p) => {
    const s = m.current;
    s.derniereRechargeLoin = p;
    try {
      const r = await fetch(`/api/places?lat=${p.lat}&lng=${p.lng}&rayon=${RAYON_CARTE_M}&limite=${LIMITE_CARTE}&leger=1`);
      const data = await r.json();
      if (data.error) throw new Error(data.error);
      s.lieuxLoin = new Map((data.lieux || []).map((l) => [l.titre, { ...l, loin: true }]));
      rafraichir();
    } catch (_) {
      s.derniereRechargeLoin = null; // on réessaiera au prochain déplacement
    }
  }, [rafraichir]);

  // ---------------------------------------------------------------- position
  const surPosition = useCallback((lat, lng) => {
    const s = m.current;
    const p = { lat, lng, t: Date.now() };
    if (s.precedente) {
      const d = distM(s.precedente, p);
      if (d >= DEPLACEMENT_CAP_M) {
        s.capRoute = cap(s.precedente, p);
        const dt = (p.t - s.precedente.t) / 1000;
        s.vitesse = dt > 0 ? d / dt : s.vitesse;
        s.precedente = p;
      }
    } else {
      s.precedente = p;
    }
    s.position = p;

    // trace de la sortie, un point tous les 25 m (sauvegardée pour survivre à un rechargement)
    const dernierPt = s.trace[s.trace.length - 1];
    if (!dernierPt || distM(dernierPt, p) >= PAS_TRACE_M) {
      s.trace.push({ lat: p.lat, lng: p.lng });
      if (s.trace.length > 4000) s.trace.splice(0, s.trace.length - 4000);
      if (s.trace.length % 8 === 0) ecrireJSON(sessionStorage, CLE_TRACE, s.trace);
    }

    // message de bienvenue au premier point de la sortie ; les récits attendent qu'il soit dit
    if (s.accueilAFaire) {
      s.accueilAFaire = false;
      if (s.reglages.accueil !== false) {
        s.accueilJusqua = Date.now() + 15000;
        // on précharge les briques de la bienvenue en même temps qu'on cherche le département
        const julien = s.reglages.voixConteur !== false;
        const briquesAccueil = (dep) => [P(bienvenue()), dep ? D(dep) : null, P(ACCUEIL.bonneRoute)];
        departementDe(p).then(async (dep) => {
          const b = briquesAccueil(dep);
          if (julien) await prechargerCes(b); // 3 ou 4 petits fichiers : la bienvenue part sans blanc
          if (!s.suivi || narrateur.current?.occupe) return;
          narrateur.current?.lireSuite(briquesPour(s, b));
        });
      }
    }

    if (!s.derniereRecharge || distM(s.derniereRecharge, p) > DEPLACEMENT_RECHARGE_M) recharger(p);
    if (!s.derniereRechargeLoin || distM(s.derniereRechargeLoin, p) > DEPLACEMENT_CARTE_M) rechargerLoin(p);

    // lieux dans leur rayon de déclenchement → file d'attente, le plus proche d'abord
    const entrants = [];
    for (const l of s.lieux.values()) {
      if (s.entendus.has(l.titre) || s.sautes.has(l.titre) || s.file.includes(l.titre) || s.enCours?.lieu.titre === l.titre) continue;
      if (!choisirTexte(l, s.reglages.niveau)) continue;
      const d = distM(p, l);
      if (d < rayonDe(s, l)) entrants.push([d, l.titre]);
    }
    if (entrants.length) {
      entrants.sort((a, b) => a[0] - b[0]);
      // Zone dense (ville, parc de château) : les détails (importance 1) cèdent la place aux lieux qui comptent.
      const dense = entrants.length + s.file.length >= ZONE_DENSE;
      for (const [, titre] of entrants) {
        const l = s.lieux.get(titre);
        if ((dense || s.reglages.detailsMuets) && estDetail(l)) s.sautes.add(titre); else s.file.push(titre);
      }
    }
    if (s.reglages.auto && !narrateur.current?.occupe && s.file.length && Date.now() > (s.accueilJusqua || 0)) lancerSuivant();
    rafraichir();
  }, [recharger, rechargerLoin, lancerSuivant, rafraichir]);
  reevaluer.current = surPosition;

  // ---------------------------------------------------------------- commandes
  const lecturePause = useCallback(() => {
    const n = narrateur.current, s = m.current;
    if (!n) return;
    if (n.occupe && !n.enPause) { n.pause(); afficherEnCours(s.enCours?.lieu.nom || "Échappée", "En pause", false); }
    else if (n.enPause) { n.reprendre(); afficherEnCours(s.enCours?.lieu.nom || "Échappée", s.enCours?.lieu.commune, true); }
    else if (s.enCours) raconter(s.enCours.lieu, { sansAmorce: true });
    rafraichir();
  }, [raconter, rafraichir]);

  const continuer = useCallback(() => {
    const s = m.current;
    if (!s.suite) return false;
    const { lieu, niveau } = s.suite;
    return raconter(lieu, { sansAmorce: true, niveau });
  }, [raconter]);

  const passer = useCallback(() => {
    const s = m.current;
    // bouton « suivant » : si une suite est proposée et que rien n'est en lecture, c'est elle
    if (s.suite && !narrateur.current?.parle) { continuer(); return; }
    // sinon arreter() déclenche surFin, qui enchaîne sur le lieu suivant de la file
    narrateur.current?.arreter();
  }, [continuer]);

  const reecouter = useCallback(() => {
    const s = m.current;
    const lieu = s.enCours?.lieu || (s.carnet[0] && s.lieux.get(s.carnet[0].titre));
    if (lieu) raconter(lieu, { sansAmorce: true });
  }, [raconter]);

  const ecouter = useCallback(async (lieu) => {
    const s = m.current;
    let complet = s.lieux.get(lieu.titre) || (lieu.recits ? lieu : null);
    if (!complet) {
      // lieu léger (carte lointaine) : on charge ses récits à la demande
      try {
        const r = await fetch(`/api/place?titre=${encodeURIComponent(lieu.titre)}`);
        complet = (await r.json()).lieu;
        if (complet) s.lieux.set(complet.titre, complet);
      } catch (_) { complet = null; }
    }
    if (!complet) { s.erreur = "Récit indisponible pour l'instant"; rafraichir(); return false; }
    return raconter(complet, { sansAmorce: true });
  }, [raconter, rafraichir]);

  const relireCarnet = useCallback((entree) => {
    const lieu = m.current.lieux.get(entree.titre) || {
      titre: entree.titre, nom: entree.nom, commune: entree.commune, lat: entree.lat, lng: entree.lng,
      recits: { [entree.niveau]: { texte: entree.texte } },
    };
    raconter(lieu, { sansAmorce: true });
  }, [raconter]);

  const signaler = useCallback((titre) => {
    const s = m.current;
    s.signales.has(titre) ? s.signales.delete(titre) : s.signales.add(titre);
    ecrireJSON(localStorage, CLE_SIGNALES, [...s.signales]);
    rafraichir();
  }, [rafraichir]);

  const viderCarnet = useCallback(() => {
    const s = m.current;
    s.carnet = [];
    s.entendus = new Set(); s.sautes = new Set();
    ecrireJSON(localStorage, CLE_CARNET, []);
    ecrireJSON(sessionStorage, CLE_ENTENDUS, []);
    s.trace = []; ecrireJSON(sessionStorage, CLE_TRACE, []);
    rafraichir();
  }, [rafraichir]);

  const choisirMode = useCallback((mode) => { m.current.mode = mode; rafraichir(); }, [rafraichir]);

  const arreter = useCallback(() => {
    const s = m.current;
    if (s.gpsId != null) navigator.geolocation.clearWatch(s.gpsId);
    if (s.simTimer) clearInterval(s.simTimer);
    clearTimeout(s.relance);
    s.gpsId = null; s.simTimer = null; s.suivi = false; s.file = []; s.dernier = null; s.nbRecits = 0;
    s.statut = "GPS coupé";
    narrateur.current?.arreter();
    desactiverMainsLibres();
    rafraichir();
  }, [rafraichir]);

  const demarrer = useCallback(async () => {
    const s = m.current;
    deverrouillerVoix(); // doit être dans le geste de l'utilisateur
    choisirPointDeVue(m.current.reglages.pointDeVue); deverrouillerScene();
    s.suivi = true;
    s.nbRecits = 0; reinitialiserTransitions(); s.accueilAFaire = true; s.accueilJusqua = 0;
    s.precedente = null; s.capRoute = null; s.vitesse = null; s.derniereRecharge = null;
    await activerMainsLibres({ lecturePause, suivant: passer, precedent: reecouter, stop: arreter });
    afficherEnCours("Échappée", "En route", true);

    if (s.mode === "simulation") {
      s.statut = "Simulation";
      s.sim = { i: 0, t: 0 };
      const pas = () => {
        const a = TRAJET_SIMULATION[s.sim.i], b = TRAJET_SIMULATION[s.sim.i + 1];
        if (!b) { s.statut = "Arrivée !"; clearInterval(s.simTimer); s.simTimer = null; rafraichir(); return; }
        const seg = distM(a, b);
        s.sim.t += (SIM_VITESSE_KMH / 3.6) * SIM_ACCELERATION * 0.5;
        if (s.sim.t >= seg) { s.sim.i += 1; s.sim.t = 0; }
        const f = Math.min(s.sim.t / seg, 1);
        surPosition(a.lat + (b.lat - a.lat) * f, a.lng + (b.lng - a.lng) * f);
      };
      pas();
      s.simTimer = setInterval(pas, 500);
    } else {
      if (!("geolocation" in navigator)) { s.statut = "GPS absent"; s.suivi = false; rafraichir(); return; }
      s.statut = "Recherche GPS…";
      s.gpsId = navigator.geolocation.watchPosition(
        (pos) => { s.statut = "GPS actif"; if (s.erreur?.startsWith("Signal GPS")) s.erreur = null; surPosition(pos.coords.latitude, pos.coords.longitude); },
        (err) => {
          s.statut = err.code === 1 ? "GPS refusé" : "GPS perdu";
          if (err.code === 1) {
            // refus : le suivi ne reprendra pas tout seul, on revient au bouton Départ
            if (s.gpsId != null) navigator.geolocation.clearWatch(s.gpsId);
            s.gpsId = null; s.suivi = false;
            s.erreur = "Échappée a besoin de votre position pour raconter les lieux. Autorisez la localisation pour ce site dans les réglages du navigateur, puis appuyez de nouveau sur Départ.";
          } else s.erreur = "Signal GPS faible — on continue d'écouter.";
          rafraichir();
        },
        s.reglages.eco
          ? { enableHighAccuracy: false, maximumAge: 15000, timeout: 30000 }
          : { enableHighAccuracy: true, maximumAge: 3000, timeout: 20000 }
      );
    }
    rafraichir();
  }, [surPosition, lecturePause, passer, reecouter, arreter, rafraichir]);

  // l'écran se rallume : on reprend le verrou anti-veille
  useEffect(() => {
    const surVisibilite = () => { if (document.visibilityState === "visible" && m.current.suivi) garderEcranAllume(); };
    document.addEventListener("visibilitychange", surVisibilite);
    return () => document.removeEventListener("visibilitychange", surVisibilite);
  }, []);

  useEffect(() => () => arreter(), [arreter]);

  // ---------------------------------------------------------------- vues dérivées
  const s = m.current;
  const p = s.position;
  const lieux = [...s.lieux.values()]
    .map((l) => ({ ...l, d: p ? distM(p, l) : l.distance_m ?? null, c: p ? cote(s.capRoute, p, l) : null }))
    .sort((a, b) => (a.d ?? 1e12) - (b.d ?? 1e12));

  // carte et liste : les lieux proches (complets) plus les lointains (légers), sans doublon
  const lieuxCarte = [
    ...lieux,
    ...[...s.lieuxLoin.values()].filter((l) => !s.lieux.has(l.titre))
      .map((l) => ({ ...l, d: p ? distM(p, l) : l.distance_m ?? null, c: null })),
  ].sort((a, b) => (a.d ?? 1e12) - (b.d ?? 1e12));

  const aVenir = lieux.find(
    (l) => !s.entendus.has(l.titre) && s.enCours?.lieu.titre !== l.titre &&
      l.d > rayonDe(s, l) && l.c !== "derriere" && choisirTexte(l, s.reglages.niveau) && !(s.reglages.detailsMuets && estDetail(l))
  ) || null;

  const n = narrateur.current;
  return {
    reglages: s.reglages, mode: s.mode, simulationVisible: !!s.simulationVisible, suivi: s.suivi, statut: s.statut, erreur: s.erreur,
    position: p, capRoute: s.capRoute, vitesseKmh: s.vitesse != null ? s.vitesse * 3.6 : null,
    lieux, lieuxCarte, aVenir, file: s.file.map((t) => s.lieux.get(t)).filter(Boolean),
    enCours: s.enCours, progression: s.progression, suite: s.suite, trace: s.trace,
    lecture: !!n?.parle, enPause: !!n?.enPause,
    entendus: s.entendus, carnet: s.carnet, signales: s.signales,
    demarrer, arreter, choisirMode, reglerReglages, choisirDeplacement, pret: !!s.pret,
    lecturePause, passer, continuer, reecouter, ecouter, relireCarnet, signaler, viderCarnet,
  };
}
