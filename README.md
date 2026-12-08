# RTTR WebAssembly

Return to the Roots ([s25client](https://github.com/Return-To-The-Roots/s25client)), le remake libre de
*The Settlers II*, compilé en **WebAssembly** pour être joué directement dans un navigateur.

Ce dépôt ne contient pas une copie du jeu. Il contient :

- les **patchs** qui adaptent RTTR au navigateur (`patches/`) ;
- un **script de compilation** (`build.sh`) qui récupère RTTR sur le dépôt officiel, à la version de votre
  choix, applique les patchs et produit un dossier prêt à mettre sur un serveur web ;
- la **page de lancement** (`web/index.html`) et les outils d'empaquetage (`tools/`).

> Il faut les fichiers d'une installation originale de **The Settlers II Gold Edition** (en vente sur GOG.com
> et l'Ubisoft Store) pour jouer. Ils ne sont pas fournis.

---

## Démarrage rapide

```bash
git clone https://github.com/MrP1xel/RTTR_webassembly.git
cd RTTR_webassembly
./build.sh
python3 -m http.server -d dist 8080
```

Puis ouvrez <http://localhost:8080/>, choisissez le dossier d'installation de Settlers II (ou une archive `.zip` de ce dossier), et cliquez sur
**Jouer**.

---

## Le script `build.sh`

### Ce qu'il fait

1. Vérifie les outils nécessaires.
2. Installe Emscripten (emsdk) dans `work/emsdk` si `emcc` n'est pas déjà disponible.
3. Clone RTTR (avec ses sous-modules) dans `work/s25client`, à la version demandée.
4. Applique les patchs de `patches/libutil` au sous-module `external/libutil`, puis ceux de
   `patches/s25client` au jeu.
5. Compile Boost 1.86 et Lua 5.4 pour WebAssembly dans `work/deps` (une seule fois, réutilisés ensuite).
6. Compile le jeu dans `work/build`.
7. Assemble le dossier final `dist/`.

La première compilation prend 20 à 40 minutes selon la machine (surtout Boost). Les suivantes sont bien plus
rapides.

### Prérequis

Linux (ou WSL sous Windows) avec :

```bash
sudo apt install git cmake ninja-build python3 curl xz-utils gettext
```

Emscripten est installé automatiquement. Si vous avez déjà un emsdk activé (`source emsdk_env.sh`), il est
utilisé tel quel (version testée : **7.0.1**).

### Options

| Option | Rôle | Défaut |
|---|---|---|
| `--ref REF` | Version de RTTR : branche, tag ou commit | `master` |
| `--repo URL` | Dépôt RTTR à utiliser (un fork, par exemple) | dépôt officiel |
| `--work DIR` | Dossier de travail (sources, dépendances, compilation) | `./work` |
| `--out DIR` | Dossier final à héberger | `./dist` |
| `--encoding binary\|base64` | Format des morceaux de données (voir « Héberger ») | `binary` |
| `--emsdk VERSION` | Version d'Emscripten installée si `emcc` est absent | `7.0.1` |
| `--ports-from-git` | Récupère SDL2, SDL2_mixer, zlib et bzip2 par `git clone` (réseaux qui bloquent les archives GitHub) | désactivé |
| `--clean` | Repart de sources RTTR et d'un dossier de compilation propres | désactivé |

### Exemples

```bash
./build.sh                                   # dernière version de développement de RTTR
./build.sh --ref <branche|tag|commit>        # une autre version de RTTR (si les patchs s'y appliquent)
./build.sh --ref ae98f3f4                    # un commit précis
./build.sh --clean --out /var/www/rttr       # recompilation propre, directement dans le dossier du site
```

> Les patchs visent la branche de développement de RTTR (`master`). La dernière release officielle (v0.9.5)
> date de 2022 et est trop ancienne : le script s'arrête avec un message clair si les patchs ne s'appliquent
> pas à la version demandée.

### Résultat (`dist/`)

| Fichier | Contenu |
|---|---|
| `index.html` | Page de lancement (choix des fichiers S2, chargement, démarrage) |
| `stats.html` | Tableau de bord de la partie (2ᵉ écran) |
| `console.html`, `rttr-script.js` | Console de programmation (`/console`) et son langage |
| `config.html`, `rttr-hud.js` | Réglages à la volée (`/config`) et données affichées par-dessus le jeu |
| `rttr-theme.js` | Style du jeu original pour les pages (cadres, bois, boutons, icônes), tiré des fichiers du jeu du joueur |
| `s25client.js`, `s25client.wasm` | Le moteur du jeu (~7 Mo) |
| `data/manifest.json`, `data/part*.bin` | Données RTTR (cartes, musiques, traductions, ~100 Mo) compressées et découpées (~29 Mo) |
| `VERSION.txt` | Commit de RTTR compilé |
| `CHANGELOG.md` | Journal des nouveautés, affiché par le bouton « Nouveautés » de l'écran de lancement |

---

## Automatisation (GitHub Actions)

Le workflow `.github/workflows/build.yml` exécute `build.sh` sur les serveurs de GitHub, sans rien installer
chez vous.

| Quand | Ce qui se passe |
|---|---|
| À chaque modification du dépôt (patchs, scripts, page) sur `main` | Compilation de RTTR `master` |
| Chaque jour à 4 h 24 UTC (5 h 24 à Paris en hiver, 6 h 24 en été) | Vérifie le dépôt officiel de RTTR. **S'il a de nouveaux commits** : compilation et publication automatiques. Si les patchs ne s'appliquent plus, une issue est ouverte (vous recevez un e-mail) |
| À la demande : onglet **Actions** → *Build RTTR WebAssembly* → **Run workflow** | Compilation de la version de RTTR de votre choix (branche, tag ou commit) |

### Publication automatique

À chaque nouvelle version de RTTR, sans aucune intervention :

1. le workflow détecte les nouveaux commits de RTTR (vérification **une fois par jour**, à 4 h 24 UTC) ;
2. il compile le jeu avec `build.sh` (environ 6 minutes) ;
3. il **publie une release** avec `rttr-web.zip` : https://github.com/MrP1xel/RTTR_webassembly/releases
   (nom du type `RTTR master ae98f3f4 (2026-12-01)`). `serve.py` l'installe tout seul ;
4. il **met le site à jour sur GitHub Pages**, si Pages est activé (voir ci-dessous).

**Notification** : chaque release réussie est annoncée par un commentaire dans l'issue « Nouvelles versions
publiées », qui vous mentionne. Vous recevez donc une notification GitHub (cloche, e-mail, et notification push
avec l'application mobile GitHub, selon vos réglages dans **Settings → Notifications**). Gardez cette issue
ouverte : elle est recréée automatiquement si elle est fermée. Pour vérifier que les notifications arrivent : onglet **Actions** → *Test notification*
→ **Run workflow**.

Les 10 dernières releases sont conservées, les plus anciennes sont supprimées automatiquement. Une compilation
lancée à la main pour une autre version que `master` est publiée en *pre-release* : elle ne remplace pas la
version principale.

Si une mise à jour de RTTR casse la compilation (en général parce que les patchs ne s'appliquent plus), rien
n'est publié : la version précédente reste en ligne, une issue est ouverte dans le dépôt et GitHub vous envoie un
e-mail. Voir « Quand RTTR évolue » pour mettre les patchs à jour.

Chaque exécution garde aussi le dossier `dist/` en artefact (`rttr-web-<commit>`, en bas de la page de
l'exécution, conservé 30 jours).

### Publication en ligne (optionnelle)

Activez GitHub Pages dans **Settings → Pages → Source : GitHub Actions**. Chaque nouvelle version est alors
mise en ligne automatiquement sur `https://<utilisateur>.github.io/RTTR_webassembly/`. Sans ce réglage, seules
les releases sont publiées. Pour mettre en ligne tout de suite la dernière release (juste après avoir activé
Pages, par exemple) : onglet **Actions** → *Publish a release on GitHub Pages* → **Run workflow**.

Une compilation prend environ 6 minutes sur GitHub. Les caches gardent emsdk, Boost et Lua entre deux
exécutions.

---

## Héberger et jouer

`dist/` est un site statique : n'importe quel serveur web convient (Apache, nginx, GitHub Pages, Netlify…).
Il doit être servi en **HTTP(S)** : ouvrir `index.html` directement depuis le disque (`file://`) ne
fonctionne pas.

- Les données sont découpées en morceaux de 14 Mo maximum. Elles respectent donc la limite de 100 Mo par
  fichier de GitHub et les limites des hébergeurs gratuits.
- `--encoding base64` produit des morceaux `.txt`, pour les hébergeurs qui ne servent que du texte
  (c'est le cas des pages « Artifact » de claude.ai).

Côté joueur :

- Au premier lancement, la page demande le dossier d'installation de Settlers II (celui qui contient `DATA` et
  `GFX`), **ou une archive `.zip`** de ce dossier. Les fichiers sont copiés dans le stockage du navigateur
  (IndexedDB), rien n'est envoyé au serveur. Les noms en minuscules (version GOG) sont acceptés, et seuls `DATA`
  et `GFX` sont gardés.
- **Son** : **Maj+M** coupe ou rétablit tout le son (musique et effets) pendant la partie, sans toucher aux
  réglages de volume.
- **Souris** : avec une souris, le jeu **capture le pointeur** au premier clic, comme la version de bureau. Il peut
  alors placer le curseur sur l'icône par défaut (par exemple « construire une route » quand on clique sur un
  drapeau) et faire défiler la carte au clic droit à vitesse normale. **Échap** libère la souris, un clic dans le
  jeu la reprend.
- **Mines épuisées** : quand une de vos mines n'a plus de minerai, elle est **détruite automatiquement** (le
  mineur et sa nourriture servent ailleurs). C'est une commande normale du joueur : les replays restent justes.
  L'interrupteur **Démolitions automatiques** de `/config` arrête toutes les démolitions automatiques (mines
  épuisées, puits taris avec l'option du jeu « Démolir les bâtiments sans ressources », et celles du script).
- **Cycle jour/nuit** : option de partie à activer avant de lancer la partie (fenêtre des addons,
  *Day/night cycle*). La carte s'assombrit la nuit, avec les couleurs du coucher et du lever du soleil.
  Durée d'une journée : 10 min, 20 min, 40 min ou 1 h de jeu (à vitesse normale). La partie commence le matin.
  L'option ne change que l'affichage : la production et les ouvriers ne sont pas ralentis la nuit.
- **Arrière-plan** : la partie **continue de tourner** quand l'onglet n'est plus affiché (autre onglet, fenêtre
  réduite) ; elle n'est simplement plus dessinée.
- **Tableau de bord (2ᵉ écran)** : le bouton **📊** (en haut à droite pendant la partie), ou le lien « Tableau de
  bord de la partie » de l'écran de lancement, ouvre `stats.html` dans une fenêtre à placer sur un deuxième écran.
  Elle se met à jour en direct, depuis l'onglet du jeu du **même navigateur** (aucun serveur ni compte nécessaire) :
  - **À faire en priorité** : liste classée (critique, important, à prévoir, conseil), avec la raison de chaque
    point : planches insuffisantes pour les chantiers, mines sans nourriture, bâtiment sans ouvrier faute d'outil,
    produit fabriqué que personne n'utilise (farine sans fournil…), production arrêtée ou peu productive ;
  - **Alertes de stock** : marchandises basses compte tenu des bâtiments qui les consomment, avec la tendance et
    l'épuisement estimé ;
  - **Chaînes de production** (bois, pierre, nourriture, pain, viande, fer, outils, armée, or, et les chaînes
    optionnelles en place) : chaque bâtiment en vert (en place), orange (en construction, sans ouvrier, arrêté,
    peu productif) ou rouge (manquant), avec « Il manque : … » ;
  - **Bâtiments inoccupés** : pour chaque bâtiment de production sans ouvrier, la raison et la correction. Un
    nouvel ouvrier, c'est un assistant et l'outil de son métier : s'il manque l'outil, la page dit lequel et le
    réglage à faire dans la fenêtre Outils du jeu (« Fenêtre Outils › Pioche : 2 → 10, et commandez-en 1 »), ou
    qu'il faut construire l'atelier, ou lui fournir du fer ou des planches. Elle signale aussi le manque
    d'assistants, et l'ouvrier disponible qui ne peut pas venir (route coupée) ;
  - **Pourquoi ça ne produit pas** : pour chaque type de bâtiment peu productif, la cause : matière absente des
    entrepôts (et qui la produit), matière en stock mais **pas assez distribuée** à ce bâtiment (par exemple « la
    porcherie reçoit trop peu d'eau »), transport trop lent, ou ressource naturelle épuisée (arbres, filon, poissons,
    gibier, terrain). Quand c'est la distribution, le réglage à faire est indiqué :
    « Distribution des ressources › Eau › Porcherie : 2 → 10 » ;
  - **Mines épuisées** : nombre de mines détruites automatiquement dans la partie (voir ci-dessous), par type à
    côté des mines en service, et les dernières avec leur position et le moment de la partie. Le compte est gardé
    dans le navigateur, par partie ;
  - **Distribution des ressources** : pour chaque onglet de la fenêtre du jeu (Nourriture, Céréales, Fer, Charbon,
    Bois, Planches, Eau, Cochons), vos réglages actuels, la **distribution idéale à cet instant** et l'écart. L'idéal
    est calculé à partir des bâtiments en activité qui consomment la marchandise, de ceux qui en manquent et du stock
    de ce qu'ils produisent (un produit déjà abondant passe après) ; les écarts de 2 ou plus remontent dans les
    priorités ;
  - **Pierre** : quand la partie explorée de la carte n'a aucune pierre (ni rochers, ni granite signalé par un
    géologue) et que vous n'avez ni carrière ni mine de granite, la page ne donne aucun conseil, alerte ou chaîne
    sur la pierre ;
  - **Stocks** par catégorie avec leur évolution, et **graphiques** sur 15 min, 1 h, 4 h ou toute la partie.
  L'historique des graphiques est gardé dans le navigateur : il survit à un rechargement de la page.
- **Console de programmation** (`/console`) : voir ci-dessous.
- **Affichage** : le jeu occupe tout l'espace de la page, et sa résolution s'adapte à la forme de l'écran
  (au minimum 800×600). Le bouton **⛶** en haut à droite passe en **plein écran**, et en paysage sur les
  téléphones qui le permettent. Safari sur iPhone n'autorise pas le plein écran d'une page : ajoutez-la à
  l'écran d'accueil (Partager → « Sur l'écran d'accueil »).
- **Sur téléphone et tablette**, les navigateurs ne permettent pas de choisir un dossier : utilisez l'archive
  `.zip` (créée sur un ordinateur, puis copiée sur l'appareil ou dans votre stockage en ligne). Le jeu se joue
  au doigt (le toucher remplace la souris).
- Les fichiers S2, les réglages, les sauvegardes et les replays restent dans le navigateur d'une visite à
  l'autre (sauf si on efface les données du site).
- **Exporter / Importer** (écran de lancement, « Options › Sauvegardes ») : **Exporter** télécharge un `.zip`
  avec les réglages, les parties sauvegardées et les replays. **Importer** sur un autre ordinateur accepte ce
  `.zip`, un `.zip` du dossier `.s25rttr` d'une installation de RTTR, ou des fichiers `.sav` / `.rpl` isolés.
  Les fichiers de même nom sont remplacés après confirmation. Connecté à un compte, ce qui est importé est
  aussitôt enregistré sur le serveur.
- Avec `serve.py`, le joueur peut **se connecter à un compte** avant de lancer une partie : ses réglages, ses
  sauvegardes et ses replays sont alors gardés sur le serveur et retrouvés depuis n'importe quel navigateur
  (voir « Comptes joueurs »). Sur un hébergement statique (GitHub Pages…), il n'y a pas de comptes : la page
  fonctionne comme avant.
- Un **pack d'images** personnalisé peut remplacer des images du jeu : voir ci-dessous.
- **Écran de lancement** : seulement l'essentiel (choisir les fichiers, puis **Jouer**). Les sauvegardes, le pack
  d'images et le changement de fichiers sont dans **Options**, l'aide et les liens vers les pages (tableau de bord,
  console, réglages) dans **Aide et commandes**. En haut : la version servie et le bouton **Nouveautés**
  (`CHANGELOG.md`). Avec `serve.py`, l'écran peut aussi montrer un **lien de téléchargement** proposé par
  l'administrateur et, à l'ouverture, une fenêtre avec le **message d'accueil** du serveur (voir « Administration »).
- **Pages au style du jeu original** : `/config`, le tableau de bord, `/admin` et `/graphs` reprennent les cadres
  et barres de titre des fenêtres de Settlers II, le fond de bois, les boutons, les cases à cocher et le texte jaune
  du jeu, avec les icônes des marchandises et des bâtiments (stocks et chaînes du tableau de bord). Les images
  viennent de **vos** fichiers du jeu : l'onglet du jeu les extrait une fois, dès qu'une partie est chargée, et les
  garde dans ce navigateur (`rttr-theme.js`). Avant cela, les pages ont déjà les couleurs du jeu, sans les images.
- **Icônes d'onglet** : chaque page a la sienne dans l'onglet du navigateur (le jeu : une maison, le tableau de
  bord : des barres, `/admin` : un engrenage, `/graphs` : une courbe).

### Console de programmation (`/console`)

Une page pour **programmer la partie** : un petit langage, en français, pour placer des bâtiments, des drapeaux et
des routes, avec des conditions, des boucles et des fonctions. Les commandes s'exécutent **en direct** dans la partie
en cours, comme si le joueur cliquait.

Pour l'ouvrir : le bouton **`>_`** en haut à droite pendant la partie, le lien « Console de programmation » de
l'écran de lancement (« Aide et commandes »), ou directement `http://<serveur>:8080/console` (`console.html` sur un
hébergement statique). Comme le tableau de bord, elle se relie à l'onglet du jeu ouvert dans le **même navigateur**
(aucun serveur nécessaire) ; le voyant en haut passe au vert quand une partie est en cours.

```
# Deux bûcherons près des arbres, chacun relié au réseau de routes
q = qg()
posés = 0
pour chaque p dans places("bûcheron", q, 12) faire
  si posés < 2 et compter("arbres", p, 4) >= 4 alors
    si construire("bûcheron", p) alors
      relier(p)
      posés = posés + 1
    fin
  fin
fin

tant que stock("planches") < 20 faire
  attendre(5)
fin
afficher "Assez de planches :", stock("planches")
```

La page contient :

- un **éditeur** avec coloration, numéros de ligne et indentation automatique. **Ctrl+Entrée** exécute, **Échap**
  arrête. La ligne en cours d'exécution est surlignée (vitesse rapide, normale ou lente), une erreur est signalée
  sur sa ligne avec un message en français ;
- plusieurs **programmes**, gardés dans le navigateur, et des **exemples** prêts à lancer : « Premiers pas »,
  « Bûcherons et forestier », « Début de partie », « Économie de base », « Agrandir le territoire », « Surveiller
  les stocks », « Bâtiments qui ne produisent pas », « Route vers la souris », « Chemin de drapeaux », « Mes
  fonctions » (une bibliothèque : `poser`, `poser_pres`, `poser_qg`, `poser_riche`, `poser_loin`, `avoir`, `total`,
  `absent`, `relier_tout`, `manque`, `rapport`, `improductifs`, `plus_proche`, `plus_loin`, `prospecter`) et
  « Partie automatique » (une partie complète, voir plus bas) ;
- la **sortie** du programme, et une ligne de commande pour exécuter une instruction tout de suite
  (`construire "scierie", curseur()`), avec historique ;
- une **mini-carte** de la partie : territoire, bâtiments, chantiers, drapeaux, routes, arbres, pierres, et en
  option les emplacements libres (petit, moyen, grand, mine). Un clic insère ses coordonnées `x, y` dans le
  programme, Maj+clic centre la vue du jeu dessus ;
- l'**aide** complète du langage et de ses fonctions.

Le langage :

| | |
|---|---|
| Conditions | `si … alors … sinon si … sinon … fin` |
| Boucles | `pour i de 1 à 10 (pas 2) faire … fin`, `pour chaque x dans liste faire … fin`, `tant que … faire … fin`, `répéter 3 fois … fin`, `arrêter`, `continuer` |
| Fonctions | `fonction nom(a, b) … retourner … fin`, et sans nom : `fonction(p) retourner p.x fin` |
| Valeurs | nombres, textes `"…"`, `vrai`, `faux`, `rien`, listes `[1, 2]` (numérotées à partir de 1), positions `pos(x, y)` (`p.x`, `p.y`), objets `{nom: "x"}` |
| Opérateurs | `+ - * / %`, `== != < <= > >=` (dans une condition, `=` compare aussi), `et ou non` |
| Fonctions générales | `afficher`, `attendre(s)`, `longueur`, `ajouter`, `retirer`, `contient`, `trier(liste, clé)`, `inverser`, `liste(n, v)`, `intervalle(a, b)`, `aleatoire(a, b)`, `abs`, `min`, `max`, `somme`, `arrondi`, `plancher`, `plafond`, `racine`, `texte`, `en_nombre`, `type`, `erreur(message)`, `maintenant()` |

Les commentaires commencent par `#` (ou `//`) ; le bouton « # Commenter » (Ctrl+/) commente ou décommente les
lignes sélectionnées. Les fonctions d'un programme restent utilisables dans la ligne de commande après son
exécution, et `utiliser("Mes fonctions")` reprend celles d'un autre programme enregistré.

Majuscules et accents sont ignorés ; les mots-clés anglais marchent aussi (`if then else end`, `while`, `for`,
`repeat`, `function`, `return`). Les **fonctions du jeu** :

| Fonction | Rôle |
|---|---|
| `construire(type, x, y)` | Pose un chantier (`"scierie"`, `"bûcheron"`, `"baraque"`…) |
| `drapeau(x, y)` | Pose un drapeau |
| `route(x1, y1, x2, y2)` | Route entre deux points : le chemin est calculé par le jeu (comme celui de l'IA) ; un bâtiment compte pour son drapeau |
| `relier(x, y)` | Relie un bâtiment ou un drapeau au drapeau le plus proche déjà sur le réseau |
| `drapeaux_route(x, y)` | Ajoute des drapeaux partout où c'est possible sur les routes qui partent de ce point (sans position : sur toutes les routes) |
| `detruire(x, y)` | Démolit un bâtiment, un chantier ou un drapeau |
| `production(x, y, vrai/faux)`, `geologue(x, y)`, `eclaireur(x, y)`, `attaquer(x, y, n)` | Comme les boutons du jeu |
| `qg()`, `curseur()` | Position du quartier général, point sous la souris dans le jeu |
| `info(x, y)`, `qualite(x, y)`, `peut_construire(type, x, y)` | Ce qu'il y a en un point, la place disponible |
| `chercher_place(type, x, y, rayon)`, `places(…)` | La place libre la plus proche pour un bâtiment, ou toutes |
| `places_bord(type)` | Places au bord du territoire, les plus loin du QG d'abord (pour agrandir le royaume) |
| `sonder(x, y, rayon)` | Ce qu'il y a autour d'un point : cases inconnues, terre, eau, montagne, arbres, pierres, ennemi |
| `gisements_pierres()` | Gisements de pierres découverts, les plus gros d'abord |
| `liste_drapeaux()`, `bouchons(n)`, `raccourci(x, y)` | Vos drapeaux et leurs marchandises en attente ; route directe là où le réseau fait un grand détour |
| `drapeaux_isoles()` | Drapeaux qui ne rejoignent plus aucun entrepôt (route coupée) |
| `disponible(type)`, `batiments_disponibles()` | Bâtiment débloqué dans cette partie (cartes et campagnes qui les débloquent peu à peu) |
| `sans_ouvrier()`, `commander_outil(nom, n)`, `outils_commandes()` | Bâtiments sans ouvrier et l'outil qui leur manque ; commander des outils à l'atelier ; commandes d'outils en cours |
| `mer(x, y)`, `etendue_eau(x, y, rayon)` | Vrai au bord de la mer (pas d'un lac) ; taille de l'étendue d'eau voisine |
| `forets(n)` | Forêts du territoire (au moins n arbres), les plus grandes d'abord |
| `repartition()`, `repartir(marchandise, bâtiment, valeur)` | Répartition des marchandises entre les bâtiments (0 à 10), comme la fenêtre Répartition du jeu |
| `meilleures_places(type, n)` | Les meilleurs emplacements pour un bâtiment (ceux que dessine le bouton 📍) |
| `cibles()`, `reserve_bord(n)` | Bâtiments ennemis attaquables et nos soldats qui peuvent y aller ; cases gardées libres au bord du territoire pour s'agrandir |
| `option(nom, défaut)`, `statut(nom, valeur)` | Un réglage de la page `/config` (modifiable pendant que le programme tourne) ; une information affichée sur `/config` et par-dessus le jeu |
| `nettoyer_montagne(x, y, rayon)` | Supprime nos routes et drapeaux inutiles sur une montagne (place pour de nouvelles mines) |
| `soldats()` | Soldats libres, recrues possibles et soldats de chaque bâtiment militaire |
| `ennemis()`, `militaire()`, `regler_militaire(nom, valeur)` | Ennemis vus sur la carte ; réglages militaires du jeu (recrutement, occupation des bâtiments…) |
| `relier_directement(a, b)` | Route directe entre deux points quand le chemin actuel fait un grand détour |
| `sauver(nom, valeur)`, `charger(nom, défaut)` | Garder une valeur d'une partie à l'autre sur la même carte |
| `carrieres_vides()` | Carrières terminées sans plus de pierres à portée (à démolir avec `detruire`) |
| `fenetre()`, `fermer_fenetre()` | Fenêtre d'information ouverte dans le jeu, et la fermer (la case « fermer les fenêtres d'info » le fait toute seule) |
| `montagnes(x, y, rayon)`, `panneaux(x, y, rayon)` | Coins de montagne où poser un drapeau pour un géologue ; panneaux posés par les géologues (`ressource` : charbon, fer, or, granite, eau ; `quantite`) ; `panneaux()` : tout le territoire |
| `compter("arbres", x, y, rayon)` | Arbres, pierres, eau, montagne ou places libres autour d'un point |
| `batiments(type)`, `nombre(type)`, `chantiers(type)` | Vos bâtiments |
| `stock("planches")`, `habitants("soldats")` | Marchandises et habitants des entrepôts |
| `attendre(s)`, `attendre_construction(x, y)`, `attendre_stock(nom, n)` | Attentes |
| `distance`, `voisin`, `drapeau_de`, `temps`, `carte`, `joueur`, `regarder`, `marquer`, `effacer_marques` | Outils (`marquer` dessine un repère sur la mini-carte) |
| `derniere_erreur()`, `fonctions()`, `utiliser("programme")` | Raison du dernier échec ; vos fonctions disponibles ; reprendre les fonctions d'un autre programme |

La stratégie complète du script d'exemple « Partie automatique » est expliquée point par point dans
[STRATEGIE-PARTIE-AUTOMATIQUE.md](STRATEGIE-PARTIE-AUTOMATIQUE.md).

Partout, une position s'écrit `x, y` ou avec une variable (`p`). Les actions renvoient `vrai` si le jeu les a faites
et `faux` sinon, en affichant la raison (« pas assez de place à cet endroit », « ce point n'est pas dans votre
territoire »…) : un programme peut donc essayer, puis faire autre chose.

Ce sont des commandes normales du joueur : elles respectent les règles du jeu (territoire, place, pause) et les
replays restent justes. La console ne voit que la partie explorée de la carte.

### Réglages à la volée (`/config`)

Une page à garder ouverte à côté du jeu (bouton **⚙** en haut à droite pendant la partie, lien « Réglages à la
volée » de l'écran de lancement, ou `http://localhost:8000/config`). Tout s'applique **tout de suite**, sans arrêter
la partie ni le programme de la console :

- **Partie automatique** : un interrupteur par partie de la stratégie (pause du script, fermer les fenêtres
  d'information, stocks dans le journal, outils, répartition en temps réel, carrières, **Démolitions automatiques**
  (interrupteur général : éteint, plus aucun bâtiment n'est démoli tout seul, ni par le script ni par le jeu),
  bâtiments épuisés, fermes à 0 %, agrandissement, éclaireurs, géologues et mines, montagnes épuisées, réglages
  automatiques de l'armée, forteresses et catapultes, attaques, routes, routes coupées, entrepôts) et
  quelques nombres (durée d'un tour, chantiers à la fois, cases libres au bord du territoire, soldats en réserve pour
  attaquer). Vos programmes lisent ces réglages avec `option("nom", défaut)`.
- **Affichage par-dessus le jeu** : un panneau dans un coin de l'écran du jeu, avec les lignes choisies (matériaux,
  nourriture, métaux, armée, ennemis, programme en cours), sa position, sa taille et son opacité ; aperçu sur la page.
  Le bouton **👁** en haut à droite du jeu affiche ou masque ce panneau d'un clic.
- **Bulle au survol des bâtiments** (activée par défaut) : la souris posée un instant sur un bâtiment affiche ses
  marchandises (en stock / places, avec une barre), ce qu'il produit, sa productivité et son ouvrier ; un chantier :
  planches et pierres livrées ; un bâtiment militaire : soldats et pièces d'or ; un entrepôt : ses principaux stocks.
  Elle est dessinée par le jeu lui-même, comme ses fenêtres : cadre, barre de titre, fond de bois, police et icônes
  des marchandises du jeu, emplacements comme dans la fenêtre du bâtiment.
- **Emplacements conseillés** : l'icône de chaque bâtiment est dessinée sur la carte à l'endroit idéal pour le
  construire (ferme : le plus de place pour les champs, jamais près d'un forestier ; bûcheron : le plus d'arbres ;
  forestier : loin des fermes, près des bûcherons ; carrière : le plus de pierres ; pêcherie : le plus de poisson ;
  mines : sur les panneaux des géologues ; bâtiment militaire : le plus de terres gagnées ; ateliers : près d'un
  entrepôt et de leurs fournisseurs). Groupes au choix, 1 à 3 emplacements par bâtiment, recalculés toutes les
  8 secondes. Le bouton **📍** du jeu les affiche ou les masque.
- **Contrôle par un agent (MCP)** : autoriser un agent IA à jouer, et ses dernières commandes (voir ci-dessous).
- **Armée** : les réglages de la fenêtre militaire du jeu (recrutement, occupation des bâtiments…), changés en direct.
- **Programme en cours** : ce que fait le programme de la console (priorité, tour, dernière action).

Les réglages sont gardés dans le navigateur (même navigateur que le jeu et la console).

### Contrôle par un agent (MCP)

Un agent IA (Claude Code, Claude Desktop ou tout client [MCP](https://modelcontextprotocol.io)) peut jouer une
partie : regarder la carte, les stocks et l'armée, construire, tracer des routes, envoyer des géologues, attaquer…
avec les commandes de la console de programmation.

1. Lancez le serveur avec `--mcp` :
   ```bash
   python3 serve.py --mcp
   ```
   Il affiche l'adresse `http://localhost:8080/mcp` et un **jeton secret** (gardé dans `mcp-token.txt`, ou choisi
   avec `--mcp-token`).
2. Donnez l'adresse et le jeton à l'agent, par exemple pour Claude Code :
   ```bash
   claude mcp add --transport http rttr http://localhost:8080/mcp --header "Authorization: Bearer JETON"
   ```
3. Lancez une partie, puis sur `/config`, section « Contrôle par un agent (MCP) », activez **Autoriser un agent à
   contrôler la partie**. Les dernières commandes de l'agent s'affichent en dessous.

Outils proposés à l'agent : `rttr_status`, `rttr_help` (liste des commandes), `rttr_command` (n'importe quelle
commande, par ex. `find farm 20 30`, `build 22 31 farm`, `attack 40 12 5`), `rttr_build` (bâtiment + route),
`rttr_find_places`, `rttr_overview` (bâtiments, stocks, soldats, cibles). Les actions sont des commandes normales du
joueur : la partie reste synchronisée (multijoueur, replays). Sans le jeton, `/mcp` refuse tout ; sans
l'interrupteur de `/config`, l'onglet du jeu n'exécute rien. Sur un serveur partagé, chaque joueur qui active
l'interrupteur reçoit les commandes de l'agent : réservez `--mcp` à votre serveur personnel.

### Pack d'images personnalisé

Les images du jeu (personnages, bâtiments, décors, interface…) peuvent être retouchées avec l'**Atelier d'assets**
de [RTTR_webassembly_tools](https://github.com/MrP1xel/RTTR_webassembly_tools), qui les extrait des fichiers de
Settlers II, propose un éditeur et exporte un pack de remplacement `rttr-pack-images.zip`.

Sur l'écran de lancement, dans « Options › Pack d'images » :

| Bouton | Effet |
|---|---|
| **Installer un pack…** | Choisissez le `.zip` exporté. Son dossier `LSTS` est copié dans le dossier utilisateur du jeu (`~/.s25rttr/LSTS`) : gardé dans le navigateur, ou sur le serveur si vous êtes connecté à un compte (le pack vous suit alors sur tous vos appareils et compte dans votre quota). Un pack déjà installé est remplacé. |
| **Retirer le pack** | Supprime le pack : le jeu reprend les images d'origine. |

La ligne « Pack d'images » indique combien d'images sont remplacées. Le pack est utilisé au **prochain
lancement** de la partie (rechargez la page si le jeu tourne déjà). Les fichiers de Settlers II ne sont jamais
modifiés : Return to the Roots charge simplement les images de `LSTS/<FICHIER>/` à la place des originales.

Le `.zip` doit contenir un dossier `LSTS` (à la racine ou dans un sous-dossier), compressé ou non. Tout autre
fichier est ignoré.

### Serveur Python prêt à l'emploi (`serve.py`)

Pour faire tourner le jeu sur un serveur ou un PC, sans rien compiler. Seul Python 3.8+ est nécessaire, sans
dépendance :

```bash
git clone https://github.com/MrP1xel/RTTR_webassembly.git
cd RTTR_webassembly
python3 serve.py
```

Le script installe la dernière version publiée (voir « Publication automatique »), puis la sert sur le port
8080. Ouvrez `http://localhost:8080/`, ou `http://<adresse-du-serveur>:8080/` depuis une autre machine.

**Mises à jour automatiques** : à chaque démarrage, `serve.py` compare la version installée (`site/RELEASE.txt`) à la
dernière release et ne télécharge que si elle a changé. Pendant qu'il tourne, il vérifie à nouveau toutes les
6 heures et remplace la version servie sans s'arrêter : les joueurs l'obtiennent en rechargeant la page. Sans accès
à GitHub, il garde la version installée. Votre propre build (`dist/`, ou `--dir`) n'est jamais remplacé.

La version servie est affichée tout en haut de l'écran de lancement, par exemple
« Version : RTTR `ae98f3f4` du 30/11/2026 · patchs `b37e993` » (commit de RTTR et commit de ce dépôt), avec le
lien **« Nouveautés de cette version »** qui affiche le journal des changements (`CHANGELOG.md`, la version en cours
en premier).

| Commande | Effet |
|---|---|
| `python3 serve.py` | Sert `dist/` s'il existe (votre propre build), sinon la version publiée dans `site/`, tenue à jour automatiquement |
| `python3 serve.py --no-update` | Garde la version installée (aucune vérification) |
| `python3 serve.py --check-every 1` | Vérifie les nouvelles versions toutes les heures pendant que le serveur tourne (défaut : 6, `0` : jamais) |
| `python3 serve.py --update` | Sert la version publiée même si `dist/` existe, et la retélécharge même si elle est à jour |
| `python3 serve.py --port 80` | Change le port (les ports inférieurs à 1024 demandent les droits administrateur ; sans `--port` : celui choisi sur `/admin`, sinon 8080) |
| `python3 serve.py --welcome "Texte"` | Message d'accueil affiché à chaque joueur (modifiable sur `/admin`, onglet Serveur) |
| `python3 serve.py --host 127.0.0.1` | Accessible seulement depuis cette machine (par défaut : tout le réseau) |
| `python3 serve.py --dir chemin` | Sert un autre dossier |
| `python3 serve.py --s2 /chemin/Settlers2` | Joint **vos** fichiers Settlers II (dossier ou `.zip`) : serveur privé uniquement, voir ci-dessous |
| `python3 serve.py --no-signup` | Les joueurs ne peuvent pas créer de compte eux-mêmes (voir « Comptes joueurs ») |
| `python3 serve.py --admin NOM` | Le joueur NOM peut ouvrir la page de statistiques `/admin` (option répétable) |
| `python3 serve.py --add-user NOM` | Crée un compte joueur (demande le mot de passe), puis s'arrête |
| `python3 serve.py --reset-password NOM` | Change le mot de passe d'un joueur et le déconnecte partout, puis s'arrête |
| `python3 serve.py --accounts chemin` | Dossier des comptes et des sauvegardes (défaut : `accounts/`) |
| `python3 serve.py --quota 500` | Espace de stockage par joueur, en Mo (défaut : 200) |
| `python3 serve.py --no-accounts` | Pas de comptes : chaque joueur garde ses données dans son navigateur |
| `python3 serve.py --download FICHIER --download-label "Texte"` | Propose un fichier à télécharger sur l'écran de lancement (voir « Administration ») |
| `python3 serve.py --mcp` | Ouvre le serveur MCP `/mcp` pour un agent IA ; `--mcp-token JETON` choisit le jeton (voir « Contrôle par un agent ») |
| `python3 serve.py --quiet` | N'affiche pas chaque requête dans le terminal |
| `python3 serve.py --repo PROPRIÉTAIRE/DÉPÔT` | Dépôt GitHub d'où viennent les versions publiées (défaut : celui-ci) |

Sous Windows, remplacez `python3` par `py`. Arrêt avec `Ctrl+C`.

Le serveur envoie les bons types de fichiers (`application/wasm`…), oblige le navigateur à vérifier les mises à
jour, et n'affiche jamais la liste des fichiers. C'est un serveur simple, parfait pour un usage personnel ou un
réseau local. Pour un site public à fort trafic, préférez GitHub Pages ou un serveur web classique (nginx,
Apache) qui sert le dossier.

Pour qu'il tourne en permanence sur un serveur Linux, installez le dépôt dans `/opt` :

```bash
sudo git clone https://github.com/MrP1xel/RTTR_webassembly.git /opt/RTTR_webassembly
sudo chown -R www-data: /opt/RTTR_webassembly
```

puis créez le service systemd `/etc/systemd/system/rttr.service` :

```ini
[Unit]
Description=Return to the Roots (WebAssembly)
After=network-online.target

[Service]
WorkingDirectory=/opt/RTTR_webassembly
# Installe les nouvelles versions tout seul, au démarrage puis toutes les 6 heures
ExecStart=/usr/bin/python3 serve.py --quiet
Restart=on-failure
User=www-data

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl enable --now rttr     # démarre maintenant et à chaque redémarrage
sudo systemctl restart rttr          # pour vérifier les mises à jour tout de suite
```

### Comptes joueurs

Quand le site est servi par `serve.py`, la page commence par un écran de connexion :

- **Se connecter** / **Créer un compte** (nom de joueur et mot de passe). Une fois connecté, le dossier
  utilisateur du jeu (`CONFIG.INI`, `IngameOptions.ini`, `SAVE/`, `REPLAYS/`, `WORLDS/`, `PRESETS/`…) est
  téléchargé depuis le serveur au clic sur **Jouer**. Pendant la partie, les fichiers modifiés sont renvoyés
  au serveur toutes les 10 s, quand l'onglet passe en arrière-plan et quand le jeu se ferme. Seuls les fichiers
  modifiés sont envoyés. Les journaux (`LOGS/`) et les captures d'écran ne sont pas gardés.
- **Jouer sans compte** : comme avant, tout reste dans le navigateur.
- À la **première connexion** à un compte encore vide, les réglages et sauvegardes déjà présents dans ce
  navigateur (parties jouées sans compte) sont copiés dans le compte.
- On reste connecté 30 jours sur un navigateur (cookie). Le lien **Se déconnecter** est sur l'écran de
  lancement.
- Les fichiers de Settlers II ne sont **jamais** envoyés au serveur : ils restent dans le navigateur de chaque
  joueur.

Côté serveur, tout est dans le dossier `accounts/` (à sauvegarder pour ne rien perdre) :

```
accounts/users.json        joueurs et mots de passe (hachés : PBKDF2-SHA256, sel aléatoire)
accounts/sessions.json     sessions ouvertes (seule une empreinte du jeton est stockée)
accounts/files/<joueur>/   réglages, sauvegardes et replays de chaque joueur
accounts/activity.json     temps de jeu et dernière activité
accounts/history/<joueur>/ historique des parties (page /graphs)
accounts/logs/             journaux : connexions, événements (fichiers tournants de 8 Mo)
accounts/download/         fichier proposé sur l'écran de lancement
accounts/server.json       message d'accueil et port choisis sur /admin
```

Sécurité :

- Après 10 échecs de connexion en 10 minutes depuis une même adresse, les tentatives sont refusées.
- Le cookie de session est `HttpOnly` et `SameSite=Strict`, et les requêtes qui modifient quelque chose
  doivent venir de la page elle-même.
- Les mots de passe circulent en clair en HTTP : **sur Internet, placez `serve.py` derrière un serveur HTTPS**
  (nginx, Caddy…) qui transmet l'en-tête `X-Forwarded-Proto: https`, pour que le cookie soit marqué `Secure`.
  En réseau local, le HTTP simple suffit.

Pour un serveur réservé à vos amis, désactivez l'inscription et créez les comptes vous-même :

```bash
python3 serve.py --add-user Alice          # demande le mot de passe
python3 serve.py --no-signup               # puis lancez le serveur sans inscription libre
```

### Statistiques du serveur (`/admin`)

Lancez le serveur avec `--admin VOTRE_NOM` (un compte joueur existant), puis ouvrez
`http://<serveur>:8080/admin`. Une fois connecté, le lien **Statistiques du serveur** apparaît aussi sur l'écran
de lancement du jeu. Les autres joueurs n'y ont pas accès.

La page s'actualise toutes les 30 s et affiche :

- en résumé : joueurs inscrits, en jeu maintenant, actifs sur 24 h, temps de jeu cumulé, nombre de sauvegardes,
  espace utilisé ;
- pour chaque joueur : en jeu (et depuis quand) ou dernière activité, temps total passé en jeu, dernière
  sauvegarde (carte, temps de partie, date), nombre de sauvegardes et de replays, espace utilisé ;
- en cliquant sur un joueur : ses dates d'inscription et de connexion, **sa partie en cours** (voir ci-dessous),
  et le détail de chaque sauvegarde et de chaque replay (carte, temps de partie, joueurs et IA, date, taille).

**Partie en cours** : pour chaque participant (le joueur et les IA) : peuple, couleur, vaincu ou non, les valeurs
de la fenêtre Statistiques du jeu (pays, habitants, bâtiments, marchandises, militaire, or, productivité, ennemis
vaincus), et, en dépliant, les **stocks** et les **habitants** des entrepôts (comme la fenêtre Inventaire) et les
**bâtiments** par type avec les chantiers en cours. Les noms sont dans la langue choisie dans le jeu.

D'où viennent les informations :

- **En jeu / temps passé en jeu** : la page du jeu prévient le serveur toutes les 30 s pendant une partie
  (fichier `accounts/activity.json`).
- **Partie en cours** : à chaque signal, la page lit l'état de la partie dans le moteur (fonction
  `rttr_game_state_json`, patch `0006`) et l'envoie avec. Le serveur garde seulement le dernier état de chaque
  joueur, en mémoire (il réapparaît dans les 30 s après un redémarrage du serveur), et l'efface quand la partie
  s'arrête. Ces chiffres viennent du navigateur du joueur : ils suffisent pour suivre les parties, pas comme preuve
  contre la triche. Avec un moteur compilé sans ce patch, la page ne montre simplement pas de partie en cours.
- **Carte, temps de partie, adversaires** : lus dans l'en-tête des fichiers `.sav` et `.rpl` (format de RTTR ;
  temps de partie = images de jeu × 50 ms, comme l'horloge du jeu). Ils correspondent à la **dernière
  sauvegarde**. Un fichier d'une version de RTTR au format différent est indiqué « illisible ».
- Les joueurs sans compte n'apparaissent pas.

### Administration (`/admin`)

La page `/admin` (comptes administrateurs : `--admin NOM`, ou cochés « Administrateur » sur la page) a six onglets :

- **Vue d'ensemble** : joueurs, temps de jeu, parties en cours, sauvegardes.
- **En ligne** (la page du jeu signale chaque minute que le joueur est en ligne, et avec quelle version ; un joueur
  déconnecté ou banni en est averti) : qui est connecté maintenant, avec son **adresse IP**, son **navigateur**, sa **version du jeu**,
  depuis combien de temps, l'heure de sa connexion et de sa dernière activité. Boutons **Déconnecter** (ferme sa
  session) et **Bannir…** (pour une durée ou définitivement, avec une raison montrée au joueur, et au choix son
  adresse IP). Liste des adresses IP bannies : une adresse bannie n'accède plus du tout au serveur.
- **Joueurs** : créer un compte, le modifier (nom, mot de passe, administrateur, espace de stockage), le bannir,
  le débannir ou le supprimer. En cliquant sur un joueur : l'historique de ses connexions (date, IP, navigateur,
  version), ses parties enregistrées et ses fichiers de sauvegarde et replays (télécharger, supprimer).
- **Journaux** : connexions (y compris refusées), événements (fichiers envoyés avec leur taille, téléchargements,
  actions des administrateurs), requêtes HTTP récentes, et l'espace disque (par joueur : sauvegardes, replays,
  quota ; espace libre). Filtre par joueur, IP ou texte. Les journaux sont gardés dans `accounts/logs/`.
- **Téléchargement** : un fichier proposé sur la page d'accueil du jeu (lien avec un texte au choix), envoyé depuis
  la page, masqué ou retiré. Il peut aussi être donné au lancement :
  `python3 serve.py --download FICHIER --download-label "Texte du lien"`.
- **Serveur** :
  - **message d'accueil** affiché dans une fenêtre à chaque joueur qui ouvre le jeu (texte simple, à afficher ou
    masquer), aussi possible au lancement : `python3 serve.py --welcome "Bienvenue !"` ;
  - **port d'écoute** : retenu pour les prochains démarrages, et appliqué tout de suite si on le souhaite (le serveur
    quitte l'ancien port et la page `/admin` passe à la nouvelle adresse ; les joueurs doivent ouvrir la nouvelle
    adresse). `--port N` au lancement reste prioritaire. Ces réglages sont dans `accounts/server.json`.

