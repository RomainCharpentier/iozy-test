# 02 - Vision actuelle

## Ce qu'est IozyTest aujourd'hui

Un **blindtest multijoueur en ligne** : un hôte ouvre un salon, partage un lien, les joueurs écoutent (ou regardent) un extrait YouTube et tapent le titre de la chanson, de la série, de l'anime, du film ou du jeu vidéo. Le serveur compte les points et affiche un podium.

C'est l'une des deux apps « Iozy » du propriétaire, hébergées ensemble sur son NAS Synology : **IozyCore** (le catalogue de collection : mangas, jeux vidéo, jeux de société) sous `/core`, **IozyTest** (le jeu) sous `/test`. Elles partagent le domaine, le cookie de compte et une partie de la charte. *(Vérifié : `CLAUDE.md`, `iozycore-project_1/CLAUDE.md`.)*

## D'où il vient (vérifié dans l'historique git)

- Premier commit le 2025-12-20 (dépôt « blindtest-webapp », puis « IozyPlay »), 157 commits.
- Octobre 2026 : revue de code et lots de corrections (`docs/REVIEW.md`).
- 2026-10-17 → 2026-11-13 : dans le dépôt commun d'IozyCore, renommé IozyTest.
- Depuis le 2026-11-13 : dépôt propre, charte « Néon maîtrisé », thèmes choisis au salon, aide au nommage, champs structurés (artiste, année…).

Le rythme est soutenu (122 commits depuis septembre) et porté par **une seule personne** qui est à la fois développeur, curateur de la banque et hôte des parties. *(Déduit.)*

## La philosophie lisible dans le code

Ces principes ne sont écrits nulle part en un seul endroit, mais ils se lisent dans les commentaires et les choix :

| Principe | Où il se lit |
|---|---|
| **Le serveur fait foi** pour le déroulé, le chrono et le score | `CLAUDE.md`, `server/handlers/gameHandlers.js` |
| **Aucune triche par le socket** : la réponse ne part qu'au reveal | `server/domain/room.js`, `toPublicQuestion` |
| **Un clic pour jouer** : « rien à régler » | `src/pages/HomePage/HomeMenu.tsx`, `quickGameSubtitle` |
| **Ne jamais perdre une donnée** de la banque | écritures atomiques, éditeur non monté si le chargement échoue (`src/CLAUDE.md`, « Éditeur ») |
| **Une phrase vraie plutôt qu'un slogan** | « 10 extraits tirés parmi 39, tous thèmes, rien à régler » |
| **Aucun fournisseur indispensable** (règle d'IozyCore) | l'IA de nommage est facultative, une source en panne renvoie `[]` |
| **Français partout pour l'utilisateur**, une seule couleur d'action | `docs/CHARTE.md` |

## Les joueurs (hypothèses)

L'app ne mesure aucun usage. Les profils ci-dessous sont déduits du code et du contexte.

| Profil | Ce qu'il fait | Ce qu'il attend |
|---|---|---|
| **L'hôte-curateur** (le propriétaire) | Remplit la banque, ouvre les salons, lance et relance | Une soirée qui démarre vite et qui plaît ; une banque facile à enrichir |
| **L'invité ponctuel** | Reçoit un lien, tape un nom, joue une soirée | Comprendre en 5 secondes, jouer sur son téléphone, ne rien installer |
| **L'habitué avec un compte Iozy** (famille, proches) | Joue souvent, son pseudo vient d'IozyCore | Retrouver ses scores, progresser, une revanche |
| **Le spectateur** (non servi aujourd'hui) | Regarde l'écran de la télé sans jouer | Suivre le score, entendre l'extrait |

## Les contextes de jeu (hypothèses)

1. **À distance** (appel vidéo, Discord) : chacun chez soi, chacun son son. **Le modèle actuel est fait pour ça.**
2. **En présentiel** (soirée, repas de famille) : tout le monde dans la même pièce. Le modèle actuel s'y prête mal (voir [04](04-besoins-et-ecarts.md), B-10).
3. **Seul** (s'entraîner, tester la banque) : possible en ouvrant un salon sans invité, mais pas pensé pour.

## La proposition de valeur actuelle

- **Pour l'invité** : un blindtest joli, sans compte, sans installation, en un lien.
- **Pour l'hôte** : ses propres extraits, choisis à la seconde près, avec aide au nommage.

Ce qui la distingue des jeux musicaux grand public (voir [15](15-produits-comparables.md)) : **le contenu est le tien** (animes, jeux vidéo, séries, pas seulement des tubes) et l'app vit chez toi.

## Le potentiel

| Horizon | Ce que l'app pourrait devenir |
|---|---|
| Court terme | Un blindtest tendu et juste, publié, sans triche facile |
| Moyen terme | La bibliothèque de packs de la maison, jouable en soirée sur la télé comme à distance |
| Long terme | La mémoire musicale du groupe : ce qu'on a joué, qui est fort en quoi, des extraits qui s'ajustent au niveau ; et un lien vivant avec la collection IozyCore |
