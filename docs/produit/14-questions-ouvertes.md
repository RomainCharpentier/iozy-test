# 14 - Questions ouvertes

Les décisions qui te reviennent. Chaque question dit ce qu'elle change, les options, et ma recommandation. Quand tu tranches, note la décision et sa date sous la question ; elle sort de la liste au lot suivant.

---

## Q-01 - Pour qui est IozyTest ?

- **Ce que ça change** : tout le reste (comptes, modération, packs partagés, X-04).
- **Options** : (a) ton cercle (famille, amis) sur ton NAS ; (b) un service ouvert à d'autres groupes.
- **Recommandation** : (a). Le dossier entier est écrit pour ce cas.

## Q-02 - Vous jouez plutôt ensemble dans une pièce, ou à distance ?

- **Ce que ça change** : la priorité de N-03 (écran de salon).
- **Recommandation** : si plus d'une partie sur trois se joue en présentiel, monter N-03 en P1.

## Q-03 - Le barème de rapidité

- **Ce que ça change** : A-01.
- **Options** : essais limités avec retour immédiat (recommandé) ; rapidité silencieuse ; classement des premiers.
- **À trancher aussi** : nombre d'essais (3 proposé), points (100 → 40, +20 au premier), mode « Classique » gardé en option.
- **Ce que le prototype a déjà mesuré** (simulation contre trois robots, format Express de 5 extraits de 15 s) : la règle actuelle sépare les robots de 2 points et dure 2 min 19 s ; la règle proposée les sépare de 122 à 364 points et dure 1 min 24 s à 1 min 33 s. Le détail est dans [conception/01](conception/01-revision-de-l-audit.md), section 5. Ça montre que la règle classe et accélère ; pas qu'elle amuse.
- **Recommandation** : jouer deux soirées avec le prototype ([maquettes/prototype.html](maquettes/prototype.html)) avant de figer les nombres.

## Q-04 - Qui a le droit d'éditer ?

- **Ce que ça change** : A-12, F-02, D-03.
- **Options** : (a) tout compte Iozy non invité (règle actuelle de `writeGuard`) ; (b) une liste de comptes ; (c) toi seul.
- **Recommandation** : (a) tant que les comptes Iozy sont des proches ; prévoir (b) si le cercle s'élargit.

## Q-05 - Comment appeler un « pack » ?

- **Options** : pack, playlist (risque de confusion avec les playlists YouTube importées), sélection, set.
- **Recommandation** : **pack**, court, déjà usité dans les jeux de quiz.

## Q-06 - Quelle base pour la mémoire du jeu ?

- **Options** : SQLite via `node:sqlite` (aucune dépendance), `better-sqlite3` (éprouvé, module natif), PostgreSQL d'IozyCore (partage, mais couplage).
- **Recommandation** : SQLite, choix entre les deux pilotes après un essai dans l'image Docker (F-04).

## Q-07 - Quel coût d'IA acceptes-tu ?

- **Ce que ça change** : A-10 (enrichissement en lot), D-03 (nommage des apports), X-03.
- **Recommandation** : référentiels publics d'abord, IA en complément, coût estimé affiché avant chaque lot.

## Q-08 - On supprime le mode solo ?

- **Recommandation** : oui (F-06). Le besoin est servi par un salon à un joueur et par le défi (N-05).

## Q-09 - Que garde-t-on des soirées, et combien de temps ?

