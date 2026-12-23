# Boutique Shinobi

Une boutique shinobi jouable au clavier ou au téléphone, pour gérer l'argent (Ryo), les
achats d'équipement et l'inventaire persistant de plusieurs personnages, selon les règles
« Système d'argent — JDR Naruto » (compatibles avec le système D10 / Succès du livre de
base Shinobi-Naruto-JDR).

Application 100 % statique : HTML/CSS/JavaScript vanilla, sans framework, sans étape de
build, sans dépendance npm, sans serveur. Aucune donnée ne quitte l'appareil : tout est
stocké dans le `localStorage` du navigateur.

## Fonctionnalités

Pages, dans l'ordre de la navigation : **Fiche** (page d'accueil), **Inventaire**,
**Boutique** (avec la légende des raretés en bas), **Panier**, **Missions**, **Ennemis**, **Carte**, **Profils**.

- **Profils multiples** : créer, renommer, dupliquer, supprimer des personnages (Genin /
  Chûnin / Jônin), chacun avec son solde de Ryo, son inventaire et son historique de
  transactions. Depuis la page Profils, « Voir tout l'historique » ouvre le journal complet
  d'un personnage.
- **Boutique** : parcourir les 7 catégories du catalogue (Combat, Infiltration, Perception, Soutien, Armes de
  jet, Parchemins et informations, Armes légendaires), filtrer par catégorie,
  rareté (sélection multiple), type ou nom, trier par prix croissant/décroissant,
  afficher/masquer les objets hors-commerce. En Combat, chaque arme existe aussi
  sous d'autres **apparences** pour le roleplay (bâton, tonfas, kama, naginata, kusarigama,
  griffes, zanbatō…), badge « Apparence » : même prix, même rareté et même bonus que l'arme
  dont elles reprennent les stats.
- **Panier** : ajoutez des objets (avec quantité) avant de les acheter pour voir le coût
  total, ajustez les quantités ou retirez une ligne, puis validez l'achat en une seule
  transaction pour le profil actif.
- **Fiche objet** : détail complet (rareté, prix, conditions d'utilisation, effet chiffré),
  accessible en cliquant un objet ou via une URL du type `#/item/pack-kunai`, avec achat
  immédiat ou ajout au panier.
- **Légende des raretés** (en bas de la Boutique) : le tableau ★ à ★★★★★, avec
  où trouver l'objet et ce que ça représente.
- **Inventaire** : objets possédés par profil actif, groupés par catégorie, avec
  consommation, revente à 50 % du prix d'achat, ou **annulation d'un achat récent** (remboursement
  intégral, pour corriger un achat par erreur), et la valeur totale de l'inventaire.
- **Missions & paie** : calculateur de rang de mission (D à S, plus un rang « Libre / Autre »
  pour un montant hors-barème) avec récompense par défaut et fourchette usuelle,
  partage à parts égales entre les profils participants, crédit en un clic, un formulaire
  d'ajustement manuel (décision du conteur), et un **journal des missions** (réservé au
  conteur, non visible des joueurs).
- **Ennemis** (pour le conteur, règles p. 108-109) : un **jet libre** (n'importe quel nombre de
  D10 et de succès automatiques), et les PNJ de la séance sans fiche détaillée : **seconds
  couteaux** (nom, pools de dés, énergie vitale ; le tableau « Valeur d'un PNJ », de Genin
  lambda à Jônin très puissant, ne fait que proposer des valeurs modifiables) et **groupes de
  figurants** (1 point d'énergie vitale par figurant, 1 D10 par figurant qui agit). Chaque
  ennemi a un ou plusieurs **pools** nommés (Combat, Perception, Baratin…), chacun avec ses D10,
  ses succès auto et son bouton « Lancer » (réglages sous « Modifier la fiche ») ; une **arme ou un équipement** ajoute son
  bonus aux jets d'un pool, nommé à part dans le détail du résultat ; une **bibliothèque de techniques** (noms prêts classés par art ninja, affinité et rang, dont des techniques de bandits ; descriptions à écrire, oppositions,
  tirage aléatoire) et une jauge de **chakra** activable par ennemi ; la carte
  affiche le total, la qualité et l'aide apportée à un protagoniste ;
  « Dupliquer » pour plusieurs ennemis identiques, « Retirer les ennemis non rangés » en fin
  de combat. Les ennemis se rangent dans des **groupes** nommés (« Ranger dans » sur la carte
  ou à la création) : un groupe est replié par défaut, ses ennemis n'apparaissent qu'en
  cliquant dessus. Chaque groupe s'**exporte** en un fichier `ennemis-<nom>.json`, que
  « Importer un groupe » recharge sur un autre appareil (toujours comme un nouveau groupe).
