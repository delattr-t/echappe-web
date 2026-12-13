"use client";
// Carte des lieux proches (MapLibre + tuiles OSM France : gratuit, sans clé).
// Chargée seulement quand l'onglet Autour est ouvert et que le mode économie est désactivé.
import { useEffect, useRef } from "react";
import { categorieFine, svgMedaille } from "../lib/categories";
import { RAYON_DEFAUT_M } from "../lib/useSortie";
import { ICONES } from "../lib/categories";
import { formatDist, distM } from "../lib/geo";

// Fond OpenStreetMap en tuiles images : aucun style tiers à interpréter, rien ne peut casser.
const STYLE = {
  version: 8,
  sources: {
    osm: {
      type: "raster",
      // OpenStreetMap France, rendu « Humanitaire » : palette pâle, moins chargé que le rendu
      // standard. Gratuit, sans clé, ouvert aux sites tiers (Carto exige une clé depuis fin 2026).
      tiles: [
        "https://a.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png",
        "https://b.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png",
        "https://c.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png",
      ],
      tileSize: 256,
      maxzoom: 19,
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> France',
    },
  },
  layers: [{
    id: "osm", type: "raster", source: "osm",
    // fond adouci : désaturé et un peu moins contrasté, pour que médailles et cercle ressortent
    paint: { "raster-saturation": -0.65, "raster-contrast": -0.15, "raster-brightness-max": 0.92 },
  }],
};

