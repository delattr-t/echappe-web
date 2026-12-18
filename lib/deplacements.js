// Déplacements (à pied, vélo, moto, voiture) : préréglages et conteurs compatibles.
// Module pur : aucune dépendance au navigateur, testable sous Node.
import { POINTS_DE_VUE } from "./scene.js";

export const DEPLACEMENTS = [
  { id: "pied", nom: "À pied", desc: "Récits complets, 150 m autour de vous." },
  { id: "velo", nom: "Vélo", desc: "Récits courts, 450 m — le réglage d'origine." },
  { id: "moto", nom: "Moto", desc: "Récits courts, 700 m, les détails de ville espacés." },
  { id: "voiture", nom: "Voiture", desc: "Récits courts, 900 m, seuls les grands lieux parlent." },
];

const PREREGLAGES = {
  pied: { rayon: 150, niveau: "recit", repitDetailMs: 0, detailsMuets: false },
  velo: { rayon: 450, niveau: "flash", repitDetailMs: 30000, detailsMuets: false },
  moto: { rayon: 700, niveau: "flash", repitDetailMs: 45000, detailsMuets: false },
  voiture: { rayon: 900, niveau: "flash", repitDetailMs: 60000, detailsMuets: true },
};

// quels conteurs ont un sens pour chaque déplacement (« dans la roue » n'existe qu'à vélo…)
const COMPATIBLES = {
  pied: ["aucun", "helico", "moto"],
  velo: ["aucun", "helico", "moto", "velo"],
  moto: ["aucun", "helico"],
  voiture: ["aucun", "helico"],
};

export function prereglage(id) { return { ...(PREREGLAGES[id] || PREREGLAGES.velo) }; }

export function conteursPour(id) {
  const ok = COMPATIBLES[id] || ["aucun", "helico"];
  return POINTS_DE_VUE.map((p) => p.id).filter((x) => ok.includes(x));
}

export function pointDeVueValide(deplacement, pointDeVue) {
  return conteursPour(deplacement).includes(pointDeVue) ? pointDeVue : "aucun";
}
