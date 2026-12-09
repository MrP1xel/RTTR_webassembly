# Stratégie du script « Partie automatique »

Ce document explique, point par point, ce que fait le script « Partie automatique » de la console de programmation
(page `/console`, menu **Exemples…**). Le script joue tout seul pour vous : il construit, règle l'économie, agrandit
le royaume, gère l'armée et attaque quand il est prêt. Chaque décision est écrite dans le journal de la console avec
sa raison.

## 0. Fonctionnement général

1. Le script tourne en boucle : **un tour toutes les 15 secondes environ**, jusqu'au bouton **■ Arrêter**.
2. À chaque tour, il ferme les fenêtres d'information du jeu, règle l'armée, puis l'économie, puis tout le reste
   (agrandissement, mines, routes, sécurité…).
3. Il ne lance **qu'un nouveau bâtiment par partie de l'économie et par tour**, avec **4 chantiers économiques au plus**
   à la fois (sans compter les mines). Il attend 8 tours (2 minutes) avant de refaire un même type de bâtiment pour la
   même raison.
4. Chaque nouveau bâtiment est relié aux routes, et des drapeaux sont posés le long de sa route.
5. Toutes les 10 tours, le journal affiche les stocks (planches, pierres, blé, farine, pain, eau, poisson, viande,
   bière, minerai, fer, charbon, épées, boucliers) et le nombre de soldats libres.

## 1. Les priorités

Le script avance par étapes. Une étape ne commence que quand la précédente est en place. Les étapes déjà en place
restent toujours entretenues. Le journal annonce chaque changement par « === Priorité N : … === ».

1. **Bois et pierre** : une scierie, au moins 2 bûcherons, un forestier et une carrière (s'il y a des pierres). On
   passe à l'étape suivante avec au moins 10 planches en stock.
2. **Nourriture** : 2 fermes, un moulin, une boulangerie, un puits, une porcherie et un abattoir. La brasserie (bière
   des soldats) commence aussi à cette étape.
3. **Mines** : géologues, mines, fonderie, armurerie, atelier d'outils. On passe à l'armée dès qu'il y a une mine de
   charbon et une mine de fer, ou au plus tard après 10 minutes de recherche.
4. **Tout pour l'armée** : recrutement au maximum, 2 armureries, 2 brasseries, 2 fonderies, un hôtel des monnaies dès
   qu'il y a de l'or. On ne revient jamais en arrière.

## 2. La filière du bois et de la pierre

1. **Scierie** près du quartier général.
2. **Bûcherons** dans toutes les forêts : là où il y a le plus d'arbres. Un bûcheron qui reste à 0 % (plus d'arbres à
   sa portée) est démoli.
3. **Forestiers** pour replanter, mais **JAMAIS près d'une ferme** : au moins 9 cases de toute ferme. Un forestier mal
   placé est démoli.
4. **Carrières** : le script repère tous les gisements de pierres découverts (tas proches regroupés) et y construit
   **1 ou 2 carrières selon la taille** du gisement. Les carrières qui n'ont plus de pierres sont démolies.

## 3. La nourriture

1. **Blé** :
   - assez de fermes pour tous ceux qui consomment du blé (moulins, brasseries, porcheries, charbonniers), plus une
     s'il en manque ; jusqu'à 16 fermes ;
   - les fermes sont construites partout où il y a de la place pour les champs, loin des forestiers et à au moins
     4 cases les unes des autres.
2. **Fermes improductives** : une ferme restée **à 0 % pendant 6 minutes** avec son fermier est démolie, et **plus
   jamais une ferme n'est construite à cet endroit**. Le script s'en souvient pour cette carte, même aux parties
   suivantes.
3. **Champs dégagés** : les routes et drapeaux sont tenus à l'écart des champs (2 cases autour des fermes) et les bouts
   de route en cul-de-sac qui traversent des champs sont retirés.
4. **Farine et pain** :
   - trop de blé → un moulin de plus ;
   - il manque de la farine → un moulin de plus ;
   - trop de farine → une boulangerie de plus ;
   - un puits pour l'eau.
5. **Poisson** : des pêcheries **seulement au bord de la mer**, jamais au bord d'un lac.
6. **Viande** : chasseur, fermes de cochons et abattoir.

## 4. Les mines et l'industrie