### Graphiques des parties (`/graphs`)

Réservée aux mêmes administrateurs que `/admin` (lien **Graphiques des parties** en haut de `/admin`, et
**Graphiques** à côté de chaque partie en cours). On choisit un compte et une de ses parties enregistrées :

- **Comparaison des joueurs** : une courbe par participant (joueur et IA) pour chaque valeur de la fenêtre
  Statistiques (pays, bâtiments, habitants, marchandises, puissance militaire, or, productivité, ennemis vaincus),
  selon le temps de partie, avec le tableau des dernières valeurs ;
- **Économie d'un joueur** (au choix parmi les participants) : un petit graphique par marchandise en stock, par
  métier et par type de bâtiment (avec les chantiers), triés par valeur actuelle, avec un filtre par nom.

Survol (ou toucher, ou flèches du clavier) : valeurs exactes à un instant. La page s'actualise toutes les 30 s.

L'historique est enregistré par `serve.py` à chaque signal de la page du jeu (toutes les 30 s, rien pendant une
pause) dans `accounts/history/<joueur>/<début>.jsonl` (une ligne par point, environ 3 Ko pour 4 joueurs). Une
nouvelle partie commence quand la carte change ou que le temps de partie recule (autre sauvegarde). Les 10
dernières parties de chaque joueur sont gardées ; la page reçoit au plus 360 points par partie (répartis sur toute
la durée).

