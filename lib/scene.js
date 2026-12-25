// Scène sonore : d'où parle le conteur. Un traitement appliqué à la lecture des MP3 (voix de Julien)
// — rien n'est regénéré. Trois points de vue : hélico (casque radio, pales, survol), moto (moteur,
// voix criée, derrière à gauche), vélo (roue libre, souffle, voix proche derrière). « aucun » = voix brute.
//
// Tout passe par un seul AudioContext : chaque <audio> du narrateur est branché dessus avec
// createMediaElementSource. Ça exige que R2 renvoie les en-têtes CORS (crossOrigin = "anonymous") ;
// si le branchement échoue, l'élément joue tel quel, comme avant.

export const POINTS_DE_VUE = [
  { id: "aucun", nom: "Voix seule", desc: "La voix de Julien, sans effet." },
  { id: "helico", nom: "Hélico", desc: "Casque radio, pales au loin, survol lent au-dessus de vous." },
  { id: "moto", nom: "Moto", desc: "La moto suiveuse, derrière à gauche ; le conteur crie par-dessus le moteur." },
  { id: "velo", nom: "Dans la roue", desc: "Un coéquipier juste derrière vous, qui raconte en pédalant." },
];

// réglages fixes par point de vue (0..1) : fond, traitement de la voix, souffle, distance
const PV = {
  helico: { fond: 0.06, voix: 0.6, souffle: 0.2, dist: 0.4 }, // pales à 6 %
  moto: { fond: 0.4, voix: 0.5, souffle: 0.3, dist: 0.5 },
  velo: { fond: 0.4, voix: 0.3, souffle: 0.3, dist: 0.3 },
};

let ctx = null, N = null, pv = "aucun", branches = new WeakMap(), parle = false, anim = 0;
// CORS sur R2 : vérifié une fois ; tant que ce n'est pas confirmé, les <audio> restent ordinaires
// (un crossOrigin sans CORS ferait échouer TOUTE la lecture, pas seulement le traitement)
let cors = null, corsEnCours = null;

export async function verifierCors(url) {
  if (cors !== null || !url) return cors;
  if (corsEnCours) return corsEnCours;
  // même requête qu'un <audio crossOrigin> : GET avec Range (en-tête non sûr → la règle CORS doit l'autoriser)
  corsEnCours = fetch(url, { method: "GET", headers: { Range: "bytes=0-1" }, mode: "cors", credentials: "omit", cache: "no-store" })
    .then((r) => { cors = r.ok || r.type === "cors"; return cors; })
    .catch(() => { cors = false; return false; });
  return corsEnCours;
}
export function corsDisponible() { return cors === true; }
/** Un <audio crossOrigin> a échoué : on renonce au CORS pour la session et on rend le même son en lecture ordinaire (null s'il n'y avait pas de crossOrigin). */
export function rejouerSansCors(el) {
  if (!el || !el.crossOrigin) return null;
  const a = new Audio(); a.src = el.src; a.playbackRate = el.playbackRate;
  // le CORS n'est en cause que si la copie ordinaire, elle, se lit (sinon : fichier absent, l'effet reste actif)
  a.addEventListener("playing", () => { cors = false; }, { once: true });
  return a;
}
// survol hélico : un tour au plus par récit, très lent, départ aléatoire ; recalé à chaque récit
let orbite = { depart: 0, sens: 1, vitesse: 0, t0: 0 };

function bruit(sec, brun) {
  const b = ctx.createBuffer(1, Math.floor(ctx.sampleRate * sec), ctx.sampleRate), d = b.getChannelData(0);
  let last = 0;
  for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; if (brun) { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w; }
  return b;
}
function forme(f) { const c = new Float32Array(256); for (let i = 0; i < 256; i++) c[i] = f(i / 128 - 1); const w = ctx.createWaveShaper(); w.curve = c; return w; }
function panneur(ref, roll) { const p = ctx.createPanner(); p.panningModel = "HRTF"; p.distanceModel = "inverse"; p.refDistance = ref; p.rolloffFactor = roll; return p; }

