# 08 - Décisions à revoir

Les choix actuels qui méritent d'être rediscutés. Pour chacun : ce qui a été décidé, pourquoi c'était raisonnable, ce qui coince, les options et une recommandation. Ne rien changer « parce que c'est vieux » : chaque recommandation vise un bénéfice précis.

---

## DR-01 - Le score ne dépend pas du temps

- **Décision actuelle (vérifié)** : +1 par bonne réponse, validation en lot à la fin du chrono ; réponse modifiable jusqu'au reveal, sans retour avant.
- **Pourquoi c'était raisonnable** : simple, robuste aux latences, aucun moyen de « sonder » la bonne réponse.
- **Ce qui coince** : aucune tension ; trouver en 1 s ou en 19 s vaut pareil.
- **Options** : rapidité avec essais limités ; rapidité silencieuse ; classement des premiers ; statu quo en option.
- **Recommandation** : A-01 (essais limités), mode actuel gardé en option « Classique ».

## DR-02 - L'autocomplétion lit la banque

- **Décision actuelle (vérifié)** : suggestions = réponses de toutes les questions des thèmes de la partie (`useAnswerSuggestions.ts`).
- **Pourquoi** : aider l'orthographe, surtout des titres étrangers.
- **Ce qui coince** : la liste est la réponse ; elle passe en plus par une API qui donne les liens.
- **Recommandation** : A-03 (dictionnaire plus large que la banque, livré sans liens).

## DR-03 - La révélation dure autant que la devinette

- **Décision actuelle (vérifié)** : `gameHandlers.js:208`.
- **Pourquoi** : une seule durée à régler.
- **Ce qui coince** : 20 s d'attente par extrait ; la moitié de la partie se passe à regarder.
- **Recommandation** : A-05 (8 s fixes, « Suivant » à la majorité).

## DR-04 - On attend tout le monde pour partir

- **Décision actuelle (vérifié)** : pas de délai maximal sur le « prêt » (`gameHandlers.js:192`).
- **Pourquoi** : départ équitable pour tous.
- **Ce qui coince** : un seul appareil lent fige la salle.
- **Recommandation** : F-03 (8 s puis départ ; le retardataire rattrape).

## DR-05 - Chaque appareil joue le son

- **Décision actuelle (vérifié)** : chaque client a son lecteur.
- **Pourquoi** : parfait à distance.
- **Ce qui coince** : en présentiel, cacophonie ; pas de spectateur ; départs de lecture différents selon les appareils.
- **Options** : (1) statu quo ; (2) synchroniser le son des téléphones (fragile) ; (3) rôle « écran ».
- **Recommandation** : N-03, **en plus** du mode actuel, choisi dans le salon.

## DR-06 - L'hôte envoie les questions au serveur

- **Décision actuelle (vérifié)** : le client hôte lit la banque par l'API et envoie tout le pool dans `game:start` (`CLAUDE.md`, « Architecture en bref »).
- **Pourquoi** : le serveur de jeu restait indépendant de `data/` ; c'était aussi l'héritage du mode solo.
- **Ce qui coince** : (1) la banque doit être lisible par tout hôte, donc par tous (F-02) ; (2) le serveur « source de vérité » fait confiance au client pour le contenu ; (3) les packs, l'historique et la difficulté (N-01, N-02, D-02) veulent un tirage côté serveur.
- **Recommandation** : le serveur tire dans sa banque à partir d'un `packId` ou de thèmes. Le client n'envoie plus de questions.

## DR-07 - Une vidéo = une question