### Option : joindre vos fichiers Settlers II au site

Pour un déploiement **privé** uniquement, vous pouvez joindre les fichiers de **votre** installation. La page
les installe alors sans rien demander :

```bash
python3 tools/pack_s2.py /chemin/vers/Settlers2   dist      # dossier d'installation
python3 tools/pack_s2.py MonInstallS2.zip          dist      # ou une archive .zip
```

⚠️ Toute personne qui peut ouvrir la page peut alors télécharger ces fichiers, protégés par le droit
d'auteur. Ne publiez jamais un site public avec ce pack.

---

## Ce qui a été implémenté

Les modifications sont faites pour que la compilation native de RTTR reste inchangée : tout est conditionné
à `EMSCRIPTEN` / `__EMSCRIPTEN__`.

### Compilation (CMake)

- **`cmake/emscripten.cmake`** : configuration de plateforme, chargée automatiquement par le CMake de RTTR
  quand on compile avec Emscripten. Elle utilise les *ports* Emscripten pour SDL2, SDL2_mixer (OGG), zlib et
  bzip2, via des modules `Find*.cmake` dédiés (`cmake/emscripten/`).
- Boost (filesystem, iostreams, locale, program_options, nowide) et Lua sont compilés séparément pour
  WebAssembly (`tools/web/build.sh` dans les sources patchées).
