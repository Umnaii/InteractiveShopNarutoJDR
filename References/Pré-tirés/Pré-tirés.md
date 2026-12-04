# Personnages pré-tirés — test d'équilibrage

Douze ninjas originaux, quatre par grade, construits avec la création de la Fiche (budgets du grade dépensés exactement, aucun avertissement). Chaque équipe a les mêmes rôles : combat, infiltration, perception, soutien. Ils sont prêts à jouer : mode **Jeu**, 0 PX / 0 PA gagnés, énergie vitale et chakra pleins, un objet de bonus au plafond du grade et un pack de kunaï.

**Pour les charger** : page **Profils** → **Importer un profil** → choisir le fichier `.json` du personnage. Ces fichiers ne sont pas publiés sur le site (dossier `References/`).

## Repères pour l'équilibrage

- Un D10 rapporte en moyenne **0,6 succès** (10 = 2 succès, 5 à 9 = 1, 4 = −1, 1 à 3 = 0). Succès moyens d'un jet ≈ **0,6 × nombre de dés + succès automatiques**, avant relances de traits et aspects.
- Chaque trait qui s'applique donne 1 relance ; un aspect appelé donne +2 succès (ou un autre effet).
- « Réserve » = caractéristique + art + équipement (plafonné par le grade) + effet de maîtrise ; succès auto = maîtrise + élément de la technique + équipement.
- Seuils de qualité : 1 Moyenne, 3 Honnête, 6 Bonne, 10 Grande, 15 Excellente, 20 Superbe.

Tableau « Valeur d'un PNJ » (p. 108) avec la moyenne au milieu de chaque fourchette, pour comparer :

| PNJ | D10 | Succès auto | Moyenne (milieu) |
|---|---|---|---|
| Genin lambda | 3 à 8 | -1 à 2 | ≈ 3,8 |
| Genin puissant | 6 à 10 | 0 à 3 | ≈ 6,3 |
| Chûnin lambda | 8 à 12 | 3 à 5 | ≈ 10,0 |
| Chûnin moyen | 10 à 15 | 4 à 7 | ≈ 13,0 |
| Chûnin puissant | 10 à 18 | 5 à 10 | ≈ 15,9 |
| Jônin lambda | 12 à 15 | 5 à 8 | ≈ 14,6 |
| Jônin puissant | 15 à 25 | 8 à 10 | ≈ 21,0 |
| Jônin très puissant | 25 ou + | 10 ou + | ≈ 25,0 |

## Genin

Équipe de Genin fraîchement promus (rang D / C).

| Ninja | Rôle | Énergie vitale | Chakra | Initiative | Meilleur jet (sans technique) |
|---|---|---|---|---|---|
| **Ryûga Tsukishiro** | Combattant (taijutsu) | 5 | 22 | 1D10 +4 | Combat + Taijutsu : 11 D10 ≈ 6,6 succès |
| **Sayo Minase** | Infiltration (genjutsu) | 5 | 22 | 1D10 +1 | Infiltration + Genjutsu : 11 D10 ≈ 6,6 succès |
| **Kenta Mizuhara** | Perception (ninjutsu à distance) | 5 | 22 | 1D10 +2 | Perception + Ninjutsu : 10 D10 ≈ 6,0 succès |
| **Akane Ishikawa** | Soutien (médic-nin) | 5 | 22 | 1D10 +1 | Soutien + Ninjutsu : 11 D10 ≈ 6,6 succès |

### Ryûga Tsukishiro — Combattant (taijutsu)

*« L'éclair de la promo » · Masculin, 13 ans · clan Tsukishiro.* Petit, nerveux, bandages aux poings. Fonce d'abord, réfléchit ensuite ; veut prouver qu'un ninja peut briller sans grand ninjutsu.

Fichier : `pretire-genin-ryuga-tsukishiro.json` · Énergie vitale **5** · Chakra **22** (dont 1 PA converti) · Initiative 1D10 +4 · Bourse 5 000 Ryo

| Caractéristique | Valeur | Traits (1 relance chacun) |
|---|---|---|
| Combat | 4 | Poings de fer, Endurance de roc, Réflexes foudroyants, Ne recule jamais |
| Infiltration | 1 | Grimpe aux arbres |
| Perception | 2 | Lit les postures, Sens du danger |
| Soutien | 1 | Remonte le moral |

**Arts ninja** : Ninjutsu 4 · Taijutsu 6 · Genjutsu 2 · Fûinjutsu 0 · Kuchiyose 0

**Éléments** : Katon −1 · Fûton −1 · Raiton +1 · Doton −2 · Suiton −1 — affinité Raiton (Foudre), faible Doton (Terre).