function construire() {
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  const n = {};
  n.sortie = ctx.createDynamicsCompressor(); n.sortie.threshold.value = -10; n.sortie.ratio.value = 3; n.sortie.connect(ctx.destination);
  // voix : sec + traité (passe-haut, passe-bas, présence, saturation douce), puis spatialisé
  n.entree = ctx.createGain(); n.sec = ctx.createGain(); n.mouille = ctx.createGain();
  n.hp = ctx.createBiquadFilter(); n.hp.type = "highpass"; n.hp.frequency.value = 90;
  n.lp = ctx.createBiquadFilter(); n.lp.type = "lowpass"; n.lp.frequency.value = 9000;
  n.pres = ctx.createBiquadFilter(); n.pres.type = "peaking"; n.pres.frequency.value = 1900; n.pres.Q.value = 1.1; n.pres.gain.value = 0;
  n.sat = forme((x) => Math.tanh(2.2 * x) / Math.tanh(2.2));
  n.entree.connect(n.sec); n.entree.connect(n.hp); n.hp.connect(n.lp); n.lp.connect(n.pres); n.pres.connect(n.sat); n.sat.connect(n.mouille);
  n.voix = ctx.createGain(); n.sec.connect(n.voix); n.mouille.connect(n.voix);
  n.pan = panneur(2, 0.3); n.voix.connect(n.pan); n.pan.connect(n.sortie);
  // souffle micro (pendant la parole)
  const sb = ctx.createBufferSource(); sb.buffer = bruit(2, false); sb.loop = true;
  const sf = ctx.createBiquadFilter(); sf.type = "bandpass"; sf.frequency.value = 2400; sf.Q.value = 0.6;
  n.souffle = ctx.createGain(); n.souffle.gain.value = 0; sb.connect(sf); sf.connect(n.souffle); n.souffle.connect(n.pan); sb.start();
  // hélico : bruit brun grave battu à 5,4 Hz + turbine
  n.rotor = ctx.createGain(); n.rotor.gain.value = 0;
  const rb = ctx.createBufferSource(); rb.buffer = bruit(4, true); rb.loop = true;
  const rf = ctx.createBiquadFilter(); rf.type = "lowpass"; rf.frequency.value = 260;
  const env = ctx.createGain(); env.gain.value = 0.25;
  const lfo = ctx.createOscillator(); lfo.frequency.value = 5.4; const fo = forme((x) => Math.pow(Math.max(0, x), 3) * 1.2);
  lfo.connect(fo); fo.connect(env.gain); rb.connect(rf); rf.connect(env); env.connect(n.rotor);
  const tu = ctx.createOscillator(); tu.type = "sawtooth"; tu.frequency.value = 2350;
  const tf = ctx.createBiquadFilter(); tf.type = "bandpass"; tf.frequency.value = 2350; tf.Q.value = 30;
  const tg = ctx.createGain(); tg.gain.value = 0.012; tu.connect(tf); tf.connect(tg); tg.connect(n.rotor);
  n.panR = panneur(3, 0.5); n.rotor.connect(n.panR); n.panR.connect(n.sortie);
  rb.start(); lfo.start(); tu.start();
  // moto : bicylindre + échappement
  n.moto = ctx.createGain(); n.moto.gain.value = 0;
  const mo = ctx.createOscillator(); mo.type = "sawtooth"; mo.frequency.value = 44;
  const mo2 = ctx.createOscillator(); mo2.type = "square"; mo2.frequency.value = 22;
  const mf = ctx.createBiquadFilter(); mf.type = "lowpass"; mf.frequency.value = 900; mf.Q.value = 1.2;
  const mg = ctx.createGain(); mg.gain.value = 0.5; const mg2 = ctx.createGain(); mg2.gain.value = 0.25;
  mo.connect(mg); mo2.connect(mg2); mg.connect(mf); mg2.connect(mf);
  const ms = forme((x) => Math.tanh(3 * x)); mf.connect(ms); ms.connect(n.moto);
  const mb = ctx.createBufferSource(); mb.buffer = bruit(3, true); mb.loop = true;
  const mbf = ctx.createBiquadFilter(); mbf.type = "bandpass"; mbf.frequency.value = 420; mbf.Q.value = 0.8;
  const mbg = ctx.createGain(); mbg.gain.value = 0.35; mb.connect(mbf); mbf.connect(mbg); mbg.connect(n.moto);
  const mw = ctx.createOscillator(); mw.frequency.value = 0.17; const mwg = ctx.createGain(); mwg.gain.value = 4; mw.connect(mwg); mwg.connect(mo.frequency);
  mb.start(); mw.start(); mo.start(); mo2.start();
  // vélo : pneus, roue libre par rafales, respiration pendant la parole
  n.velo = ctx.createGain(); n.velo.gain.value = 0;
  const pn = ctx.createBufferSource(); pn.buffer = bruit(3, false); pn.loop = true;
  const pf = ctx.createBiquadFilter(); pf.type = "bandpass"; pf.frequency.value = 1800; pf.Q.value = 0.5;
  const pg = ctx.createGain(); pg.gain.value = 0.05; pn.connect(pf); pf.connect(pg); pg.connect(n.velo); pn.start();
  const cb = ctx.createBufferSource(); cb.buffer = bruit(2, false); cb.loop = true;
  const cf = ctx.createBiquadFilter(); cf.type = "bandpass"; cf.frequency.value = 5200; cf.Q.value = 6;
  const cl = ctx.createOscillator(); cl.frequency.value = 28; const cs = forme((x) => (x > 0.82 ? 1 : 0));
  const clg = ctx.createGain(); clg.gain.value = 0; cl.connect(cs); cs.connect(clg.gain);
  const clic = ctx.createGain(); clic.gain.value = 0; cb.connect(cf); cf.connect(clg); clg.connect(clic); clic.connect(n.velo);
  const raf = ctx.createOscillator(); raf.frequency.value = 0.11; const rs = forme((x) => (x > 0.1 ? 1 : 0));
  const rg = ctx.createGain(); rg.gain.value = 0.09; raf.connect(rs); rs.connect(rg); rg.connect(clic.gain);
  cb.start(); cl.start(); raf.start();
  n.resp = ctx.createGain(); n.resp.gain.value = 0;
  const rb2 = ctx.createBufferSource(); rb2.buffer = bruit(3, false); rb2.loop = true;
  const rf2 = ctx.createBiquadFilter(); rf2.type = "bandpass"; rf2.frequency.value = 700; rf2.Q.value = 0.7;
  const ro = ctx.createOscillator(); ro.frequency.value = 0.6; const rsh = forme((x) => Math.pow(Math.abs(x), 1.5));
  const rog = ctx.createGain(); rog.gain.value = 0.03; const rmix = ctx.createGain(); rmix.gain.value = 0;
  ro.connect(rsh); rsh.connect(rog); rog.connect(rmix.gain); rb2.connect(rf2); rf2.connect(rmix); rmix.connect(n.resp); n.resp.connect(n.velo);
  rb2.start(); ro.start();
  n.panM = panneur(1.5, 0.6); n.moto.connect(n.panM); n.velo.connect(n.panM); n.panM.connect(n.sortie);
  N = n;
}

