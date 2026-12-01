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
| `s25client.js`, `s25client.wasm` | Le moteur du jeu (~7 Mo) |
| `data/manifest.json`, `data/part*.bin` | Données RTTR (cartes, musiques, traductions, ~100 Mo) compressées et découpées (~29 Mo) |
| `VERSION.txt` | Commit de RTTR compilé |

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
   (nom du type `RTTR master ae98f3f4 (2026-12-01)`). `serve.py --update` télécharge la plus récente ;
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
- **Affichage** : le jeu occupe tout l'espace de la page, et sa résolution s'adapte à la forme de l'écran
  (au minimum 800×600). Le bouton **⛶** en haut à droite passe en **plein écran**, et en paysage sur les
  téléphones qui le permettent. Safari sur iPhone n'autorise pas le plein écran d'une page : ajoutez-la à
  l'écran d'accueil (Partager → « Sur l'écran d'accueil »).
- **Sur téléphone et tablette**, les navigateurs ne permettent pas de choisir un dossier : utilisez l'archive
  `.zip` (créée sur un ordinateur, puis copiée sur l'appareil ou dans votre stockage en ligne). Le jeu se joue
  au doigt (le toucher remplace la souris).
- Les fichiers S2, les réglages, les sauvegardes et les replays restent dans le navigateur d'une visite à
  l'autre (sauf si on efface les données du site).

### Serveur Python prêt à l'emploi (`serve.py`)

Pour faire tourner le jeu sur un serveur ou un PC, sans rien compiler. Seul Python 3.8+ est nécessaire, sans
dépendance :

```bash
git clone https://github.com/MrP1xel/RTTR_webassembly.git
cd RTTR_webassembly
python3 serve.py
```

Le script télécharge la dernière version publiée automatiquement (voir « Publication automatique »), puis la
sert sur le port 8080. Ouvrez `http://localhost:8080/`, ou `http://<adresse-du-serveur>:8080/` depuis une
autre machine.

| Commande | Effet |
|---|---|
| `python3 serve.py` | Sert `dist/` s'il existe (votre propre build), sinon la dernière version téléchargée dans `site/` |
| `python3 serve.py --update` | Télécharge d'abord la version la plus récente |
| `python3 serve.py --port 80` | Change le port (les ports inférieurs à 1024 demandent les droits administrateur) |
| `python3 serve.py --host 127.0.0.1` | Accessible seulement depuis cette machine (par défaut : tout le réseau) |
| `python3 serve.py --dir chemin` | Sert un autre dossier |
| `python3 serve.py --s2 /chemin/Settlers2` | Joint **vos** fichiers Settlers II (dossier ou `.zip`) : serveur privé uniquement, voir ci-dessous |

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
# --update : récupère la dernière version à chaque démarrage du service
ExecStart=/usr/bin/python3 serve.py --update --quiet
Restart=on-failure
User=www-data

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl enable --now rttr     # démarre maintenant et à chaque redémarrage
sudo systemctl restart rttr          # pour passer à la dernière version
```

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

---

## Structure du dépôt

```
build.sh               Script complet : RTTR officiel → dist/ prêt à héberger
serve.py               Serveur Python : télécharge la dernière version et la sert
.github/workflows/     build.yml : suivi de RTTR, compilation et publication automatiques ;
                       publish.yml : remise en ligne manuelle d'une release sur GitHub Pages
patches/s25client/     Patchs du jeu (format git, appliqués dans l'ordre)
patches/libutil/       Patchs du sous-module external/libutil
patches/BASE_COMMIT    Commit de RTTR sur lequel les patchs ont été testés
web/index.html         Page de lancement
tools/package_web.py   Assemble dist/ à partir de la compilation
tools/pack_s2.py       Joint (optionnellement) vos fichiers Settlers II à dist/
```

## Licence

Return to the Roots est distribué sous **GPL-2.0-or-later**. Les patchs de ce dépôt modifient son code et sont
distribués sous la même licence. *The Settlers II* est une marque de Ubisoft / Blue Byte ; ses fichiers de
jeu ne font pas partie de ce projet.
