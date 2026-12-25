import test from "node:test"; import assert from "node:assert/strict";
import { nomParle, nomRevu } from "./recit.js";
import { L, sequence, apresEchec } from "./briques.js";
const dit = (nom, commune = "Ailleurs") => nomParle({ nom, commune });
test("les noms annoncés prennent leur article", () => {
  for (const [nom, attendu] of [
    ["Église Saint-Sauveur de Maurepas", "l'église Saint-Sauveur de Maurepas"], ["Bassin de Neptune", "le bassin de Neptune"],
    ["Rue des Réservoirs (Versailles)", "la rue des Réservoirs"], ["Hippodrome de Rambouillet", "l'hippodrome de Rambouillet"],
    ["Étangs de Hollande", "les étangs de Hollande"], ["Grand Trianon", "le Grand Trianon"], ["Ancien pont de Poissy", "l'ancien pont de Poissy"],
    ["Rémarde", "la Rémarde"], ["Orphée (réacteur)", "le réacteur Orphée"], ["Satory (métro de Paris)", "la station Satory"],
    ["Le Hameau", "Le Hameau"],
  ]) assert.equal(dit(nom), attendu);
});
test("une commune reste sans article", () => {
  assert.equal(dit("Davron", "Davron"), "Davron"); assert.equal(dit("Fontaine-lès-Croisilles"), "Fontaine-lès-Croisilles");
  assert.equal(dit("Rivière (Pas-de-Calais)", "Rivière"), "Rivière");
});
test("nom corrigé : nouvelle brique, puis ancien MP3, puis synthèse", () => {
  const l = { id: 990001, nom: "Bassin de Neptune", commune: "Versailles" };
  assert.ok(nomRevu(l)); assert.equal(nomRevu({ nom: "Château d'Agnou" }), false);
  const [a] = sequence([L(l, nomParle(l))]);
  assert.match(a.url, /l-990001-a\.mp3$/); assert.equal(a.texte, "Le bassin de Neptune.");
  const b = apresEchec(a); assert.match(b.url, /l-990001\.mp3$/);
  const c = apresEchec(b); assert.equal(c.url, null); assert.equal(c.texte, "Le bassin de Neptune.");
  assert.equal(sequence([L(l, nomParle(l))])[0].url, null);
});
