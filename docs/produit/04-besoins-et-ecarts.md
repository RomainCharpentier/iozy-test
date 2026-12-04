# 04 - Besoins et écarts

Ce qu'attend un groupe d'amis qui joue à un blindtest, rangé par moment, avec ce que l'app en couvre. Couverture : **Couvert**, **Partiel**, **Absent**.

Les besoins sont des **hypothèses** tirées de la nature du jeu et des produits comparables ([15](15-produits-comparables.md)) ; la couverture, elle, est **vérifiée** dans le code.

## 1. Avant de jouer

| N° | Besoin | Explicite ou latent | Couverture | Écart | Réponse |
|---|---|---|---|---|---|
| B-01 | Démarrer en moins d'une minute, sans compte | Explicite | Couvert | — | — |
| B-02 | Inviter les autres sans dicter un code | Explicite | Partiel | Un lien à copier ; pas de QR code à montrer, pas de partage natif du téléphone | A-07 |
| B-03 | Choisir **une ambiance** (« années 80 », « openings », « Disney ») plutôt qu'un genre | Latent | Absent | Seul axe : le thème (genre). Impossible de jouer « les génériques de notre enfance » sans créer une catégorie fourre-tout | N-01 |
| B-04 | Savoir combien de temps va durer la partie | Latent | Absent | Le salon dit « 10 questions, 20 s », pas « environ 7 minutes » | A-05 |
| B-05 | Régler la difficulté selon le groupe (enfants, experts) | Latent | Absent | Aucune notion de difficulté | N-02, D-02 |

## 2. Pendant la partie

| N° | Besoin | Explicite ou latent | Couverture | Écart | Réponse |
|---|---|---|---|---|---|
| B-06 | **Être récompensé d'avoir trouvé vite** | Explicite (c'est le genre) | Absent | +1 point à 1 s comme à 19 s | A-01 |
| B-07 | Être compté juste quand on a la bonne réponse dans une autre langue ou une autre forme | Explicite | Partiel | Tolérance d'une faute, pas d'alias (titre français / anglais / japonais) | A-02 |
| B-08 | Que personne ne puisse tricher facilement | Explicite | Partiel | Socket sûr, mais réponses lisibles par l'API, l'éditeur et l'autocomplétion | F-02, A-03, A-12 |
| B-09 | Ne pas attendre | Explicite | Partiel | Révélation de 20 s ; un joueur lent bloque tout le salon au chargement | A-05, F-03 |
| B-10 | **Jouer dans la même pièce sans cacophonie** | Latent | Absent | Chaque appareil joue le son ; pas d'écran « télé » | N-03 |
| B-11 | Jouer en équipes (couples, enfants avec un adulte) | Latent | Absent | — | N-04 |
| B-12 | Un coup de pouce quand personne ne trouve | Latent | Partiel | L'indice est donné d'emblée et gratuitement | A-11 |
| B-13 | Reprendre sa place après un appel, un téléphone verrouillé, un rechargement | Explicite | Partiel | Reconnexion oui ; rechargement de `/game` : retour à l'accueil | A-13 |
| B-14 | Regarder sans jouer (un parent, la télé du salon) | Latent | Absent | — | N-03 |

## 3. Après la partie

| N° | Besoin | Explicite ou latent | Couverture | Écart | Réponse |
|---|---|---|---|---|---|
| B-15 | **« C'était quoi, le troisième ? »** : revoir les extraits et leurs réponses | Explicite | Absent | Le podium ne montre que les scores | A-04 |
| B-16 | Réécouter un morceau découvert pendant la partie | Latent | Absent | — | A-04 |
| B-17 | La revanche, en un clic, sans les mêmes extraits | Explicite | Couvert | « Rejouer » retire de nouveaux extraits | — |
| B-18 | Se vanter / partager son score | Latent | Absent | — | A-04 (carte de fin) |

## 4. Nourrir la banque (l'hôte)

