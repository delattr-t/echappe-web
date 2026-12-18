# Quelle sortie ? — plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Au lancement, l'appli demande « Quelle sortie ? » (à pied / vélo / moto / voiture) puis « Qui te raconte ? » (conteur, avec aperçu audio), mémorise les deux choix, en déduit les réglages, et arrive ensuite directement sur la carte avec un bandeau pour changer.

**Architecture:** Un module pur `lib/deplacements.js` porte les préréglages et la compatibilité conteur/déplacement (testable sans navigateur). Deux nouveaux composants plein écran (`EcranSortie`, `EcranConteur`) sont montés par `app/page.js` au-dessus des onglets tant que le choix n'est pas fait ; `useSortie` gagne `reglages.deplacement` et une action `choisirDeplacement` qui applique le préréglage. Le bandeau sur l'écran Route rouvre l'écran 1. Les réglages fins restent dans `EcranReglages`, retitré « Avancé », sans le groupe Point de vue.

**Tech Stack:** Next.js 14 (app router, client components), React, localStorage `echappee.reglages`, Web Audio (`lib/scene.js`), tests unitaires `node --test` (fichiers `.test.mjs`), tests de parcours Playwright Python (`tests/e2e/*.py`, serveur `next start` sur le port 3123, `/api/places` moqué, service worker bloqué).

**Spec:** `docs/superpowers/specs/2026-12-18-quelle-sortie-design.md`

## Global Constraints

- Préréglages exacts : à pied `rayon 150, niveau "recit", repitDetailMs 0` ; vélo `rayon 450, niveau "flash", repitDetailMs 30000` ; moto `rayon 700, niveau "flash", repitDetailMs 45000` ; voiture `rayon 900, niveau "flash", repitDetailMs 60000, detailsMuets true`.
- Conteurs compatibles : `aucun` et `helico` toujours ; `moto` pour `velo` et `pied` ; `velo` (« Dans la roue ») pour `velo` seulement.
- `reglages.deplacement` ∈ `pied|velo|moto|voiture` ; absent chez un ancien utilisateur → écran 1 affiché une fois ; après choix, le préréglage de `velo` donne exactement les valeurs actuelles (rien ne change pour lui).
- Un réglage fin modifié par l'utilisateur prime jusqu'au prochain `choisirDeplacement`.
- Aucune clé localStorage nouvelle : tout vit dans `echappee.reglages`.
- Interface en français ; libellés : « Quelle sortie ? », « À pied », « Vélo », « Moto », « Voiture », « Qui te raconte ? », « Écouter », « Avancé ».
- Pas de nouvelle dépendance npm.

## Review Focus

1. Ancien utilisateur avec `echappee.reglages` sans `deplacement` mais avec `pointDeVue: "velo"` : l'écran 1 s'ouvre ; s'il choisit Voiture, le point de vue incompatible doit retomber sur `aucun` (test en Task 1 et Task 4).
2. Aperçu audio sans CORS sur R2 : le bouton « Écouter » doit jouer la voix brute et ne pas boucler (Task 3, test manuel noté ; la logique CORS est déjà couverte par 2.4.2).
3. Appui sur « Écouter » pendant une lecture déjà en cours : la précédente doit s'arrêter (Task 3).
4. Bandeau pendant une sortie en cours (`suivi` vrai) : changer de déplacement ne doit pas couper la sortie ; le préréglage s'applique au prochain lieu (Task 5, test).
5. Réglage fin modifié (rayon 300 à vélo) puis re-choix de « Vélo » : le préréglage réécrit 450 — c'est voulu par la spec (« jusqu'au prochain changement de déplacement »), à vérifier dans le test de Task 2.

---

### Task 1 : module `lib/deplacements.js` (préréglages et compatibilité)

**Files:**
- Create: `lib/deplacements.js`
- Test: `lib/deplacements.test.mjs`

