"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { POIS } from "../lib/pois";

const COOLDOWN_MS = 30 * 60 * 1000;
const SIM_SPEED_KMH = 20;
const SIM_FACTOR = 30;
const R = 6371000;
const LIVE_TRIGGER_M = 450;   // rayon de déclenchement pour un lieu découvert en direct
const LIVE_POLL_M = 250;      // on ré-interroge le serveur après ce déplacement

const toRad = (d) => (d * Math.PI) / 180;
function distM(a, b) {
  const dLat = toRad(b.lat - a.lat), dLng = toRad(b.lng - a.lng);
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}
function bearing(a, b) {
  const y = Math.sin(toRad(b.lng - a.lng)) * Math.cos(toRad(b.lat));
  const x =
    Math.cos(toRad(a.lat)) * Math.sin(toRad(b.lat)) -
    Math.sin(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.cos(toRad(b.lng - a.lng));
  return (Math.atan2(y, x) * 180) / Math.PI;
}
function fmt(m) {
  return m < 950
    ? Math.round(m / 10) * 10 + " m"
    : (m / 1000).toFixed(1).replace(".", ",") + " km";
}
function scaleR(d) {
  const km = Math.max(d / 1000, 0.02);
  return Math.min(150, 47.5 * Math.sqrt(km) + 7);
}

export default function Home() {
  const [mode, setMode] = useState("gps");
  const [level, setLevel] = useState("recit");
  const [auto, setAuto] = useState(true);
  const [live, setLive] = useState(true);
  const [rate, setRate] = useState(1);
  const [tracking, setTracking] = useState(false);
  const [pos, setPos] = useState(null);
  const [status, setStatus] = useState("GPS coupé");
  const [statusKind, setStatusKind] = useState("off");
  const [ant, setAnt] = useState({
    title: "Silence radio",
    text: "Le commentateur attend le premier village… Activez le suivi, ou lancez la simulation pour entendre la voix.",
    idle: true,
  });
  const [speaking, setSpeaking] = useState(false);

  const cooldown = useRef({});
  const speakingPoi = useRef(null);
  const watchId = useRef(null);
  const simTimer = useRef(null);
  const sim = useRef({ idx: 0, t: 0 });
  const wakeLock = useRef(null);
  const rateRef = useRef(rate);
  const levelRef = useRef(level);
  const autoRef = useRef(auto);
  const liveRef = useRef(live);
  const lastPollPos = useRef(null);   // dernier point où on a interrogé le serveur
  const liveKnown = useRef([]);       // lieux découverts en direct [{titre,lat,lng}]
  const fetching = useRef(false);
  useEffect(() => { rateRef.current = rate; }, [rate]);
  useEffect(() => { levelRef.current = level; }, [level]);
  useEffect(() => { autoRef.current = auto; }, [auto]);
  useEffect(() => { liveRef.current = live; }, [live]);

  const pickVoice = () => {
    const vs = window.speechSynthesis?.getVoices() || [];
    return vs.find((v) => v.lang === "fr-FR") || vs.find((v) => v.lang?.startsWith("fr")) || null;
  };

  const speakText = useCallback((title, text, id) => {
    if (!("speechSynthesis" in window)) {
      alert("Synthèse vocale non disponible sur ce navigateur.");
      return;
    }
    window.speechSynthesis.cancel();
    speakingPoi.current = id;
    setSpeaking(true);
    setAnt({ title, text, idle: false });
    const voice = pickVoice();
    const parts = text.match(/[^.!?…]+[.!?…]+/g) || [text];
    parts.forEach((p, i) => {
      const u = new SpeechSynthesisUtterance(p.trim());
      if (voice) u.voice = voice;
      u.lang = "fr-FR";
      u.rate = rateRef.current;
      if (i === parts.length - 1)
        u.onend = () => { speakingPoi.current = null; setSpeaking(false); };
      window.speechSynthesis.speak(u);
    });
  }, []);

  const speakPoi = useCallback((poi) => {
    speakText(`${poi.name} — ${poi.commune}`, poi.texts[levelRef.current], poi.id);
  }, [speakText]);

  // Récupère le récit d'un lieu découvert en direct, puis le lit.
  const raconterLive = useCallback(async (lieu) => {
    const id = "live:" + lieu.titre;
    const niveau = levelRef.current;

    // 1) Le catalogue a peut-être déjà le texte (instantané, hors-ligne possible).
    if (lieu.recits && lieu.recits[niveau] && lieu.recits[niveau].texte) {
      speakText(lieu.nom || lieu.titre, lieu.recits[niveau].texte, id);
      return;
    }
    // 2) Sinon, génération à la demande via /api/story (filet).
    setAnt({ title: lieu.nom || lieu.titre, text: "Le commentateur consulte ses fiches…", idle: true });
    try {
      const r = await fetch(`/api/story?titre=${encodeURIComponent(lieu.titre)}&niveau=${niveau}`);
      const data = await r.json();
      if (data.vide || data.error || !data.texte) {
        setAnt({
          title: lieu.nom || lieu.titre,
          text: data.error ? "Le commentateur est resté muet : " + data.error : "Pas assez de matière pour raconter ce lieu.",
          idle: true,
        });
        speakingPoi.current = null;
        return;
      }
      speakText(data.name || lieu.titre, data.texte, id);
    } catch (_) {
      setAnt({ title: lieu.nom || lieu.titre, text: "Connexion au serveur impossible.", idle: true });
      speakingPoi.current = null;
    }
  }, [speakText]);

  const stopSpeaking = () => {
    window.speechSynthesis?.cancel();
    speakingPoi.current = null;
    setSpeaking(false);
  };

  // Interroge le CATALOGUE (Supabase) pour les lieux proches, récits inclus.
  const decouvrirLive = useCallback(async (p) => {
    if (fetching.current) return;
    fetching.current = true;
    try {
      const r = await fetch(`/api/places?lat=${p.lat}&lng=${p.lng}&rayon=5000&limite=15`);
      const data = await r.json();
      for (const l of data?.lieux || []) {
        if (!liveKnown.current.some((k) => k.titre === l.titre)) {
          liveKnown.current = [
            ...liveKnown.current,
            { titre: l.titre, nom: l.nom, lat: l.lat, lng: l.lng, rayon_m: l.rayon_m, recits: l.recits },
          ].slice(-60);
        }
      }
    } catch (_) {} finally {
      fetching.current = false;
    }
  }, []);

  const onPosition = useCallback((lat, lng) => {
    const p = { lat, lng };
    setPos(p);
    if (!autoRef.current) return;
    const now = Date.now();

    // 1) Lieux "en dur" (vos six d'Essonne), prioritaires et déclenchement précis.
    for (const poi of POIS) {
      const d = distM(p, poi);
      if (
        d < poi.radius &&
        (!cooldown.current[poi.id] || now - cooldown.current[poi.id] > COOLDOWN_MS) &&
        !speakingPoi.current
      ) {
        cooldown.current[poi.id] = now;
        speakPoi(poi);
        return;
      }
    }

    // 2) Mode direct : découverte + déclenchement des lieux trouvés via le serveur.
    if (liveRef.current) {
      // ré-interroge le serveur si on a assez bougé
      if (!lastPollPos.current || distM(p, lastPollPos.current) > LIVE_POLL_M) {
        lastPollPos.current = p;
        decouvrirLive(p);
      }
      // déclenche le plus proche lieu découvert si on entre dans son rayon
      for (const l of liveKnown.current) {
        const id = "live:" + l.titre;
        const d = distM(p, l);
        const rayon = l.rayon_m || LIVE_TRIGGER_M;
        if (
          d < rayon &&
          (!cooldown.current[id] || now - cooldown.current[id] > COOLDOWN_MS) &&
          !speakingPoi.current
        ) {
          cooldown.current[id] = now;
          speakingPoi.current = id; // verrou immédiat pendant le fetch du récit
          raconterLive(l);
          return;
        }
      }
    }
  }, [speakPoi, decouvrirLive, raconterLive]);

  const requestWakeLock = useCallback(async () => {
    try {
      if ("wakeLock" in navigator) wakeLock.current = await navigator.wakeLock.request("screen");
    } catch (_) {}
  }, []);

  const startGps = useCallback(async () => {
    if (!("geolocation" in navigator)) { alert("Géolocalisation non disponible."); return; }
    watchId.current = navigator.geolocation.watchPosition(
      (p) => { onPosition(p.coords.latitude, p.coords.longitude); setStatus("GPS actif"); setStatusKind("on"); },
      () => {
        setStatus("GPS refusé"); setStatusKind("off");
        setAnt({ title: "GPS indisponible", text: "Autorisez la localisation, ou passez en mode Simulation pour tester la voix.", idle: false });
      },
      { enableHighAccuracy: true, maximumAge: 3000, timeout: 15000 }
    );
    requestWakeLock();
  }, [onPosition, requestWakeLock]);

  const startSimu = useCallback(() => {
    setStatus("Simulation"); setStatusKind("simu");
    const route = [{ lat: 48.648, lng: 2.335 }, ...POIS.map((p) => ({ lat: p.lat, lng: p.lng }))];
    sim.current = { idx: 0, t: 0 };
    const step = () => {
      const a = route[sim.current.idx], b = route[sim.current.idx + 1];
      if (!b) { setStatus("Arrivée !"); stopTracking(false); return; }
      const seg = distM(a, b);
      sim.current.t += (SIM_SPEED_KMH / 3.6) * SIM_FACTOR * 0.5;
      if (sim.current.t >= seg) { sim.current.idx++; sim.current.t = 0; }
      const f = Math.min(sim.current.t / seg, 1);
      onPosition(a.lat + (b.lat - a.lat) * f, a.lng + (b.lng - a.lng) * f);
    };
    simTimer.current = setInterval(step, 500);
    step();
  }, [onPosition]);

  const stopTracking = useCallback((reset = true) => {
    if (watchId.current != null) { navigator.geolocation.clearWatch(watchId.current); watchId.current = null; }
    if (simTimer.current) { clearInterval(simTimer.current); simTimer.current = null; }
    if (wakeLock.current) { wakeLock.current.release().catch(() => {}); wakeLock.current = null; }
    setTracking(false);
    if (reset) { setStatus("GPS coupé"); setStatusKind("off"); }
  }, []);

  const toggleTracking = () => {
    if (tracking) { stopTracking(); stopSpeaking(); return; }
    setTracking(true);
    const u = new SpeechSynthesisUtterance(" "); u.volume = 0; window.speechSynthesis?.speak(u); // débloque l'audio mobile
    mode === "gps" ? startGps() : startSimu();
  };

  useEffect(() => {
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
    if ("speechSynthesis" in window) window.speechSynthesis.getVoices();
    const onVis = () => { if (document.visibilityState === "visible" && tracking) requestWakeLock(); };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [tracking, requestWakeLock]);

  const sorted = [...POIS]
    .map((p) => ({ p, d: pos ? distM(pos, p) : null }))
    .sort((a, b) => (a.d ?? 1e12) - (b.d ?? 1e12));

  // radar
  const cx = 170, cy = 170;
  const radarNodes = pos
    ? POIS.map((p) => {
        const d = distM(pos, p), br = bearing(pos, p);
        const r = scaleR(d), a = toRad(br - 90);
        const near = d < p.radius, done = !!cooldown.current[p.id];
        return {
          x: cx + r * Math.cos(a), y: cy + r * Math.sin(a),
          label: p.name.length > 18 ? p.commune : p.name, dist: fmt(d), near, done,
        };
      })
    : [];

  return (
    <div className="app">
      <header>
        <div>
          <h1>Échap<span>pée</span></h1>
          <div className="tagline">Le récit de la route</div>
        </div>
        <div className={`status ${statusKind}`}>{status}</div>
      </header>

      <section>
        <div className="sec-title">Direction de course</div>
        <div className="controls">
          <div className="seg">
            {[["gps", "GPS réel"], ["simu", "Simulation"]].map(([k, l]) => (
              <button key={k} className={mode === k ? "active" : ""}
                onClick={() => { if (tracking) { stopTracking(); stopSpeaking(); } setMode(k); }}>{l}</button>
            ))}
          </div>
          <div className="seg">
            {[["flash", "Flash"], ["recit", "Récit"], ["passion", "Passionné"]].map(([k, l]) => (
              <button key={k} className={level === k ? "active" : ""} onClick={() => setLevel(k)}>{l}</button>
            ))}
          </div>
          <div className="row">
            <label>Narration automatique<small>La voix se lance à l'approche d'un lieu</small></label>
            <span className="switch">
              <input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} />
              <span className="knob" />
            </span>
          </div>
          <div className="row">
            <label>Mode direct<small>Découvre et raconte tout lieu de France, pas seulement la liste</small></label>
            <span className="switch">
              <input type="checkbox" checked={live} onChange={(e) => setLive(e.target.checked)} />
              <span className="knob" />
            </span>
          </div>
          <div className="row">
            <label htmlFor="rate">Débit de la voix</label>
            <input id="rate" type="range" min="0.7" max="1.3" step="0.05" value={rate}
              onChange={(e) => setRate(parseFloat(e.target.value))} />
          </div>
          <button className={`btn ${tracking ? "btn-red" : "btn-jaune"}`} onClick={toggleTracking}>
            {tracking ? "Arrêter le suivi" : "Départ — activer le suivi"}
          </button>
        </div>
      </section>

      <section>
        <div className="sec-title">Tête de course</div>
        <div className="radar-wrap">
          <svg viewBox="0 0 340 340" className="radar">
            <circle cx={cx} cy={cy} r="160" fill="#1A1C21" />
            {[1, 3, 10].map((km) => (
              <circle key={km} cx={cx} cy={cy} r={scaleR(km * 1000)} fill="none"
                stroke="#3A3E47" strokeWidth="1" strokeDasharray="4 5" />
            ))}
            <line x1={cx} y1="30" x2={cx} y2="46" stroke="#9AA0AB" strokeWidth="2" />
            <text x={cx} y="24" fill="#9AA0AB" fontSize="13" textAnchor="middle">N</text>
            {radarNodes.map((n, i) => (
              <g key={i}>
                <circle cx={n.x} cy={n.y} r={n.near ? 8 : 5.5}
                  fill={n.near ? "#FFD100" : n.done ? "#3FA35C" : "#D2381C"} />
                <text x={n.x} y={n.y - 11} fill="#E8E4D8" fontSize="12" textAnchor="middle">{n.label}</text>
                <text x={n.x} y={n.y + 20} fill="#9AA0AB" fontSize="11" textAnchor="middle">{n.dist}</text>
              </g>
            ))}
            <polygon points={`${cx},${cy - 11} ${cx - 8},${cy + 9} ${cx + 8},${cy + 9}`} fill="#FFD100" />
          </svg>
          <div className="radar-legend">Cercles : 1 km · 3 km · 10 km — les lieux s'allument à l'approche</div>
        </div>
      </section>

      <section>
        <div className="sec-title">À l'antenne</div>
        <div className={`antenne ${speaking ? "speaking" : ""}`}>
          <span className="live"><span className="dot" /> Direct</span>
          <h3>{ant.title}</h3>
          <p className={ant.idle ? "idle" : ""}>{ant.text}</p>
          <div className="antenne-actions">
            <button className="btn btn-ghost" onClick={stopSpeaking}>Couper le micro</button>
          </div>
        </div>
      </section>

      <section>
        <div className="sec-title">Les bornes du parcours</div>
        <div>
          {sorted.map(({ p, d }) => (
            <div key={p.id} className={`borne ${cooldown.current[p.id] ? "done" : ""} ${d !== null && d < p.radius ? "near" : ""}`}>
              <div className="borne-km">
                <div className="dist">{d === null ? "—" : fmt(d).split(" ")[0]}</div>
                <div className="unit">{d === null ? "km" : fmt(d).split(" ")[1]}</div>
              </div>
              <div className="borne-body">
                <h3>{p.name}</h3>
                <div className="commune">{p.commune}</div>
                <p>{p.teaser}</p>
              </div>
              <div className="borne-actions">
                <button className="play" aria-label={`Écouter ${p.name}`} onClick={() => speakPoi(p)}>▶</button>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section>
        <div className="note">
          <strong>Test à vélo.</strong> Ajoutez le site à l'écran d'accueil (menu du navigateur → « Ajouter à l'écran d'accueil ») pour l'ouvrir en plein écran comme une appli. Le déclenchement GPS marche écran allumé ; gardez le téléphone visible sur le guidon ou écran ouvert dans la poche — l'app empêche la mise en veille.<br /><br /><strong>Mode direct.</strong> Quand il est activé, l'app interroge le serveur pour découvrir et raconter n'importe quel lieu de France, pas seulement les six d'Essonne. Il faut pour cela avoir configuré <code>ANTHROPIC_API_KEY</code> dans les réglages Vercel du projet (voir README). Sans clé, seuls les six lieux pré-écrits fonctionnent.
        </div>
      </section>
    </div>
  );
}
