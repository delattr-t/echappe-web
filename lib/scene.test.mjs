import test from "node:test"; import assert from "node:assert/strict";
import { niveauxFond } from "./scene.js";
test("sans audio en cours, aucun bruit de transport", () => {
  for (const pv of ["helico", "moto", "velo", "aucun"]) {
    const n = niveauxFond(pv, false);
    assert.equal(n.rotor, 0); assert.equal(n.moto, 0); assert.equal(n.velo, 0);
  }
});
test("pendant un audio, le fond du point de vue choisi, rotor à 6 %", () => {
  assert.equal(niveauxFond("helico", true).rotor, 0.06);
  assert.equal(niveauxFond("helico", true).moto, 0);
  assert.ok(niveauxFond("moto", true).moto > 0);
  assert.ok(niveauxFond("velo", true).velo > 0);
  assert.equal(niveauxFond("aucun", true).rotor, 0);
});
