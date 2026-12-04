# 12 - Feuille de route

Huit phases, dans l'ordre. Chacune livre quelque chose qu'un joueur remarque, et prépare la suivante. Les durées sont du **temps de travail effectif** pour une personne seule, pas des dates : elles servent à comparer les phases entre elles. Le statut de chaque proposition vit dans [11](11-priorites.md).

---

## Vue d'ensemble

| Phase | Nom | Ce que les joueurs remarquent | Contenu | Durée estimée |
|---|---|---|---|---|
| 1 | Livrer et protéger | La version du NAS est enfin la bonne ; plus de triche facile ; plus de partie perdue en rechargeant | F-01, F-02, F-03, A-09 (1, 4), A-12, A-13, Q-15 | ≈ 2 semaines |
| 2 | Une manche tendue | La vitesse compte ; on sait tout de suite si on a trouvé ; les parties vont plus vite | A-01, A-02 (normalisation), A-03, A-05, A-06, A-11, A-14, F-05 (début) | ≈ 2 semaines |
| 3 | Une fin qui raconte | « C'était quoi, le 3e ? » a sa réponse ; la soirée a son classement ; les surnoms sont acceptés | A-04, N-07, A-02 (alias, contestation) | ≈ 1,5 semaine |
| 4 | Accueil et salon | Deux gestes pour jouer ; un QR ; on sait qui entend ; la navigation Jouer · Packs · Soirées | DR-14, A-07, UX-01, UX-02, navigation, F-06 | ≈ 2 semaines |
| 5 | La base et les packs | Préparer une soirée en dix minutes ; la banque se surveille ; rien ne se perd | F-04, N-01, A-08, A-09 (2, 3), A-10 | ≈ 4 semaines |
| 6 | L'écran de salon | La télé joue, les téléphones répondent ; l'hôte peut animer | N-03, DR-10, F-05 (fin) | ≈ 2 à 3 semaines |
| 7 | La mémoire | Les soirées et les chiffres de chacun ; les extraits connaissent leur difficulté | N-02, D-02, DR-13 | ≈ 3 semaines |
| 8 | Différencier | Chacun apporte ses extraits ; les équipes ; le défi | D-03, N-04, N-05, N-06, D-01, X-* | à la carte |

**Variante « présentiel »** : si Q-02 dit que plus d'une soirée sur trois se joue dans la même pièce, la phase 6 passe juste après la phase 2. Un seul lecteur rend la rapidité juste pour tous ([conception/01](conception/01-revision-de-l-audit.md), R-10), et les phases 3 à 5 n'en dépendent pas.

```mermaid
flowchart LR
  P1["1 · Livrer et protéger"] --> P2["2 · Manche tendue"]
  P2 --> P3["3 · Fin qui raconte"]
  P3 --> P4["4 · Accueil et salon"]
  P4 --> P5["5 · Base et packs"]
  P5 --> P6["6 · Écran de salon"]
  P6 --> P7["7 · Mémoire"]
  P7 --> P8["8 · Différencier"]
  P2 -. variante présentiel .-> P6
```

---

## Phase 1 · Livrer et protéger

- **Objectif** : que les joueurs aient ce qui est construit, qu'on ne puisse plus gagner sans écouter, que personne ne perde rien.
- **Contenu** :
  - F-01 : workflow de publication de l'image à chaque `main` vert ; version et commit dans le pied de page et `/api/health`.
  - F-02 : le serveur tire les extraits (`game:start` reçoit un pack ou des genres, plus la liste) ; lecture de la banque réservée aux éditeurs ; vignettes cachées aux invités.
  - F-03 : départ 8 s après le premier joueur prêt ; le retardataire rattrape la manche en cours.
  - A-09 (1, 4) : plus d'écriture globale depuis l'interface ; refus d'écraser une modification plus récente (409).
  - A-12 : « Éditeur » disparaît de la navigation des invités.
  - A-13 : la reprise après rechargement (par l'adresse du salon si la phase 4 est faite, sinon par le jeton gardé dans l'onglet).
  - Q-15 : `--tone-cyan` clair aligné sur `--iozy-info`.
