# Historique des versions

Le numéro affiché en bas de l'écran Réglages dit quelle version tourne sur le téléphone.

## 2.5.4 — 27 décembre 2026
- Le mode simulation n'apparaît plus ; il reste accessible pour les tests avec `?simulation=1` dans l'adresse.
- Localisation refusée : retour au bouton Départ, avec l'explication pour l'autoriser.
- Un utilisateur immobile entend le lieu où il se trouve dès l'arrivée du catalogue, sans attendre de bouger ; « Signal GPS faible » s'efface quand le signal revient.
- Message « aucun lieu » : le catalogue annoncé est à jour (Yvelines, Essonne, Pas-de-Calais).

## 2.5.3 — 25 décembre 2026
- La voix ne se présente plus au départ (« Je suis Julien. » / « Je suis Léa. » retirés).
- Les noms annoncés prennent leur article : « le bassin de Neptune », « la rue des Réservoirs », « l'hippodrome de Rambouillet » (687 lieux). Les communes restent sans article.
- Ces noms ont une nouvelle brique MP3 (`l-<id>-a`) ; tant qu'elle n'est pas en ligne, l'ancien enregistrement de Julien est joué, pas la synthèse.
- Correctif : quand un MP3 manquait avec un point de vue actif, le nom du lieu pouvait être dit deux fois.
- Un MP3 absent ne coupe plus l'effet du point de vue pour le reste de la sortie.

## 2.5.2 — 18 décembre 2026
- Point de vue : le bruit du transport (pales, moteur, pneus) ne s'entend plus que pendant qu'un audio du conteur joue ; silence complet entre deux histoires et quand la voix du téléphone parle. Il monte en 0,3 s et s'éteint en douceur.
- Pales de l'hélico ramenées à 6 %.

## 2.5.1 — 18 décembre 2026
- Voix : un seul réglage « Voix » — **Julien** (enregistrée, par défaut) ou **Léa** (synthèse du téléphone). Avec Léa, plus aucune brique MP3 : tout est dit par la même voix. Le champ « Nom de la voix » disparaît ; au départ la voix se présente : « Je suis Julien. » / « Je suis Léa. ».
- La suite d'une histoire (Flash → Récit du même lieu) enchaîne directement, sans redire le nom du lieu ni le côté.
- Correctif : si la règle CORS du serveur audio est incomplète (sans l'en-tête Range), les récits de Julien retombaient en synthèse après les briques. La vérification CORS fait maintenant la même requête qu'un lecteur audio, et un fichier refusé en CORS est relu tel quel avant tout repli sur la synthèse.

## 2.5.0 — 18 décembre 2026
- Au lancement, l'appli demande comment vous vous déplacez (à pied, vélo, moto, voiture) puis qui vous raconte (voix seule, hélico, moto derrière, dans la roue), avec un bouton « Écouter » de 5 s par conteur. Les réglages en découlent : rayon, longueur des récits, cadence, détails de ville muets en voiture. Un conteur incompatible avec le déplacement retombe sur la voix seule.
- Les deux choix sont mémorisés ; un bandeau « Vélo · Hélico » en haut de la carte permet de les changer sans couper la sortie.
- Les réglages fins passent sous « Avancé » ; le point de vue n'y figure plus.
- Tests : `npm test` (unitaires Node) et `tests/e2e/*.py` (parcours Playwright).

## 2.4.2 — 17 décembre 2026
- Correctif : avec un point de vue choisi mais sans règle CORS sur R2, tous les audios échouaient (voix de synthèse partout) et le nom du lieu se répétait en boucle. L'appli vérifie maintenant une fois si R2 répond en CORS ; sinon, la voix de Julien joue brute, sans traitement. Une erreur de lecture ne déclenche plus qu'une seule reprise.

## 2.4.1 — 16 décembre 2026
- **Rayon sur la carte** : la commande − / + du rayon de déclenchement est sur l'écran Route, posée sur la carte ; le cercle grandit ou rétrécit sous les yeux. Au départ la carte se cadre pour que le cercle tienne dedans ; elle ne se recadre ensuite que s'il déborde ou devient minuscule. Le curseur quitte les Réglages.

## 2.4.0 — 15 décembre 2026
- **Point de vue du conteur** (Réglages) : Aucun, Hélico, Moto ou Dans la roue. Un traitement appliqué à la lecture des MP3 de Julien — casque radio, pales et survol lent (un tour au plus par récit, départ aléatoire sur le cercle) ; moteur et voix criée derrière à gauche ; roue libre, souffle et voix proche derrière. Au casque. Sans effet sur la synthèse.
- Service worker v4 : les MP3 sont mis en cache en mode CORS pour pouvoir passer par la scène sonore. Nécessite une règle CORS sur le bucket R2 ; sans elle, la voix joue brute comme avant.

## 2.3.0 — 12 décembre 2026
- **Villes et zones denses** : chaque lieu a son rayon de déclenchement en base selon sa densité (120 m pour un hôtel particulier de Versailles, 450 m pour un village) ; le réglage « rayon » devient celui de la campagne et met les autres à l'échelle. Chaque lieu a une importance (1 détail, 2 ordinaire, 3 majeur) ; quand trois lieux ou plus attendent en même temps, seuls les importants se lancent d'eux-mêmes, et un détail ne s'enchaîne pas moins de 30 s après un récit. Les lieux écartés restent sur la carte, à écouter d'un toucher.
- Base : colonnes `importance` et `voisins_500m`, fonction `recalculer_densite()` (à relancer après l'ajout d'un département), RPC qui renvoient `importance`.

## 2.2.2 — 12 décembre 2026
- Dix secondes de respiration entre deux récits qui s'enchaînent (au lieu d'une seconde et demie) — retour de la sortie du 12 décembre.

