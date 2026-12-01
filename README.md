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

## Comment ça marche

L'app lit le **catalogue Supabase** (lieux + récits pré-générés par `echappee_direct.py`,
dans le dépôt de génération) via `/api/places`, recharge les lieux à mesure qu'on roule,
et déclenche la voix en entrant dans le rayon d'un lieu (`rayon_m`, 450 m par défaut).

- **File d'attente** : deux lieux proches sont racontés l'un après l'autre ; un lieu
  dépassé pendant l'attente est abandonné.
- **Une fois par sortie** : un lieu entendu ne se redéclenche pas (mémoire de session).
- **« Sur votre droite / gauche / droit devant »** : calculé à partir du cap de route.
- **Repli de niveau** : si la longueur choisie n'existe pas pour un lieu, l'app lit la
  plus proche disponible (le catalogue est surtout en Flash).
- **À venir** : le prochain lieu devant vous et sa distance.
- **Carnet** : tout ce qui a été entendu, relisible, avec la source Wikipédia (CC BY-SA)
  et un bouton pour signaler un récit raté (stocké sur le téléphone pour l'instant).

## Mains libres

Pendant une sortie, les boutons du casque ou d'une télécommande Bluetooth de guidon
pilotent la voix (lecture/pause, suivant = passer, précédent = réécouter), et les
commandes apparaissent sur l'écran verrouillé (Media Session, via un son silencieux en
boucle). L'app empêche la mise en veille de l'écran (Wake Lock).

**Limite du web :** un téléphone verrouillé finit par couper le GPS d'une page web, donc
le déclenchement. Gardez l'écran allumé sur le guidon ; l'appli Android native lèvera
cette limite.

## Simulation

Le mode **Simulation** fait rouler un cycliste virtuel de Dourdan à Rambouillet
(accéléré ×6) : idéal pour tester la voix et le catalogue sans sortir.

## Supabase ne s'endort plus

Le projet Supabase gratuit se met en pause après 7 jours sans activité, ce qui vide
`/api/places`. `vercel.json` déclare un cron quotidien sur `/api/ping` qui fait une
petite requête pour le garder éveillé.

Variables d'environnement Vercel : `SUPABASE_URL`, `SUPABASE_ANON_KEY` (lecture) ;
`SUPABASE_SERVICE_KEY`, `PREGEN_SECRET`, `ANTHROPIC_API_KEY` seulement pour la route
d'écriture `/api/story` (POST).

## Développer en local (optionnel)

```
npm install
npm run dev
```
Puis ouvrez http://localhost:3000