1. **Prospection** : des géologues (2 à la fois) dans chaque montagne du territoire.
2. **Toutes les mines découvertes sont construites** : une mine du bon type sur chaque panneau des géologues (charbon,
   fer, or, granite), autant que la place le permet (seulement pas deux mines du même type collées).
3. **Place pour les mines** : 2 minutes après le passage des géologues, leur drapeau est retiré (sauf s'il sert déjà
   de drapeau à une mine).
4. **Montagne épuisée** : quand toutes les mines d'une montagne ont été détruites :
   1. **toutes nos routes sur cette montagne sont supprimées**, ainsi que les drapeaux qui ne servent à aucun
      bâtiment ;
   2. au tour suivant, **2 géologues** y reviennent chercher de nouveaux filons ;
   3. les **nouvelles mines sont construites partout où c'est possible** sur les nouveaux panneaux, puis le drapeau
      des géologues est retiré.
5. **Industrie** dès qu'il y a du minerai, du fer ou du charbon : fonderie, armurerie et atelier d'outils.
6. **Charbonnier** s'il manque du charbon et qu'il n'y a pas de mine de charbon.
7. **Hôtel des monnaies** dès qu'il y a de l'or (ou une mine d'or) : les pièces font monter les soldats en grade.
8. **Outils** : ceux qui manquent sont commandés en priorité à l'atelier, autant qu'il y a de bâtiments qui attendent
   leur ouvrier (pioches pour les mines, faux pour les fermes, haches pour les bûcherons…).

## 5. La répartition des marchandises en temps réel

Le script règle la fenêtre « Répartition » du jeu selon ce qui manque :

1. **Blé** entre moulin, brasserie, porcherie et charbonnier : plus pour celui dont le produit manque (farine, bière,
   viande, charbon), moins pour celui dont le produit s'entasse.
2. **Eau** entre boulangerie, brasserie et porcherie, au même rythme.
3. **Fer** : d'abord l'atelier s'il manque des outils, sinon l'armurerie.
4. **Planches** : plus pour l'atelier s'il manque des outils.
5. **Charbon** : la fonderie si du minerai attend, l'armurerie si le fer attend ou si l'armée est prioritaire.
6. **Nourriture des mines** : chaque mine est d'autant mieux nourrie que ce qu'elle produit manque dans l'économie
   (charbon, minerai de fer, pierres ; l'or seulement s'il y a un hôtel des monnaies).

## 6. S'agrandir

1. **L'économie d'abord** : on ne construit un bâtiment militaire pour s'agrandir que si l'économie suit (assez de
   planches et de pierres, pas trop de chantiers), ou s'il n'y a plus de place pour construire.
2. **Un éclaireur avant chaque agrandissement** : il part vers l'endroit visé ; on construit 2 tours plus tard, quand
   la zone est explorée.
3. **La meilleure zone** : on vise les endroits du bord qui ont le plus de terre, d'arbres, de pierres et de
   montagnes, et on évite les impasses (eau, bord de carte, territoire ennemi).
4. **Bord du territoire libre** : les **3 cases au bord du territoire** (côté terres sans maître) restent réservées aux
   bâtiments militaires, mines, catapultes et tours d'observation. L'économie se construit à l'intérieur, et on peut
   toujours s'agrandir. Le bord face à la mer ou à l'ennemi n'est pas réservé.

## 7. L'armée

1. **Recrutement toujours au maximum.** Un soldat = un assistant + une bière + une épée + un bouclier.
2. **Jamais de bâtiment militaire sans soldat** : on ne construit un bâtiment militaire (agrandissement, forteresse,
   frontière) que s'il reste un soldat libre pour l'occuper.
3. **Pénurie de soldats** : l'intérieur ne garde qu'un soldat, le milieu 2 et la frontière 5 ; les soldats en trop
   partent occuper les bâtiments vides et les frontières. La bière et les armes passent en priorité.
4. **Assez de soldats** : l'occupation remonte (intérieur 1, milieu 4, frontière 8 ; en guerre : intérieur 3, milieu 6,
   frontière 8).