## 2.2.1 — 8 décembre 2026
- La bienvenue est dite par le conteur dès le départ (adresse des MP3 connue d'avance, briques de bienvenue préchargées avant de parler).

## 2.2.0 — 8 décembre 2026
- **Tout dans la voix du conteur** : les amorces de côté, le nom de chaque lieu, les transitions, les annonces du prochain lieu, la proposition de suite et le message de bienvenue sont des « briques » enregistrées (MP3 sur R2 sous `briques/`), enchaînées avant le récit. Une brique absente est dite par la synthèse. Les formules à chiffres (distances, minutes) sont remplacées par des formules fixes.
- Cinq messages de bienvenue tirés au sort. Fluidité : phrases fixes et noms des 12 lieux proches préchargés, brique suivante chargée pendant la lecture, 80 ms entre deux briques ; le service worker garde tous les MP3 du conteur en cache (briques pour toujours, 400 derniers récits), donc zéro réseau sur ce qu'on a déjà entendu.
- Scripts : `voix.py --lot NOM --briques briques.json` produit les briques ; `envoi_audio.py --briques` les envoie.

## 2.1.0 — 8 décembre 2026
- **Voix du conteur** : quand un récit a un enregistrement (`audio_url`, MP3 sur Cloudflare R2), l'app le joue à la place de la synthèse. La transition, le côté et le nom du lieu restent dits par la voix du téléphone, puis le conteur enchaîne. Pause, reprise, passer, télécommande et progression fonctionnent sur le MP3 ; si le fichier ne charge pas, la synthèse lit le texte. Les MP3 des 12 lieux les plus proches sont mis en cache à l'avance. Réglage « Voix du conteur » pour revenir à la synthèse seule.

## 2.0.0 — 7 décembre 2026
- Nouvel écran Route : les onglets Route et Autour fusionnent. En haut, le choix du niveau (Flash · Récit · Passion) ; au centre, la scène du récit avec les commandes ; en dessous, la carte et la liste « Autour de vous ». Trois onglets : Route, Carnet, Réglages.
- Scène redessinée (carte sombre à dégradé, halo doré pendant la lecture, médaille du lieu dans le titre) ; lignes de la liste avec la médaille, la distance en chiffres Fraunces et l'état.

## 1.9.1 — 6 décembre 2026
- La voix annonce toujours le nom du lieu avant le récit (« À votre droite, le château d'Agnou. En 1570… »), avec l'article qui convient (« l'église Saint-Lubin », « la forêt de Rambouillet », « Davron »), sauf si le récit commence déjà par ce nom.

## 1.9.0 — 5 décembre 2026
- Voix : choix de la voix de synthèse dans Réglages (voix françaises du téléphone classées, les voix « en ligne » d'abord), bouton Essayer. Par défaut, la meilleure voix disponible (Google français en ligne sur Android).

## 1.8.0 — 5 décembre 2026
- Parcours : la trace de la sortie (un point tous les 25 m, conservée si l'appli se recharge) est dessinée en doré sur la carte Autour et sur une **mini-carte** de l'écran Route, qui suit la position ; les médailles entendues restent grisées derrière, les prochaines devant. Trace sur un calque HTML (canvas), indépendante du worker MapLibre. Mini-carte coupée en mode économie.

## 1.7.1 — 5 décembre 2026
- Message de bienvenue au départ (« Bienvenue sur Échappée… je suis Léa, et aujourd'hui nous traversons les Yvelines. Bonne route. ») ; département trouvé via geo.api.gouv.fr ; nom de la voix et activation dans Réglages ; les récits attendent la fin du message.

## 1.7.0 — 5 décembre 2026
- Transitions réécrites (`lib/transitions.js`, remplace `liaisons.js`) : entrée dans une commune, enchaînement par familles de lieux (sacré, château, village, nature, eau, culture, technique), distance ou temps depuis le dernier récit, long silence, premier récit de la sortie. Jamais deux fois la même formule dans une sortie, au plus deux idées et douze mots, et le silence une fois sur trois plutôt que de meubler.
- Annonces du prochain lieu plus variées, avec sa nature (« Prochaine histoire dans 1,2 km, un château. »).

## 1.6.0 — 4 décembre 2026
- « Continuer l'histoire » : après un Flash, la voix propose le récit plus long du même lieu (« La suite de l'histoire ? Bouton suivant. ») ; grand bouton sur l'écran Route, ou bouton suivant de la télécommande/casque. L'offre dure 90 s ou jusqu'au récit suivant. Réglage « Proposer la suite de l'histoire ».
- Script v2.20 : `--depuis-base` (ajoute un niveau au catalogue sans Wikipédia), niveau Récit réservé aux fiches riches (richesse ≥ 2).

## 1.5.0 — 4 décembre 2026
- Carte et liste Autour : les lieux dans un rayon de 12 km (250 max) s'affichent, en version légère (nom, commune, position, catégorie — ~16 Ko, rechargés tous les 2,5 km). Le moteur de récit garde ses 3 km avec textes complets.
- « Écouter » un lieu lointain charge son récit à la demande (`/api/place`).
- Base : fonctions `lieux_proches_leger` et `lieu_complet`.

## 1.4.1 — 4 décembre 2026
- Carte : fond OSM « Humanitaire » (plus pâle, moins chargé), désaturé et adouci par MapLibre pour faire ressortir les médailles.

## 1.4.0 — 4 décembre 2026
- Carte : une pression sur une médaille ouvre une bulle (nom, catégorie, commune, distance) avec un bouton « Écouter » ; le récit ne se lance plus au simple appui.

## 1.3.1 — 3 décembre 2026
- Carte : le cercle de déclenchement est dessiné en HTML (plus en couche vectorielle), car il restait invisible quand le worker de MapLibre ne se chargeait pas.
- Démarrage : l'attente du son silencieux et du maintien d'écran est bornée à 1,5 s (plus de blocage possible sur « Départ »).

## 1.3.0 — 3 décembre 2026
- Pictogrammes par catégorie (château, église, lac, rivière, forêt, parc, musée, gare, moulin, pont, village…) en médailles dorées sur la carte (le lieu en cours bat doucement, les lieux entendus passent en gris), et devant chaque nom dans la liste « Autour ». Dessins vectorisés depuis une planche d'icônes fournie par Thibaut.
- Rayon de déclenchement réglable (Réglages, curseur 200 m – 1,5 km, 450 m par défaut) ; la carte dessine ce cercle en pointillé doré autour de la position : un lieu se lance dès que son point entre dedans.
- Catégorie fine déduite du titre (lib/categories.js) : le premier mot-clé du titre décide, la famille du catalogue sert de repli.

## 1.2.1 — 3 décembre 2026
- Carte : tuiles OpenStreetMap France (Carto exige désormais une clé d'API, fond « API KEY REQUIRED »).

## 1.2.0 — 3 décembre 2026
- Carte : fond Carto Voyager (tuiles images). Les deux fonds précédents ne se chargeaient pas
  sur téléphone : le style vectoriel OpenFreeMap (erreur dans le style, rejeté par MapLibre),
  puis les tuiles OpenStreetMap officielles (requêtes refusées depuis un site tiers).
- Numéro de version visible dans Réglages.

## 1.1.0 — 2 décembre 2026
- Transitions du commentateur : liaisons entre lieux voisins (« Après le château, son église »),
  annonce du prochain lieu droit devant, anti-redite entre deux sites naturels proches.
- Catégorie par lieu dans le catalogue (village, château, église, nature, eau, monument, événement).
- Carte des lieux proches dans l'onglet Autour (MapLibre).
- Mode économie de batterie : carte désactivée, GPS en précision réduite, animations coupées.

## 1.0.0 — 1er décembre 2026
- L'app lit tout le catalogue Supabase (plus de lieux écrits en dur) et recharge les lieux en roulant.
- File d'attente, un lieu par sortie, « à venir », amorce « sur votre droite / gauche » selon le cap,
  repli automatique sur le niveau disponible.
- Mains libres : casque et télécommande Bluetooth, commandes sur l'écran verrouillé, anti-veille.
- Écrans Route, Autour, Carnet (source Wikipédia, signalement), Réglages.
- Service worker réseau d'abord ; ping quotidien pour que Supabase ne se mette plus en pause.

## 0.x — juillet à novembre 2026
- Prototype : 6 lieux en dur, voix du navigateur, mode direct Supabase.