- **Maquettes** : `manche-m-retard`, `manche-m-coupure`, `lancement-m-reprise`, `packs-conflit`, `packs-m-lecture-seule`.
- **Design system** : correctif du cyan ; grammaire des états pour la reprise et le conflit.
- **Architecture** : workflow de publication ; route de tirage côté serveur ; `GET /api/questions` réservé ; écritures par extrait avec `updatedAt`.
- **À trancher avant** : Q-04 (qui édite), Q-12 (mise à jour du NAS), Q-15.
- **Critère de sortie** : `/test/api/health` sur le NAS renvoie le commit de `main` ; l'invité tricheur de l'audit (lecture de `/api/questions`) ne trouve plus rien ; deux onglets d'éditeur ne s'écrasent plus.
- **Risques** : le tirage par le serveur change le contrat de `game:start` ; le couvrir par les tests serveur existants.

## Phase 2 · Une manche tendue

- **Objectif** : la course, visible et juste.
- **Contenu** : A-01 (trois essais jugés, points 100 à 40, +20 au premier) ; A-02 (normalisation : accents, articles, ponctuation) ; A-03 (3 caractères, dictionnaire élargi) ; A-05 (révélation de 8 s, « Suivant » à la majorité) ; A-06 (règles annoncées, libellé de « Partie rapide ») ; A-11 (indice à mi-chrono, plafond 60) ; A-14 (« Tu entends ? ») ; F-05 (contrat d'évènements de la manche, typé des deux côtés).
- **Maquettes** : `manche-devinette`, `manche-revelation`, `manche-m-*`, `salon-m-son` ; [prototype](maquettes/prototype.html). Fiche UX-03.
- **Design system** : composants de jeu (essais, fil « a trouvé », cadran et ses états, bandeau d'indice, pastille de son) ; mouvement « réponse jugée » ; vibration.
- **Architecture** : `game:guess`, `game:guess-result`, `game:player-found` ; instant de chaque bonne réponse gardé (R-14) ; départ du chrono au début réel de la lecture (R-08).
- **À trancher avant** : Q-03 (deux soirées avec le prototype).
- **Critère de sortie** : une partie Express dure moins de 1 min 40 s ; deux joueurs justes à 2 s et 12 s n'ont pas le même score ; un 4e essai est refusé.
- **Risques** : changer une règle connue ; l'annoncer dans le salon (A-06). Garder l'ancienne règle en option « Classique » le temps de deux soirées.

## Phase 3 · Une fin qui raconte

- **Objectif** : chaque partie laisse une histoire et un objet à revoir.
- **Contenu** : A-04 (récap, réécouter au même départ, moments) ; N-07 (classement de la soirée, en mémoire) ; A-02 (alias, contestation en fin de partie).
- **Maquettes** : `fin-podium`, `fin-recap`, `fin-m-podium`, `fin-m-extrait`, `fin-m-partage`. Fiche UX-04.
- **Design system** : composant « moment » ; podium qui monte marche par marche.
- **Architecture** : champ `aliases` sur l'extrait ; contestation transmise à l'hôte (évènement) ; classement de soirée attaché au salon.
- **Critère de sortie** : « C'était quoi, le 3e ? » en un geste ; une contestation acceptée ajoute un alias.

## Phase 4 · Accueil et salon

- **Objectif** : deux gestes pour jouer, un salon qui accueille.
- **Contenu** : DR-14 (formats sur l'accueil) ; UX-01 (accueil, invitation, nom au premier geste, `/username` supprimée) ; UX-02 (salon en trois colonnes, QR, pastilles de son, retrait d'un joueur) ; A-07 ; navigation Jouer · Packs · Soirées (Packs = l'éditeur actuel renommé en attendant la phase 5) ; adresses `/salon/:code` et `/rejoindre/:code` ; F-06 (solo, `/categories`, `styles/index.scss`).
- **Maquettes** : `lancement-*`, `salon-*`. Fiches UX-01, UX-02.
- **Design system** : barre d'onglets en bas sur téléphone ; carte de format ; bloc d'invitation (code lisible de loin, QR).
- **Architecture** : routes fusionnées ([conception/02](conception/02-architecture-information.md)) ; redirections des anciennes adresses ; évènement de retrait d'un joueur.
- **À trancher avant** : Q-08 (solo), Q-13 (navigation).
- **Critère de sortie** : un invité entre en moins de 30 s depuis le QR ; aucune page ne s'intercale avant l'accueil.

## Phase 5 · La base et les packs

- **Objectif** : le contenu devient la force du produit.
- **Contenu** : F-04 (SQLite) ; N-01 (packs, bibliothèque, page d'un pack) ; A-08 (contrôle des liens, « À vérifier ») ; A-09 (2, 3 : identifiant propre, plusieurs plages par vidéo, corbeille) ; A-10 (import en lot avec réponses proposées).
- **Maquettes** : `packs-*`, `lancement-banque-vide`. Fiche UX-06.
- **Design system** : couverture de pack ; toast « Annuler » ; fenêtre de conflit ; filtres.
- **Architecture** : tables extrait, pack, extrait-dans-pack ; migration de `data/questions.json` (identifiants actuels gardés en alias de lecture) ; contrôle nocturne des liens.
- **À trancher avant** : Q-05 (le mot), Q-06 (la base), Q-07 (coût de l'IA).
- **Critère de sortie** : une playlist de 20 vidéos devient un pack jouable en moins de 5 minutes ; supprimer un pack ne supprime aucun extrait.
- **Risques** : la migration des données ; la faire sur une copie du volume du NAS avant la vraie.

## Phase 6 · L'écran de salon

- **Objectif** : la soirée en présentiel.
- **Contenu** : N-03 (rôle « écran », jumelage, manette, pause) ; DR-10 (rôle d'animateur) ; F-05 (machine à états avec la pause).
- **Maquettes** : `ecran-*`. Fiche UX-05.
- **Design system** : échelle télé (classe de contexte) ; manette ; bande de classement.
- **Architecture** : rôle d'appareil dans le salon ; l'écran ne vote pas et ne marque pas ; état « pause ».
- **À trancher avant** : Q-02.
- **Critère de sortie** : une télé rejoint en un code ; tous les joueurs partent du même instant ; perdre l'écran met la partie en pause.
- **À vérifier pendant** : la lisibilité à 3 mètres sur une vraie télé.

## Phase 7 · La mémoire

- **Objectif** : se souvenir des soirées, et que la banque apprenne de ses parties.
- **Contenu** : N-02 (soirées, chiffres des joueurs avec compte, dernière soirée de l'appareil sans compte, « Effacer mon nom ») ; D-02 (réussite et difficulté par extrait) ; DR-13 (réglages qui suivent le compte).
- **Maquettes** : `soirees-*`, `packs-page` (réussite par extrait). Fiche UX-07.
- **Design system** : barres avec bascule en tableau ; une série = une couleur.
- **Architecture** : tables soirée, partie, résultat ; règle de conservation.
- **À trancher avant** : Q-09.
- **Critère de sortie** : « Qui a gagné Noël ? » en deux gestes ; un invité efface son nom.

## Phase 8 · Différencier

À la carte, selon ce que les soirées réelles auront montré :

| Proposition | Quand la prendre |
|---|---|
| D-03 Chacun apporte ses extraits | Si l'essai « à la main » de Q-14 a plu |
| N-04 Les équipes | Si les soirées familiales sont fréquentes (R-20) |
| N-05 Le défi | Si des joueurs veulent jouer hors des soirées |
| N-06 Des extraits servis par IozyTest | Si A-08 mesure trop de liens morts (Q-10) |
| D-01 Le blindtest de ta collection | Si Q-11 le confirme et qu'assez d'extraits correspondent |
| X-01 à X-04 | Après un essai court de chacune |

**Décision du 2026-12-04** : N-04 (les équipes) est construite, parce qu'elle ne dépend d'aucune question ouverte et sert les soirées familiales que l'écran de salon (phase 6) vise déjà. Les autres restent reportées faute de leur signal ; D-03 en particulier se teste d'abord « à la main » avec les packs (un pack par joueur), comme le demande Q-14. Statuts et raisons : [11-priorites](11-priorites.md).

---

## Ce que la feuille de route ne fait pas

- **Pas de réécriture du front avant la phase 2.** `Game.tsx` se découpe en accompagnant A-01 et N-03 (F-05), pas avant.
- **Pas d'ouverture au public** (Q-01).
- **Pas de nouveau mode de jeu** avant que la manche de base soit tendue et juste (phases 1 et 2).

## Les jalons à vérifier en vrai

| Après la phase | Vérifier avec de vrais joueurs |
|---|---|
| 2 | Deux soirées : le barème (Q-03), la durée, la place du clavier sur téléphone (R-07) |
| 4 | Un invité qui ne connaît pas l'app entre seul depuis le QR |
| 6 | Une soirée sur la télé du salon, lisibilité à 3 mètres |
| 7 | Les chiffres d'un mois de soirées : sont-ils lus ? |