- **Fiche de ninja** (onglet « Fiche ») : la fiche papier `References/ShinobiFichePerso.pdf`
  rendue interactive pour le profil actif, avec les règles du livre (création p. 36-58,
  système de jeu p. 105-115). Mode **création** avec les budgets du grade (points restants,
  plafonds, avertissements non bloquants) puis mode **jeu** : jauges d'énergie vitale et de
  chakra, lanceur de d10 (réserve, réussite spontanée, relances par trait, succès
  automatiques, qualité, 10 derniers jets), lancement de technique avec dépense de chakra,
  appels d'aspects, initiative et répartition des jetons, roue des éléments avec natures
  combinées et Kekkei Genkai, PX / PA avec achats et annulation de la dernière dépense.
  La bourse et l'équipement sont ceux du shop. Une fois la création validée, les évolutions
  (caractéristiques, arts, éléments, énergie vitale et chakra max, maîtrise, nouvelles
  techniques) ne passent plus que par les PX / PA : chaque valeur affiche son prix, grisé tant
  que le solde ne suffit pas. Un parchemin de technique acheté au shop apprend une technique
  sans PA. Les joueurs saisissent eux-mêmes les PX / PA gagnés annoncés par le conteur. Sur téléphone,
  6 onglets (Ninja, Techniques, Éléments, Aspects, Sac, Progression) et un résumé toujours
  visible : énergie vitale, chakra, actions du tour, initiative, bourse, PX / PA et bouton de
  dés. Sur PC, ce résumé est une colonne fixe à gauche ; sur téléphone, un bloc compact au-dessus des onglets.
  Le bouton **Imprimer** ouvre un aperçu de la fiche papier `ShinobiFichePerso.pdf` remplie
  avec les valeurs du personnage, puis l'imprime sur une page A4 paysage (ou en PDF via
  « Enregistrer au format PDF » du navigateur).
- **Carte** (pour le conteur) : la carte de combat sur grille, décrite ci-dessous.
- **Export / import de profil** : téléchargez un profil (fiche de personnage comprise) en
  fichier `.json` depuis la page Profils ou la Fiche, et rechargez-le plus tard sur un autre
  appareil ou navigateur (voir ci-dessous).

## La carte de combat

Une carte sur grille pour placer et déplacer les pions. Aucune règle n'est calculée et aucun
dé n'est lancé : cela se fait à la table ou depuis les fiches.

1. **Créer une carte** (taille réglable), puis la dessiner au **Crayon** : maintenir le clic
   et glisser pour tracer le décor (route, sable, eau, arbres, rochers, bâtiments), des caisses, des murs
   (résistance au choix), du terrain difficile, du vide ou des hauteurs. Le fond est de
   l'herbe. Les arbres donnent un couvert de +1, les rochers et les caisses (charrette, tas de
   marchandises) +3. Les caisses se posent
   par-dessus l'herbe, la route, le sable ou la boue, qui restent visibles. La **Gomme** retire une
   chose à la fois (mur, puis caisses, puis décor, puis hauteur). Un trait s'annule d'un coup. Les pions ne se déplacent pas tant que le Crayon est
   ouvert. Les dessins sont dans `img/map/`.
   **Bâtiments** : au-dessus de la carte, « 🏯 Toits » ou « 🚪 Intérieurs ». Un pion posé sur
   un bâtiment va sur le toit ou à l'intérieur selon la vue choisie ; sa fiche permet aussi
   d'entrer ou de monter. Un petit rond en pointillés signale qui est à l'autre étage. En vue
   « Intérieurs », le Crayon aménage : cloisons (bloquent), portes, tatamis, tables (+1),
   caisses (+3), lits, boue, murs. On ne voit pas du dedans vers le dehors, et du haut d'un
   toit les autres bâtiments ne gênent pas la vue.
   **Pièce par pièce** : chez les joueurs, l'intérieur est noir tant qu'il n'est pas découvert
   (décor, pions, rounds des ennemis). Cloisons et portes séparent les pièces. Ils entrent par
   une porte, découvrent la pièce, puis passent la porte suivante ; ce qui est découvert le
   reste. Un bâtiment sans porte d'entrée s'ouvre par n'importe quel bord. En vue
   « Intérieurs », le conteur voit tout, les pièces inconnues teintées, avec un œil par pièce
   pour la dévoiler ou la recacher (puis « Montrer aux joueurs »).
