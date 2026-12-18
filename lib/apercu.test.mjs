import test from "node:test"; import assert from "node:assert/strict";
import { phraseApercu } from "./apercuPhrase.js";
test("l'aperçu est la première bienvenue", () => {
  const p = phraseApercu(); assert.ok(p.cle); assert.match(p.texte, /^Bienvenue sur Échappée/);
});
