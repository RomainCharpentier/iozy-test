# 01 - Relecture de l'audit

L'audit (fichiers 01 à 15) a été écrit à partir du code et d'une partie jouée. Cette relecture le confronte à deux épreuves qu'il n'avait pas subies : **dessiner chaque écran** qu'il propose, avec tous ses états, et **jouer** la règle qu'il recommande dans un prototype. Un texte peut dire « un salon fait pour inviter » ; un écran doit dire où va le QR code, ce qui se passe si l'hôte part, et ce que voit l'invité arrivé en retard.

Résultat en une phrase : **la direction tient, une erreur de calcul et un défaut de contraste sont corrigés, et le dessin a fait apparaître 25 points que l'audit n'avait pas vus**, dont quatre deviennent des propositions (A-14, N-07, D-03, DR-10).

---

## 1. Méthode

1. Pour chaque proposition qui touche un écran, dessiner trois concepts (prudent, optimisé, ambitieux), les comparer, puis dessiner le recommandé en haute fidélité, au bureau d'abord, puis sur téléphone et sur télé. Voir [03](03-concepts.md) et la [galerie](../maquettes/index.html).
2. Dessiner les états hors du parcours heureux : vide, erreur, coupure, droits, retard, conflit. 28 des 63 écrans sont des états.
3. Revérifier dans le code chaque comportement que l'écran suppose (voir le [sommaire](README.md), « Ce qui a été vérifié »).
4. Construire un [prototype jouable](../maquettes/prototype.html) de la manche, avec la règle actuelle et la règle proposée, et le faire jouer par un script.
5. Noter à chaque fois ce que la maquette révèle (`R-01`, `R-02`…), et le reporter dans l'audit.

## 2. Ce qui tient

- **Les cinq piliers** (lancer, jouer juste, ensemble, nourrir, se souvenir) ont chacun trouvé leurs écrans ; aucun écran dessiné n'est resté sans pilier. La vision est évaluée dans [08](08-evaluation-vision.md).
- **« Il n'y a pas de course »** : en simulation, la règle actuelle sépare trois robots de force très différente par **2 points** sur une partie ; la règle proposée les sépare de 122 à 364 points (section 5).
- **« Le rythme est lent »** : en simulation, une partie de 5 extraits de 15 s dure 2 min 19 s à la règle actuelle, dont 55 s de révélation ; 1 min 24 s à 1 min 33 s à la règle proposée.
- **Les fuites de réponses (F-02)** : le dessin les aggrave plutôt qu'il ne les relativise. La vignette d'une vidéo YouTube suffit souvent à reconnaître l'extrait : la vue invité d'un pack doit cacher les vignettes autant que les titres (R-17).
- **La navigation Jouer · Packs · Soirées** (A-12, DR-09) tient sur les trois tailles d'écran, avec une barre d'onglets en bas sur téléphone. Elle reste à valider par toi (Q-13).

## 3. Ce qui était faux, flou ou incomplet