export default function Carte({ position, capRoute, lieux, rayon, enCoursTitre, entendus, surLieu, trace, compact = false }) {
  const conteneur = useRef(null);
  const carte = useRef(null);
  const marqueurs = useRef(new Map());
  const compteur = useRef(0); // ids uniques pour les dégradés SVG des médailles
  const moi = useRef(null);
  const lib = useRef(null);
  const zone = useRef(null);  // marqueur HTML du cercle de déclenchement
  const bulle = useRef(null); // bulle ouverte sur une médaille
  const positionRef = useRef(position);
  const rayonRef = useRef(rayon || RAYON_DEFAUT_M);
  const toile = useRef(null);     // calque canvas de la trace
  const traceRef = useRef(trace || []);
  const suivre = useRef(true);    // en mode compact, la carte reste centrée sur la position

  // dessine la trace de la sortie sur le calque (projection MapLibre → pixels)
  function dessinerTrace() {
    const c = carte.current, cv = toile.current;
    if (!c || !cv) return;
    const { width, height } = c.getContainer().getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    if (cv.width !== Math.round(width * dpr) || cv.height !== Math.round(height * dpr)) {
      cv.width = Math.round(width * dpr); cv.height = Math.round(height * dpr);
      cv.style.width = `${width}px`; cv.style.height = `${height}px`;
    }
    const ctx = cv.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    const pts = traceRef.current;
    if (!pts || pts.length < 2) return;
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    // liseré sombre puis trait doré
    for (const [larg, coul] of [[6, "rgba(0,0,0,.45)"], [3.5, "#E8B931"]]) {
      ctx.beginPath();
      pts.forEach((pt, i) => { const q = c.project([pt.lng, pt.lat]); i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y); });
      ctx.lineWidth = larg; ctx.strokeStyle = coul; ctx.stroke();
    }
  }

  // création
  useEffect(() => {
    let annule = false;
    (async () => {
      const mod = await import("maplibre-gl");
      const maplibre = mod.default?.Map ? mod.default : mod;
      await import("maplibre-gl/dist/maplibre-gl.css");
      if (annule || !conteneur.current) return;
      lib.current = maplibre;
      const centre = position ? [position.lng, position.lat] : [1.95, 48.58];
      if (typeof window !== "undefined") window.__echappeeCarte = null;
      carte.current = new maplibre.Map({
        container: conteneur.current, style: STYLE, center: centre, zoom: position ? (compact ? 14 : 13) : 10,
        attributionControl: { compact: true }, pitchWithRotate: false, dragRotate: false,
        interactive: !compact,
      });
      // calque de la trace
      const cv = document.createElement("canvas");
      cv.className = "trace";
      carte.current.getContainer().appendChild(cv);
      toile.current = cv;
      carte.current.on("move", dessinerTrace);
      carte.current.on("resize", dessinerTrace);
      carte.current.on("error", (e) => console.warn("carte :", e?.error?.message || e));
      if (typeof window !== "undefined") window.__echappeeCarte = carte.current; // pour les tests
      if (!compact) carte.current.addControl(new maplibre.NavigationControl({ showCompass: false }), "top-right");
      // marqueur « vous êtes ici » : point vert + flèche de cap
      const el = document.createElement("div");
      el.className = "moi";
      el.innerHTML = '<div class="fleche"></div><div class="point"></div>';
      moi.current = new maplibre.Marker({ element: el, rotationAlignment: "map", anchor: "center" });
      // cercle de déclenchement : un lieu se lance dès que son point entre dedans.
      // Marqueur HTML (pas une couche GeoJSON) : indépendant du worker MapLibre, léger pour le GPU.
      const z = document.createElement("div");
      z.className = "zone";
      zone.current = new maplibre.Marker({ element: z, anchor: "center" });
      const dimensionner = () => {
        const c = carte.current, pos = zone.current?.getLngLat();
        if (!c || !pos) return;
        const mParPx = (156543.03 * Math.cos((pos.lat * Math.PI) / 180)) / Math.pow(2, c.getZoom());
        const px = Math.round((2 * rayonRef.current) / mParPx);
        z.style.width = z.style.height = `${px}px`;
      };
      zone.current.dimensionner = dimensionner;
      // zoom tel que le cercle occupe au plus 55 % du petit côté de la carte (il ne déborde jamais)
      zone.current.cadrer = (animer = true) => {
        const c = carte.current, pos = zone.current?.getLngLat();
        if (!c || !pos) return;
        const cote = Math.min(c.getContainer().clientWidth || 320, c.getContainer().clientHeight || 260);
        const voulu = Math.min(16.5, Math.log2((156543.03 * Math.cos((pos.lat * Math.PI) / 180) * 0.55 * cote) / (2 * rayonRef.current)));
        zone.current.zoomVoulu = voulu;
        if (animer) c.easeTo({ center: [pos.lng, pos.lat], zoom: voulu, duration: 500 }); else c.jumpTo({ center: [pos.lng, pos.lat], zoom: voulu });
        dimensionner();
      };
      carte.current.on("zoom", dimensionner);
      carte.current.on("wheel", () => { if (zone.current) zone.current.zoomVoulu = null; });
      carte.current.on("touchstart", () => { if (zone.current) zone.current.zoomVoulu = null; });
      if (position) {
        moi.current.setLngLat(centre).addTo(carte.current);
        zone.current.setLngLat(centre).addTo(carte.current);
        zone.current.cadrer(false);
      }
    })();
    return () => { annule = true; carte.current?.remove(); carte.current = null; marqueurs.current.clear(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // position et cap
  useEffect(() => {
    positionRef.current = position;
    const c = carte.current;
    if (!c || !position || !moi.current) return;
    moi.current.setLngLat([position.lng, position.lat]);
    if (!moi.current._map) moi.current.addTo(c);
    if (compact && suivre.current) c.easeTo({ center: [position.lng, position.lat], duration: 600 });
    // cercle de déclenchement, centré sur la position, rayon à l'échelle de la carte
    let cadre = false;
    if (zone.current) {
      const premier = !zone.current._map, change = rayonRef.current !== (rayon || RAYON_DEFAUT_M);
      rayonRef.current = rayon || RAYON_DEFAUT_M;
      zone.current.setLngLat([position.lng, position.lat]);
      if (premier) zone.current.addTo(c);
      if (premier) { zone.current.cadrer(false); cadre = true; }
      else if (change) {
        // on voit le cercle grandir ou rétrécir à zoom constant ; la carte ne se recadre que s'il déborde ou devient minuscule
        zone.current.dimensionner();
        const el = zone.current.getElement(), cote = Math.min(c.getContainer().clientWidth || 320, c.getContainer().clientHeight || 260);
        const px = parseFloat(el.style.width) || 0;
        if (px > 0.9 * cote || px < 0.12 * cote) { zone.current.cadrer(true); cadre = true; }
      } else zone.current.dimensionner();
    }
    moi.current.setRotation(capRoute ?? 0);
    const fleche = moi.current.getElement().querySelector(".fleche");
    if (fleche) fleche.style.opacity = capRoute == null ? 0 : 1;
    if (!cadre) {  // sinon cadrer() a déjà centré (et zoomé) ; un zoom encore en cours est poursuivi, pas interrompu
      const z = zone.current?.zoomVoulu;
      c.easeTo({ center: [position.lng, position.lat], duration: 600, ...(c.isMoving() && z != null ? { zoom: z } : {}) });
    }
  }, [position, capRoute, rayon]);

  // lieux
  useEffect(() => {
    const c = carte.current, maplibre = lib.current;
    if (!c || !maplibre) return;
    const vus = new Set();
    for (const l of lieux) {
      vus.add(l.titre);
      const etat = l.titre === enCoursTitre ? "enCours" : entendus.has(l.titre) ? "entendu" : "aVenir";
      let m = marqueurs.current.get(l.titre);
      if (!m) {
        const el = document.createElement("button");
        el.className = "lieu-pt" + (l.loin ? " loin" : "");
        el.innerHTML = svgMedaille(categorieFine(l), 30, "m" + (compteur.current++));
        el.setAttribute("aria-label", l.nom || l.titre);
        el.addEventListener("click", (e) => {
          e.stopPropagation();
          // bulle : nom, catégorie, commune, distance, bouton Écouter
          bulle.current?.remove();
          const cat = ICONES[categorieFine(l)]?.label || "";
          const p = positionRef.current;
          const d = p ? formatDist(distM(p, l)) : null;
          const b = document.createElement("div");
          b.className = "bulle-lieu";
          b.innerHTML = `<strong></strong><small></small><button class="bouton or petit">Écouter</button>`;
          b.querySelector("strong").textContent = l.nom || l.titre;
          b.querySelector("small").textContent = [cat, l.commune, d ? `à ${d}` : null].filter(Boolean).join(" · ");
          b.querySelector("button").addEventListener("click", () => { bulle.current?.remove(); surLieu(l); });
          bulle.current = new maplibre.Popup({ offset: 18, closeButton: false, maxWidth: "260px" })
            .setLngLat([l.lng, l.lat]).setDOMContent(b).addTo(c);
        });
        m = new maplibre.Marker({ element: el }).setLngLat([l.lng, l.lat]).addTo(c);
        marqueurs.current.set(l.titre, m);
      }
      const el = m.getElement();
      el.classList.toggle("en-cours", etat === "enCours");
      el.classList.toggle("entendu", etat === "entendu");
      el.classList.toggle("loin", !!l.loin && etat === "aVenir");
    }
    for (const [t, m] of marqueurs.current) if (!vus.has(t)) { m.remove(); marqueurs.current.delete(t); }
  }, [lieux, enCoursTitre, entendus, surLieu]);

  // trace
  useEffect(() => { traceRef.current = trace || []; dessinerTrace(); }, [trace]); // eslint-disable-line react-hooks/exhaustive-deps

  return <div ref={conteneur} className={"carte" + (compact ? " compacte" : "")} role="region" aria-label={compact ? "Mini-carte du parcours" : "Carte des lieux proches"} />;
}