- Exceptions C++ et `setjmp/longjmp` natifs WebAssembly (`-fwasm-exceptions`), pour tout le code et les
  dépendances.
- L'éditeur de cartes (s25edit), l'outil de mise à jour et les outils en ligne de commande ne sont pas
  compilés.
- Les données RTTR (`data/RTTR` et les traductions) sont empaquetées dans `s25client.data` et montées sous
  `/rttr`.

### Moteur

- **État de la partie pour le serveur** : `rttr_game_state_json()` (exportée du `.wasm`,
  `libs/s25main/WebGameState.cpp`) renvoie en JSON la carte, le temps de jeu et, pour chaque joueur, ses
  statistiques, l'inventaire des entrepôts et ses bâtiments. La page l'appelle entre deux images (`Module.ccall`).
- **Drivers liés statiquement** : RTTR charge normalement ses drivers vidéo et audio comme bibliothèques
  dynamiques (`dlopen`), ce qui est impossible dans un navigateur. Ils sont liés dans l'exécutable
  (`RTTR_STATIC_DRIVERS`) et `DriverWrapper` utilise une table interne de leurs points d'entrée.
- **Boucle principale** pilotée par le navigateur (`emscripten_set_main_loop`, au rythme de
  `requestAnimationFrame`). Le limiteur d'images ne fait plus d'attente active.