2. **Pions** : un nom, un camp (bleu allié, rouge ennemi), « Ajouter sur la carte », puis un
   clic par pion jusqu'à « Terminé ». Les **joueurs** : un bouton par profil de l'ordinateur,
   ou « Importer des joueurs » (profils exportés, plusieurs à la fois), puis un clic par
   joueur. Un **mur** cliqué ouvre sa résistance : « − » quand il encaisse une attaque, il
   s'écroule à 0. Les **groupes d'ennemis** créés sur la page Ennemis ont
   chacun un bouton : un clic pose ensuite chaque ennemi (« Importer un fichier de groupe »
   fait de même avec un groupe exporté). Pour déplacer : faire glisser le pion,
   ou le cliquer puis cliquer une case (n'importe où, sauf cloison, mur ou case occupée).
   Un ennemi arrive **masqué** : les joueurs ne voient ni son pion ni ses rounds tant que le
   conteur ne l'a pas dévoilé (l'œil au coin du pion, ou « Caché aux joueurs » sur sa fiche).
   « Hors combat » grise et barre un pion ; sa case devient du terrain difficile, où un autre
   pion peut aller. « Sélectionner plusieurs pions » (ou Ctrl + clic)
   permet de les dévoiler, masquer, mettre hors combat ou retirer d'un coup.
3. **Mesurer** : distance, bande, ligne de vue, couvert et hauteur entre deux pions.
4. **Zones et murs** : poser un gabarit, voir qui est touché, créer ou retirer des murs.
5. **Rouleau d'initiative** (à droite de la carte) : choisir un pion, cliquer ses rounds. Les
   rounds 13 à 24 apparaissent avec « Voir 13 à 24 », ou seuls dès qu'ils servent.
   « Round suivant » descend le rouleau, « Nouveau tour » repart du premier en gardant la
   répartition, « Reset » revient au tour 1 avec un rouleau vide. Sous le rouleau, chaque
   ennemi a son jeton (le choisir, puis cliquer ses rounds). Chez les joueurs, les rounds
   ennemis n'apparaissent jamais ; « Round suivant » (conteur comme joueurs) s'arrête sur
   les seuls rounds des personnages joueurs. Les rounds ennemis sautés clignotent en rouge
   chez le conteur jusqu'à son prochain « Round suivant » (ou « ✔ joué »).
6. **↶ Annuler** revient sur la dernière manipulation, y compris celles des joueurs (liste
   oubliée au rechargement).
