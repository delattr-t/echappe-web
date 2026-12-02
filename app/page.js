"use client";

import { useEffect, useState } from "react";
import { useSortie } from "../lib/useSortie";
import EcranRoute from "../components/EcranRoute";
import EcranAutour from "../components/EcranAutour";
import EcranCarnet from "../components/EcranCarnet";
import EcranReglages from "../components/EcranReglages";
import { IcRoute, IcAutour, IcCarnet, IcReglages } from "../components/Icones";

const ONGLETS = [
  { id: "route", nom: "Route", Icone: IcRoute },
  { id: "autour", nom: "Autour", Icone: IcAutour },
  { id: "carnet", nom: "Carnet", Icone: IcCarnet },
  { id: "reglages", nom: "Réglages", Icone: IcReglages },
];

export default function Accueil() {
  const s = useSortie();
  const [onglet, setOnglet] = useState("route");

  useEffect(() => {
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);

  const pastille =
    s.statut === "GPS actif" ? "actif" : s.statut === "Simulation" ? "simu" : "";
  const vitesse = s.suivi && s.vitesseKmh != null && s.vitesseKmh < 90 ? ` · ${Math.round(s.vitesseKmh)} km/h` : "";

  return (
    <>
      <main className={`app ${s.reglages.eco ? "eco" : ""}`}>
        <header className="entete">
          <span className="marque">Échappée</span>
          <span className={`pastille ${pastille}`} role="status">
            <span className="point" />{s.statut}{vitesse}
          </span>
        </header>

        <div style={{ marginTop: onglet === "route" ? 0 : 18, flex: 1, display: "flex", flexDirection: "column" }}>
          {onglet === "route" && <EcranRoute s={s} versAutour={() => setOnglet("autour")} />}
          {onglet === "autour" && <EcranAutour s={s} versRoute={() => setOnglet("route")} />}
          {onglet === "carnet" && <EcranCarnet s={s} versRoute={() => setOnglet("route")} />}
          {onglet === "reglages" && <EcranReglages s={s} />}
        </div>
      </main>

      <nav className="onglets" aria-label="Navigation">
        <div className="dedans">
          {ONGLETS.map(({ id, nom, Icone }) => (
            <button key={id} aria-current={onglet === id ? "page" : undefined} onClick={() => setOnglet(id)}>
              <Icone />{nom}
            </button>
          ))}
        </div>
      </nav>
    </>
  );
}