- **Chemins** : le préfixe d'installation est fixé à `/rttr` (pas de fichier exécutable dans un navigateur).
  Les données utilisateur restent dans `~/.s25rttr`.
- La taille du jeu est pilotée par la page : la fonction exportée `rttr_resizeScreen()` adapte la résolution à
  l'espace disponible (fenêtre ou plein écran, minimum 800×600) et la fenêtre SDL n'est plus redimensionnable
  d'elle-même. Le plein écran passe par le bouton ⛶ de la page (les navigateurs l'exigent après un geste).
- **Souris** : une page web ne peut pas déplacer le pointeur, or RTTR le fait souvent (curseur placé sur le bouton par
  défaut des fenêtres, défilement de la carte au clic droit). Avec une souris, le driver SDL passe donc en mode
  relatif au premier clic (Pointer Lock) : SDL suit alors lui-même la position, que le jeu peut modifier. Quand le
  pointeur n'est pas capturé, le défilement de la carte mesure chaque mouvement depuis le précédent, au lieu de
  s'emballer.
- **Onglet en arrière-plan** : les navigateurs n'appellent plus la boucle principale d'un onglet masqué. La page
  appelle alors `rttr_backgroundTick()` toutes les 20 ms depuis un Web Worker (ses minuteurs ne sont pas ralentis),
  ou à défaut un minuteur normal : la simulation avance sans dessin et rattrape le temps écoulé.