| Technique | Art | Rang (chakra) | Maîtrise | Jet type | Réserve | Moyenne |
|---|---|---|---|---|---|---|
| Henge – Métamorphose | Genjutsu 2 | E (1) | Débutant | Infiltration | 1 D10 | ≈ 0,6 |
| Kawarimi – Substitution | Ninjutsu 4 | E (1) | Débutant | Combat | 7 D10 | ≈ 4,2 |
| Bunshin – Clone | Genjutsu 2 | E (1) | Débutant | Infiltration | 1 D10 | ≈ 0,6 |
| Tourbillon de la feuille | Taijutsu 6 | D (2) | Acquise | Combat | 11 D10 | ≈ 6,6 |
| Raiton – Décharge de la paume (Foudre) | Ninjutsu 4 | C (3) | Connue | Combat | 8 D10 +1 auto | ≈ 5,8 |

**Aspects** : Réputations — « Le plus rapide de sa promotion » ; Clan — « Les Tsukishiro ne fuient jamais » ; Personnalité — « Tête brûlée au grand cœur », « Incapable de refuser un défi » ; Liens — « Rival juré de Kenta » ; Autres — « Mauvais en genjutsu, et il le sait ».

**Équipement** : Gantelets renforcés (+1 dé en Combat à mains nues), Pack de 5 kunai.

### Sayo Minase — Infiltration (genjutsu)

*« La brume » · Féminin, 12 ans · clan Minase.* Silencieuse, toujours en retrait, cheveux gris-bleu. Observe tout et ne parle que quand c'est utile.

Fichier : `pretire-genin-sayo-minase.json` · Énergie vitale **5** · Chakra **22** (dont 1 PA converti) · Initiative 1D10 +1 · Bourse 5 000 Ryo

| Caractéristique | Valeur | Traits (1 relance chacun) |
|---|---|---|
| Combat | 1 | Esquive |
| Infiltration | 4 | Pas feutrés, Se fond dans la foule, Crochetage, Patience infinie |
| Perception | 2 | Remarque les détails, Lit sur les lèvres |
| Soutien | 1 | Calme les autres |

**Arts ninja** : Ninjutsu 4 · Taijutsu 2 · Genjutsu 6 · Fûinjutsu 0 · Kuchiyose 0

**Éléments** : Katon −1 · Fûton −1 · Raiton −2 · Doton −1 · Suiton +1 — affinité Suiton (Eau), faible Raiton (Foudre).

| Technique | Art | Rang (chakra) | Maîtrise | Jet type | Réserve | Moyenne |
|---|---|---|---|---|---|---|
| Henge – Métamorphose | Genjutsu 6 | E (1) | Débutant | Infiltration | 9 D10 | ≈ 5,4 |
| Kawarimi – Substitution | Ninjutsu 4 | E (1) | Débutant | Combat | 3 D10 | ≈ 1,8 |
| Bunshin – Clone | Genjutsu 6 | E (1) | Débutant | Infiltration | 9 D10 | ≈ 5,4 |
| Suiton – Brume dissimulatrice (Eau) | Ninjutsu 4 | D (2) | Connue | Infiltration | 8 D10 +1 auto | ≈ 5,8 |
| Illusion des pétales | Genjutsu 6 | C (3) | Acquise | Infiltration | 11 D10 | ≈ 6,6 |

**Aspects** : Réputations — « Personne ne l'entend arriver » ; Clan — « Héritière d'un clan de messagers » ; Personnalité — « Méfiante envers les adultes », « Curiosité dévorante » ; Liens — « Doit la vie à Akane » ; Autres — « Peur panique de l'orage ».

**Équipement** : Tenue de camouflage (+1 dé en Infiltration en terrain naturel), Pack de 5 kunai.

### Kenta Mizuhara — Perception (ninjutsu à distance)

*« Le faucon » · Masculin, 13 ans · clan Mizuhara.* Grand, lunettes de vol sur le front, toujours perché en hauteur. Stratège qui se croit plus malin que tout le monde.

Fichier : `pretire-genin-kenta-mizuhara.json` · Énergie vitale **5** · Chakra **22** (dont 1 PA converti) · Initiative 1D10 +2 · Bourse 5 000 Ryo

| Caractéristique | Valeur | Traits (1 relance chacun) |
|---|---|---|
| Combat | 2 | Tir précis, Garde ses distances |
| Infiltration | 1 | Reste immobile des heures |
| Perception | 4 | Vue perçante, Repère les pièges, Lit le terrain, Mémoire photographique |
| Soutien | 1 | Plans de bataille |

**Arts ninja** : Ninjutsu 5 · Taijutsu 4 · Genjutsu 3 · Fûinjutsu 0 · Kuchiyose 0

**Éléments** : Katon −2 · Fûton +1 · Raiton −1 · Doton −1 · Suiton −1 — affinité Fûton (Vent), faible Katon (Feu).

| Technique | Art | Rang (chakra) | Maîtrise | Jet type | Réserve | Moyenne |
|---|---|---|---|---|---|---|
| Henge – Métamorphose | Genjutsu 3 | E (1) | Débutant | Infiltration | 2 D10 | ≈ 1,2 |
| Kawarimi – Substitution | Ninjutsu 5 | E (1) | Débutant | Combat | 5 D10 | ≈ 3,0 |
| Bunshin – Clone | Genjutsu 3 | E (1) | Débutant | Infiltration | 2 D10 | ≈ 1,2 |
| Fûton – Lame de vent (Vent) | Ninjutsu 5 | C (3) | Acquise | Combat | 7 D10 +1 auto | ≈ 5,2 |
| Œil du faucon | Ninjutsu 5 | D (2) | Connue | Perception | 9 D10 | ≈ 5,4 |