5. **Ennemis en vue** : plus de soldats dans les bâtiments, 2 armureries, 2 brasseries, 2 fonderies.
6. **Épées, boucliers et bière dans un même entrepôt** : le jeu ne recrute un soldat que dans un entrepôt qui a à la
   fois une épée, un bouclier, de la bière et un assistant. Avec plusieurs entrepôts, ces marchandises se dispersent
   et plus personne ne recrute. Le script les rassemble toutes au QG (s'il a été détruit : dans l'entrepôt qui a le
   plus d'assistants), réglé sur « stocker » pour ces trois marchandises, et remet les autres entrepôts en réglage
   normal. Les recrues possibles (`soldats().recrues`) sont comptées entrepôt par entrepôt.

## 8. La sécurité du territoire

1. **Frontières face à l'ennemi** : une forteresse (ou une tour de guet) au bord du territoire là où l'ennemi est le
   plus proche, et une **catapulte** à côté de chaque forteresse qui voit l'ennemi.
2. **Forteresses au milieu du territoire** : là où on est à plus de 14 cases de toute forteresse et du QG.
3. Ces constructions attendent d'avoir assez de matériaux (25 planches, 20 pierres) et des soldats libres.

## 9. Attaquer l'ennemi

On n'attaque que si **les deux conditions** sont réunies :

1. **Armée suffisante** : au moins 5 soldats en réserve dans les entrepôts (ou prêts à être recrutés), pas de pénurie.
2. **Économie solide** : les 4 priorités en place, au moins 20 planches, 15 pierres, 10 de nourriture (pain, poisson,
   viande), et une armurerie, une brasserie et une fonderie qui tournent.

Alors :

- le réglage « attaquants » passe au maximum ;
- **une attaque à la fois**, toutes les 30 secondes au plus, contre le bâtiment ennemi visible où nos soldats proches
  sont assez nombreux : 3 contre une baraque, 4 contre un poste de garde, 6 contre une tour de guet, 9 contre une
  forteresse, 10 contre un quartier général ;
- jamais deux attaques sur un bâtiment déjà attaqué.

## 10. Les routes et le transport

1. **Relier** : chaque bâtiment est relié au réseau ; les routes qui ne sont plus connectées sont reliées
   automatiquement.
2. **Drapeaux** le long des routes (tous les 2 points quand c'est possible) : plus de porteurs, transport plus rapide.
3. **Raccourcis** : une route directe quand le chemin actuel fait au moins le double.
4. **Routes de secours** autour des drapeaux encombrés, pour que les marchandises se partagent.
5. **Grand territoire** : les bâtiments militaires, entrepôts et QG éloignés sont reliés par des routes directes quand
   le chemin fait un grand détour.
6. **Entrepôts** aux points stratégiques : là où au moins 5 bâtiments sont à plus de 14 cases de tout entrepôt.
7. **Autour des fermes** : les routes contournent les champs quand un autre chemin existe.

## 11. Divers

1. **Fenêtres d'information** (nouveau territoire, mission…) fermées automatiquement.
2. **Souvenirs d'une partie à l'autre** : les endroits interdits aux fermes sont gardés dans le navigateur pour la
   carte.

## 12. Tout régler pendant la partie (`/config`)

Sur la page **Réglages à la volée** (`/config`, bouton ⚙ du jeu), chaque partie de cette stratégie peut être activée
ou désactivée pendant que le script tourne, au tour suivant :

1. **Général** : mettre le script en pause, fermer les fenêtres d'information, stocks dans le journal.
2. **Économie** : outils, répartition en temps réel, carrières, démolition des bâtiments épuisés, fermes à 0 %.
   L'interrupteur général « Démolitions automatiques » coupe d'un coup toutes les démolitions : celles du script
   (bûcherons et fermes à 0 %, carrières vides) et celles du jeu (mines épuisées, puits taris).
3. **Territoire** : agrandissement, éclaireurs, géologues et mines, montagnes épuisées.
4. **Armée** : réglages automatiques de l'armée (désactivés, c'est vous qui réglez l'armée sur la page), forteresses
   et catapultes, attaques.
5. **Routes** : optimisation, routes coupées et territoire reliés, entrepôts, épées, boucliers et bière dans un
   même entrepôt.
6. **Nombres** : durée d'un tour (15 s), chantiers de l'économie à la fois (4), cases libres au bord du territoire
   (3), soldats en réserve pour attaquer (5).

La même page choisit les données affichées par-dessus le jeu (matériaux, nourriture, métaux, armée, ennemis,
programme en cours).

## Mettre à jour le script

Après une nouvelle version : installer la version, relancer `serve.py`, recharger l'onglet du jeu et celui de la
console, puis choisir de nouveau « Partie automatique » dans **Exemples…**.
