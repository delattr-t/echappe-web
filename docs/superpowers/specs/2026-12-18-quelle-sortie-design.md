# Quelle sortie ? — choix du déplacement et du conteur à l'entrée

## Intention
Avant de partir, l'appli pose deux questions simples : **comment tu te déplaces** et **qui te raconte**. Tout le reste (rayon, longueur des récits, cadence, effets sonores) en découle, sans toucher aux réglages. Objectif : qu'un nouvel utilisateur comprenne en 10 secondes et que Thibaut n'ait plus à retoucher les réglages quand il passe du vélo à la voiture.

## Objectifs / non-objectifs
- Objectif : deux écrans de choix au lancement, mémorisés, modifiables depuis la carte en un geste.
- Objectif : des préréglages par déplacement qui pilotent rayon, niveau, délai entre récits.
- Objectif : un aperçu audio de 5 s par conteur avant de choisir.
- Non-objectif : changer le moteur de sortie, les récits ou la génération de contenu.
- Anti-objectif : un nouvel écran de réglages fouillis. Les réglages fins existent toujours mais passent sous « Avancé ».

## Contraintes
- Voix de Julien et effets sonores (scene.js) existants ; « dans la roue » et « moto derrière » n'ont de sens qu'avec un véhicule devant/derrière.
- Les MP3 sont en R2 ; l'aperçu audio doit marcher sans CORS (voix brute) et avec (effet).
- Réglages en localStorage `echappee.reglages` ; ne pas casser les réglages existants des utilisateurs.

## Approches envisagées
1. **Deux écrans plein format au lancement, tuiles** (retenu) : « Quelle sortie ? » (Vélo / Moto / Voiture / À pied) puis « Qui te raconte ? » (conteurs compatibles, bouton écouter). Clair, un geste par écran, bon pour montrer l'appli.
2. Un seul écran avec deux rangées de boutons : plus rapide mais plus chargé, l'aperçu audio y tient mal.
3. Garder l'écran Route et y ajouter un sélecteur « Vélo · Hélico » : le moins de travail, mais la question n'est plus posée d'abord — c'est précisément ce que Thibaut veut changer.

## Ce qui est décidé
- **Écran 1 « Quelle sortie ? »** : 4 grandes tuiles. Préréglages (mes choix, modifiables) :
  - À pied : rayon 150 m, niveau récit, pas de répit entre récits.
  - Vélo : rayon 450 m (actuel), niveau flash, auto.
  - Moto : rayon 700 m, niveau flash, répit détails 45 s.
  - Voiture : rayon 900 m, niveau flash, répit détails 60 s ; les lieux d'importance 1 (détails de ville) ne parlent pas.
- **Écran 2 « Qui te raconte ? »** : tuiles filtrées par déplacement, chacune avec « Écouter » (5 s, phrase d'accueil de Julien passée dans la scène) :
  - Voix seule (toujours), Hélico (toujours), Moto derrière (vélo, à pied), Dans la roue (vélo).
- Les deux choix sont mémorisés ; au lancement suivant on arrive **directement sur la carte**, avec un bandeau « Vélo · Hélico » en haut ; appuyer dessus rouvre l'écran 1.
- Un préréglage pose les valeurs dans `reglages` ; si l'utilisateur modifie ensuite un réglage fin, sa valeur prime jusqu'au prochain changement de déplacement.
- L'écran Réglages garde tout mais sous un titre « Avancé » ; « Point de vue du conteur » en disparaît (il est à l'écran 2).
- Nouveaux champs : `reglages.deplacement` (`pied|velo|moto|voiture`, défaut `velo` pour les anciens utilisateurs), `reglages.pointDeVue` déjà existant. Un ancien utilisateur sans `deplacement` voit l'écran 1 une fois.

## Laissé au constructeur
- Icônes des tuiles, couleurs, animation de transition.
- Exactement quelle brique sert d'aperçu (une phrase d'accueil courte existante).
- Tests Playwright : premier lancement → 2 écrans → carte ; relance → carte directe ; bandeau → écran 1 ; préréglage voiture → rayon 900 et détails muets.