**Aspects** : Réputations — « Premier à l'examen écrit » ; Clan — « Fauconniers de père en fils » ; Personnalité — « Arrogant mais loyal », « Déteste l'improvisation » ; Liens — « Rival juré de Ryûga » ; Autres — « Vertige… sauf quand il vole ».

**Équipement** : Jumelles de campagne (+1 dé en Perception pour observer à distance), Pack de 5 kunai.

### Akane Ishikawa — Soutien (médic-nin)

*« Petite sœur » · Féminin, 12 ans · clan Ishikawa.* Joues rondes, sacoche de plantes toujours pleine. Apprentie à l'hôpital du village, elle soigne avant de se battre.

Fichier : `pretire-genin-akane-ishikawa.json` · Énergie vitale **5** · Chakra **22** (dont 1 PA converti) · Initiative 1D10 +1 · Bourse 5 000 Ryo

| Caractéristique | Valeur | Traits (1 relance chacun) |
|---|---|---|
| Combat | 1 | Mains rapides |
| Infiltration | 1 | Passe inaperçue |
| Perception | 2 | Diagnostic au premier regard, Connaît les poisons |
| Soutien | 4 | Premiers soins, Herboristerie, Garde son sang-froid, Encourage l'équipe |

**Arts ninja** : Ninjutsu 6 · Taijutsu 3 · Genjutsu 3 · Fûinjutsu 0 · Kuchiyose 0

**Éléments** : Katon −1 · Fûton −2 · Raiton −1 · Doton +1 · Suiton −1 — affinité Doton (Terre), faible Fûton (Vent).

| Technique | Art | Rang (chakra) | Maîtrise | Jet type | Réserve | Moyenne |
|---|---|---|---|---|---|---|
| Henge – Métamorphose | Genjutsu 3 | E (1) | Débutant | Infiltration | 2 D10 | ≈ 1,2 |
| Kawarimi – Substitution | Ninjutsu 6 | E (1) | Débutant | Combat | 5 D10 | ≈ 3,0 |
| Bunshin – Clone | Genjutsu 3 | E (1) | Débutant | Infiltration | 2 D10 | ≈ 1,2 |
| Paume mystique – Soins | Ninjutsu 6 | C (3) | Acquise | Soutien | 11 D10 | ≈ 6,6 |
| Doton – Mur de terre (Terre) | Ninjutsu 6 | C (3) | Connue | Soutien | 10 D10 +1 auto | ≈ 7,0 |

**Aspects** : Réputations — « La petite de l'hôpital » ; Clan — « Famille de potiers de la vallée » ; Personnalité — « Ne laisse personne derrière », « Têtue comme une mule » ; Liens — « A sauvé Sayo d'une noyade » ; Autres — « Ne supporte pas la vue de son propre sang ».

**Équipement** : Trousse de soin de campagne (+1 dé en Soutien pour les premiers soins), Pack de 5 kunai.

## Chûnin

Équipe de Chûnin expérimentés (rang C / B).

| Ninja | Rôle | Énergie vitale | Chakra | Initiative | Meilleur jet (sans technique) |
|---|---|---|---|---|---|
| **Daigo Hayashi** | Combattant (kenjutsu, raiton) | 10 | 32 | 1D10 +5 | Combat + Taijutsu : 16 D10 ≈ 9,6 succès |
| **Mio Sakurazawa** | Infiltration (genjutsu, suiton) | 10 | 38 | 1D10 +2 | Infiltration + Genjutsu : 16 D10 ≈ 9,6 succès |
| **Taiga Kurosawa** | Perception (ninjutsu, katon) | 10 | 36 | 1D10 +3 | Perception + Ninjutsu : 16 D10 ≈ 9,6 succès |
| **Yuzuki Amano** | Soutien (médic-nin, fûinjutsu) | 10 | 38 | 1D10 +2 | Soutien + Ninjutsu : 16 D10 ≈ 9,6 succès |

### Daigo Hayashi — Combattant (kenjutsu, raiton)

*« Lame d'orage » · Masculin, 19 ans · clan Hayashi.* Carrure de bûcheron, katana dans le dos, cicatrice sur l'arcade. Chef d'équipe direct, protecteur, un peu trop sûr de lui.

Fichier : `pretire-chunin-daigo-hayashi.json` · Énergie vitale **10** · Chakra **32** (dont 1 PA converti) · Initiative 1D10 +5 · Bourse 20 000 Ryo