**Interfaces:**
- Produces:
  - `export const DEPLACEMENTS = [{ id, nom, desc }]` dans l'ordre `pied, velo, moto, voiture`.
  - `export function prereglage(id) → { rayon:number, niveau:string, repitDetailMs:number, detailsMuets:boolean }` (`detailsMuets` false sauf voiture).
  - `export function conteursPour(id) → string[]` ids de `POINTS_DE_VUE` compatibles, dans l'ordre de `POINTS_DE_VUE`.
  - `export function pointDeVueValide(deplacement, pointDeVue) → string` : renvoie `pointDeVue` s'il est compatible, sinon `"aucun"`.

- [ ] **Step 1 : écrire le test**

```js
// lib/deplacements.test.mjs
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
```

- [ ] **Step 2 : lancer, vérifier l'échec**

Run: `node --test lib/deplacements.test.mjs` — Expected: FAIL (module introuvable).

- [ ] **Step 3 : implémenter `lib/deplacements.js`**

Importer `POINTS_DE_VUE` depuis `./scene.js` **sans** tirer le reste de scene.js côté Node : `scene.js` n'exécute rien au chargement (vérifier ; sinon déplacer `POINTS_DE_VUE` dans `lib/pointsDeVue.js` et le réexporter depuis scene.js). Table de compatibilité : `{ pied:["aucun","helico","moto"], velo:["aucun","helico","moto","velo"], moto:["aucun","helico"], voiture:["aucun","helico"] }`. Un id inconnu → `["aucun","helico"]`. `desc` courte par déplacement (ex. « Récits complets, 150 m autour de vous »).

- [ ] **Step 4 : lancer, vérifier le succès**

Run: `node --test lib/deplacements.test.mjs` — Expected: 4 tests PASS.

- [ ] **Step 5 : ajouter le script et committer**

Ajouter `"test": "node --test lib/*.test.mjs"` à `package.json`.
```bash
git add lib/deplacements.js lib/deplacements.test.mjs package.json
git commit -m "Déplacements : préréglages et conteurs compatibles"
```

### Task 2 : `useSortie` — `deplacement`, `choisirDeplacement`, répit et détails muets paramétrés

**Files:**
- Modify: `lib/useSortie.js`
- Test: `tests/e2e/test_prereglages.py`

**Interfaces:**
- Consumes: `prereglage`, `pointDeVueValide` (Task 1).
- Produces:
  - `REGLAGES_DEFAUT` gagne `repitDetailMs: 30000, detailsMuets: false` ; **pas** de `deplacement` par défaut (son absence = premier lancement).
  - `s.pret: boolean` : `false` au premier rendu, `true` après l'effet de persistance qui lit `echappee.reglages` (poser `s.pret = true` juste avant le `rafraichir()` de cet effet, et l'exposer dans l'objet retourné). `page.js` n'affiche rien tant que `!s.pret` pour éviter un flash de l'écran 1 chez un ancien utilisateur.
  - `s.choisirDeplacement(id)` : pose `deplacement`, `rayon`, `niveau`, `repitDetailMs`, `detailsMuets` depuis `prereglage(id)`, et `pointDeVue = pointDeVueValide(id, reglages.pointDeVue)` ; passe par `reglerReglages` (persistance + scène).
  - `s.reglages.deplacement` exposé comme les autres réglages.
  - Le moteur lit `s.reglages.repitDetailMs` à la place de la constante `REPIT_DETAIL_MS` (ligne ~143) ; un lieu `estDetail` est sauté quand `s.reglages.detailsMuets` (ligne ~343, même branche que `dense && estDetail`).

