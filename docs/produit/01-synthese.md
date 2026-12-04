# 01 - Synthèse

## En une phrase

IozyTest est un blindtest entre amis **bien construit mais encore creux** : la mécanique en ligne est solide et soignée, mais le jeu manque de tension, la banque d'extraits est minuscule et rien ne reste après la partie.

## Ce qui marche (vérifié)

- **Le moteur en ligne est fiable.** Le serveur est la source de vérité (chrono, validation, score), les reconnexions sont gérées, les payloads validés, la réponse n'est jamais envoyée avant le reveal par le socket. 512 tests passent (202 serveur, 310 front).
- **Lancer une partie est rapide.** « On joue ? » → « Partie rapide » → salon prêt à partager, en deux clics.
- **L'identité visuelle est aboutie** (charte « Néon maîtrisé », [docs/CHARTE.md](../CHARTE.md)) et l'écran de jeu tient sans défilement.
- **L'éditeur aide vraiment** : import d'une vidéo ou d'une playlist YouTube, choix du début et de la fin au lecteur, proposition de la réponse par des référentiels publics (AniList, Wikidata, Deezer) et, en option, par Claude.

## Ce qui ne va pas

1. **Le code livré n'est pas celui qui tourne sur le NAS** (vérifié dans `iozycore-project_1/docs/DEPLOIEMENT.md`) : depuis la séparation des dépôts le 2026-11-13, aucune image n'est publiée. Tout ce qui a été fait depuis (charte, thèmes au salon, champs structurés…) n'atteint pas les joueurs. → **F-01**
2. **On peut gagner sans écouter** (vérifié en jouant) : `GET /api/questions` est ouvert et donne chaque lien YouTube avec sa réponse. Un invité simulé a fait 2 sur 2. Plus discret mais plus grave pour l'intérêt du jeu : l'autocomplétion propose toutes les réponses des thèmes en jeu, et l'éditeur, visible de tous, montre toute la banque avec les titres des vidéos. → **F-02, A-03, A-12**
3. **Il n'y a pas de course.** Le score est +1 par bonne réponse, que tu trouves en 1 seconde ou en 19, et la réponse reste modifiable jusqu'au bout. Or la vitesse est l'émotion centrale d'un blindtest. → **A-01**
4. **Le rythme est lent.** La révélation dure autant que le chrono (20 s par défaut) : environ 45 s par extrait, 7 à 8 minutes pour 10 extraits, dont près de la moitié à attendre. → **A-05**
5. **Le contenu est le goulot.** 39 extraits, tous YouTube, aucun champ structuré rempli, une seule banque, organisée uniquement par genre (« Chansons », « Animes »…). Pas de notion de **pack** (« Années 80 », « Openings Naruto »). → **N-01, A-08, A-10**
6. **Rien ne reste.** Pas de récapitulatif des extraits joués, pas d'historique, pas de statistiques ; les salons et les profils ne servent qu'au moment. → **A-04, N-02**
7. **La soirée en présentiel est mal servie** (déduit) : chaque téléphone joue l'extrait de son côté. Dans un même salon, cinq téléphones décalés font une cacophonie ; on finit par jouer sur un seul écran et taper sur les autres. → **N-03**

## La direction proposée

> **IozyTest : la soirée blindtest clé en main, avec tes propres extraits — tendue pendant, mémorable après.**

Cinq piliers (détail dans [10](10-vision-cible.md)) :

1. **Lancer** : une partie en 30 secondes, depuis un pack ou au hasard.
2. **Jouer juste et tendu** : score à la rapidité, réponses alternatives acceptées, pas de triche facile.
3. **Ensemble, en vrai ou à distance** : un mode « écran partagé » (la télé joue, les téléphones répondent) à côté du mode actuel.
4. **Nourrir la banque** : des packs, une création assistée, une banque qui se surveille seule (vidéos supprimées, extraits trop faciles).
5. **Se souvenir** : récapitulatif, « réécouter la partie », historique et statistiques, qui alimentent à leur tour la difficulté des extraits.

## Par où commencer (détail dans [12](12-feuille-de-route.md))

| Ordre | Quoi | Pourquoi d'abord |
|---|---|---|
| 1 | **F-01** publier l'image, **F-02** fermer les fuites de réponses, **F-03** ne plus bloquer une salle, **A-12** l'éditeur réservé | Sans eux, rien de ce qui suit n'atteint les joueurs ou n'a de sens |
| 2 | **A-01** score à la rapidité, **A-05** rythme, **A-02** réponses alternatives, **A-04** récapitulatif | Le cœur du plaisir de jeu, chacun petit ou moyen |
| 3 | **N-01** packs, **A-08** santé de la banque, **A-10** import en lot | Le contenu devient la force du produit |
| 4 | **N-03** écran partagé, **N-02** historique | Les deux usages que l'app ne sert pas encore |

Les gains rapides (taille S) : libellé de « Partie rapide » (A-06), révélation courte (A-05), lecture de la banque réservée (F-02, première étape), reprise après rechargement (A-13).

## Ce que je déconseille

- **Réécrire le front** : `Game.tsx` (1 839 lignes) est lourd, mais le découper doit accompagner A-01 et N-03, pas les précéder (voir F-05).
- **Ouvrir l'app au public** (salons publics, comptes, modération) avant d'avoir répondu à la question de [14](14-questions-ouvertes.md) : pour qui est IozyTest ?
- **Ajouter des modes de jeu** avant que le mode de base soit tendu (A-01) et juste (A-02).