| Caractéristique | Valeur | Traits (1 relance chacun) |
|---|---|---|
| Combat | 5 | Maître du katana, Frappe la première, Encaisse les coups, Garde de fer, Combat à plusieurs |
| Infiltration | 2 | Déplacement rapide, Embuscade |
| Perception | 3 | Lit l'adversaire, Sens du danger, Repère le chef |
| Soutien | 2 | Commandement, Tient les lignes |

**Arts ninja** : Ninjutsu 8 · Taijutsu 9 · Genjutsu 3 · Fûinjutsu 2 · Kuchiyose 2

**Éléments** : Katon −1 · Fûton 0 · Raiton +2 · Doton −2 · Suiton −1 — affinité Raiton (Foudre), seconde Fûton (Vent), faible Doton (Terre).

| Technique | Art | Rang (chakra) | Maîtrise | Jet type | Réserve | Moyenne |
|---|---|---|---|---|---|---|
| Henge – Métamorphose | Genjutsu 3 | E (1) | Débutant | Infiltration | 3 D10 | ≈ 1,8 |
| Kawarimi – Substitution | Ninjutsu 8 | E (1) | Acquise | Combat | 15 D10 | ≈ 9,0 |
| Bunshin – Clone | Genjutsu 3 | E (1) | Débutant | Infiltration | 3 D10 | ≈ 1,8 |
| Raiton – Lame de foudre (Foudre) | Ninjutsu 8 | B (4) | Maîtrisée | Combat | 15 D10 +3 auto | ≈ 12,0 |
| Danse de la lame | Taijutsu 9 | C (3) | Perfectionnée | Combat | 16 D10 +2 auto | ≈ 11,6 |
| Fûton – Pas du vent (Vent) | Ninjutsu 8 | D (2) | Acquise | Infiltration | 10 D10 | ≈ 6,0 |

**Aspects** : Réputations — « A tenu le pont seul face à dix bandits » ; Clan — « Les Hayashi servent le village depuis trois générations » ; Personnalité — « Protège les plus jeunes », « Ne supporte pas l'échec » ; Hérédité — « Le sang chaud des Hayashi » ; Liens — « Ancien équipier de Mio » ; Autres — « Doit une faveur à un forgeron de Kiri ».

**Équipement** : Katana de forgeron renommé (+2 dés en Combat avec la lame), Pack de 5 kunai.

### Mio Sakurazawa — Infiltration (genjutsu, suiton)

*« Le miroir » · Féminin, 20 ans · clan Sakurazawa.* Élégante, sourire poli, kimono de voyage. Spécialiste des missions d'espionnage, elle change de visage comme de chemise.

Fichier : `pretire-chunin-mio-sakurazawa.json` · Énergie vitale **10** · Chakra **38** (dont 4 PA convertis) · Initiative 1D10 +2 · Bourse 20 000 Ryo

| Caractéristique | Valeur | Traits (1 relance chacun) |
|---|---|---|
| Combat | 2 | Coup en traître, Esquive |
| Infiltration | 5 | Déguisement parfait, Mensonge naturel, Pas feutrés, Crochetage, Fuite |
| Perception | 3 | Lit les émotions, Remarque les détails, Écoute aux portes |
| Soutien | 2 | Négociation, Rassure les civils |

**Arts ninja** : Ninjutsu 7 · Taijutsu 5 · Genjutsu 9 · Fûinjutsu 3 · Kuchiyose 0

**Éléments** : Katon −1 · Fûton 0 · Raiton −2 · Doton −1 · Suiton +2 — affinité Suiton (Eau), seconde Fûton (Vent), faible Raiton (Foudre).

| Technique | Art | Rang (chakra) | Maîtrise | Jet type | Réserve | Moyenne |
|---|---|---|---|---|---|---|
| Henge – Métamorphose | Genjutsu 9 | E (1) | Maîtrisée | Infiltration | 16 D10 +1 auto | ≈ 10,6 |
| Kawarimi – Substitution | Ninjutsu 7 | E (1) | Débutant | Combat | 7 D10 | ≈ 4,2 |
| Bunshin – Clone | Genjutsu 9 | E (1) | Débutant | Infiltration | 14 D10 | ≈ 8,4 |
| Miroir de brume | Genjutsu 9 | B (4) | Maîtrisée | Infiltration | 16 D10 +1 auto | ≈ 10,6 |
| Suiton – Clone aqueux (Eau) | Ninjutsu 7 | C (3) | Acquise | Infiltration | 14 D10 +2 auto | ≈ 10,4 |
| Fûin – Sceau du silence | Fûinjutsu 3 | C (3) | Connue | Infiltration | 9 D10 | ≈ 5,4 |

**Aspects** : Réputations — « On ne l'a jamais démasquée » ; Clan — « Famille de courtisans à la cour du daimyô » ; Personnalité — « Joue toujours un rôle », « Collectionne les secrets » ; Liens — « Ancienne équipière de Daigo » ; Autres — « Recherchée sous un autre nom à Kiri », « Allergique aux chats ».

**Équipement** : Manteau de brume (+2 dés en Infiltration de nuit ou dans le brouillard), Pack de 5 kunai.

