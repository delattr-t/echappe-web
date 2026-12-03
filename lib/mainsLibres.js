// Commandes mains libres : écran verrouillé, casque, télécommande Bluetooth de guidon.
//
// Chrome n'attribue les boutons multimédia (lecture/pause, suivant, précédent) qu'à une
// page qui joue un vrai média. La voix de synthèse n'en est pas un : on joue donc en
// boucle un son silencieux généré à la volée, et on branche la Media Session dessus.

let audio = null;
let wakeLock = null;

function wavSilencieux(secondes = 2, frequence = 8000) {
  const n = secondes * frequence;
  const buf = new ArrayBuffer(44 + n);
  const v = new DataView(buf);
  const ecrire = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  ecrire(0, "RIFF"); v.setUint32(4, 36 + n, true); ecrire(8, "WAVE");
  ecrire(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, frequence, true); v.setUint32(28, frequence, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true);
  ecrire(36, "data"); v.setUint32(40, n, true);
  for (let i = 0; i < n; i++) v.setUint8(44 + i, 128); // 128 = silence en PCM 8 bits
  return URL.createObjectURL(new Blob([buf], { type: "audio/wav" }));
}

/**
 * Active les commandes. `actions` : { lecturePause, suivant, precedent, stop }.
 * À appeler dans un geste de l'utilisateur (clic sur « Départ »).
 */
export async function activerMainsLibres(actions) {
  try {
    if (!audio) {
      audio = new Audio(wavSilencieux());
      audio.loop = true;
      audio.volume = 0.01; // certains navigateurs ignorent un média totalement muet
    }
    // play() peut ne jamais répondre (pas de sortie audio, focus refusé) : on n'attend pas plus de 1,5 s
    await Promise.race([audio.play(), new Promise((r) => setTimeout(r, 1500))]);
  } catch (_) {
    /* pas grave : les boutons à l'écran restent disponibles */
  }
  if ("mediaSession" in navigator) {
    const ms = navigator.mediaSession;
    const brancher = (nom, fn) => { try { ms.setActionHandler(nom, fn); } catch (_) {} };
    brancher("play", actions.lecturePause);
    brancher("pause", actions.lecturePause);
    brancher("nexttrack", actions.suivant);
    brancher("previoustrack", actions.precedent);
    brancher("stop", actions.stop);
    ms.playbackState = "playing";
  }
  await Promise.race([garderEcranAllume(), new Promise((r) => setTimeout(r, 1500))]);
}

export function desactiverMainsLibres() {
  try { audio?.pause(); } catch (_) {}
  if ("mediaSession" in navigator) {
    for (const nom of ["play", "pause", "nexttrack", "previoustrack", "stop"]) {
      try { navigator.mediaSession.setActionHandler(nom, null); } catch (_) {}
    }
    navigator.mediaSession.playbackState = "none";
    navigator.mediaSession.metadata = null;
  }
  try { wakeLock?.release(); } catch (_) {}
  wakeLock = null;
}

/** Ce qui s'affiche sur l'écran verrouillé et dans la notification. */
export function afficherEnCours(titre, sousTitre, enLecture = true) {
  if (!("mediaSession" in navigator) || typeof MediaMetadata === "undefined") return;
  navigator.mediaSession.metadata = new MediaMetadata({
    title: titre,
    artist: sousTitre || "Échappée",
    album: "Échappée — le récit de la route",
    artwork: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  });
  navigator.mediaSession.playbackState = enLecture ? "playing" : "paused";
}

export async function garderEcranAllume() {
  try {
    if ("wakeLock" in navigator && (!wakeLock || wakeLock.released)) {
      wakeLock = await navigator.wakeLock.request("screen");
    }
  } catch (_) {}
}