- [ ] **Step 1 : écrire le test de parcours (échoue : pas d'action)**

`tests/e2e/test_prereglages.py`, sur le modèle de `/tmp/t7.py` (contexte `service_workers="block"`, `/api/places` moqué avec 2 lieux à 30 m : un `importance 3` et un `importance 1`, tous deux avec `recits.flash.texte` et sans `audio_url`, synthèse interceptée dans `window.__tts`) :
- préremplir `localStorage echappee.reglages = {"rayon":300,"pointDeVue":"velo","accueil":false}` ;
- `page.evaluate("() => window.__echappee.choisirDeplacement('voiture')")` — `useSortie` expose `window.__echappee = { choisirDeplacement }` **uniquement** quand `process.env.NODE_ENV !== "production"` ou `?test=1` est dans l'URL (choisir `?test=1`, lu une fois à l'init) ;
- assertions : `JSON.parse(localStorage.echappee.reglages)` contient `deplacement=="voiture"`, `rayon==900`, `pointDeVue=="aucun"`, `detailsMuets==True` ;
- Simulation + Départ, attendre 9 s : `window.__tts` contient le texte du lieu importance 3 et **pas** celui du lieu importance 1.
- second scénario : `choisirDeplacement('velo')` après `rayon 300` → `rayon==450` (le préréglage réécrit).

- [ ] **Step 2 : lancer, vérifier l'échec**

Run: `npx next build && (npx next start -p 3123 &) && sleep 6 && python3 tests/e2e/test_prereglages.py` — Expected: FAIL (`choisirDeplacement` undefined).

- [ ] **Step 3 : implémenter dans `lib/useSortie.js`**

`choisirDeplacement = useCallback((id) => { const r = m.current.reglages; reglerReglages({ deplacement: id, ...prereglage(id), pointDeVue: pointDeVueValide(id, r.pointDeVue) }); }, [reglerReglages])` ; l'exporter dans l'objet retourné à côté de `reglerReglages`. Remplacer `REPIT_DETAIL_MS` par `s.reglages.repitDetailMs ?? 30000` ; ajouter `|| s.reglages.detailsMuets` à la condition qui pousse un détail dans `s.sautes`. Crochet de test `window.__echappee` posé dans le `useEffect` d'init si `location.search` contient `test=1`.

- [ ] **Step 4 : lancer, vérifier le succès**

Run: même commande — Expected: les 2 scénarios impriment `OK`.

- [ ] **Step 5 : commit**

```bash
git add lib/useSortie.js tests/e2e/test_prereglages.py
git commit -m "useSortie : choisirDeplacement, répit et détails muets paramétrés"
```

### Task 3 : aperçu audio d'un conteur (`lib/apercu.js`)

