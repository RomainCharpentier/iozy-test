# Dossier produit d'IozyTest

Ce dossier répond à une question : **que devrait devenir IozyTest, et par où commencer ?**

Il a été écrit le 2026-12-03 (commit `e199ab9`), à partir du code, des documents du dépôt, du dossier produit d'IozyCore et d'une vraie partie jouée en local. Il ne change aucune ligne de l'app. Il suit la même forme que le dossier d'IozyCore (`iozycore-project_1/docs/produit/`) : mêmes numéros de fichiers, mêmes familles d'identifiants.

## Par où lire

| Si tu veux | Lis |
|---|---|
| L'essentiel en cinq minutes | [01 - Synthèse](01-synthese.md) |
| Savoir quoi faire en premier | [11 - Priorités](11-priorites.md), puis [12 - Feuille de route](12-feuille-de-route.md) |
| Trancher les sujets qui t'attendent | [14 - Questions ouvertes](14-questions-ouvertes.md) |
| Comprendre une proposition | [06 - Améliorations](06-ameliorations.md) et [07 - Nouvelles fonctions](07-nouvelles-fonctions.md) |
| Voir à quoi ressemblerait l'app | [La galerie des maquettes](maquettes/index.html) (double-clic, sans serveur) et le [prototype jouable](maquettes/prototype.html) |
| Construire un écran | [Conception](conception/README.md), puis [13 - Backlog](13-backlog.md) |

## Les fichiers

| N° | Fichier | Contenu |
|---|---|---|
| 01 | [Synthèse](01-synthese.md) | Le diagnostic et la direction, en une page |
| 02 | [Vision actuelle](02-vision-actuelle.md) | Ce que le produit est aujourd'hui, ses principes, ses joueurs |
| 03 | [Fonctions existantes](03-fonctions-existantes.md) | Chaque fonction, son état réel, ses limites |
| 04 | [Besoins et écarts](04-besoins-et-ecarts.md) | Ce qu'attend un groupe d'amis qui joue, et ce qui manque |
| 05 | [Parcours et expérience](05-parcours-et-experience.md) | Les parcours joués un par un, l'idéal face au réel |
| 06 | [Améliorations](06-ameliorations.md) | Fiches : ce qui existe et doit être réparé ou approfondi |
| 07 | [Nouvelles fonctions](07-nouvelles-fonctions.md) | Fiches : ce qui n'existe pas encore, idées différenciantes comprises |
| 08 | [Décisions à revoir](08-decisions-a-revoir.md) | Les choix actuels qui méritent d'être rediscutés |
| 09 | [Technique](09-technique.md) | Les fondations : ce qu'elles permettent, ce qu'elles risquent |
| 10 | [Vision cible](10-vision-cible.md) | Le produit visé, ses piliers, une soirée type |
| 11 | [Priorités](11-priorites.md) | Le tableau de toutes les propositions, avec leur statut |
| 12 | [Feuille de route](12-feuille-de-route.md) | Les phases, dans l'ordre |
| 13 | [Backlog](13-backlog.md) | Épopées, fonctions et récits prêts à découper en lots |
| 14 | [Questions ouvertes](14-questions-ouvertes.md) | Les décisions qui te reviennent |
| 15 | [Produits comparables](15-produits-comparables.md) | Ce que font les autres jeux musicaux, et les places libres |

## La conception et les maquettes

Une deuxième étape, écrite le 2026-12-03 et le 2026-12-04, a dessiné ce que l'audit propose et relu l'audit à la lumière des écrans.

| Dossier | Contenu |
|---|---|
| [conception/](conception/README.md) | Relecture critique de l'audit, architecture de l'information, concepts comparés, parcours en maquettes, design system, contextes d'usage, fiches UX-01 à UX-07, évaluation de la vision |
| [maquettes/](maquettes/index.html) | 63 écrans (bureau, téléphone, télé ; sombre et clair) en pages HTML autonomes, leurs images dans `rendus/`, un prototype jouable, et les outils qui les refont (`outils/`) |

Les maquettes utilisent des données inventées et ne touchent pas l'application. Les idées nées pendant la conception portent la mention *(conception)* dans 06, 07, 08 et 14.

## Comment lire un constat

Chaque constat porte l'un de ces trois niveaux :

- **Vérifié** : lu dans le code ou vu en jouant. La référence du fichier est donnée.
- **Déduit** : conclusion tirée de ce qui a été lu, sans l'avoir exécutée.
- **Hypothèse** : supposition sur un besoin ou un usage. À confirmer avec toi.

## Ce qui a été vérifié, et comment