- **Tableau de bord** : le patch 0009 complète l'état de la partie exporté par le moteur (`rttr_game_state_json`) :
  identifiant indépendant de la langue pour chaque marchandise, métier et bâtiment, et, par type de bâtiment de
  production, le nombre de bâtiments, occupés, arrêtés et leur productivité moyenne, combien sont à court de
  matières et, pour chaque matière consommée, la quantité en attente et le nombre de bâtiments qui n'en ont plus.
  Pour le joueur local, il exporte aussi la distribution des marchandises appliquée (onglet, bâtiment, valeur 0–10,
  via `GamePlayer::fillVisualSettings`). Le patch 0011 y ajoute les réglages de la fenêtre Outils (priorité et
  commandes de chaque outil) et la pierre connue du joueur : rochers et panneaux « granite » des géologues sur la
  partie explorée de la carte. La page de jeu le lit toutes
  les 3 s et l'envoie à `stats.html` par un `BroadcastChannel` (même navigateur), avec un point d'historique
  toutes les 20 s de jeu (rien pendant les pauses), conservé dans `localStorage`. L'analyse (chaînes, alertes,
  priorités) suit la table des bâtiments de RTTR : ouvrier, outil, marchandises consommées et produites.
- **Mines épuisées** (patch 0010) : dans `nobUsual::onOutOfResources`, une mine du joueur local sans minerai
  envoie la commande de démolition (comme l'option de jeu « démolir les bâtiments sans ressources », qui concerne
  aussi puits, carrières et pêcheurs), sauf pendant un replay. La mine est notée et `rttr_game_state_json()` les
  liste dans `demolishedMines` (`[bâtiment, x, y, gf]`).