7. **Écran joueurs** : ouvre la vue des joueurs dans un onglet ; le glisser sur le second
   écran, puis F11. Il montre la carte **telle qu'au dernier « 📤 Montrer aux joueurs »** :
   le conteur peut dessiner, placer ou déplacer sans que rien ne bouge chez eux. Seul le
   rouleau d'initiative suit en direct. Les joueurs passent eux-mêmes de « Toits » à
   « Intérieurs ». Les joueurs y déplacent leurs pions bleus (clic sur le pion puis sur la
   case, ou glisser), sauf ceux qui sont hors combat. Ils placent aussi leur initiative :
   choisir son personnage (jetons sous le rouleau), puis cliquer un round (recliquer
   l'enlève). Pour leurs capacités, « Créer un mur » (avec sa résistance) et « Terrain
   difficile » : choisir la forme, cliquer la carte, puis « Créer ». Le reste du décor reste au
   conteur, qui peut annuler ou effacer (« Crayon », Gomme). Ce que font les joueurs arrive
   tout de suite sur la carte du conteur.
   Cela fonctionne sur **le même ordinateur** : un joueur sur son téléphone ou son propre PC
   ne verrait pas la partie.
Les cases s'agrandissent pour que la carte remplisse l'écran ; « − » et « + » changent leur
taille. **Exporter** enregistre la carte vierge ou le combat en cours ; **Importer** recharge
le fichier comme une nouvelle carte.

## Lancer l'application en local

Ouvrez simplement `index.html` (double-clic, ou glisser-déposer dans un onglet du
navigateur). C'est tout — pas de serveur, pas d'installation, pas de terminal. Le
JavaScript est écrit en scripts classiques (pas de modules ES), donc rien n'empêche de
l'ouvrir directement depuis le disque (`file://`).

Aucune connexion internet n'est requise, même au premier chargement : aucune police, aucun
script ni aucune feuille de style externe n'est chargé depuis un CDN. Les polices des titres
(Dela Gothic One et M PLUS Rounded 1c, licence SIL Open Font License) sont incluses dans le
dossier `fonts/`, avec leurs licences.

## Publier l'application

Comme c'est un dossier de fichiers statiques, la publier consiste juste à héberger ce
dossier tel quel (GitHub Pages, Netlify, Cloudflare Pages, un simple hébergement mutualisé,
etc.). Il n'y a rien à construire, rien à configurer côté serveur, et aucune base de
données à gérer : uploadez le dossier, c'est fini.

## Persistance des données

Tout est stocké dans le `localStorage` du navigateur, sous des clés préfixées
`shinobi-shop:v1:...` (profils, profil actif, réglages d'affichage, journal des missions,
ennemis du conteur, et cartes de combat).
Rien n'est envoyé sur le réseau — il n'y a ni backend ni base de données. Les données
restent donc propres à un navigateur et un appareil : si vous jouez depuis plusieurs
appareils, chacun aura son propre état local.

Le **panier** fait exception : il n'est volontairement pas persisté, c'est une simple zone
de préparation d'achat qui se vide au rechargement de la page.

### Transférer un profil vers un autre appareil

Comme les données restent dans le navigateur, il n'y a pas de synchronisation automatique
entre appareils. Pour jouer le même personnage ailleurs :

1. Sur l'appareil d'origine, allez dans **Profils**, repérez la carte du personnage et
   cliquez sur **Exporter** — un fichier `boutique-shinobi-<nom>.json` est téléchargé.
2. Transférez ce fichier vers l'autre appareil (clé USB, e-mail, cloud, etc.).
3. Sur l'autre appareil, ouvrez l'application, allez dans **Profils**, cliquez sur
   **Importer un profil** et sélectionnez le fichier.
4. Si un profil avec le même identifiant existe déjà à cet endroit, l'application demande
   s'il faut **remplacer** la version locale (écrase solde/inventaire/historique par la
   version importée) ou **importer comme copie** (crée un second profil distinct).

Le fichier exporté contient tout le profil (solde, inventaire, historique, fiche de
personnage) mais rien d'autre — pas les autres profils, pas les réglages d'affichage. Les
boutons « Exporter » / « Importer » existent aussi en haut de la Fiche.

Si le navigateur bloque le stockage (certaines navigations privées), l'application
fonctionne quand même en mémoire et la Fiche affiche un avertissement : pensez à exporter.

### Réinitialiser les données

Pour repartir de zéro (tout supprimer : profils, soldes, inventaires, historiques,
réglages, et cartes de combat — exporter d'abord ce que l'on veut garder) :

- Dans les outils de développement du navigateur (F12) → onglet **Application**
  (Chrome/Edge) ou **Stockage** (Firefox) → **Stockage local** → supprimez les entrées
  commençant par `shinobi-shop:`.
- Ou, plus simplement, ouvrez la console du navigateur sur la page de l'application et
  exécutez :
  ```js
  Object.keys(localStorage)
    .filter((key) => key.startsWith("shinobi-shop"))
    .forEach((key) => localStorage.removeItem(key));
  location.reload();
  ```

## Structure du projet

Voir [STRUCTURE.md](STRUCTURE.md) pour l'architecture détaillée : arborescence commentée,
flux de données, schémas des modèles de données, convention des clés `localStorage` et
stratégie de version de schéma, et comment ajouter un objet ou une vue.
