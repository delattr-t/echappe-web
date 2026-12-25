import { apresEchec } from "./briques";
import { creerAudio, brancher, parole, rejouerSansCors } from "./scene";
/** `error` et le rejet de play() arrivent souvent ensemble pour le même fichier : une seule reprise. */
const uneFois = (f) => { let fait = false; return () => { if (fait) return; fait = true; f(); }; };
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

/** Normalise ce que le narrateur reçoit : texte brut → phrases synthèse ; briques [{texte,url}] → telles quelles. */
function enItems(x) {
  if (!x) return [];
  if (typeof x === "string") return decouper(x).map((t) => ({ texte: t, url: null }));
  return x.flatMap((b) => (b.url ? [b] : decouper(b.texte).map((t) => ({ texte: t, url: null, cle: b.cle }))));
}

export function creerNarrateur({ surDebut, surFin, surPhrase, surFinSuite } = {}) {
  let phrases = []; // items { texte, url, cle }
  let brique = null; // élément <audio> de la brique en cours
  let prochaine = null; // brique suivante, préchargée pendant la lecture de l'actuelle
  let index = 0;
  let enCours = false;
  let enPause = false;
  let debit = 1;
  let jeton = 0; // invalide les callbacks d'une lecture interrompue
  let audio = null;      // élément <audio> du récit en MP3 (voix du conteur), sinon null
  let phaseAudio = false; // true quand l'intro TTS est finie et que le MP3 parle

  const synth = () => window.speechSynthesis;

  function lancerAudio(monJeton) {
    if (monJeton !== jeton || !audio) return;
    phaseAudio = true;
    audio.playbackRate = debit;
    brancher(audio); parole(true);
    audio.play().catch(() => {
      // lecture refusée (réseau, CORS, autoplay) : même chemin que l'événement error (relecture sans CORS, puis synthèse)
      if (monJeton !== jeton || !audio) return;
      if (audio.onerror) audio.onerror(); else { phaseAudio = false; audio = null; direPhrase(monJeton); }
    });
  }

  function direPhrase(monJeton) {
    if (monJeton !== jeton || enPause) return;
    if (index >= phrases.length) {
      if (audio && !phaseAudio) { lancerAudio(monJeton); return; } // intro finie : place au conteur
      enCours = false; parole(false);
      surFin?.({ terminee: true });
      return;
    }
    const item = phrases[index];
    const suivant = () => {
      if (monJeton !== jeton || enPause) return;
      index += 1;
      surPhrase?.(index, phrases.length);
      direPhrase(monJeton);
    };
    if (item.url) {
      // brique enregistrée avec la voix du conteur ; la suivante est déjà en train de charger
      const b = prochaine && prochaine.src === item.url ? prochaine : creerAudio(item.url);
      prochaine = null;
      const apres = phrases[index + 1];
      if (apres?.url) { prochaine = creerAudio(apres.url); prochaine.preload = "auto"; }
      b.playbackRate = debit;
      brique = b; brancher(b); parole(true);
      b.onended = () => { brique = null; setTimeout(suivant, 80); };
      let rate = false; // l'événement error ET le rejet de play() peuvent tous deux arriver : une seule reprise
      b.onerror = () => {
        if (rate) return; rate = true;
        brique = null;
        if (monJeton !== jeton) return;
        const r = rejouerSansCors(b); // CORS refusé sur le serveur audio : même MP3, sans traitement
        if (r) { brique = r; r.onended = b.onended; r.onerror = uneFois(() => { brique = null; if (monJeton !== jeton) return; phrases[index] = apresEchec(item); direPhrase(monJeton); }); parole(true); r.play().catch(() => r.onerror?.()); return; }
        phrases[index] = apresEchec(item); // on redit la même chose en synthèse
        direPhrase(monJeton);
      };
      b.play().catch(() => b.onerror?.());
      return;
    }
    if (!voixDisponible()) { suivant(); return; }
    const u = new SpeechSynthesisUtterance(item.texte);
    const v = meilleureVoix();
    if (v) u.voice = v;
    u.lang = "fr-FR";
    u.rate = debit;
    u.onend = suivant;
    u.onerror = (e) => {
      if (monJeton !== jeton) return;
      // « interrupted » / « canceled » : c'est nous qui avons coupé
      if (e.error === "interrupted" || e.error === "canceled") return;
      index += 1;
      direPhrase(monJeton);
    };
    synth().speak(u);
  }

  function couperBrique() { if (brique) { brique.onended = brique.onerror = null; brique.pause(); brique.src = ""; brique = null; } }

  return {
    /**
     * Lit un texte depuis le début. Avec `audioUrl`, `texte` est l'introduction (transition, côté,
     * nom du lieu) dite par la synthèse, puis le MP3 du conteur prend le relais.
     */
    lire(texte, { audioUrl = null } = {}) {
      if (!voixDisponible() && !audioUrl && !(Array.isArray(texte) && texte.some((b) => b.url))) return false;
      jeton += 1;
      const monJeton = jeton;
      if (voixDisponible()) synth().cancel();
      couperBrique();
      if (audio) { audio.pause(); audio.src = ""; audio = null; }
      phaseAudio = false;
      phrases = enItems(texte);
      index = 0;
      enCours = true;
      enPause = false;
      if (audioUrl) {
        audio = creerAudio(audioUrl);
        audio.preload = "auto";
        audio.onended = () => { if (monJeton !== jeton) return; enCours = false; phaseAudio = false; audio = null; parole(false); surFin?.({ terminee: true }); };
        audio.ontimeupdate = () => { if (monJeton === jeton && audio?.duration) surPhrase?.(audio.currentTime, audio.duration); };
        let rateAudio = false;
        audio.onerror = () => {
          if (rateAudio || monJeton !== jeton) return; rateAudio = true;
          const r = rejouerSansCors(audio);
          if (r) { // CORS refusé : on relit le même MP3 sans traitement avant de penser à la synthèse
            r.dataset.texte = audio.dataset.texte || ""; r.preload = "auto";
            r.onended = audio.onended; r.ontimeupdate = audio.ontimeupdate;
            r.onerror = uneFois(() => { if (monJeton !== jeton) return; const t = r.dataset.texte || ""; audio = null; phaseAudio = false; if (t) phrases = phrases.concat(enItems(t)); direPhrase(monJeton); });
            audio = r; if (phaseAudio) { parole(true); r.play().catch(() => r.onerror?.()); }
            return;
          }
          // fichier injoignable : la synthèse lit le récit à la place
          const texteRecit = audio?.dataset?.texte || "";
          audio = null; phaseAudio = false;
          if (texteRecit) { phrases = phrases.concat(enItems(texteRecit)); }
          direPhrase(monJeton);
        };
      }
      surDebut?.();
      if (!phrases.length && audio) lancerAudio(monJeton); else direPhrase(monJeton);
      return true;
    },
    /** Texte du récit à lire en secours si le MP3 ne charge pas. */
    secoursAudio(texteRecit) { if (audio) audio.dataset.texte = texteRecit; },
    pause() {
      if (!enCours || enPause) return;
      enPause = true;
      parole(false);
      if (phaseAudio && audio) { audio.pause(); return; }
      if (brique) { brique.pause(); return; }
      jeton += 1;
      if (voixDisponible()) synth().cancel();
    },
    reprendre() {
      if (!enCours || !enPause) return;
      enPause = false; parole(true);
      if (phaseAudio && audio) { audio.play().catch(() => {}); return; }
      if (brique) { brique.play().catch(() => {}); return; }
      direPhrase(jeton);
    },
    /** Arrête net ; surFin est appelé avec terminee=false. */
    arreter() {
      const etait = enCours;
      jeton += 1;
      enCours = false;
      enPause = false;
      phaseAudio = false;
      couperBrique();
      if (audio) { audio.pause(); audio.src = ""; audio = null; }
      if (voixDisponible()) synth().cancel();
      parole(false);
      if (etait) surFin?.({ terminee: false });
    },
    /** Phrase de transition lue après un récit terminé, sans déclencher surFin à nouveau. */
    lireSuite(texte) {
      jeton += 1;
      const monJeton = jeton;
      couperBrique();
      const items = enItems(texte);
      let k = 0;
      const fin = () => { parole(false); if (monJeton === jeton) surFinSuite?.(); };
      const un = () => {
        if (monJeton !== jeton) return;
        if (k >= items.length) { fin(); return; }
        const it = items[k++];
        if (it.url) {
          const b = creerAudio(it.url); b.playbackRate = debit; brique = b; brancher(b);
          b.onended = () => { brique = null; un(); };
          let rate2 = false;
          const secours = uneFois(() => { brique = null; k -= 1; items[k] = apresEchec(it); un(); });
          b.onerror = () => { if (rate2) return; rate2 = true; const r = rejouerSansCors(b); if (r) { brique = r; r.onended = b.onended; r.onerror = secours; r.play().catch(() => r.onerror?.()); return; } secours(); };
          b.play().catch(() => b.onerror?.());
          return;
        }
        if (!voixDisponible()) { un(); return; }
        const u = new SpeechSynthesisUtterance(it.texte);
        const v = meilleureVoix(); if (v) u.voice = v;
        u.lang = "fr-FR"; u.rate = debit;
        u.onend = u.onerror = () => { if (monJeton === jeton) un(); };
        synth().speak(u);
      };
      un();
    },
    reglerDebit(d) { debit = d; if (audio) audio.playbackRate = d; if (brique) brique.playbackRate = d; },
    get parle() { return enCours && !enPause; },
    get enPause() { return enPause; },
    get occupe() { return enCours; },
    get progression() {
      if (audio && phaseAudio) return audio.duration ? audio.currentTime / audio.duration : 0;
      return phrases.length ? index / phrases.length : 0;
    },
  };
}

/** Pré-télécharge un MP3 (cache navigateur) pour qu'il parte sans délai à l'approche du lieu. */
const prechargees = new Set();
export function prechargerAudio(url) {
  if (!url || prechargees.has(url) || typeof window === "undefined") return;
  prechargees.add(url);
  try { fetch(url, { mode: "cors", cache: "force-cache" }).catch(() => {}); } catch (_) {}
}

/** À appeler dans un geste de l'utilisateur : débloque l'audio sur mobile. */
export function deverrouillerVoix() {
  if (!voixDisponible()) return;
  window.speechSynthesis.getVoices();
  const u = new SpeechSynthesisUtterance(" ");
  u.volume = 0;
  window.speechSynthesis.speak(u);
}