### Taiga Kurosawa — Perception (ninjutsu, katon)

*« Le guetteur » · Masculin, 21 ans · clan Kurosawa.* Maigre, cernes profondes, faucon sur l'épaule. Ninja sensoriel qui sent le chakra à des centaines de mètres.

Fichier : `pretire-chunin-taiga-kurosawa.json` · Énergie vitale **10** · Chakra **36** (dont 3 PA convertis) · Initiative 1D10 +3 · Bourse 20 000 Ryo

| Caractéristique | Valeur | Traits (1 relance chacun) |
|---|---|---|
| Combat | 3 | Tir de couverture, Garde ses distances, Feu nourri |
| Infiltration | 2 | Poste d'observation, Patience |
| Perception | 5 | Détection du chakra, Vue perçante, Pistage, Repère les pièges, Analyse les techniques |
| Soutien | 2 | Coordonne l'équipe, Messager |

**Arts ninja** : Ninjutsu 9 · Taijutsu 5 · Genjutsu 4 · Fûinjutsu 2 · Kuchiyose 4

**Éléments** : Katon +2 · Fûton −1 · Raiton −1 · Doton 0 · Suiton −2 — affinité Katon (Feu), seconde Doton (Terre), faible Suiton (Eau).

| Technique | Art | Rang (chakra) | Maîtrise | Jet type | Réserve | Moyenne |
|---|---|---|---|---|---|---|
| Henge – Métamorphose | Genjutsu 4 | E (1) | Débutant | Infiltration | 4 D10 | ≈ 2,4 |
| Kawarimi – Substitution | Ninjutsu 9 | E (1) | Débutant | Combat | 10 D10 | ≈ 6,0 |
| Bunshin – Clone | Genjutsu 4 | E (1) | Débutant | Infiltration | 4 D10 | ≈ 2,4 |
| Katon – Grande boule de feu (Feu) | Ninjutsu 9 | C (3) | Perfectionnée | Combat | 12 D10 +4 auto | ≈ 11,2 |
| Doton – Prison de terre (Terre) | Ninjutsu 9 | B (4) | Acquise | Combat | 12 D10 | ≈ 7,2 |
| Invocation – Faucon messager | Kuchiyose 4 | C (3) | Connue | Perception | 10 D10 | ≈ 6,0 |
| Détection du chakra | Ninjutsu 9 | D (2) | Acquise | Perception | 16 D10 | ≈ 9,6 |

**Aspects** : Réputations — « Il vous a repéré avant que vous le voyiez » ; Clan — « Les Kurosawa et leurs faucons » ; Personnalité — « Pessimiste lucide », « Ne dort presque jamais » ; Liens — « Son faucon Kage » ; Autres — « Migraines quand il sent trop de chakra ».

**Équipement** : Lentilles de repérage (+2 dés en Perception pour repérer à distance), Pack de 5 kunai.

### Yuzuki Amano — Soutien (médic-nin, fûinjutsu)

*« La main douce » · Féminin, 20 ans · clan Amano.* Blouse sous le gilet, cheveux attachés en chignon serré. Médecin de terrain, calme sous le feu, terrifiante quand on blesse ses patients.

Fichier : `pretire-chunin-yuzuki-amano.json` · Énergie vitale **10** · Chakra **38** (dont 4 PA convertis) · Initiative 1D10 +2 · Bourse 20 000 Ryo

| Caractéristique | Valeur | Traits (1 relance chacun) |
|---|---|---|
| Combat | 2 | Frappe les points vitaux, Esquive |
| Infiltration | 2 | Discrète, Passe pour une civile |
| Perception | 3 | Diagnostic, Connaît les poisons, Repère les blessures cachées |
| Soutien | 5 | Chirurgie de terrain, Antidotes, Sang-froid, Sceaux médicaux, Remonte le moral |

**Arts ninja** : Ninjutsu 9 · Taijutsu 5 · Genjutsu 4 · Fûinjutsu 6 · Kuchiyose 0

**Éléments** : Katon −2 · Fûton −1 · Raiton −1 · Doton 0 · Suiton +2 — affinité Suiton (Eau), seconde Doton (Terre), faible Katon (Feu).

| Technique | Art | Rang (chakra) | Maîtrise | Jet type | Réserve | Moyenne |
|---|---|---|---|---|---|---|
| Henge – Métamorphose | Genjutsu 4 | E (1) | Débutant | Infiltration | 4 D10 | ≈ 2,4 |
| Kawarimi – Substitution | Ninjutsu 9 | E (1) | Débutant | Combat | 9 D10 | ≈ 5,4 |
| Bunshin – Clone | Genjutsu 4 | E (1) | Débutant | Infiltration | 4 D10 | ≈ 2,4 |
| Paume mystique | Ninjutsu 9 | B (4) | Perfectionnée | Soutien | 16 D10 +2 auto | ≈ 11,6 |
| Scalpel de chakra | Ninjutsu 9 | C (3) | Acquise | Combat | 11 D10 | ≈ 6,6 |
| Fûin – Sceau de stase | Fûinjutsu 6 | C (3) | Connue | Soutien | 12 D10 | ≈ 7,2 |
| Suiton – Bouclier d'eau (Eau) | Ninjutsu 9 | C (3) | Connue | Soutien | 15 D10 +2 auto | ≈ 11,0 |

