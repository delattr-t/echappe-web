import test from "node:test"; import assert from "node:assert/strict";
import { DEPLACEMENTS, prereglage, conteursPour, pointDeVueValide } from "./deplacements.js";
test("ordre et ids", () => assert.deepEqual(DEPLACEMENTS.map(d => d.id), ["pied","velo","moto","voiture"]));
test("préréglages", () => {
  assert.deepEqual(prereglage("pied"), { rayon:150, niveau:"recit", repitDetailMs:0, detailsMuets:false });
  assert.deepEqual(prereglage("velo"), { rayon:450, niveau:"flash", repitDetailMs:30000, detailsMuets:false });
  assert.deepEqual(prereglage("moto"), { rayon:700, niveau:"flash", repitDetailMs:45000, detailsMuets:false });
  assert.deepEqual(prereglage("voiture"), { rayon:900, niveau:"flash", repitDetailMs:60000, detailsMuets:true });
});
test("conteurs compatibles", () => {
  assert.deepEqual(conteursPour("velo"), ["aucun","helico","moto","velo"]);
  assert.deepEqual(conteursPour("pied"), ["aucun","helico","moto"]);
  assert.deepEqual(conteursPour("moto"), ["aucun","helico"]);
  assert.deepEqual(conteursPour("voiture"), ["aucun","helico"]);
});
test("point de vue incompatible retombe sur aucun", () => {
  assert.equal(pointDeVueValide("voiture", "velo"), "aucun");
  assert.equal(pointDeVueValide("velo", "velo"), "velo");
  assert.equal(pointDeVueValide("inconnu", "helico"), "helico");
});