- **Console de programmation** (patch 0012) : `rttr_console("commande arguments…")` (exportée du `.wasm`,
  `libs/s25main/WebConsole.cpp`) exécute une commande de `console.html` et répond en JSON. Lectures : point de la
  carte (objet, propriétaire, place, terrain, bâtiment, productivité), places possibles pour un type de bâtiment
  autour d'un point, arbres et pierres autour d'un point, bâtiments du joueur, inventaire, mini-carte (3 caractères
  par point : contenu, propriétaire, place), point sous la souris. Actions du joueur local, par la
  `GameCommandFactory` du `GameClient` comme les clics : chantier, drapeau, route (chemin calculé par le
  `FreePathFinder`, comme l'IA : sur le territoire du joueur, en préférant un drapeau possible tous les deux pas),
  raccordement au drapeau relié le plus proche, démolition, production, géologue, éclaireur, attaque, et
  déplacement de la vue. Rien pendant un replay. La page du jeu relaie les commandes de la console par le
  `BroadcastChannel` `rttr-console` ; le langage (`web/rttr-script.js`) est interprété dans la console.
- **Cycle jour/nuit** (patch 0013) : nouvel addon `AddonDayNightCycle` (`AddonId::DAY_NIGHT_CYCLE = 0x7F000000`,
  un numéro loin de ceux de RTTR pour ne jamais entrer en collision avec un futur addon officiel). L'heure vient du
  numéro de game frame : toutes les machines et les replays voient la même heure, et la journée s'arrête pendant
  les pauses. `GameWorldView::drawDayNightLight()` multiplie la carte déjà dessinée (terrain, objets, personnages)
  par la couleur de l'heure (`glBlendFunc(GL_DST_COLOR, GL_ZERO)`), avant les noms, la productivité, le curseur et
  les fenêtres, qui restent lisibles. La courbe de couleurs (`dayNightCycle::getLight`) est testée dans
  `tests/s25Main/simple/testDayNightCycle.cpp`. En Lua : `rttr:SetAddon(ADDON_DAY_NIGHT_CYCLE, 2)`.
- **Couper le son** : Maj+M en partie. `AudioDriverWrapper` garde les volumes réglés et applique 0 pendant la
  coupure.

### Rendu (OpenGL → WebGL)

RTTR utilise l'OpenGL « à l'ancienne » (pipeline fixe). Le rendu passe par l'émulation d'Emscripten
(`LEGACY_GL_EMULATION`) sur un contexte WebGL 1, avec des corrections pour ses limites :

- **Contexte ES 2.0** demandé à SDL : le profil « compatibility » est refusé sous WebGL.
- **BGRA → RGBA** : WebGL n'accepte pas les pixels BGRA utilisés par toutes les images du jeu.
  `glTexImage2D`, `glTexSubImage2D` et `glReadPixels` sont enveloppées pour convertir à la volée.
- **Pas de textures « proxy »** ni de `glGetTexLevelParameteriv` : la taille maximale est vérifiée avec
  `GL_MAX_TEXTURE_SIZE`.
- **`glTexEnvi` / `glTexEnvf`** ne sont pas fournies par le chargeur OpenGL de l'émulation. Le jeu plantait
  (« null function ») en dessinant le terrain : elles sont reliées directement.
- **Terrain sans VBO** : l'émulation ne dessine rien depuis des tampons de sommets (VBO). Le terrain utilise
  toujours des tableaux en mémoire, quel que soit le réglage enregistré.
- **Terrain sans index de départ** : l'émulation applique mal le premier index de `glDrawArrays` (chaque
  triangle prenait la texture d'un autre, d'où des bandes de couleur). Les pointeurs sont décalés et le dessin
  part de 0.