**Aspects** : Réputations — « Personne n'est mort sous ses mains » ; Clan — « Lignée de médecins réputée » ; Personnalité — « Calme olympien », « Colère froide si on touche à ses patients » ; Liens — « A formé Akane à l'hôpital » ; Autres — « Serment de ne jamais tuer ».

**Équipement** : Mallette de soins complète (+2 dés en Soutien pour soigner une blessure), Pack de 5 kunai.

## Jônin

Équipe de Jônin d'élite (rang A / S).

| Ninja | Rôle | Énergie vitale | Chakra | Initiative | Meilleur jet (sans technique) |
|---|---|---|---|---|---|
| **Raizen Okabe** | Combattant (raiton, taijutsu) | 15 | 46 | 1D10 +5 | Combat + Ninjutsu : 19 D10 +1 auto ≈ 12,4 succès |
| **Natsume Tachibana** | Infiltration (genjutsu, suiton/fûton) | 15 | 48 | 1D10 +3 | Infiltration + Genjutsu : 19 D10 +1 auto ≈ 12,4 succès |
| **Gôemon Takeda** | Perception / ninjutsu lourd (doton, katon) | 15 | 50 | 1D10 +4 | Perception + Ninjutsu : 19 D10 +1 auto ≈ 12,4 succès |
| **Kaori Nishimura** | Soutien (médic-nin, fûinjutsu) | 15 | 48 | 1D10 +3 | Soutien + Ninjutsu : 19 D10 +1 auto ≈ 12,4 succès |

### Raizen Okabe — Combattant (raiton, taijutsu)

*« Le tonnerre de l'Est » · Masculin, 31 ans · clan Okabe.* Vétéran couvert de cicatrices, rire tonitruant, cheveux blancs avant l'âge. Envoyé là où ça casse.

Fichier : `pretire-jonin-raizen-okabe.json` · Énergie vitale **15** · Chakra **46** (dont 3 PA convertis) · Initiative 1D10 +5 · Bourse 60 000 Ryo

| Caractéristique | Valeur | Traits (1 relance chacun) |
|---|---|---|
| Combat | 5 | Maître d'armes, Poing de tonnerre, Encaisse tout, Combat à plusieurs, Instinct du tueur |
| Infiltration | 3 | Assaut éclair, Déplacement foudroyant, Embuscade |
| Perception | 4 | Lit l'adversaire, Sens du danger, Repère le chef, Vétéran |
| Soutien | 4 | Commandement, Inspire les troupes, Tactique, Tient les lignes |

**Arts ninja** : Ninjutsu 12 · Taijutsu 12 · Genjutsu 6 · Fûinjutsu 8 · Kuchiyose 10

**Éléments** : Katon +1 · Fûton −1 · Raiton +3 · Doton −2 · Suiton −1 — affinité Raiton (Foudre), seconde Katon (Feu), faible Doton (Terre). Prérequis remplis pour : Denton (Éclairs noirs), Hiton (Lumière) (à débloquer par un enseignement en jeu).

| Technique | Art | Rang (chakra) | Maîtrise | Jet type | Réserve | Moyenne |
|---|---|---|---|---|---|---|
| Henge – Métamorphose | Genjutsu 6 | E (1) | Débutant | Infiltration | 7 D10 | ≈ 4,2 |
| Kawarimi – Substitution | Ninjutsu 12 | E (1) | Débutant | Combat | 17 D10 +1 auto | ≈ 11,2 |
| Bunshin – Clone | Genjutsu 6 | E (1) | Débutant | Infiltration | 7 D10 | ≈ 4,2 |
| Raiton – Poing de tonnerre (Foudre) | Ninjutsu 12 | A (5) | Sublimée | Combat | 19 D10 +7 auto | ≈ 18,4 |
| Katon – Dragon de flammes (Feu) | Ninjutsu 12 | B (4) | Perfectionnée | Combat | 19 D10 +4 auto | ≈ 15,4 |
| Mille coups de la feuille | Taijutsu 12 | B (4) | Maîtrisée | Combat | 19 D10 +2 auto | ≈ 13,4 |
| Invocation – Loup de foudre | Kuchiyose 10 | B (4) | Acquise | Combat | 17 D10 +1 auto | ≈ 11,2 |
| Fûin – Sceau explosif | Fûinjutsu 8 | C (3) | Acquise | Combat | 15 D10 +1 auto | ≈ 10,0 |

**Aspects** : Réputations — « Survivant de la dernière grande guerre » ; Clan — « Dernier Okabe en service » ; Personnalité — « Rit face au danger », « Ne laisse jamais un équipier » ; Hérédité — « Le chakra crépitant des Okabe » ; Liens — « Mentor de Daigo » ; Autres — « Vieille blessure au genou gauche ».