| # | L'audit disait | Ce qui est juste | Ce qui a été fait |
|---|---|---|---|
| 1 | A-01, exemple : des points incompatibles avec le barème annoncé | Avec `100 − 60 × t / T` et un chrono de 20 s : Hugo trouve le premier en 2 s (94 + 20 = 114 points), Léa en 12 s (64) | **Corrigé** dans [06](../06-ameliorations.md). Tous les scores des maquettes suivent ce barème |
| 2 | 01 : « l'identité visuelle est aboutie » ; la charte annonce le texte en AA sur les trois fonds | Vrai pour le texte, le texte discret et les états. **Pas pour le cyan des thèmes en mode clair** (`--tone-cyan`, #0A7C8A) : 4,2:1 sur la surface 2, sous le seuil de 4,5:1 (calculé). Aucun usage actuel n'est en défaut (vérifié : les deux textes cyan sont sur la surface blanche ou décoratifs), mais les nouveaux badges le seraient | Ajouté en [14](../14-questions-ouvertes.md), **Q-15** : aligner `--tone-cyan` sur `--iozy-info` (#0A6F7B, déjà dans la charte, 5,0:1). Voir [05](05-design-system.md) |
| 3 | L'hôte est un joueur comme les autres | Il a rempli la banque : il connaît les réponses. Sa victoire ne vaut rien et il le sait | Nouvelle décision à revoir **DR-10** ; deux issues dessinées : le rôle d'animateur (N-03) et le salon contributif (D-03) |
| 4 | DR-14 et A-06 : les formats nommés remplacent les curseurs **dans le salon** | Ils vont mieux **sur l'accueil**, sur le bouton « Partie rapide » : le salon n'a alors plus un seul réglage obligatoire (R-01) | Formats dessinés sur l'accueil ; le salon garde un résumé « Modifier » |
| 5 | A-13 : garder la partie pour la retrouver après un rechargement | Plus simple : mettre le code du salon dans l'adresse (`/salon/K7QF2M`). Le rechargement rejoint le salon par le même chemin qu'une reconnexion (déduit) | Repris dans [02](02-architecture-information.md) et la fiche UX-01 |
| 6 | Rien sur l'arrivée d'un joueur en pleine partie | Le serveur l'accepte déjà (vérifié : `server/handlers/roomHandlers.js:183`). C'est un état à dessiner, pas une fonction à construire (R-02) | Écran `lancement-m-en-cours` |
| 7 | N-03 dépend de la part de soirées en présentiel (Q-02) | C'est vrai, mais il a un second argument : avec un seul lecteur, la rapidité est juste pour tous (R-10) | N-03 reste P2 ; la feuille de route le place juste après A-01 si Q-02 le confirme |
| 8 | A-02 : les alias se saisissent dans l'éditeur | Le chemin naturel est la **contestation** en fin de partie (« j'avais mis Furuba ! ») ; l'hôte accepte, l'alias s'ajoute (R-16) | Écrans `fin-m-extrait` et `packs-extrait` |
| 9 | N-04 (équipes) en P3, utile « pour les couples et les enfants » | Une soirée familiale (un adulte, une grand-mère, un enfant) montre que la rapidité seule écrase les plus lents (R-20) | Priorité gardée, mais liée à Q-02 et à A-01 : à revoir après deux soirées jouées |

## 4. Ce que les maquettes ont révélé

Chaque révélation est née d'un écran précis. La dernière colonne dit où elle a été reportée.