**Files:**
- Create: `lib/apercu.js`
- Modify: `lib/scene.js` (si besoin d'exposer un `pointDeVue` temporaire)
- Test: `lib/apercu.test.mjs` (logique de choix de la phrase) + vérification manuelle du son

**Interfaces:**
- Consumes: `choisirPointDeVue`, `deverrouillerScene`, `nouveauRecit`, `creerAudio`, `brancher`, `parole`, `pointDeVue` (scene.js) ; `urlBrique`, `P`, `ACCUEIL` (briques.js, transitions.js).
- Produces: `export function ecouterApercu(idPointDeVue) → () => void` : joue ~5 s de la brique `P(ACCUEIL.bienvenues[0])` dans le point de vue demandé puis **restaure** le point de vue précédent ; renvoie une fonction d'arrêt ; un nouvel appel arrête le précédent. `export function phraseApercu() → { cle, texte }` (pure, testable).

- [ ] **Step 1 : test unitaire de `phraseApercu`**

```js
import test from "node:test"; import assert from "node:assert/strict";
import { phraseApercu } from "./apercu.js";
test("l'aperçu est la première bienvenue", () => {
  const p = phraseApercu(); assert.ok(p.cle); assert.match(p.texte, /^Bienvenue sur Échappée/);
});
```

- [ ] **Step 2 : lancer, échec attendu** — `node --test lib/apercu.test.mjs`.

- [ ] **Step 3 : implémenter `lib/apercu.js`**

`ecouterApercu(id)` : arrête l'aperçu courant ; `const avant = pointDeVue(); deverrouillerScene(); choisirPointDeVue(id); nouveauRecit(); const a = creerAudio(urlBrique(phraseApercu())); brancher(a); parole(true); a.play()` ; `setTimeout` 5 000 ms ou `onended`/`onerror` → `a.pause(); parole(false); choisirPointDeVue(avant)`. `onerror` : une seule fois (voir correctif 2.4.2) ; si l'audio échoue, ne rien lire en synthèse (l'aperçu est optionnel). Si `apercu.js` importe `scene.js` et que celui-ci touche `window` au chargement, garder `phraseApercu` dans un petit module pur `lib/apercuPhrase.js` importé par les deux.

- [ ] **Step 4 : test unitaire PASS**, puis vérification manuelle : `npm run dev`, console : `import("/lib/apercu.js")` n'étant pas possible, vérifier via l'écran de Task 4.

- [ ] **Step 5 : commit**

```bash
git add lib/apercu.js lib/apercu.test.mjs
git commit -m "Aperçu audio d'un conteur (5 s, point de vue temporaire)"
```

### Task 4 : écrans « Quelle sortie ? » et « Qui te raconte ? »

**Files:**
- Create: `components/EcranSortie.js`, `components/EcranConteur.js`
- Modify: `app/page.js`, `app/globals.css`, `components/Icones.js` (4 icônes : `IcPied`, `IcVelo`, `IcMoto`, `IcVoiture`, + `IcEcouter`)
- Test: `tests/e2e/test_onboarding.py`

**Interfaces:**
- Consumes: `DEPLACEMENTS`, `conteursPour` (Task 1) ; `s.choisirDeplacement`, `s.reglerReglages`, `s.reglages` (Task 2) ; `ecouterApercu` (Task 3) ; `POINTS_DE_VUE` (scene.js).
- Produces:
  - `<EcranSortie s onChoisi={() => void} />` : titre `h1.page` « Quelle sortie ? », 4 tuiles `button.tuile[role=radio][aria-checked]` (`aria-label` = nom) ; cliquer appelle `s.choisirDeplacement(id)` puis `onChoisi()`.
  - `<EcranConteur s onChoisi onRetour />` : titre « Qui te raconte ? », une tuile par id de `conteursPour(s.reglages.deplacement)` avec nom, desc, bouton « Écouter » (`aria-label="Écouter {nom}"`) appelant `ecouterApercu(id)` sans sélectionner ; cliquer la tuile → `s.reglerReglages({ pointDeVue:id })` puis `onChoisi()` ; bouton « Retour » → `onRetour()`. Note sous les tuiles : « À écouter au casque. »
  - `app/page.js` : état `etape` ∈ `"sortie" | "conteur" | null` ; initial `null` ; un `useEffect` sur `[s.pret]` pose `"sortie"` quand `s.pret && !s.reglages.deplacement`. Tant que `!s.pret`, rendre `<main className="app" />` vide. Tant que `etape` ≠ null, rendre l'écran correspondant **à la place** du contenu d'onglet et masquer `nav.onglets`. `onChoisi` de Sortie → `"conteur"` ; de Conteur → `null`. Exposer `ouvrirSortie = () => setEtape("sortie")` passé à `EcranRoute` (Task 5).
  - CSS : `.tuiles{display:grid;grid-template-columns:1fr 1fr;gap:12px}` ; `.tuile{min-height:120px;border-radius:18px;...}` reprenant les couleurs de `.niveaux button` (`--carte-2`, `--or` quand `aria-checked="true"`).

- [ ] **Step 1 : écrire le test de parcours**

`tests/e2e/test_onboarding.py` (même socle) :
1. localStorage vide → `goto /` → `get_by_role("heading", name="Quelle sortie ?")` visible ; `nav.onglets` absent.
2. clic `get_by_role("radio", name="Voiture")` → heading « Qui te raconte ? » ; les radios présents sont exactement `["Aucun","Hélico"]`.
3. clic « Hélico » → heading « Quelle sortie ? » absent ; `button[aria-current=page]` texte « Route » visible ; localStorage : `deplacement=="voiture"`, `pointDeVue=="helico"`.
4. `reload` → la carte directement (pas de heading « Quelle sortie ? »).
5. localStorage `{"pointDeVue":"velo"}` (ancien utilisateur) → reload → heading « Quelle sortie ? » visible ; choisir « Vélo » → radios `["Aucun","Hélico","Moto","Dans la roue"]`, « Dans la roue » `aria-checked=true`.

- [ ] **Step 2 : lancer, échec attendu** (heading introuvable).

- [ ] **Step 3 : implémenter** les deux composants, le montage dans `page.js`, les icônes et le CSS.

- [ ] **Step 4 : build + test PASS** ; vérification visuelle : capture Playwright 390×844 des deux écrans, regarder que les tuiles tiennent sans défilement.

- [ ] **Step 5 : commit**

```bash
git add components/EcranSortie.js components/EcranConteur.js components/Icones.js app/page.js app/globals.css tests/e2e/test_onboarding.py
git commit -m "Écrans Quelle sortie ? et Qui te raconte ? au lancement"
```

### Task 5 : bandeau sur la carte et réglages « Avancé »

**Files:**
- Modify: `components/EcranRoute.js`, `components/EcranReglages.js`, `app/page.js`, `app/globals.css`
- Test: `tests/e2e/test_bandeau.py`

**Interfaces:**
- Consumes: `ouvrirSortie` (Task 4), `DEPLACEMENTS`, `POINTS_DE_VUE`.
- Produces:
  - Dans `EcranRoute` (prop `ouvrirSortie`), au-dessus de `.carte-cadre` : `button.bandeau` `aria-label="Changer de sortie"`, texte `« {nom déplacement} · {nom conteur} »` (ex. « Vélo · Hélico ») ; clic → `ouvrirSortie()`.
  - `EcranReglages` : `h1` devient « Avancé » ; le groupe « Point de vue du conteur » est retiré ; une ligne en tête : « Déplacement et conteur se choisissent depuis la carte. » ; l'onglet garde le nom « Réglages » dans `ONGLETS` (changer seulement le titre de page).

- [ ] **Step 1 : test**

`tests/e2e/test_bandeau.py` : localStorage `{"deplacement":"velo","pointDeVue":"helico","accueil":false}` → bandeau texte « Vélo · Hélico » ; Simulation + Départ ; attendre 2 s ; clic bandeau → heading « Quelle sortie ? » ; choisir « Moto » puis « Aucun » → retour carte, bandeau « Moto · Aucun », `s.statut` toujours « Simulation » (pastille `role=status` contient « Simulation ») ; onglet Réglages → heading « Avancé », pas de radiogroup « Point de vue du conteur ».

- [ ] **Step 2 : échec attendu.** — [ ] **Step 3 : implémenter.** — [ ] **Step 4 : PASS.**

- [ ] **Step 5 : commit**

```bash
git add components/EcranRoute.js components/EcranReglages.js app/page.js app/globals.css tests/e2e/test_bandeau.py
git commit -m "Bandeau Vélo · Hélico sur la carte ; réglages sous Avancé"
```

### Task 6 : version, changelog, doc projet

**Files:**
- Modify: `package.json` (2.5.0), `CHANGELOG.md`
- Test: `npm test` + les 3 scripts e2e

- [ ] **Step 1 :** entrée `## 2.5.0 — <date>` : « Au lancement, l'appli demande comment vous vous déplacez (à pied, vélo, moto, voiture) et qui vous raconte ; les réglages en découlent ; bandeau sur la carte pour changer ; réglages fins sous Avancé. »
- [ ] **Step 2 :** `npm test` PASS ; `npx next build` OK ; les trois tests e2e OK.
- [ ] **Step 3 :** commit `2.5.0 — Quelle sortie ?`, push de la branche `quelle-sortie`, ouverture de la PR via `gh api repos/delattr-t/echappe-web/pulls` (pas de merge : Thibaut merge lui-même).
