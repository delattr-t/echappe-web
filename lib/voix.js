// Narrateur : synthèse vocale du navigateur, phrase par phrase.
// Découper en phrases permet de mettre en pause et de reprendre de façon fiable
// (speechSynthesis.pause() ne marche pas sur Chrome Android) et évite que les longs
// textes soient coupés au bout de 15 secondes sur certains navigateurs.

function decouper(texte) {
  const phrases = texte.match(/[^.!?…]+[.!?…]+["»”)]*|[^.!?…]+$/g) || [texte];
  return phrases.map((p) => p.trim()).filter(Boolean);
}

function meilleureVoix() {
  const voix = (typeof window !== "undefined" && window.speechSynthesis?.getVoices()) || [];
  const fr = voix.filter((v) => v.lang?.toLowerCase().startsWith("fr"));
  // Les voix « en ligne » (Google, Natural, Neural) sont nettement plus naturelles.
  return (
    fr.find((v) => v.lang === "fr-FR" && /google|natural|neural|premium|enhanced/i.test(v.name)) ||
    fr.find((v) => v.lang === "fr-FR") ||
    fr[0] ||
    null
  );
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