**Équipement** : Sabre de maître d'armes (+2 dés et +1 succès en Combat avec la lame), Pack de 5 kunai.

### Natsume Tachibana — Infiltration (genjutsu, suiton/fûton)

*« La dame aux reflets » · Féminin, 29 ans · clan Tachibana.* Ancienne de l'ANBU, voix douce, regard qui met mal à l'aise. Ses illusions sont réputées impossibles à briser.

Fichier : `pretire-jonin-natsume-tachibana.json` · Énergie vitale **15** · Chakra **48** (dont 4 PA convertis) · Initiative 1D10 +3 · Bourse 60 000 Ryo

| Caractéristique | Valeur | Traits (1 relance chacun) |
|---|---|---|
| Combat | 3 | Lame cachée, Esquive parfaite, Frappe dans le dos |
| Infiltration | 5 | Fantôme, Déguisement parfait, Assassinat, Crochetage, Fuite |
| Perception | 5 | Lit les émotions, Détecte les illusions, Mémoire parfaite, Interrogatoire, Pistage |
| Soutien | 3 | Négociation, Manipulation, Faux papiers |

**Arts ninja** : Ninjutsu 11 · Taijutsu 8 · Genjutsu 12 · Fûinjutsu 9 · Kuchiyose 8

**Éléments** : Katon −1 · Fûton +1 · Raiton −2 · Doton −1 · Suiton +3 — affinité Suiton (Eau), seconde Fûton (Vent), faible Raiton (Foudre). Prérequis remplis pour : Saifôton (Siphon) (à débloquer par un enseignement en jeu).

| Technique | Art | Rang (chakra) | Maîtrise | Jet type | Réserve | Moyenne |
|---|---|---|---|---|---|---|
| Henge – Métamorphose | Genjutsu 12 | E (1) | Débutant | Infiltration | 17 D10 +1 auto | ≈ 11,2 |
| Kawarimi – Substitution | Ninjutsu 11 | E (1) | Débutant | Combat | 12 D10 | ≈ 7,2 |
| Bunshin – Clone | Genjutsu 12 | E (1) | Débutant | Infiltration | 17 D10 +1 auto | ≈ 11,2 |
| Royaume des reflets | Genjutsu 12 | A (5) | Perfectionnée | Infiltration | 19 D10 +3 auto | ≈ 14,4 |
| Suiton – Requin d'eau (Eau) | Ninjutsu 11 | B (4) | Perfectionnée | Combat | 14 D10 +5 auto | ≈ 13,4 |
| Fûton – Lame de vide (Vent) | Ninjutsu 11 | B (4) | Perfectionnée | Combat | 14 D10 +3 auto | ≈ 11,4 |
| Fûin – Sceau de mémoire | Fûinjutsu 9 | C (3) | Acquise | Soutien | 12 D10 | ≈ 7,2 |
| Invocation – Corbeaux | Kuchiyose 8 | C (3) | Connue | Perception | 12 D10 | ≈ 7,2 |

**Aspects** : Réputations — « Ex-ANBU au nom de code effacé » ; Clan — « Famille de diplomates » ; Personnalité — « Toujours trois coups d'avance », « Ne montre jamais ses émotions » ; Liens — « A recruté Mio pour l'espionnage » ; Autres — « Cauchemars d'une mission ratée ».

**Équipement** : Manteau d'ombre (+2 dés et +1 succès en Infiltration), Pack de 5 kunai.

### Gôemon Takeda — Perception / ninjutsu lourd (doton, katon)

*« La montagne » · Masculin, 35 ans · clan Takeda.* Géant placide à la barbe tressée, pipe toujours éteinte. Sensoriel et artilleur : il sent tout ce qui bouge sur la roche.

Fichier : `pretire-jonin-goemon-takeda.json` · Énergie vitale **15** · Chakra **50** (dont 5 PA convertis) · Initiative 1D10 +4 · Bourse 60 000 Ryo

| Caractéristique | Valeur | Traits (1 relance chacun) |
|---|---|---|
| Combat | 4 | Artillerie, Encaisse, Contrôle du terrain, Murs et pièges |
| Infiltration | 3 | Se terre, Patience de pierre, Tunnel |
| Perception | 5 | Sent les vibrations, Pistage, Lit le terrain, Détection du chakra, Vétéran |
| Soutien | 4 | Fortifications, Protège l'équipe, Calme, Logistique |

**Arts ninja** : Ninjutsu 12 · Taijutsu 9 · Genjutsu 7 · Fûinjutsu 8 · Kuchiyose 12

**Éléments** : Katon +1 · Fûton −1 · Raiton −1 · Doton +3 · Suiton −2 — affinité Doton (Terre), seconde Katon (Feu), faible Suiton (Eau). Prérequis remplis pour : Yôton (Lave) (à débloquer par un enseignement en jeu).