| R | Révélation | Né en dessinant | Reporté dans |
|---|---|---|---|
| R-01 | Le format choisi sur « Partie rapide » retire le seul réglage obligatoire du salon : le salon devient un lieu d'accueil, plus un formulaire | `lancement-accueil` | DR-14, A-06, UX-01, UX-02 |
| R-02 | L'arrivée en pleine partie est déjà acceptée par le serveur : il manque seulement l'écran qui le dit | `lancement-m-en-cours` | A-07, UX-01 |
| R-03 | Sans compte, la carte « Dernière soirée » n'a rien à montrer. N-02 doit garder au moins la dernière soirée **de l'appareil**, sinon l'accueil n'a pas de mémoire pour la plupart des invités | `lancement-accueil-clair` | N-02 |
| R-04 | Un test du son règle deux problèmes d'un geste : savoir qui entend, et débloquer la lecture automatique des navigateurs mobiles (le geste de l'utilisateur) | `salon-m-son` | **A-14** (nouvelle) |
| R-05 | Le salon contributif bute sur l'aide au nommage, gardée par `writeGuard` : l'ouvrir aux invités demande une règle (quota par salon, au nom de l'hôte) | `salon-m-apport` | **D-03** (nouvelle), Q-07 |
| R-06 | Le changement d'hôte reste fragile tant que l'hôte envoie les questions : le nouvel hôte n'a pas la liste (déduit) | `salon-m-nouvel-hote` | F-02 |
| R-07 | Les champs à deviner (artiste, année…) affichés ensemble sur téléphone poussent le clavier hors de l'écran : un champ à la fois, après le titre | `manche-m-suggestions` | UX-03 |
| R-08 | Avec la rapidité, le temps doit partir du début réel de la lecture sur chaque appareil, pas de la réception du signal. Sinon le joueur au téléphone lent est pénalisé | `manche-devinette` | A-01 (critère d'acceptation), N-03 |
| R-09 | « Passer » n'a de sens qu'une fois ses essais épuisés ou sa réponse trouvée : le bouton change de place selon l'état | `manche-m-epuise` | UX-03 |
| R-10 | Avec un seul lecteur (la télé), le chrono part du même instant pour tous : la rapidité devient juste | `ecran-manche` | N-03, feuille de route |
| R-11 | L'animateur doit voir la réponse : c'est un troisième rôle, pas un joueur caché | `ecran-m-animateur` | **DR-10** (nouvelle), N-03 |
| R-12 | Un écran de salon déconnecté doit mettre la partie en pause : un état de plus dans la machine à états | `ecran-coupure` | F-05, UX-05 |
| R-13 | La manette n'a pas besoin du cadran ni du lecteur : l'interface téléphone devient plus simple que l'actuelle | `ecran-m-manette` | N-03, UX-05 |
| R-14 | Les « moments » de fin (le plus rapide, la remontée) ne demandent aucune donnée nouvelle si A-01 garde l'instant de chaque bonne réponse | `fin-podium` | A-01, A-04 |
| R-15 | « Réécouter au même départ » est possible : le départ aléatoire est attaché à l'extrait au tirage (vérifié : `server/domain/questionMedia.js:104`) | `fin-recap` | A-04 |
| R-16 | La contestation d'une réponse est le chemin naturel pour remplir les alias ; les surnoms (« Furuba ») ne seront jamais rattrapés par la tolérance aux fautes | `fin-m-extrait` | A-02 |
| R-17 | La vue invité d'un pack doit cacher les vignettes autant que les titres | `packs-m-lecture-seule` | F-02, A-12 |
| R-18 | Une contestation arrive naturellement dans « À vérifier » : la santé de la banque n'est pas que technique | `packs-a-verifier` | A-08 |
| R-19 | « Le film ou la chanson ? » est le vrai réglage d'un pack Disney ou d'un pack d'openings ; il manque (une seule réponse par extrait) | `packs-page` | DR-07, N-01 |
| R-20 | Dans une soirée familiale, la rapidité seule écrase les plus lents : les équipes (N-04) et un niveau « Facile » (D-02) prennent du poids | `soirees-fiche` | N-04, D-02 |
| R-21 | La revanche suppose de joindre les participants : seuls les comptes peuvent être prévenus ; pour les autres, le lien du salon suffit | `soirees-fiche` | N-02 |
| R-22 | Il faut décider ce qu'un invité sans compte laisse derrière lui, et lui permettre d'effacer son nom | `soirees-m-sans-compte` | Q-09, N-02 |
| R-23 | Trois parties d'affilée font une soirée : le podium d'une partie ne dit pas qui a gagné **la soirée** | `ecran-podium` | **N-07** (nouvelle) |
| R-24 | Le cyan des thèmes en mode clair échoue au contraste du texte courant sur la surface 2 (4,2:1) ; la charte a déjà la bonne valeur dans `--iozy-info` | tableau des contrastes | **Q-15** (nouvelle), [05](05-design-system.md) |
| R-25 | Le vote « Suivant » à la majorité ne doit compter que les joueurs : ni l'écran ni l'animateur (déduit) | `ecran-m-animateur` | A-05, N-03 |

## 5. Ce que le prototype a mesuré

Le [prototype](../maquettes/prototype.html) rejoue la manche avec des rébus d'emojis à la place des extraits (pas de son, pas de YouTube) et trois robots : Léa (trouve 85 % du temps, entre 8 % et 45 % du chrono), Hugo (65 %, de 18 % à 70 %), Paul (45 %, de 30 % à 90 %). Le script `maquettes/outils/prototype-test.mjs` joue des parties complètes et lit le tableau de mesures. **Mesuré en simulation** : ce sont des robots, pas des personnes.

Format « Express » : 5 extraits de 15 s, transitions de 3 s entre les extraits.

| Mesure | Règle actuelle | Règle proposée (A-01, A-05) |
|---|---|---|
| Durée totale | 2 min 19 s | 1 min 24 s à 1 min 33 s |
| Temps de devinette | 69 s | 54 à 63 s |
| Temps de révélation | 55 s | 13 à 15 s |
| Écart de score entre le meilleur et le moins bon robot | 2 points | 122 à 364 points |
| Le joueur sait s'il a trouvé | à la révélation | tout de suite |

Ce que ça dit :

- **La partie raccourcit d'environ 35 %**, presque entièrement sur l'attente de la révélation. Le temps de jeu effectif change peu.
- **Le classement devient lisible.** À la règle actuelle, trois joueurs de niveaux très différents finissent à un point d'écart ; le podium ne raconte rien.
- **L'autocomplétion à 3 caractères** (proposée en A-03) se comporte comme voulu : « Le » ne propose rien, « Le R », « sos » et « Dra » proposent ; ↓ choisit, Échap ferme. Pour un titre qui commence par un article, la première suggestion n'arrive qu'à l'initiale du mot suivant : c'est voulu (aider sans souffler).

Ce que ça ne dit pas : si la règle est **plus amusante**, si trois essais sont le bon nombre, si le bonus de 20 points au premier est trop fort. C'est l'objet de Q-03 : deux soirées avec le prototype avant de figer les nombres.

## 6. Ce qui change dans l'audit

| Proposition | Changement | Où |
|---|---|---|
| A-14 « Tu entends ? » | **Nouvelle**, P2 (P1 si le blocage de la lecture est confirmé sur iPhone) | [06](../06-ameliorations.md) |
| N-07 La soirée | **Nouvelle**, P2 | [07](../07-nouvelles-fonctions.md) |
| D-03 Chacun apporte ses extraits | **Nouvelle**, P2, à essayer d'abord « à la main » (Q-14) | [07](../07-nouvelles-fonctions.md) |
| DR-10 L'hôte connaît la banque | **Nouvelle** décision à revoir | [08](../08-decisions-a-revoir.md) |
| A-01 | Exemple corrigé ; deux critères ajoutés : le temps part du début réel de la lecture (R-08), l'instant de chaque bonne réponse est gardé (R-14) | [06](../06-ameliorations.md), [13](../13-backlog.md) |
| A-02 | Les alias viennent surtout des contestations (R-16) | [13](../13-backlog.md) |
| A-06, DR-14 | Les formats se choisissent sur l'accueil (R-01) | [07 - Fiches](07-fiches-de-conception.md), UX-01 |
| A-07 | Écran d'arrivée en pleine partie (R-02) ; message neutre au joueur retiré | [13](../13-backlog.md) |
| N-02 | Garder la dernière soirée de l'appareil, même sans compte (R-03) ; « Effacer mon nom » (R-22) | [13](../13-backlog.md) |
| N-03 | Placé juste après A-01 dans la feuille de route si Q-02 confirme le présentiel (R-10) | [12](../12-feuille-de-route.md) |
| Charte | `--tone-cyan` clair aligné sur `--iozy-info` (R-24), question Q-15 | [05](05-design-system.md), [14](../14-questions-ouvertes.md) |
| Navigation | Question Q-13 : Jouer · Packs · Soirées | [02](02-architecture-information.md) |

Les autres priorités ne bougent pas : rien de ce qui a été dessiné ne justifie de passer une proposition devant F-01, F-02 et A-01.

## 7. Ce qui reste à vérifier

| Point | Comment le vérifier | Bloque |
|---|---|---|
| La place du clavier sur téléphone pendant la manche (R-07) | Jouer le prototype en vue « manette » sur un vrai iPhone et un vrai Android | UX-03 |
| Le blocage de la lecture automatique sans geste (R-04) | Ouvrir un salon sur iPhone, lancer sans toucher l'écran | Priorité de A-14 |
| La lisibilité de la télé à 3 mètres | Afficher `ecran-manche` et `ecran-revelation` (images de `rendus/`) sur la télé du salon | UX-05 |
| Le plaisir de la règle proposée | Deux soirées avec le prototype (Q-03) | Barème de A-01 |
| Le comportement réel quand le serveur est injoignable | Couper le serveur pendant une partie de développement | UX-01 |
| La lecture YouTube dans un vrai navigateur | Déjà signalé par l'audit : le Chromium sans écran n'a pas les codecs | Tout ce qui touche au lecteur |