- **Les contrôles** ont tourné le 2026-12-03 : `npm run typecheck` (0 erreur), `npm test` (202 tests serveur, 0 échec), `npm run test:unit` (310 tests front, 0 échec), `npm run lint` (0 erreur, 57 avertissements, dont 39 `any`).
- **Une partie réelle** a été jouée en local (`npm run dev:all`) : un hôte dans un Chromium sans écran (1 280 × 900, son coupé), un invité simulé par `socket.io-client`. Parcours : porte d'entrée, accueil, partie rapide, salon, deux extraits, révélation, podium, éditeur, import, réglages, puis l'accueil et « Rejoindre » en largeur de téléphone (375 × 812).
- **L'invité simulé a triché exprès** : il a lu `GET /api/questions`, retrouvé chaque extrait par son lien YouTube et donné la bonne réponse. Il a gagné 2 extraits sur 2 (voir F-02).

## Ce que cet audit n'a pas pu vérifier

- **La lecture des vidéos** : le Chromium sans écran n'a pas les codecs de YouTube (erreur 5 du lecteur). La vidéo du reveal est restée noire et le cadran du chrono est resté sur 10 côté client, alors que le serveur a bien enchaîné. Probablement un artefact du banc d'essai, pas un défaut : **à revérifier dans un vrai navigateur**.
- **L'installation du NAS** (`/test/`) n'a pas été ouverte. Ce qui en est dit vient de `iozycore-project_1/docs/DEPLOIEMENT.md`.
- **Un vrai téléphone**, une vraie soirée à plusieurs, un vrai compte Iozy connecté : rien de cela n'a été essayé.
- **L'usage réel** (qui joue, combien, en présentiel ou à distance, à quelle fréquence) n'est mesuré nulle part : l'app ne garde aucune trace de partie. Tout ce qui touche à la fréquence d'un besoin est donc une hypothèse.
- **Les produits comparables** (fichier 15) sont décrits de mémoire, sans visite des sites le 2026-12-03.
- **Les maquettes** n'ont été montrées à personne, ni essayées sur un vrai téléphone ou une vraie télé. Le prototype joue contre des robots ([conception/README](conception/README.md), « Ce qui n'a pas été vérifié »).

## Faire vivre ce dossier

Ce dossier n'est pas un rapport à ranger. C'est la mémoire des idées et des décisions du produit.

1. **Chaque proposition a un identifiant fixe** (`F-01`, `A-03`, `N-07`…). Il ne change jamais, même si la proposition est refusée. Les messages de commit peuvent le citer (`feat(game): score à la rapidité (A-01)`).
2. **Le statut vit dans un seul endroit** : le tableau de [11 - Priorités](11-priorites.md). Statuts possibles : `proposée`, `acceptée`, `en cours`, `livrée`, `reportée`, `refusée`.
3. **Une proposition refusée reste dans le dossier**, avec la raison du refus à côté de son statut. C'est ce qui évite de rediscuter la même idée dans six mois.
4. **Une idée nouvelle** s'ajoute en bas de `06` ou `07` avec l'identifiant suivant, puis une ligne dans `11`.
5. **Une décision prise** sur une question de `14` y est notée avec sa date, puis retirée des questions ouvertes au lot suivant.
6. **En fin de lot**, si le lot livre ou change une proposition, mets à jour sa ligne dans `11`. Rien d'autre à faire.
7. **Deux fois par an**, relis `11` de haut en bas : ce qui était urgent l'est-il encore ? Ce qui était reporté doit-il revenir ?

`docs/REVIEW.md` (octobre 2026) reste la liste des défauts de code connus ; ce dossier en reprend ceux qui touchent le produit et le signale. Les `CLAUDE.md` restent le lieu du « comment c'est fait ». Ce dossier est le lieu du « pourquoi et dans quel ordre ».

## Les identifiants

| Préfixe | Famille |
|---|---|
| `F-` | Fondations : ce qui doit tenir avant tout le reste |
| `A-` | Améliorations de ce qui existe |
| `N-` | Nouvelles fonctions |
| `D-` | Idées différenciantes |
| `X-` | Idées exploratoires, à valider avant d'y mettre du temps |
| `DR-` | Décisions actuelles à revoir ([08](08-decisions-a-revoir.md)) |
| `B-` | Besoins ([04](04-besoins-et-ecarts.md)) |
| `Q-` | Questions ouvertes ([14](14-questions-ouvertes.md)) |
| `R-` | Ce que les maquettes ont révélé ([conception/01](conception/01-revision-de-l-audit.md)) |
| `UX-` | Fiches de conception ([conception/07](conception/07-fiches-de-conception.md)) |
| `E1` à `E8` | Épopées du backlog, une par phase ([13](13-backlog.md)) |

## L'échelle d'effort

| Taille | Ordre de grandeur |
|---|---|
| S | Un lot, moins d'une journée |
| M | Deux à quatre jours |
| L | Une à deux semaines |
| XL | Plus de deux semaines, à découper |
