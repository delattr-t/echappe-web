// Narrateur : synthèse vocale du navigateur, phrase par phrase.
// Découper en phrases permet de mettre en pause et de reprendre de façon fiable
// (speechSynthesis.pause() ne marche pas sur Chrome Android) et évite que les longs
// textes soient coupés au bout de 15 secondes sur certains navigateurs.

function decouper(texte) {
  const phrases = texte.match(/[^.!?…]+[.!?…]+["»”)]*|[^.!?…]+$/g) || [texte];
  return phrases.map((p) => p.trim()).filter(Boolean);
}

let voixChoisie = null; // voiceURI choisi dans Réglages (null = automatique)

/** Voix françaises disponibles, les meilleures d'abord (en ligne / neurales, puis fr-FR, puis le reste). */
export function voixFrancaises() {
  const voix = (typeof window !== "undefined" && window.speechSynthesis?.getVoices()) || [];
  const score = (v) => (/google|natural|neural|premium|enhanced|wavenet|online|réseau|network/i.test(v.name) ? 0 : 1) + (v.lang === "fr-FR" ? 0 : 2) + (v.localService ? 0.5 : 0);
  return voix.filter((v) => v.lang?.toLowerCase().startsWith("fr")).sort((a, b) => score(a) - score(b));
}

/** Nom lisible d'une voix (« Google français », « Amélie (Samsung) »). */
export function nomVoix(v) {
  if (!v) return "Automatique";
  let n = v.name.replace(/\b(fr[-_]?fr|french|français|france)\b/gi, "").replace(/[-_]+/g, " ").replace(/\s{2,}/g, " ").trim();
  if (/google/i.test(v.name)) n = "Google français";
  if (/^x\s*\w+(\s+(local|network))?$/i.test(n) || !n) n = `Voix ${(n.match(/x\s*(\w+)/i) || [,"système"])[1]}`;
  return `${n}${v.localService ? "" : " · en ligne"}`;
}

export function choisirVoix(uri) { voixChoisie = uri || null; }

function meilleureVoix() {
  const fr = voixFrancaises();
  if (voixChoisie) {
    const v = fr.find((x) => x.voiceURI === voixChoisie);
    if (v) return v;
  }
  return fr[0] || null;
}

/** Lit une courte phrase d'essai avec une voix donnée (bouton « Essayer » des réglages). */
export function essayerVoix(uri, texte = "Bienvenue sur Échappée. À votre droite, le château de Rambouillet, résidence des rois et des présidents.") {
  if (!voixDisponible()) return;
  const synth = window.speechSynthesis;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(texte);
  const v = voixFrancaises().find((x) => x.voiceURI === uri) || meilleureVoix();
  if (v) u.voice = v;
  u.lang = "fr-FR";
  synth.speak(u);
}

export function voixDisponible() {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

export function creerNarrateur({ surDebut, surFin, surPhrase, surFinSuite } = {}) {
  let phrases = [];
  let index = 0;
  let enCours = false;
  let enPause = false;
  let debit = 1;
  let jeton = 0; // invalide les callbacks d'une lecture interrompue

  const synth = () => window.speechSynthesis;

  function direPhrase(monJeton) {
    if (monJeton !== jeton || enPause) return;
    if (index >= phrases.length) {
      enCours = false;
      surFin?.({ terminee: true });
      return;
    }
    const u = new SpeechSynthesisUtterance(phrases[index]);
    const v = meilleureVoix();
    if (v) u.voice = v;
    u.lang = "fr-FR";
    u.rate = debit;
    u.onend = () => {
      if (monJeton !== jeton || enPause) return;
      index += 1;
      surPhrase?.(index, phrases.length);
      direPhrase(monJeton);
    };
    u.onerror = (e) => {
      if (monJeton !== jeton) return;
      // « interrupted » / « canceled » : c'est nous qui avons coupé
      if (e.error === "interrupted" || e.error === "canceled") return;
      index += 1;
      direPhrase(monJeton);
    };
    synth().speak(u);
  }

  return {
    /** Lit un texte depuis le début. */
    lire(texte) {
      if (!voixDisponible()) return false;
      jeton += 1;
      synth().cancel();
      phrases = decouper(texte);
      index = 0;
      enCours = true;
      enPause = false;
      surDebut?.();
      direPhrase(jeton);
      return true;
    },
    pause() {
      if (!enCours || enPause) return;
      enPause = true;
      jeton += 1;
      synth().cancel();
    },
    reprendre() {
      if (!enCours || !enPause) return;
      enPause = false;
      direPhrase(jeton);
    },
    /** Arrête net ; surFin est appelé avec terminee=false. */
    arreter() {
      const etait = enCours;
      jeton += 1;
      enCours = false;
      enPause = false;
      if (voixDisponible()) synth().cancel();
      if (etait) surFin?.({ terminee: false });
    },
    /** Phrase de transition lue après un récit terminé, sans déclencher surFin à nouveau. */
    lireSuite(texte) {
      if (!voixDisponible()) return;
      jeton += 1;
      const u = new SpeechSynthesisUtterance(texte);
      const v = meilleureVoix();
      if (v) u.voice = v;
      u.lang = "fr-FR"; u.rate = debit;
      const monJeton = jeton;
      u.onend = u.onerror = () => { if (monJeton === jeton) surFinSuite?.(); };
      synth().speak(u);
    },
    reglerDebit(d) { debit = d; },
    get parle() { return enCours && !enPause; },
    get enPause() { return enPause; },
    get occupe() { return enCours; },
    get progression() { return phrases.length ? index / phrases.length : 0; },
  };
}

/** À appeler dans un geste de l'utilisateur : débloque l'audio sur mobile. */
export function deverrouillerVoix() {
  if (!voixDisponible()) return;
  window.speechSynthesis.getVoices();
  const u = new SpeechSynthesisUtterance(" ");
  u.volume = 0;
  window.speechSynthesis.speak(u);
}