| N° | Besoin | Explicite ou latent | Couverture | Écart | Réponse |
|---|---|---|---|---|---|
| B-19 | Ajouter vite beaucoup d'extraits | Explicite | Partiel | Playlist YouTube oui, mais nommage une vidéo à la fois | A-10 |
| B-20 | Savoir que la banque est saine (vidéos supprimées, bloquées, sans fin d'extrait) | Latent, croît avec le temps | Absent | Rien ne vérifie les liens ; le joueur découvre l'extrait mort en pleine partie | A-08 |
| B-21 | Savoir quels extraits sont trop faciles, trop durs, jamais joués | Latent | Absent | Aucun résultat gardé | N-02, D-02 |
| B-22 | Plusieurs extraits d'une même vidéo (compilation d'OST, plusieurs moments d'un film) | Latent | Absent | Une vidéo = une question (`id` = lien) | voir [08](08-decisions-a-revoir.md), A-09 |
| B-23 | Utiliser ses propres fichiers (MP3 du NAS, musique absente de YouTube) | Latent | Absent | Lecteurs présents, création impossible | N-06 |
| B-24 | Ne pas perdre son travail (deux onglets, erreur de manipulation) | Explicite | Partiel | Écritures atomiques, mais PUT global et pas d'annulation | A-09 |
| B-25 | Préparer une soirée à thème à l'avance | Latent | Absent | Pas de pack à préparer et garder | N-01 |
| B-26 | Que les invités ne voient pas les réponses en fouillant | Explicite | Absent | « Éditeur » dans la navigation de tous | A-12 |

## 5. Dans la durée (six mois, plusieurs années)

| N° | Besoin | Ce qui se passe aujourd'hui (déduit) | Réponse |
|---|---|---|---|
| B-27 | Une banque de 500 extraits reste maniable | Une seule liste paginée, un seul fichier JSON réécrit en entier à chaque sauvegarde | N-01, A-09, F-04 |
| B-28 | Les liens YouTube meurent (suppression, blocage, droits) | Taux de perte inconnu ; découvert en partie | A-08, N-06 |
| B-29 | Les habitués connaissent les extraits par cœur | Le tirage est aléatoire mais ignore ce que chacun a déjà entendu | D-02 |
| B-30 | Garder la trace des soirées (« le Noël 2026 ») | Rien n'est gardé | N-02 |
| B-31 | Les réglages et l'identité suivent le joueur d'un appareil à l'autre | Nom, avatar, réglages sur l'appareil ; seul le son suit le compte | N-02 |
| B-32 | Le code reste modifiable sans casser le jeu | `Game.tsx` concentre tout ; pas de contrat d'événements typé | F-05 |

## 6. Ce qui pourrait empêcher une adoption durable

Classés du plus probable au moins probable (hypothèses) :

1. **La banque s'épuise** : avec 39 extraits et 10 par partie, un groupe a tout entendu au bout de 4 parties. Sans création facile (packs, enrichissement), l'hôte se lasse de la remplir.
2. **Le jeu manque de sel** : sans vitesse ni enjeu, une partie ressemble à un questionnaire. On joue une fois, on ne revient pas.
3. **Un tricheur gâche la soirée** : un seul invité curieux qui ouvre l'éditeur suffit.
4. **La soirée en vrai tourne mal** : son décalé sur cinq téléphones, quelqu'un sans batterie, pas de place pour le spectateur.
5. **Les liens morts s'accumulent** et cassent des parties sans prévenir.

## 7. Synthèse des écarts

| Domaine | Couvert | Partiel | Absent |
|---|---|---|---|
| Avant | 1 | 1 | 3 |
| Pendant | 0 | 5 | 4 |
| Après | 1 | 0 | 3 |
| Banque | 0 | 2 | 6 |
| Durée | 0 | 0 | 6 |

Les manques se concentrent **pendant** (la tension du jeu), **après** (la mémoire) et **dans la banque** (le contenu). Le lancement, lui, est déjà bon.