### Réseau

- Un navigateur ne peut pas ouvrir de sockets TCP/UDP. Or une partie solo de RTTR passe aussi par un serveur
  de jeu local. La classe `Socket` de libutil utilise donc une **pile TCP en mémoire**
  (`LoopbackSockets.cpp`) : le serveur et le client du jeu se connectent l'un à l'autre à l'intérieur de la
  page.
- UPnP est désactivé.

### Page web

- Téléchargement des données par morceaux, décompression gzip dans le navigateur, puis démarrage du moteur.
- Import du dossier Settlers II (normalisation des noms en majuscules, seuls `DATA` et `GFX` sont gardés),
  stockage persistant IndexedDB, sauvegarde automatique toutes les 15 s et à la fermeture de l'onglet.
- Pack S2 joint optionnel (`s2/manifest.json`), installé une seule fois.
- Comptes joueurs (avec `serve.py`) : écran de connexion, dossier utilisateur du jeu chargé depuis le compte
  (`GET api/files`, archive `.tar.gz`) et renvoyé fichier par fichier (`PUT` / `DELETE api/files/<chemin>`).
  Sans serveur de comptes (`api/status` absent), mode navigateur seul.
- Page de statistiques `/admin` (servie par `serve.py` depuis `web/admin.html`, réservée aux comptes `--admin`) :
  activité des joueurs (signal `POST api/ping` pendant les parties, avec l'état de la partie en cours) et lecture
  des en-têtes de sauvegardes.
- Export / import des sauvegardes en `.zip` (écrit sans compression, relu avec ou sans compression), sans
  bibliothèque externe.
- Pack d'images personnalisé : lecture du `.zip` dans le navigateur (même lecteur que pour les fichiers S2),
  copie du dossier `LSTS` dans le dossier utilisateur `~/.s25rttr/LSTS`, d'où RTTR charge ses images de
  remplacement ; retrait en un clic. Le dossier utilisateur est préparé d'abord (compte ou navigateur), comme pour
  l'import des sauvegardes, puis enregistré.

### Limitations

- **Pas de multijoueur en réseau** (LAN, lobby en ligne).
- **Pas de musique MIDI originale** de S2 (pas de synthétiseur MIDI). Les musiques OGG de RTTR fonctionnent.
- Performances un peu inférieures à la version native, à cause de l'émulation OpenGL.

---

## Quand RTTR évolue : mettre à jour les patchs

Les patchs sont testés sur le commit indiqué dans `patches/BASE_COMMIT`. Pour une version plus récente, le
script les applique avec une fusion à trois voies (`git am --3way`), ce qui absorbe la plupart des
changements. S'ils ne s'appliquent plus, le script s'arrête avec un message clair. Pour les mettre à jour :

```bash
./build.sh --ref master                 # échoue pendant "Applying the WebAssembly patches"
cd work/s25client                       # (ou work/s25client/external/libutil selon le message)
git am --3way ../../patches/s25client/*.patch
# corriger les conflits indiqués, puis :  git add <fichiers> && git am --continue   (pour chaque patch)
git format-patch --zero-commit --no-signature -o ../../patches/s25client <commit-de-depart>..HEAD
```

Pour les patchs de `libutil`, faites de même dans `work/s25client/external/libutil` avec `patches/libutil`.
Mettez ensuite `patches/BASE_COMMIT` à jour avec le nouveau commit de base.

Si une nouvelle version de RTTR plante ou s'affiche mal, les noms de fonctions sont conservés dans le
`.wasm` (`--profiling-funcs`) : la pile d'erreur de la console du navigateur indique directement l'endroit.

---

## Dépannage

| Problème | Solution |
|---|---|
| `failed to download port "sdl2"` (HTTP 403) | Le réseau bloque les archives GitHub : relancez avec `--ports-from-git`. |
| `The patches … do not apply` | La version de RTTR a trop changé : voir « Quand RTTR évolue ». |
| `Could NOT find Gettext` | Installez `gettext` (fournit `msgfmt`). |
| Page blanche ou « Échec du chargement » | La page doit être servie en HTTP, pas ouverte depuis le disque. |
| `serve.py` : « Download failed » | Aucune release n'est encore publiée, ou le réseau bloque GitHub : compilez avec `./build.sh`, puis `python3 serve.py` (qui sert alors `dist/`). |
| Le jeu demande les fichiers à chaque visite | Le navigateur bloque le stockage (navigation privée, données du site effacées). |
| Bandeau « Sauvegarde en ligne impossible » en jeu | Le serveur est injoignable, la session a expiré ou l'espace du compte est plein (`--quota`). Les données restent dans la page : ne la fermez pas avant le retour du serveur. |
| Pas d'écran de connexion | Le site n'est pas servi par `serve.py` (hébergement statique), ou `--no-accounts` est utilisé. |
| « aucun dossier LSTS dans ce fichier » | Ce n'est pas un pack exporté pour le jeu : dans l'Atelier d'assets, utilisez **Exporter pour le jeu** (et non « Pack de la sélection »). |
| Les images modifiées n'apparaissent pas | Le pack est chargé au lancement : rechargez la page puis relancez la partie. |

---

## Structure du dépôt

```
build.sh               Script complet : RTTR officiel → dist/ prêt à héberger
serve.py               Serveur Python : télécharge la dernière version, la sert, gère les comptes joueurs
.github/workflows/     build.yml : suivi de RTTR, compilation et publication automatiques ;
                       publish.yml : remise en ligne manuelle d'une release sur GitHub Pages
patches/s25client/     Patchs du jeu (format git, appliqués dans l'ordre)
patches/libutil/       Patchs du sous-module external/libutil
patches/BASE_COMMIT    Commit de RTTR sur lequel les patchs ont été testés
web/index.html         Page de lancement
web/stats.html         Tableau de bord de la partie (2ᵉ écran)
web/console.html       Console de programmation (/console)
web/rttr-script.js     Le langage de la console (interpréteur)
web/config.html        Réglages à la volée pendant la partie (/config)
web/rttr-theme.js      Style du jeu original pour les pages (images tirées des fichiers du jeu du joueur)
web/rttr-hud.js        Données affichées par-dessus le jeu (partagé par le jeu et /config)
web/admin.html         Administration du serveur (servie par serve.py sur /admin)
web/graphs.html        Graphiques des parties (servie par serve.py sur /graphs)
tools/package_web.py   Assemble dist/ à partir de la compilation
tools/pack_s2.py       Joint (optionnellement) vos fichiers Settlers II à dist/
CHANGELOG.md           Nouveautés de chaque version (affichées sur l'écran de lancement)
STRATEGIE-PARTIE-AUTOMATIQUE.md   La stratégie du script « Partie automatique », point par point
```

## Licence

Return to the Roots est distribué sous **GPL-2.0-or-later**. Les patchs de ce dépôt modifient son code et sont
distribués sous la même licence. *The Settlers II* est une marque de Ubisoft / Blue Byte ; ses fichiers de
jeu ne font pas partie de ce projet.