- **Décision actuelle (vérifié)** : pour YouTube, `id` = lien (`questionService.ts:84`) ; le tirage dédoublonne par `id` **et** par lien (`questionDraw.js`).
- **Pourquoi** : clé simple, pas de doublon accidentel à l'import.
- **Ce qui coince** : impossible de tirer trois moments d'une compilation, ou l'opening et l'ending d'une même vidéo ; le début et la fin choisis (`startTime`, `endTime`) poussent pourtant vers ce besoin.
- **Recommandation** : A-09 (identifiant propre, lien en champ ; le doublon devient un avertissement à l'import).

## DR-08 - La catégorie est le seul axe

- **Décision actuelle (vérifié)** : catégories = genres, cochées au salon.
- **Ce qui coince** : pas d'ambiance, pas de préparation de soirée.
- **Recommandation** : N-01 (packs ; les genres deviennent des filtres).

## DR-09 - L'éditeur est une destination pour tous

- **Décision actuelle (vérifié)** : `navItems.ts` : « Jouer » et « Éditeur », sans condition.
- **Pourquoi** : une app d'une seule personne au départ.
- **Ce qui coince** : les invités voient les réponses ; « Éditeur » occupe la moitié de la navigation pour un usage rare.
- **Recommandation** : A-12, puis l'architecture de [conception/02](conception/02-architecture-information.md) : **Jouer · Packs · Soirées**, l'édition se faisant **dans** les packs pour qui en a le droit.

## DR-10 - L'hôte joue sur la banque qu'il a remplie *(conception)*

- **Décision implicite (déduit)** : le propriétaire remplit la banque et joue ; rien ne le distingue des autres.
- **Ce qui coince** : il connaît les réponses. Plus la banque est sa création, moins sa victoire compte.
- **Options** : (1) rôle animateur (N-03) ; (2) extraits apportés par chacun, sans points sur les siens (D-03) ; (3) ne rien faire, l'hôte joue « pour le plaisir ».
- **Recommandation** : (1) et (2), qui sont des options du salon, jamais imposées.

## DR-11 - Le solo dans le code, mais pas dans l'app

- **Décision actuelle (vérifié)** : `SoloGameStrategy` et ses branches restent, inatteignables.
- **Recommandation** : supprimer (F-06) ; le besoin réel (jouer seul, ou en décalé) est servi par un salon à un joueur et par le défi (N-05).

## DR-12 - Un fichier JSON réécrit à chaque sauvegarde

- **Décision actuelle (vérifié)** : `questions.json` réécrit en entier, écritures sérialisées et atomiques.
- **Pourquoi** : simple, lisible, sauvegardable.
- **Ce qui coince** : rien à 39 extraits ; tout ce qui demande des liens et de l'historique (packs, soirées, santé, difficulté).
- **Recommandation** : F-04 (SQLite dans le même volume, export JSON conservé).

## DR-13 - Les réglages vivent sur l'appareil

- **Décision actuelle (vérifié)** : nom, avatar, thème, son dans `localStorage` (`blindtest-settings`) ; seul le son peut venir du compte Iozy.
- **Ce qui coince** : peu de chose pour un invité ; pour un habitué, l'avatar et l'historique ne le suivent pas.
- **Recommandation** : garder l'appareil pour les invités ; pour un compte Iozy, lire et écrire avatar et préférences dans le profil commun (comme le son), avec N-02.

## DR-14 - Deux curseurs pour régler une partie

- **Décision actuelle (vérifié)** : chrono (10–60 s) et nombre d'extraits (1–50) par curseurs.
- **Ce qui coince** : réglages abstraits ; personne ne sait ce que donnent « 35 s × 23 extraits ».
- **Options** : (1) garder ; (2) des **formats** nommés (« Express : 5 extraits, 15 s », « Soirée : 10 extraits, 20 s », « Marathon : 25 extraits, 20 s ») avec « Personnaliser » qui ouvre les curseurs.
- **Recommandation** : (2), avec la durée estimée affichée (A-05, A-06). Maquette : salon, [maquettes/salon.html](maquettes/salon.html).

## Synthèse

| N° | Décision | Recommandation | Fiche |
|---|---|---|---|
| DR-01 | Score sans temps | Rapidité, essais limités | A-01 |
| DR-02 | Autocomplétion = banque | Dictionnaire élargi | A-03 |
| DR-03 | Révélation = chrono | 8 s | A-05 |
| DR-04 | Attente sans limite | 8 s puis départ | F-03 |
| DR-05 | Son sur chaque appareil | Rôle « écran » en option | N-03 |
| DR-06 | L'hôte envoie les questions | Tirage serveur | F-02 |
| DR-07 | Une vidéo = une question | Identifiant propre | A-09 |
| DR-08 | Catégorie seul axe | Packs | N-01 |
| DR-09 | Éditeur pour tous | Jouer · Packs · Soirées | A-12 |
| DR-10 | L'hôte connaît la banque | Animateur, apports | N-03, D-03 |
| DR-11 | Solo mort | Supprimer | F-06 |
| DR-12 | JSON réécrit | SQLite | F-04 |
| DR-13 | Réglages sur l'appareil | Profil Iozy pour les comptes | N-02 |
| DR-14 | Deux curseurs | Formats nommés | A-06 |
