"use client";
// Carte des lieux proches (MapLibre + tuiles OSM France : gratuit, sans clé).
// Chargée seulement quand l'onglet Autour est ouvert et que le mode économie est désactivé.
import { useEffect, useRef } from "react";
import { categorieFine, svgMedaille } from "../lib/categories";
import { cercleGeoJSON } from "../lib/geo";
import { RAYON_DEFAUT_M } from "../lib/useSortie";

// Fond OpenStreetMap en tuiles images : aucun style tiers à interpréter, rien ne peut casser.
const STYLE = {
  version: 8,
  sources: {
    osm: {
      type: "raster",
      // OpenStreetMap France : tuiles gratuites, sans clé, ouvertes aux sites tiers
      // (Carto exige une clé d'API depuis fin 2026, osm.org refuse les hotlinks).
      tiles: [
        "https://a.tile.openstreetmap.fr/osmfr/{z}/{x}/{y}.png",
        "https://b.tile.openstreetmap.fr/osmfr/{z}/{x}/{y}.png",
        "https://c.tile.openstreetmap.fr/osmfr/{z}/{x}/{y}.png",
      ],
      tileSize: 256,
      maxzoom: 19,
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> France',
    },
  },
  layers: [{ id: "osm", type: "raster", source: "osm" }],
};

export default function Carte({ position, capRoute, lieux, rayon, enCoursTitre, entendus, surLieu }) {
  const conteneur = useRef(null);
  const carte = useRef(null);
  const marqueurs = useRef(new Map());
  const compteur = useRef(0); // ids uniques pour les dégradés SVG des médailles
  const moi = useRef(null);
  const lib = useRef(null);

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
      carte.current = new maplibre.Map({
        container: conteneur.current, style: STYLE, center: centre, zoom: position ? 13 : 10,
        attributionControl: { compact: true }, pitchWithRotate: false, dragRotate: false,
      });
      carte.current.on("error", (e) => console.warn("carte :", e?.error?.message || e));
      carte.current.addControl(new maplibre.NavigationControl({ showCompass: false }), "top-right");
      // marqueur « vous êtes ici » : point vert + flèche de cap
      const el = document.createElement("div");
      el.className = "moi";
      el.innerHTML = '<div class="fleche"></div><div class="point"></div>';
      moi.current = new maplibre.Marker({ element: el, rotationAlignment: "map", anchor: "center" });
      if (position) moi.current.setLngLat(centre).addTo(carte.current);
    })();
    return () => { annule = true; carte.current?.remove(); carte.current = null; marqueurs.current.clear(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // position et cap
  useEffect(() => {
    const c = carte.current;
    if (!c || !position || !moi.current) return;
    moi.current.setLngLat([position.lng, position.lat]);
    if (!moi.current._map) moi.current.addTo(c);
    // zone de déclenchement : un lieu se lance dès que son point entre dans ce cercle
    const zone = cercleGeoJSON(position, rayon || RAYON_DEFAUT_M);
    const poser = () => {
      const src = c.getSource("zone");
      if (src) { src.setData(zone); return; }
      c.addSource("zone", { type: "geojson", data: zone });
      c.addLayer({ id: "zone-fond", type: "fill", source: "zone", paint: { "fill-color": "#E8B931", "fill-opacity": 0.08 } });
      c.addLayer({ id: "zone-bord", type: "line", source: "zone", paint: { "line-color": "#E8B931", "line-width": 2, "line-dasharray": [2, 2], "line-opacity": 0.9 } });
    };
    if (c.isStyleLoaded()) poser(); else c.once("load", poser);
    moi.current.setRotation(capRoute ?? 0);
    const fleche = moi.current.getElement().querySelector(".fleche");
    if (fleche) fleche.style.opacity = capRoute == null ? 0 : 1;
    c.easeTo({ center: [position.lng, position.lat], duration: 600 });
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
        el.className = "lieu-pt";
        el.innerHTML = svgMedaille(categorieFine(l), 30, "m" + (compteur.current++));
        el.setAttribute("aria-label", `Écouter ${l.nom || l.titre}`);
        el.addEventListener("click", (e) => { e.stopPropagation(); surLieu(l); });
        m = new maplibre.Marker({ element: el }).setLngLat([l.lng, l.lat]).addTo(c);
        marqueurs.current.set(l.titre, m);
      }
      const el = m.getElement();
      el.classList.toggle("en-cours", etat === "enCours");
      el.classList.toggle("entendu", etat === "entendu");
    }
    for (const [t, m] of marqueurs.current) if (!vus.has(t)) { m.remove(); marqueurs.current.delete(t); }
  }, [lieux, enCoursTitre, entendus, surLieu]);

  return <div ref={conteneur} className="carte" role="region" aria-label="Carte des lieux proches" />;
}