/** Niveaux des fonds sonores (0..1) : le transport ne s'entend que pendant qu'un audio du conteur joue. Pur, testé. */
export function niveauxFond(pv, parle) {
  const c = PV[pv];
  if (!c || !parle) return { rotor: 0, moto: 0, velo: 0 };
  return { rotor: pv === "helico" ? c.fond : 0, moto: pv === "moto" ? c.fond * 0.35 : 0, velo: pv === "velo" ? c.fond * 1.4 : 0 };
}

function appliquer() {
  if (!N) return;
  const t = ctx.currentTime, c = PV[pv], on = !!c;
  const f = niveauxFond(pv, parle), tc = parle ? 0.3 : 0.9; // monte vite, s'éteint doucement (les courts silences entre briques ne pompent pas)
  const w = !on ? 0 : pv === "helico" ? c.voix : pv === "moto" ? c.voix * 0.8 : c.voix * 0.15;
  N.mouille.gain.setTargetAtTime(w * 1.15, t, 0.05); N.sec.gain.setTargetAtTime(1 - w * 0.85, t, 0.05);
  N.lp.frequency.setTargetAtTime(pv === "helico" ? 6500 - w * 3200 : 9000, t, 0.05);
  N.hp.frequency.setTargetAtTime(pv === "moto" ? 90 + w * 400 : 90 + w * 260, t, 0.05);
  N.pres.gain.setTargetAtTime(!on ? 0 : pv === "moto" ? 8 : pv === "velo" ? 2 : 5, t, 0.05);
  N.rotor.gain.setTargetAtTime(f.rotor, t, tc);
  N.moto.gain.setTargetAtTime(f.moto, t, tc);
  N.velo.gain.setTargetAtTime(f.velo, t, tc);
  N.resp.gain.setTargetAtTime(pv === "velo" && parle ? 1 : 0, t, 0.2);
  N.souffle.gain.setTargetAtTime(on && parle ? c.souffle * (pv === "moto" ? 0.05 : 0.025) : 0, t, 0.08);
}