| Technique | Art | Rang (chakra) | Maîtrise | Jet type | Réserve | Moyenne |
|---|---|---|---|---|---|---|
| Henge – Métamorphose | Genjutsu 7 | E (1) | Débutant | Infiltration | 8 D10 | ≈ 4,8 |
| Kawarimi – Substitution | Ninjutsu 12 | E (1) | Débutant | Combat | 14 D10 | ≈ 8,4 |
| Bunshin – Clone | Genjutsu 7 | E (1) | Débutant | Infiltration | 8 D10 | ≈ 4,8 |
| Doton – Golem de pierre (Terre) | Ninjutsu 12 | A (5) | Perfectionnée | Combat | 16 D10 +5 auto | ≈ 14,6 |
| Katon – Pluie de cendres (Feu) | Ninjutsu 12 | B (4) | Perfectionnée | Combat | 16 D10 +3 auto | ≈ 12,6 |
| Invocation – Tortue de roche | Kuchiyose 12 | B (4) | Maîtrisée | Soutien | 16 D10 +1 auto | ≈ 10,6 |
| Œil de la montagne | Ninjutsu 12 | C (3) | Acquise | Perception | 19 D10 +1 auto | ≈ 12,4 |
| Fûin – Barrière | Fûinjutsu 8 | B (4) | Acquise | Soutien | 12 D10 | ≈ 7,2 |

**Aspects** : Réputations — « Il a fait tomber une forteresse à lui seul » ; Clan — « Les Takeda, gardiens des cols » ; Personnalité — « Lent à la colère, impossible à arrêter ensuite », « Philosophe » ; Hérédité — « Lignée liée à la lave des volcans du Nord » ; Liens — « Vieil ami de Raizen » ; Autres — « Ne sait pas nager ».

**Équipement** : Lorgnon de chasseur de primes (+2 dés et +1 succès en Perception pour identifier une cible), Pack de 5 kunai.

### Kaori Nishimura — Soutien (médic-nin, fûinjutsu)

*« La sentinelle blanche » · Féminin, 33 ans · clan Nishimura.* Directrice adjointe de l'hôpital, port altier, mèche blanche. Ses sceaux tiennent un mourant en vie le temps de l'opérer.

Fichier : `pretire-jonin-kaori-nishimura.json` · Énergie vitale **15** · Chakra **48** (dont 4 PA convertis) · Initiative 1D10 +3 · Bourse 60 000 Ryo

| Caractéristique | Valeur | Traits (1 relance chacun) |
|---|---|---|
| Combat | 3 | Points vitaux, Esquive, Contre-attaque |
| Infiltration | 4 | Discrétion, Passe pour une civile, Poison, Fuite |
| Perception | 4 | Diagnostic, Repère les blessures cachées, Connaît les poisons, Détecte les sceaux |
| Soutien | 5 | Chirurgie de terrain, Sceaux médicaux, Antidotes, Sang-froid, Formation |

**Arts ninja** : Ninjutsu 12 · Taijutsu 8 · Genjutsu 8 · Fûinjutsu 12 · Kuchiyose 8

**Éléments** : Katon −2 · Fûton −1 · Raiton −1 · Doton +1 · Suiton +3 — affinité Suiton (Eau), seconde Doton (Terre), faible Katon (Feu).

| Technique | Art | Rang (chakra) | Maîtrise | Jet type | Réserve | Moyenne |
|---|---|---|---|---|---|---|
| Henge – Métamorphose | Genjutsu 8 | E (1) | Débutant | Infiltration | 10 D10 | ≈ 6,0 |
| Kawarimi – Substitution | Ninjutsu 12 | E (1) | Débutant | Combat | 13 D10 | ≈ 7,8 |
| Bunshin – Clone | Genjutsu 8 | E (1) | Débutant | Infiltration | 10 D10 | ≈ 6,0 |
| Paume mystique supérieure | Ninjutsu 12 | A (5) | Sublimée | Soutien | 19 D10 +4 auto | ≈ 15,4 |
| Fûin – Sceau de régénération | Fûinjutsu 12 | B (4) | Perfectionnée | Soutien | 19 D10 +3 auto | ≈ 14,4 |
| Suiton – Vague purificatrice (Eau) | Ninjutsu 12 | B (4) | Maîtrisée | Soutien | 19 D10 +5 auto | ≈ 16,4 |
| Doton – Abri de terre (Terre) | Ninjutsu 12 | C (3) | Acquise | Soutien | 19 D10 +2 auto | ≈ 13,4 |
| Scalpel de chakra | Ninjutsu 12 | C (3) | Connue | Combat | 14 D10 | ≈ 8,4 |

**Aspects** : Réputations — « Celle qui ramène les morts » ; Clan — « Fondateurs de l'hôpital du village » ; Personnalité — « Autorité naturelle », « Perfectionniste » ; Liens — « A formé Yuzuki » ; Autres — « Épuisée, dort trois heures par nuit ».

**Équipement** : Mallette de médecin-ninja d'élite (+2 dés et +1 succès en Soutien pour les soins), Pack de 5 kunai.
