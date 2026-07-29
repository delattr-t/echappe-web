# Échappée — web app (Vercel)

Guide audio cyclable façon commentateur du Tour. Web app (Next.js) installable sur
l'écran d'accueil Android, avec déclenchement GPS et voix de synthèse française.

## Déployer sur Vercel (le plus simple)

1. **Créer le dépôt GitHub.** Sur github.com, bouton « New repository », nommez-le
   par exemple `echappee-web`, laissez-le public ou privé, créez-le.

2. **Pousser ce dossier.** Deux options :
   - *Le plus simple, sans ligne de commande :* sur la page du dépôt vide, cliquez
     « uploading an existing file » et glissez-y **tout le contenu de ce dossier**
     (sauf `node_modules/` qui est ignoré). Validez (« Commit changes »).
   - *En ligne de commande, si vous préférez :*
     ```
     git init
     git add .
     git commit -m "Échappée v0.1"
     git branch -M main
     git remote add origin https://github.com/VOTRE-COMPTE/echappee-web.git
     git push -u origin main
     ```

3. **Connecter à Vercel.** Allez sur vercel.com, connectez-vous avec GitHub,
   cliquez « Add New… » → « Project », choisissez `echappee-web`. Vercel détecte
   Next.js tout seul : cliquez **Deploy**. Une minute plus tard, vous avez une URL
   du type `https://echappee-web.vercel.app`.

4. **Installer sur le téléphone.** Ouvrez l'URL dans Chrome sur Android → menu (⋮)
   → « Ajouter à l'écran d'accueil ». L'app s'ouvre alors en plein écran.

## Important pour le test à vélo

- Autorisez la **localisation** quand le navigateur le demande.
- La voix se déclenche **écran allumé**. Sur un site web, Android finit par
  suspendre l'app écran verrouillé — c'est la limite du web. Gardez donc le
  téléphone visible sur le guidon, ou écran ouvert dans la poche : l'app empêche
  la mise en veille pendant le suivi.
- Le bouton **Simulation** fait rouler un cycliste virtuel : idéal pour tester la
  voix sans sortir.

## Mode direct (raconter toute la France)

L'app a deux cerveaux :
- **Les six lieux d'Essonne** sont écrits en dur dans `lib/pois.js` : ils marchent
  toujours, même sans clé, avec un déclenchement précis.
- **Le mode direct** (interrupteur dans l'app) interroge le serveur, qui découvre le
  lieu racontable le plus proche via Wikipédia et génère le récit avec Claude à la
  volée. Résultat mis en cache : le deuxième cycliste qui passe l'entend instantanément.

Pour activer le mode direct, il faut donner votre clé API Claude au serveur Vercel :

1. Sur console.anthropic.com → **API Keys** → créez une clé (`sk-ant-…`).
2. Sur Vercel, ouvrez votre projet → **Settings** → **Environment Variables**.
3. Ajoutez : nom `ANTHROPIC_API_KEY`, valeur votre clé, pour tous les environnements.
4. **Redeploy** (onglet Deployments → ⋯ → Redeploy) pour que la clé soit prise en compte.

La clé reste côté serveur : elle n'est jamais exposée dans l'app ni visible par les
utilisateurs. Chaque récit généré coûte quelques centimes, puis est gratuit en cache.

## Modifier les lieux "en dur"

Tout est dans **`lib/pois.js`**. Collez-y les objets JSON produits par
`echappee_pipeline.py`. Chaque lieu a un `radius` (rayon de déclenchement en mètres)
et trois niveaux de récit (`flash`, `recit`, `passion`).

## Développer en local (optionnel)

```
npm install
npm run dev
```
Puis ouvrez http://localhost:3000