function placer() {
  if (!N) return;
  const c = PV[pv], v = c ? c.dist : 0, sec = (performance.now() - orbite.t0) / 1000;
  let x = 1, z = 0, y = 0;
  if (pv === "helico") {
    // très lent : un tour complet prend ~4 min, donc un récit en fait une fraction, jamais plus d'un
    const tours = Math.min(1, sec / 240) * orbite.sens, ang = orbite.depart + tours * Math.PI * 2;
    const d = 0.8 + 2.4 * v + 0.15 * Math.sin(sec * 0.07);
    x = Math.cos(ang) * d; z = Math.sin(ang) * d; y = 1.2;
  } else if (pv === "moto") { x = -0.6 - 0.3 * v; z = 1.2 + 2.5 * v + Math.sin(sec * 0.4) * 0.4 * v; y = 0.2; }
  else if (pv === "velo") { x = 0.15 * Math.sin(sec * 0.5); z = 0.6 + 1.2 * v + Math.sin(sec * 0.9) * 0.15; y = -0.1; }
  const t = ctx.currentTime;
  for (const [p, k] of [[N.pan, 1], [N.panR, 1.6], [N.panM, 1]]) {
    p.positionX.setTargetAtTime(x * k, t, 0.1); p.positionZ.setTargetAtTime(z * k, t, 0.1); p.positionY.setTargetAtTime(y * k, t, 0.1);
  }
}

function boucle() { placer(); anim = pv === "aucun" ? 0 : setTimeout(boucle, 250); }

/** Choisit le point de vue (depuis Réglages). Sans contexte audio encore créé, ne fait que mémoriser. */
export function choisirPointDeVue(id) {
  pv = POINTS_DE_VUE.some((p) => p.id === id) ? id : "aucun";
  if (!ctx) return;
  clearTimeout(anim); appliquer(); if (pv !== "aucun") boucle();
}

/** À appeler dans un geste de l'utilisateur (Départ) : crée et débloque le contexte. */
export function deverrouillerScene() {
  if (typeof window === "undefined" || pv === "aucun") return;
  try {
    if (!ctx) { construire(); appliquer(); boucle(); }
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
  } catch (_) { ctx = null; N = null; }
}

/** Nouveau récit : l'hélico repart d'un autre point du cercle, dans un sens ou l'autre. */
export function nouveauRecit() {
  orbite = { depart: Math.random() * Math.PI * 2, sens: Math.random() < 0.5 ? -1 : 1, t0: performance.now() };
  if (ctx?.state === "suspended") ctx.resume().catch(() => {});
}

/** Le conteur parle (souffle, respiration ouverts) ou se tait. */
export function parole(oui) { parle = !!oui; appliquer(); }

/**
 * Branche un <audio> sur la scène. À appeler avant play(). Idempotent. Si le navigateur refuse
 * (CORS absent, contexte indisponible), l'élément reste branché sur la sortie normale.
 */
export function brancher(el) {
  if (!el || pv === "aucun" || !ctx || !N || cors !== true) return;
  if (branches.has(el)) return;
  try {
    const src = ctx.createMediaElementSource(el);
    src.connect(N.entree);
    branches.set(el, src);
  } catch (_) { branches.set(el, null); }
}

/** Les <audio> doivent être créés avec crossOrigin avant leur src : le narrateur passe par ici. */
export function creerAudio(url) {
  const a = new Audio();
  if (pv !== "aucun" && cors === true) a.crossOrigin = "anonymous";
  a.src = url;
  return a;
}

export function pointDeVue() { return pv; }
