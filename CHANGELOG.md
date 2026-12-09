# Nouveautés

Chaque version est publiée automatiquement à chaque modification du dépôt et à chaque nouvelle version de RTTR.
La plus récente est en haut.

## 9 décembre 2026 — partie automatique : épées, boucliers et bière dans le même entrepôt

- Le jeu ne recrute un soldat que dans un entrepôt qui a à la fois une épée, un bouclier, de la bière et un
  assistant. « Partie automatique » rassemble maintenant ces trois marchandises au QG (ou, sans QG, dans l'entrepôt
  qui a le plus d'assistants) avec le réglage « stocker » des entrepôts, et remet les autres en réglage normal.
  Interrupteur sur `/config` (« Épées, boucliers et bière dans un même entrepôt »).
- `soldats().recrues` compte maintenant les recrues entrepôt par entrepôt (`recrues_si_regroupees` : si tout était
  au même endroit).
- Console : nouvelles fonctions `liste_entrepots()` et `stocker(x, y, marchandise, réglage)`.

## 9 décembre 2026 — carrières à 0 % sans pierres : démolition corrigée

- Le jeu vérifie maintenant toutes les 5 s (temps de jeu) les carrières : une carrière avec son tailleur de pierre,
  à 0 % et sans aucune pierre dans son rayon de travail est démolie. Cela marche aussi pour les carrières déjà vides
  avant la mise à jour (parties sauvegardées) et quand les dernières pierres sont prises par une autre carrière.
  Toujours désactivable avec « Démolitions automatiques » sur `/config`.

## 9 décembre 2026 — carrières vides démolies automatiquement

- Une carrière qui n'a plus de pierres à portée (0 %, message « plus de pierres à portée ») est maintenant démolie
  automatiquement, comme les mines épuisées : le tailleur de pierre sert ailleurs. L'interrupteur « Démolitions
  automatiques » de `/config` l'empêche.

## 9 décembre 2026 — touche D : distribution des ressources

- En partie, la touche **D** ouvre ou referme la fenêtre « Distribution des ressources ». Pendant un replay, elle
  affiche ou masque toujours le brouillard de guerre. Ajoutée aussi à l'aide du clavier du jeu (F8).

## 9 décembre 2026 — pages au style du jeu : corrections

- Le cadre des fenêtres est fermé en bas (la barre du bas va jusqu'aux coins) et le fond de bois va jusqu'aux bords.
- Texte secondaire plus clair, bien lisible sur le fond.
- Étiquettes (« À prévoir », numéros des priorités, états des chaînes) nettes : plus d'ombre noire sous leur texte.
- Tableau de bord : tout le texte a la même couleur que le reste de la page (les lignes grisées de la distribution
  des ressources étaient peu lisibles) ; le texte des graphiques est net (contour noir fin au lieu d'une ombre floue).
- Les images du thème sont reprises une fois depuis le jeu (au prochain chargement d'une partie).
- **Cycle jour/nuit retiré** : l'option n'avait aucun effet visible dans le jeu. Les parties sauvegardées avec
  cette option se chargent toujours (le jeu l'ignore).

## 8 décembre 2026 — cycle jour/nuit

- Nouvelle option de partie **Day/night cycle** (fenêtre des addons, avant la partie) : la carte
  s'assombrit la nuit, avec un coucher et un lever de soleil orangés. Journée de 10 min, 20 min, 40 min ou 1 h de
  jeu ; la partie commence le matin. Seul l'affichage change : rien n'est ralenti la nuit. Désactivée par défaut.

## 8 décembre 2026 — message d'accueil et port du serveur

- `/admin`, nouvel onglet **Serveur** :
  - un **message d'accueil**, affiché dans une fenêtre à chaque joueur qui ouvre le jeu (aussi
    `serve.py --welcome "Texte"`) ;
  - le **port d'écoute** du serveur, changé tout de suite (la page d'administration suit la nouvelle adresse) ou au
    prochain démarrage. `--port` au lancement reste prioritaire.

## 8 décembre 2026 — administration complète du serveur

- `/admin`, onglet **En ligne** : les joueurs connectés avec leur adresse IP, leur navigateur, leur version du jeu,
  la durée et l'heure de leur connexion, leur dernière activité ; boutons pour les **déconnecter** ou les
  **bannir** (durée, raison, adresse IP). Adresses IP bannies : plus aucun accès au serveur.
- Onglet **Joueurs** : créer, modifier (nom, mot de passe, administrateur, espace), bannir, supprimer un compte ;
  historique de ses connexions (IP, navigateur, version), ses parties, ses sauvegardes et replays (téléchargement).
- Onglet **Journaux** : connexions, fichiers envoyés et leur taille, téléchargements, actions des administrateurs,
  requêtes HTTP, espace disque par joueur.
- Onglet **Téléchargement** et option `serve.py --download FICHIER` : un fichier à télécharger proposé sur la page
  d'accueil du jeu.
- La page du jeu signale au serveur, toutes les minutes, que le joueur est en ligne et avec quelle version ; elle
  prévient le joueur s'il a été déconnecté.

## 8 décembre 2026 — serveur MCP : un agent peut contrôler la partie

- `python3 serve.py --mcp` ouvre un serveur [MCP](https://modelcontextprotocol.io) sur `/mcp` (protégé par un jeton
  secret affiché au démarrage) : un agent IA (Claude Code, Claude Desktop…) peut jouer avec les commandes de la
  console de programmation (carte, stocks, construire, routes, attaques…).
- Le joueur l'autorise sur `/config` (« Contrôle par un agent (MCP) »), qui affiche aussi les dernières commandes de
  l'agent. Voir le README, section « Contrôle par un agent (MCP) ».

## 8 décembre 2026 — pages au style du jeu original

- Les pages `/config`, tableau de bord (stats), `/admin` et graphiques prennent le style de Settlers II : cadres et
  barres de titre des fenêtres du jeu, fond de bois, boutons et cases à cocher du jeu, texte jaune ; icônes des
  marchandises et des bâtiments dans le tableau de bord (stocks, chaînes de production).
- Les images viennent de **vos propres fichiers du jeu** : l'onglet du jeu les extrait une fois, dès qu'une partie est
  chargée, et les garde dans ce navigateur. Avant cela, les pages ont déjà les couleurs du jeu, sans les images.

## 8 décembre 2026 — interrupteur des démolitions automatiques

- `/config`, section Économie : nouvel interrupteur « Démolitions automatiques ». Désactivé, plus aucun bâtiment
  n'est démoli tout seul : ni par le script (bûcherons et fermes à 0 %, carrières vides), ni par le jeu (mines
  épuisées, puits taris quand l'option du jeu « Démolir les bâtiments sans ressources » est activée).
  Pris en compte en quelques secondes, pendant la partie.

## 8 décembre 2026 — la bulle au survol a le style des fenêtres du jeu

- La bulle au survol d'un bâtiment est maintenant dessinée par le jeu avec ses propres images : cadre et barre de
  titre des fenêtres, fond de bois, police du jeu, icônes des marchandises dans leurs emplacements (sombres quand ils
  sont vides), comme dans la fenêtre du bâtiment ; barre de productivité du jeu ; soldats par grade et pièces d'or
  pour les bâtiments militaires ; grille des stocks pour les entrepôts. Elle reste sous les fenêtres ouvertes.

## 7 décembre 2026 — bulle au survol des bâtiments

- En laissant la souris un instant sur un bâtiment, une bulle indique ses ressources : marchandises en stock sur les
  places (farine 3/6, eau 0/6…), ce qu'il produit, sa productivité et s'il manque l'ouvrier ; pour un chantier, les
  planches et pierres livrées ; pour un bâtiment militaire, ses soldats et pièces d'or ; pour un entrepôt ou le QG,
  ses principaux stocks. Les valeurs à zéro sont en rouge. À désactiver sur `/config` (« Bulle au survol »).

## 7 décembre 2026 — emplacements conseillés sur la carte

- Nouveau bouton **📍** en haut à droite du jeu (et section « Emplacements conseillés » de `/config`) : l'icône de
  chaque bâtiment est dessinée sur la carte, à l'endroit idéal pour le construire. Ferme : le plus de place pour les
  champs, jamais près d'un forestier ; bûcheron : le plus d'arbres à portée ; forestier : loin des fermes, près des
  bûcherons ; carrière : le plus de pierres ; pêcherie : le plus de poisson ; mines : sur les panneaux des géologues ;
  bâtiment militaire : le plus de terres gagnées ; scierie, moulin, boulangerie, fonderie… : près d'un entrepôt et de
  leurs fournisseurs, sans gâcher une grande place. Cadre doré : le meilleur ; numérotés : les suivants (1 à 3 par
  bâtiment), recalculés toutes les 8 secondes.
- Console : nouvelle fonction `meilleures_places(type, n)`.

## 7 décembre 2026 — bouton 👁 sur le jeu

- Nouveau bouton **👁** en haut à droite du jeu : affiche ou masque d'un clic le panneau de données par-dessus le
  jeu (le contenu du panneau se choisit sur `/config`).

## 7 décembre 2026 — réglages à la volée (`/config`)

- Nouvelle page **Réglages à la volée** (`/config`, bouton ⚙ pendant la partie) : activer ou désactiver chaque
  partie de la « Partie automatique » pendant qu'elle tourne (pause, agrandissement, mines, attaques, routes…), régler
  quelques nombres (durée d'un tour, chantiers à la fois, bord du territoire, soldats pour attaquer), changer les
  réglages militaires du jeu, et voir ce que fait le programme de la console.
- **Panneau par-dessus le jeu**, à activer sur `/config` : matériaux, nourriture, métaux, armée, ennemis et programme
  en cours, dans le coin de son choix.
- Console : nouvelles fonctions `option(nom, défaut)` (lire un réglage de `/config`) et `statut(nom, valeur)`
  (afficher une information sur `/config` et sur le jeu) ; bouton « ⚙ Réglages ».

## 7 décembre 2026 — console : montagnes épuisées, document de stratégie

- Nouvelle fonction `nettoyer_montagne(x, y, rayon)` : supprime nos routes sur la montagne et les drapeaux qui ne
  servent à aucun bâtiment.
- « Partie automatique » : quand toutes les mines d'une montagne sont détruites, toutes les routes de cette montagne
  sont supprimées, 2 géologues y reviennent, puis les nouvelles mines sont construites partout où c'est possible.
- Nouveau document [STRATEGIE-PARTIE-AUTOMATIQUE.md](STRATEGIE-PARTIE-AUTOMATIQUE.md) : la stratégie du script, point
  par point.

## 6 décembre 2026 — console : attaques et bord du territoire libre

- Nouvelle fonction `cibles()` : les bâtiments ennemis visibles qu'on peut attaquer, avec le nombre de nos soldats
  qui peuvent y aller.
- Nouvelle fonction `reserve_bord(n)` : les n cases au bord du territoire (côté terres sans maître, pas l'eau) restent
  libres : seuls les bâtiments militaires, les mines, les catapultes et les tours d'observation peuvent y être
  construits, pour pouvoir s'agrandir.
- « Partie automatique » garde 3 cases libres au bord du territoire, et n'attaque l'ennemi que si l'armée est
  suffisante (au moins 5 soldats en réserve, pas de pénurie) et l'économie solide (toutes les priorités en place,
  planches, pierres, nourriture, armurerie, brasserie et fonderie qui tournent) : une attaque à la fois, sur le
  bâtiment où nos soldats sont assez nombreux.

## 6 décembre 2026 — console : soldats pour les bâtiments militaires

- Nouvelle fonction `soldats()` : soldats libres dans les entrepôts, recrues possibles (assistants, bière, épées,
  boucliers), chantiers militaires et soldats de chaque bâtiment militaire.
- « Partie automatique » ne construit plus de bâtiment militaire (agrandissement, forteresses, frontières) sans
  soldat libre pour l'occuper. Le recrutement est toujours au maximum. Quand il n'y a plus de soldat libre,
  l'intérieur ne garde qu'un soldat et les autres partent occuper les bâtiments vides et les frontières ; la bière
  (dès la priorité 2) et les armes passent en priorité.

## 6 décembre 2026 — console : priorités de la partie automatique

- « Partie automatique » avance par étapes : 1. la filière du bois (et de la pierre), 2. la nourriture (fermes,
  moulin, boulangerie, puits, cochons et abattoir), 3. les mines (géologues, mines, fonderie, armurerie), 4. tout pour
  l'armée (recrutement au maximum, deux armureries et brasseries, fer et charbon vers les armes, monnaie). Une étape
  commence quand la précédente est en place ; les étapes déjà en place restent entretenues.

## 6 décembre 2026 — console : routes à l'écart des champs, fermes improductives

- Les routes construites par la console (relier, raccourcis, routes directes, routes de secours) passent à l'écart
  des champs des fermes (2 cases autour) quand un autre chemin existe, et `drapeaux_route` ne pose plus de drapeau
  dans les champs. « Partie automatique » retire aussi les bouts de route en cul-de-sac qui traversent des champs.
- Une ferme restée à 0 % pendant 6 minutes avec son fermier est démolie, et plus jamais une ferme n'est construite à
  cet endroit (gardé dans le navigateur pour cette carte, aussi pour les parties suivantes).
- Nouvelles fonctions `sauver(nom, valeur)` et `charger(nom, défaut)` : garder des valeurs d'une partie à l'autre
  sur la même carte. `liste_drapeaux()` donne aussi `dans_champs`.

## 6 décembre 2026 — console : assez de fermes pour toute l'industrie du blé

- « Partie automatique » construit des fermes en priorité, partout où il y a de la place pour les champs dans le
  territoire (loin des forestiers et des autres fermes) : assez pour tous ceux qui consomment du blé (2 par moulin,
  1 par brasserie, 2 par porcherie, 1 par charbonnier), une de plus quand le stock de blé baisse, 16 au plus.
- Quand il n'y a plus de place pour une ferme, le programme le dit et s'agrandit.

## 4 décembre 2026 — console : routes coupées reliées automatiquement

- « Partie automatique » relie automatiquement les routes qui ne rejoignent plus aucun entrepôt (après une
  démolition, par exemple), d'abord celles qui portent des marchandises.
- Nouvelle fonction `drapeaux_isoles()` ; `liste_drapeaux()` donne aussi `relie`.

## 4 décembre 2026 — console : armée, forteresses intérieures, routes du territoire, montagnes épuisées

- « Partie automatique » : dès qu'on voit des ennemis, recrutement au maximum, plus de soldats dans les bâtiments
  (réglages militaires du jeu), deux armureries, brasseries et fonderies, plus de blé vers la bière.
- Des forteresses aussi au milieu du territoire (là où il n'y en a pas à moins de 14 cases).
- Les points importants d'un grand territoire (bâtiments militaires, entrepôts, QG) sont reliés par des routes
  directes quand le chemin fait un grand détour ou qu'ils ne sont pas reliés.
- Nourriture des mines répartie selon la matière qui manque (stock comparé à un stock voulu).
- Drapeaux des géologues retirés après leur passage pour laisser la place aux mines ; quand toutes les mines d'une
  montagne sont épuisées, de nouveaux géologues y retournent.
- Nouvelles fonctions `ennemis()`, `militaire()`, `regler_militaire(nom, valeur)`, `relier_directement(a, b)`.

## 4 décembre 2026 — console : répartition des marchandises en temps réel, viande, forestiers loin des fermes

- « Partie automatique » règle en temps réel la répartition des marchandises (comme la fenêtre Répartition du jeu)
  selon ce qui manque : blé et eau entre moulin, brasserie et cochons ; fer et planches vers l'atelier quand des
  ouvriers attendent un outil, sinon vers l'armurerie ; charbon entre fonderie et armurerie ; nourriture vers la mine
  dont le produit manque.
- Jamais de forestier près d'une ferme (9 cases au moins) ; un forestier trop près d'une ferme est démoli, et les
  fermes ne se construisent pas près des forestiers.
- Viande : ferme de cochons dès 2 fermes, puis abattoir (la boucherie) ; d'autres quand les cochons s'entassent ou
  que la viande manque.
- Nouvelles fonctions `repartition()` et `repartir(marchandise, bâtiment, valeur)` ; `places(type, x, y, rayon, n)`
  peut rendre jusqu'à 300 places.

## 4 décembre 2026 — console : forêts, frontières, entrepôts, monnaie

- « Partie automatique » met des bûcherons dans toutes les forêts du territoire (2 dans les grandes) et démolit
  ceux qui restent à 0 % (plus d'arbres à portée, ou 3 minutes à 0 %).
- Hôtel des monnaies dès qu'il y a de l'or.
- Frontières sécurisées face à l'ennemi : forteresse (ou tour de guet) là où l'ennemi est le plus proche, puis une
  catapulte à côté de chaque forteresse qui voit l'ennemi.
- Entrepôts aux points stratégiques : un entrepôt au milieu des bâtiments qui sont à plus de 14 cases de tout
  entrepôt.
- Nouvelle fonction `forets(n)`.

## 4 décembre 2026 — console : outils en priorité, industrie, pêcheries au bord de la mer

- « Partie automatique » commande en priorité à l'atelier les outils qui manquent pour former les ouvriers des
  bâtiments qui ne travaillent pas (pioches pour les mines, faux pour les fermes…), et construit un atelier s'il n'y
  en a pas.
- Dès qu'il y a une mine de fer ou de charbon : fonderie, armurerie et atelier en même temps.
- Pêcheries seulement au bord de la mer, plus au bord des lacs.
- Nouvelles fonctions : `sans_ouvrier()`, `commander_outil(nom, n)`, `outils_commandes()`, `mer(x, y)`,
  `etendue_eau(x, y)`.

## 4 décembre 2026 — console : aliments surveillés et économie des soldats

- « Partie automatique » surveille les aliments : blé qui manque → ferme, blé en trop → moulin, farine qui manque →
  moulin, farine en trop → boulangerie, eau qui manque → puits ; pêcherie, chasseur, porcherie et abattoir pour
  nourrir les mineurs.
- Toute l'économie des soldats (bière + épée + bouclier) : brasserie, fonderie, armurerie, atelier (outils et arcs),
  charbonnier s'il n'y a pas de mine de charbon, monnaie pour les promotions.
- Deux minutes d'attente entre deux bâtiments du même type, le temps que le premier travaille ; un état des stocks
  (aliments, métaux, armes, soldats) tous les 10 tours.

## 4 décembre 2026 — console : éclaireur avant chaque agrandissement, toutes les mines et carrières

- « Partie automatique » envoie un éclaireur vers l'endroit visé avant **chaque** agrandissement, et construit le
  bâtiment militaire 30 s plus tard, une fois la zone explorée (s'il n'y a ni éclaireur ni arc, il le dit et
  s'agrandit sans exploration).
- Mines : une mine sur chaque panneau de gisement où la place le permet (plus seulement une par type dans un rayon
  de 4 cases), et deux géologues par tour vers les montagnes pas encore explorées.
- Carrières : sur tous les gisements de pierres découverts, à chaque tour, sans être bloquées par les autres
  chantiers en cours.

## 4 décembre 2026 — console : l'économie d'abord, éclaireurs, carrières et routes optimisées

- « Partie automatique » ne s'agrandit plus à tout prix : l'économie d'abord (bûcherons, forestiers, carrières,
  scierie, pêcherie pour les mineurs selon les stocks), puis des bâtiments militaires seulement quand les stocks de
  planches et de pierres le permettent, ou quand la place manque.
- Avant de s'agrandir, le programme envoie des **éclaireurs** vers les zones encore inconnues et ne s'étend que vers
  les zones explorées qui valent le coup (terre, arbres, pierres, montagnes), jamais vers une impasse (eau, bord de
  carte, ennemi).
- **Carrières** sur chaque gisement de pierres découvert : une, ou deux si le gisement est gros.
- **Réseau de routes optimisé en temps réel** : routes de secours autour des drapeaux encombrés, raccourcis là où les
  marchandises font un grand détour, drapeaux sur toutes les routes.
- Nouvelles fonctions : `sonder(x, y, rayon)`, `gisements_pierres()`, `liste_drapeaux()`, `bouchons(n)`,
  `raccourci(x, y, rayon, gain, ratio)`.

## 4 décembre 2026 — console : fenêtres d'information, toutes les mines, carrières vides

- Case **« fermer les fenêtres d'info »** (cochée par défaut) : les messages de mission des campagnes (qui mettent le
  jeu en pause) et les boîtes « OK » sont fermés tout seuls ; leur texte est recopié dans la sortie de la console.
  Les fenêtres qui posent une question ne sont jamais fermées. Fonctions `fenetre()` et `fermer_fenetre()`.
- `panneaux()` sans position : tous les panneaux des géologues de votre territoire.
- Nouvelle fonction `carrieres_vides()` : carrières terminées qui n'ont plus de pierres à portée. `info(x, y)` donne
  aussi `epuise` et `portee`.
- « Partie automatique » construit une mine du bon type sur chaque gisement découvert (pas seulement deux par tour),
  démolit les carrières vides et ferme les fenêtres d'information.

## 4 décembre 2026 — console : partie automatique, montagnes et mines

- Nouvel exemple **« Partie automatique »** : scierie à côté du QG, 2 bûcherons là où il y a le plus d'arbres,
  forestier, 2 fermes là où il y a de la place pour les champs, moulin, boulangerie et puits, puis en boucle :
  bâtiments militaires au bord du territoire, géologues dans les montagnes et mine du bon type sur leurs panneaux.
- Nouvelles fonctions `places_bord("baraque")` (places au bord du territoire, les plus loin du QG d'abord),
  `montagnes(x, y, rayon)` (où poser un drapeau pour un géologue) et `panneaux(x, y, rayon)` (ressources trouvées par
  les géologues, avec leur quantité). `info(x, y)` donne aussi `panneau` et `quantite`.

## 4 décembre 2026 — console : bibliothèque de fonctions de base

- L'exemple **« Mes fonctions »** devient une bibliothèque complète à reprendre avec `utiliser("Mes fonctions")` :
  construire et relier (`poser`, `poser_pres`, `poser_qg`, `poser_riche` près des arbres ou des pierres,
  `poser_loin` pour agrandir le territoire, `avoir("bûcheron", 3)`), compter (`total`, `absent`), routes
  (`relier_tout`), économie (`manque`, `rapport`, `improductifs`), positions (`plus_proche`, `plus_loin`) et
  `prospecter`.

## 4 décembre 2026 — console : vos fonctions réutilisables, commenter des lignes

- Les **fonctions** (`fonction nom(…) … fin`) et les variables d'un programme restent utilisables dans la ligne de
  commande `>` après son exécution. `fonctions()` les liste.
- `utiliser("Mes fonctions")` exécute un autre de vos programmes au début du programme en cours : ses fonctions
  deviennent disponibles. Nouvel exemple « Mes fonctions » (poser, poser_pres, poser_riche).
- Bouton **# Commenter** (et Ctrl+/ ou Ctrl+:) : met en commentaire les lignes sélectionnées, ou les remet.

## 4 décembre 2026 — console : des drapeaux sur les routes

- Nouvelle fonction `drapeaux_route(x, y)` : pose des drapeaux partout où c'est possible (au mieux tous les deux
  pas) sur les routes qui partent de ce drapeau ou bâtiment. Sans position, `drapeaux_route()` le fait sur toutes vos
  routes. Plus de drapeaux, c'est plus de porteurs et un transport plus rapide.

## 4 décembre 2026 — console : bâtiments pas encore débloqués

- Sur les cartes et campagnes qui débloquent les bâtiments au fur et à mesure, `chercher_place` et `places` disent
  maintenant « … n'est pas encore disponible dans cette partie » au lieu de « aucune place ».
- Nouvelles fonctions `disponible("forestier")` (vrai si le bâtiment est débloqué) et `batiments_disponibles()`.
- Nouvel exemple « Début de partie » : scierie, 2 bûcherons près des arbres et forestier, reliés au QG.

## 4 décembre 2026 — console : messages plus clairs quand il n'y a pas de place

- `construire`, `drapeau`, `route`, `relier`… avec une position qui vaut `rien` (le plus souvent : `chercher_place`
  n'a trouvé aucune place) ne font plus s'arrêter le programme : elles renvoient `faux` et expliquent pourquoi.
- `chercher_place` signale quand elle ne trouve aucune place dans le rayon demandé.
- Les messages d'erreur sur les positions donnent le bon exemple d'appel (`construire("scierie", 12, 34)`).

## 4 décembre 2026 — console : `relier` corrigé

- `relier(x, y)` construit maintenant bien la route : un bâtiment neuf était pris pour « déjà relié » (le jeu le
  joint à son drapeau par un petit bout de route). La console vérifie désormais que le drapeau rejoint un entrepôt
  par les routes, et relie au drapeau le plus proche qui y est relié.
- `info(x, y)` d'un drapeau indique `.relie` : vrai s'il est relié à un entrepôt.

## 4 décembre 2026 — console de programmation

- Nouvelle page **Console de programmation** (`/console`, ou le bouton **`>_`** pendant la partie) : un petit
  langage en français pour **programmer la partie**. Placer des bâtiments, des drapeaux et des routes (le chemin est
  trouvé tout seul), relier un bâtiment au réseau, démolir, lire les stocks et les bâtiments, chercher la place libre
  la plus proche… avec des conditions (`si … alors … fin`), des boucles (`pour`, `tant que`, `répéter`) et des
  fonctions. Tout s'exécute en direct dans la partie, comme si vous cliquiez.
- Éditeur avec coloration et numéros de ligne, ligne en cours surlignée, erreurs expliquées en français, programmes
  gardés dans le navigateur, exemples prêts à lancer, et une ligne de commande pour agir tout de suite.
- **Mini-carte** de la partie dans la console : un clic insère les coordonnées du point dans le programme, Maj+clic
  centre la vue du jeu dessus ; `curseur()` donne le point sous la souris dans le jeu.

## 2 décembre 2026 — bâtiments inoccupés, pas de conseils sur la pierre sans pierre

- Nouvelle carte **Bâtiments inoccupés** (tableau de bord) : pour chaque bâtiment sans ouvrier, la raison et la
  correction. Le plus souvent il manque l'outil du métier : la page dit lequel et le réglage à faire, par exemple
  « Fenêtre Outils › Pioche : 2 → 10, et commandez-en 1 ». Elle signale aussi un atelier sans fer ou sans planches,
  un atelier à construire, le manque d'assistants, ou un ouvrier qui ne peut pas venir (route).
- **Pas de pierre sur la partie explorée** (ni rochers, ni granite trouvé par un géologue) : plus de conseils,
  d'alertes ni de chaîne de production sur la pierre.
- Le nom de la fenêtre du jeu est maintenant écrit comme dans le jeu : « Distribution des ressources ».

## 2 décembre 2026 — icônes d'onglet

- Chaque page a son **icône dans l'onglet** du navigateur : le jeu (une maison), le tableau de bord (des barres),
  les statistiques du serveur `/admin` (un engrenage) et les graphiques `/graphs` (une courbe).

## 2 décembre 2026 — mines épuisées détruites, écran de lancement épuré

- **Mines épuisées détruites automatiquement** : quand une de vos mines n'a plus de minerai, le jeu la détruit
  tout seul (le mineur et sa nourriture servent ailleurs). Pensez au géologue pour en trouver une nouvelle.
- Nouvelle carte **Mines épuisées** dans le tableau de bord : nombre de mines détruites dans la partie, par type
  (or, fer, charbon, granite) à côté des mines en service, et les dernières avec leur position et le moment.
- **Écran de lancement épuré** : seulement l'essentiel (choisir les fichiers, puis « Jouer »). Les sauvegardes,
  le pack d'images et le changement de fichiers sont dans « Options », l'aide et les commandes dans
  « Aide et commandes ».

## 2 décembre 2026 — tableau de bord : pourquoi ça ne produit pas, distribution idéale

- **Pourquoi ça ne produit pas** (tableau de bord) : pour chaque bâtiment peu productif, la cause exacte. Par exemple, la
  porcherie ne reçoit pas d'eau alors qu'il y en a en stock, une matière absente des entrepôts, des routes trop
  longues, des arbres ou un filon épuisés. Avec le réglage à faire, par exemple « Distribution des ressources ›
  Eau › Porcherie : 2 → 6 ».
- **Distribution des ressources idéale** (tableau de bord) : pour chaque onglet de la fenêtre du jeu, vos réglages,
  la valeur idéale à cet instant et l'écart. Les écarts importants remontent dans les priorités.
- **Écran de lancement** : la version de RTTR et des patchs est affichée tout en haut, avec ce journal des
  nouveautés (bouton « Nouveautés »).
- Le jeu exporte maintenant le contenu de chaque bâtiment (matières en attente) et la distribution appliquée.

## 2 décembre 2026 — tableau de bord de la partie (2ᵉ écran)

- Nouveau **tableau de bord** à ouvrir sur un deuxième écran (bouton 📊 pendant la partie) : priorités de
  construction, alertes de stock avec épuisement estimé, chaînes de production complètes ou non (« Il manque : … »),
  stocks et graphiques.
- La **version** est affichée sur l'écran de lancement.
- `serve.py` installe tout seul les nouvelles versions (au démarrage, puis toutes les 6 heures).

## 2 décembre 2026 — confort de jeu

- **Maj+M** coupe ou rétablit le son.
- Avec une souris, le jeu **capture le pointeur** au premier clic (Échap le libère) : le curseur se place sur l'icône
  par défaut (par exemple la construction d'une route sur un drapeau), comme dans la version de bureau.
- Le **défilement de la carte** au clic droit ne s'emballe plus.
- La partie **continue en arrière-plan** quand l'onglet n'est plus affiché.
- Fusion des **comptes joueurs** (sauvegardes sur le serveur), de la page **/admin** et des **packs d'images**.

## 1ᵉʳ décembre 2026 — mobile et plein écran

- **Plein écran** (bouton ⛶), et jeu adapté à la taille et à la forme de l'écran.
- Import des fichiers de Settlers II depuis une **archive .zip** (téléphones et tablettes), avec des boutons qui
  fonctionnent aussi sur Firefox pour Android.
- **Publication automatique** : compilation et release à chaque nouvelle version de RTTR, avec une notification.

## 1ᵉʳ décembre 2026 — corrections graphiques

- Terrain noir, plantage « null function » et bandes de couleur sur le terrain corrigés.
- Les parties solo fonctionnent (serveur de jeu local dans la page).

## 30 novembre 2026 — première version

- Return to the Roots compilé en WebAssembly et jouable dans le navigateur, avec les fichiers de votre Settlers II
  Gold Edition.