- **Ce que ça change** : N-02 (noms d'invités, réponses tapées).
- **Recommandation** : scores et réponses justes ou fausses, pas le texte des réponses fausses ; noms d'invités gardés un an, effaçables à la demande.

## Q-10 - YouTube seul, ou aussi des fichiers ?

- **Ce que ça change** : N-06, dernier trou de F-02, résistance aux liens morts.
- **Recommandation** : YouTube d'abord ; fichiers quand A-08 aura mesuré le taux de liens morts.

## Q-11 - Veux-tu relier IozyTest à ta collection IozyCore ?

- **Ce que ça change** : D-01, une route à ajouter côté IozyCore.
- **Recommandation** : plus tard ; d'abord vérifier qu'il y a assez d'extraits liés à des œuvres de la collection (jeux vidéo surtout).

## Q-12 - Mise à jour du NAS : à la main ou automatique ?

- **Ce que ça change** : F-01.
- **Options** : `docker compose pull` à la main ; Watchtower (automatique, à heure fixe, hors soirée).
- **Recommandation** : automatique la nuit, l'app ne recharge jamais une partie en cours (déjà le cas pour le service worker).

## Q-13 - La navigation cible te convient-elle ?

- **Proposition** : **Jouer · Packs · Soirées** (voir [conception/02](conception/02-architecture-information.md)), l'éditeur passant dans les packs, réservé aux comptes qui éditent.
- **Recommandation** : oui ; c'est le changement le plus visible du dossier, à valider sur les maquettes.

## Q-14 - Un salon contributif (D-03) te semble-t-il jouable avec tes invités ?

- **Ce que ça change** : D-03 monte ou descend.
- **Recommandation** : l'essayer une soirée en mode « bricolé » (chacun envoie 3 liens, tu les ajoutes dans un pack) avant de le construire.

## Q-15 - On corrige le cyan du mode clair ?

- **Ce que ça change** : la lisibilité des badges et compteurs cyan en mode clair.
- **Constat (calculé)** : `--tone-cyan` vaut #0A7C8A en mode clair et fait 4,2:1 sur la surface 2, sous le seuil AA de 4,5:1 pour le texte courant. Aucun texte actuel n'est en défaut (les deux usages en couleur de texte sont sur la surface blanche ou décoratifs), mais les maquettes posent du cyan sur la surface 2. La charte a déjà une valeur conforme : `--iozy-info`, #0A6F7B (5,0:1 sur la surface 2).
- **Options** : (a) aligner `--tone-cyan` sur `--iozy-info` en mode clair ; (b) réserver le cyan clair aux grands chiffres et aux traits.
- **Recommandation** : (a), une ligne dans `src/styles/charte.css`. Détail dans [conception/05](conception/05-design-system.md).

## Q-16 - La phrase de vision amendée te convient-elle ?

- **Proposition** : « IozyTest : la soirée blindtest **de ton cercle**, clé en main, avec **vos** propres extraits — tendue pendant, mémorable après. »
- **Ce que ça change** : le cercle écarte les fonctions publiques (Q-01) ; « vos » ouvre la banque aux invités (D-03) et à l'animateur (DR-10) ; un troisième point dit que la tension se règle selon le groupe.
- **Recommandation** : oui. Raisons dans [conception/08](conception/08-evaluation-vision.md) ; texte dans [10](10-vision-cible.md).

---

## Décisions prises

- 2026-12-04 — Q-08 : le solo est supprimé (F-06, phase 4).
- 2026-12-04 — Q-13 : navigation Jouer · Packs · Soirées (Soirées arrive avec N-02).
- 2026-12-04 — Q-05 : le mot est « pack ».
- 2026-12-04 — Q-07 : les références publiques d'abord, l'IA en complément (A-10).
- 2026-12-04 — Q-09 : on garde scores et juste/faux, jamais le texte des réponses fausses ; noms gardés un an, effaçables par « Effacer mon nom ».
- 2026-12-04 — Q-02 : on construit l'écran de salon (N-03), en option.
- 2026-12-04 — Q-06 : **pas de SQLite pour l'instant**. Les fichiers JSON restent, derrière des dépôts (écriture atomique, par élément) ; la migration touche les données du NAS et sera décidée à part.
- 2026-12-04 — Q-14 : pas encore de salon contributif (D-03). L'essai « à la main » se fait avec les packs : chacun prépare un pack, l'hôte joue « Des packs ». D-03 sera construite si cet essai plaît.
- 2026-12-04 — Revue de l'édition : plus de packs (N-01 refusée, Q-05 sans objet, l'essai de Q-14 est à refaire autrement) ; navigation Jouer · Profil pour tous, Éditeur pour l'éditeur, Utilisateurs pour l'admin (remplace la décision Q-13) ; rôles de compte joueur / éditeur / admin (précise Q-04).
- 2026-12-05 — A-02 : plus de contestation en fin de partie (« Ma réponse aurait dû compter », panneau de l'hôte, file « À vérifier ») ; les autres réponses acceptées se saisissent seulement dans l'éditeur.
- 2026-12-05 — Avatar des joueurs sans compte : le même pour tous (« Invité »), non modifiable ; le personnage se compose seulement avec un compte.
- 2026-12-30 — Q-07, révisée : à l'import d'une playlist, l'IA d'abord, les références publiques si elle n'a rien donné (elles se trompent quand le titre ne cite que le morceau, et l'appel à l'IA est payé de toute façon).
