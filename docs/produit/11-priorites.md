# 11 - Priorités

**Le seul endroit où vit le statut des propositions.** Quand une proposition est acceptée, commencée, livrée, reportée ou refusée, c'est cette ligne qui change (voir [README](README.md), « Faire vivre ce dossier »). Statuts possibles : `proposée`, `acceptée`, `en cours`, `livrée`, `reportée`, `refusée`. Au 2026-12-04, la phase 1 est livrée dans le code (F-02, F-03, A-09 (1 et 4), A-12, A-13, Q-15) ; F-01 l'est en partie (version et commit affichés, pas encore le workflow ghcr). La phase 2 l'est aussi : A-01, A-05, A-06, A-11, A-14 ; A-02, A-03 et F-05 en partie. La phase 3 l'est aussi : A-02, A-04, N-07. La phase 4 l'est aussi : A-07, F-06, DR-14, DR-11 (formats sur l'accueil, nom au premier geste, invitation, salon à son adresse, QR, retirer un joueur, solo supprimé). La phase 5 l'est aussi, sur fichiers JSON (Q-06) : A-08, A-09 (2, 3), A-10 ; F-04 en partie ; N-01 a été livrée puis retirée (voir plus bas). La phase 6 l'est aussi : N-03, DR-05, DR-10, F-05 (pause comprise). La phase 7 l'est aussi : N-02, D-02 (sans « éviter ce que les présents ont entendu »), DR-13 (son et thème), DR-09. En phase 8 (à la carte), N-04 est livrée ; D-03, N-05, N-06, D-01 et X-01 à X-04 sont `reportée` : chacune attend le signal qui la déclenche (feuille de route, phase 8). Le reste est `proposée`. Le 2026-12-04, à la demande du propriétaire, l'édition a été resserrée : rôles joueur / éditeur / admin, onglets « Éditeur » (tous les extraits) et « Utilisateurs » (admin), plus de packs (N-01 `refusée`), plus d'écran « À vérifier » ni de corbeille dans l'éditeur (A-02, A-08, A-09 et D-02 perdent leur partie visible, détaillée sur leur ligne).

Priorités : **P0** critique, **P1** essentielle, **P2** forte valeur, **P3** différenciante, **P4** exploratoire. Effort : **S** moins d'une journée, **M** deux à quatre jours, **L** une à deux semaines, **XL** plus de deux semaines. La colonne « Phase » renvoie à [12 - Feuille de route](12-feuille-de-route.md) ; « UX » aux [fiches de conception](conception/07-fiches-de-conception.md).

---

## 1. En un coup d'œil

| Priorité | Nombre | Lesquelles |
|---|---|---|
| P0 | 2 | F-01, F-02 |
| P1 | 10 | F-03, A-01, A-02, A-03, A-04, A-05, A-09 (1 et 4), A-12, A-13, N-01 (refusée après livraison) |
| P2 | 15 | F-04, F-05, F-06, A-06, A-07, A-08, A-09 (2 et 3), A-10, A-11, A-14, N-02, N-03, N-07, D-03, Q-15 (contraste) |
| P3 | 5 | N-04, N-05, N-06, D-01, D-02 |
| P4 | 4 | X-01, X-02, X-03, X-04 |

A-09 compte deux fois : ses parties (1) et (4) protègent le travail tout de suite, (2) et (3) attendent la base.

## 2. Toutes les propositions

| ID | Proposition | Pilier | Prio. | Effort | Confiance | Dépend de | Phase | UX | Maquettes | Statut |
|---|---|---|---|---|---|---|---|---|---|---|
| F-01 | Livrer ce qui est testé | socle | **P0** | S | haute | droits ghcr | 1 | — | — | en cours (F-01.2 livrée, F-01.1 à faire) |
| F-02 | Fermer les fuites de réponses | jouer juste | **P0** | M | haute | — | 1 | UX-03, UX-06 | `packs-m-lecture-seule` | livrée |
| F-03 | Ne jamais bloquer une salle | ensemble | P1 | S | haute | — | 1 | UX-03 | `manche-m-retard`, `manche-m-coupure` | livrée |
| F-04 | Une vraie base pour la banque et les résultats | socle | P2 | M | moyenne | Q-06 | 5 | — | — | en cours (Q-06 : fichiers JSON derrière des dépôts, écriture atomique ; SQLite reportée) |
| F-05 | Une manche décrite une fois, des deux côtés | socle | P2 | L (étalé) | haute | — | 2 à 6 | — | états dans [conception/02](conception/02-architecture-information.md) | livrée (un seul chemin reveal → suivante côté serveur, `endGuessPhase` / `advanceQuestion` ; pause d'hôte et pause « écran perdu », chrono figé et repris au même temps restant) |
| F-06 | Retirer ce qui ne sert plus | socle | P2 | S à M | haute | Q-08 | 4 | — | — | livrée (solo, Strategy, pages nom et thèmes ; restent des classes mortes dans `Game.module.scss`) |
| A-01 | Le score à la rapidité | jouer juste | P1 | M | haute ; barème moyen | F-02, A-03 | 2 | UX-03 | `manche-*`, prototype | livrée (règle « Rapidité » par défaut, « Classique » en option ; temps mesuré depuis le départ serveur, pas la lecture réelle) |
| A-02 | Les autres façons de dire la bonne réponse | jouer juste | P1 | S + M | haute | — | 2 (normalisation), 3 (alias) | UX-04, UX-06 | `fin-m-extrait`, `packs-extrait` | livrée (normalisation ; alias saisis dans l'éditeur ; pas de préremplissage AniList / Wikidata. La contestation en fin de partie est retirée le 2026-12-05, client et serveur : seul l'éditeur ajoute une autre réponse acceptée) |
| A-03 | Une autocomplétion qui aide sans souffler | jouer juste | P1 | S puis M | haute | F-02, A-02 | 2 | UX-03 | `manche-m-suggestions` | livrée (suggestions dès 3 lettres, « Aide à la saisie » ; 2026-12-06 : dictionnaire élargi, réponses de la banque mêlées à environ 700 titres connus des mêmes genres, embarqués dans le serveur plutôt que tirés d'AniList / Wikidata / Deezer à chaque partie) |
| A-04 | Le récapitulatif de fin de partie | se souvenir | P1 | M | haute | A-01 conseillé | 3 | UX-04 | `fin-recap`, `fin-podium` | livrée (extraits, plus rapide, ta réponse, « Réécouter » au départ joué, moments ; pas de « Partager » ni de vue téléphone) |
| A-05 | Un rythme de soirée | jouer juste | P1 | S | moyenne | — | 2 | UX-03 | `manche-revelation` | livrée |
| A-06 | Annoncer les règles et tenir les promesses | lancer | P2 | S | haute | A-01 | 2 | UX-01, UX-02 | `salon-hote` | livrée (résumé et règle dans le salon et sur l'écran « Rejoindre » ; formats nommés sur l'accueil : phase 4) |
| A-07 | Un salon fait pour inviter | lancer | P2 | S à M | haute | — | 4 | UX-01, UX-02 | `salon-hote`, `lancement-m-invitation`, `salon-m-retire`, `lancement-m-en-cours` | livrée (invitation qui dit qui, avec qui et à quoi ; QR ; retirer ; arrivée en pleine partie ; pas de mode spectateur) |
| A-08 | Une banque qui se surveille | nourrir | P2 | M | moyenne | F-03, F-04 | 5 | UX-06 | `packs-a-verifier`, `manche-m-illisible` | livrée (contrôle oEmbed chaque nuit et à la demande, signalement en partie, liens morts hors du tirage ; la vidéo refusée n'est pas encore écartée à l'import). Écran « À vérifier » retiré le 2026-12-04 ; depuis le 2026-12-05, un badge « Lien mort » ou « Signalé » sur la carte de l'extrait et une pastille « Liens à réparer » dans l'éditeur le remplacent. Depuis le 2026-12-14, seules les erreurs de lien du lecteur (2, 100, 101, 150) se signalent : l'erreur 5, propre à l'appareil, remplissait la liste de faux signalements (tests headless compris). Le même jour, le contrôle de nuit lit aussi la page de la vidéo : une vidéo « non disponible » (Zelda, Don't Stop Me Now, ratées par oEmbed et remplacées) est signalée |
| A-09 (1, 4) | Éditer sans risque : écritures par extrait, refus d'écraser | nourrir | P1 | S à M | haute | — | 1 | UX-06 | `packs-conflit` | livrée (conflit : message et rechargement, pas encore le choix champ par champ) |
| A-09 (2, 3) | Éditer sans risque : identifiant propre, corbeille | nourrir | P2 | M | haute | F-04 conseillé | 5 | UX-06 | `packs-corbeille` | livrée (identifiant donné par le serveur, plusieurs plages par vidéo, corbeille de 30 jours, « Annuler »). Rayon « Corbeille » retiré le 2026-12-04 : seul « Annuler », juste après la suppression, restaure un extrait |
| A-10 | Compléter la banque en lot | nourrir | P2 | M | moyenne | Q-07 | 5 | UX-06 | `packs-import` | livrée (réponses proposées d'un coup, sûres ou à confirmer ; depuis le retrait de N-01, la playlist va dans la banque, plus dans un pack) |
| A-11 | Un indice qui se mérite | jouer juste | P2 | S | moyenne | A-01 | 2 | UX-03 | `manche-m-indice` | livrée |
| A-12 | L'éditeur à ceux qui éditent | nourrir | P1 | S | haute | F-02, Q-04 | 1 | UX-06 | `packs-m-lecture-seule` | livrée (2026-12-04 : rôles de compte joueur / éditeur / admin ; l'admin nomme les éditeurs dans « Utilisateurs » ; le jeton d'admin et IozyCore ouvrent toujours l'éditeur) |
| A-13 | Revenir dans sa partie après un rechargement | lancer | P1 | S | haute | — | 1 | UX-01 | `lancement-m-reprise` | livrée (sans le bandeau de reprise sur l'accueil) |
| A-14 | « Tu entends ? » avant le premier extrait *(conception)* | lancer | P2 (P1 si confirmé sur iPhone) | S | basse | — | 2 | UX-02 | `salon-m-son`, `salon-m-son-aide` | livrée (non vérifié sur iPhone) |
| N-01 | Les packs | nourrir | P1 | L | haute ; le mot moyen | F-02, F-04, Q-05 | 5 | UX-06 | `packs-*` | refusée (livrée en phase 5 puis retirée le 2026-12-04, client et serveur, à la demande du propriétaire : jugée inutile, le salon tire par thèmes ; les anciennes soirées gardent le nom de leurs packs) |
| N-02 | La mémoire des soirées | se souvenir | P2 | L | moyenne | F-04, A-04, Q-09 | 7 | UX-07 | `soirees-*` | livrée (soirées de l'appareil et du compte, fiche, renommer, « Effacer mon nom », un an ; pas encore les chiffres par joueur ni la revanche) |
| N-03 | L'écran de salon | ensemble | P2 (P1 si Q-02 dit présentiel) | L | moyenne | F-05, A-01 conseillé | 6 | UX-05 | `ecran-*` | livrée (`/ecran`, code à 4 chiffres, son sur la télé, téléphones en manettes, pause si l'écran se coupe ; lisibilité sur vraie télé non vérifiée) |
| N-04 | Les équipes | jouer juste | P3 | M | moyenne | A-01 | 8 | — | `soirees-fiche` (partie en équipes) | livrée (2 à 4 équipes aux tons de la charte, réglées dans le salon ; chacun choisit, l'hôte peut affecter, répartition auto dans la plus petite ; score d'équipe = meilleure réponse d'un membre par extrait, pas la somme ; classement des équipes en partie et en fin ; gardé dans la soirée et montré sur sa fiche ; affiché sur l'écran de salon, en partie et en fin) |
| N-05 | Le défi (jouer chacun son tour) | ensemble | P3 | M | moyenne | F-04, N-02 | 8 | — | `fin-m-partage` (lien de défi) | reportée (signal : des joueurs veulent jouer hors des soirées ; rien ne le montre encore) |
| N-06 | Des extraits servis par IozyTest | nourrir | P3 | M à L | moyenne | Q-10 | 8 | — | — | reportée (attend la mesure des liens morts d'A-08 en usage réel, Q-10) |
| N-07 | La soirée : un classement qui dure le temps d'un salon *(conception)* | se souvenir | P2 | S puis M | moyenne | — | 3 | UX-04 | `fin-podium`, `ecran-podium` | livrée (en mémoire, le temps du salon) |
| D-01 | Le blindtest de ta collection | nourrir | P3 | M | basse | Q-11 | 8 | — | — | reportée (Q-11 non tranchée ; IozyCore n'expose pas encore de quoi relier une collection aux extraits) |
| D-02 | Des extraits qui connaissent leur difficulté | se souvenir | P3 | M | moyenne | N-02 | 7 | UX-07 | `packs-page` (réussite par extrait) | livrée (réussite par extrait, niveau Facile / Mélangé / Expert). « Éviter ce que les présents ont déjà entendu » refusé le 2026-12-06 par le propriétaire : il faut pouvoir réentendre un extrait. Depuis le 2026-12-04, la réussite par extrait et « trop facile » / « introuvable » ne s'affichent plus (ils vivaient sur la page d'un pack et dans « À vérifier ») : seul le niveau du salon s'en sert |
| D-03 | Chacun apporte ses extraits *(conception)* | nourrir | P2 | M | moyenne | F-02, A-10, Q-14 | 8 | UX-02, UX-04 | `salon-contributif`, `salon-m-apport`, `fin-apports` | reportée (Q-14 demande d'abord un essai « à la main » ; il passait par les packs, retirés le 2026-12-04 : l'essai reste à inventer) |
| X-01 | Répondre à voix haute | ensemble | P4 | M | — | N-03 | 8 | — | — | reportée (essai court d'abord ; dépend de la reconnaissance vocale du navigateur, inégale) |
| X-02 | Des manches qui changent la règle | jouer juste | P4 | M par variante | — | F-05 | 8 | — | — | reportée (essai court d'abord ; la manche de base vient d'être tendue) |
| X-03 | Un pack à partir d'une idée | nourrir | P4 | M | — | Q-07 | 8 | — | — | reportée (essai court d'abord ; Q-07 : sources publiques avant l'IA ; sans packs depuis le 2026-12-04, elle devrait remplir la banque ou un thème) |
| X-04 | Sortir du cercle | — | P4 | L | — | Q-01 | — | — | — | en partie livrée (2026-12-04) : salons publics de l'installation, privés par défaut, 12 joueurs ; personnage 2D à habiller en jouant (maquette `personnage`, solution 1) |
| Q-15 | Contraste du cyan des thèmes en mode clair *(conception)* | socle | P2 | S | haute (calculé) | — | 1 | — | `ds-composants-clair` | livrée |

## 3. Les décisions à revoir

Elles n'ont pas de priorité propre : elles suivent la proposition qui les tranche.

| ID | Décision actuelle | Recommandation | Tranchée par | Statut |
|---|---|---|---|---|
| DR-01 | Score sans temps | Rapidité, essais limités | A-01 | acceptée (appliquée par A-01) |
| DR-02 | Autocomplétion = banque | Dictionnaire élargi | A-03 | livrée (2026-12-06) |
| DR-03 | Révélation = chrono | 8 s | A-05 | acceptée (appliquée par A-05) |
| DR-04 | Attente sans limite | 8 s puis départ | F-03 | livrée |
| DR-05 | Son sur chaque appareil | Rôle « écran » en option | N-03 | livrée (sans écran relié, rien ne change ; « Continuer sans écran » rend le son aux appareils) |
| DR-06 | L'hôte envoie les questions | Tirage par le serveur | F-02 | livrée |
| DR-07 | Une vidéo = une question | Identifiant propre ; plusieurs plages par vidéo | A-09 | livrée |
| DR-08 | Catégorie seul axe | Packs | N-01 | refusée (les packs sont retirés le 2026-12-04 : la catégorie reste le seul axe) |
| DR-09 | Éditeur pour tous | Jouer · Packs · Soirées | A-12, Q-13 | livrée, puis revue le 2026-12-04 : Jouer · Profil pour tous (les soirées sont dans le Profil), Éditeur pour l'éditeur, Utilisateurs pour l'admin |
| DR-10 | L'hôte connaît la banque *(conception)* | Animateur, apports | N-03, D-03 | livrée pour l'animateur (« Je joue / J’anime » dans le salon ; il voit la réponse, met en pause, révèle, passe) ; apports avec D-03 |
| DR-11 | Solo dans le code, pas dans l'app | Supprimer | F-06 | livrée |
| DR-12 | JSON réécrit | SQLite | F-04 | proposée |
| DR-13 | Réglages sur l'appareil | Profil Iozy pour les comptes | N-02 | livrée (son et thème sur le profil commun d'IozyCore ; l'avatar reste sur l'appareil) |
| DR-14 | Deux curseurs | Formats nommés, sur l'accueil | A-06, UX-01 | livrée (Express, Soirée, Marathon) |

## 4. Les questions et ce qu'elles débloquent

Détail et recommandations dans [14](14-questions-ouvertes.md).

| Question | Débloque | Avant la phase |
|---|---|---|
| Q-01 Pour qui ? | X-04, le principe « le cercle, pas le public » | 1 (déjà supposé) |
| Q-02 Présentiel ou à distance ? | Priorité et place de N-03 | 3 |
| Q-03 Barème de rapidité | A-01 | 2 |
| Q-04 Qui édite ? | A-12, F-02 | 1 |
| Q-05 Le mot « pack » | N-01 | 5 |
| Q-06 Quelle base ? | F-04 | 5 |
| Q-07 Coût de l'IA | A-10, D-03, X-03 | 5 |
| Q-08 Supprimer le solo ? | F-06 | 4 |
| Q-09 Que garder des soirées ? | N-02 | 7 |
| Q-10 YouTube seul ? | N-06 | 8 |
| Q-11 Lien avec IozyCore ? | D-01 | 8 |
| Q-12 Mise à jour du NAS | F-01 | 1 |
| Q-13 Navigation cible | A-12, phase 4 | 4 |
| Q-14 Salon contributif jouable ? | D-03 | 8 |
| Q-15 Contraste du cyan | correctif de la charte | 1 |
| Q-16 La phrase de vision amendée | [10](10-vision-cible.md) | — |

## 5. Ce qui a bougé depuis l'audit

- **Ajoutées pendant la conception** ([conception/01](conception/01-revision-de-l-audit.md)) : A-14, N-07, D-03, DR-10, Q-13 à Q-16.
- **Précisées** : A-01 (deux critères), A-06 et DR-14 (les formats vont sur l'accueil), A-07 (arrivée en pleine partie), N-02 (dernière soirée de l'appareil, « Effacer mon nom »).
- **Aucune priorité de l'audit n'a été abaissée ou relevée** ; N-03 et N-04 ont gagné un argument chacun, à confirmer par Q-02 et deux soirées réelles.

- **2026-12-05, consolidation des bases** : avatar « Invité » identique et fixe pour les joueurs sans compte (le personnage se compose avec un compte) ; 23 nouvelles pièces de personnage ; partie en ligne plus robuste (révélation dès que le dernier joueur part, double « Extrait suivant » ignoré, onglet remplacé prévenu, « Rejouer » après un rechargement) ; finitions visuelles (police des contrôles, icônes de l'éditeur, avatars du salon).
- **2026-12-05, salon et personnage** : places réglables (sans limite ou 4 à 20, 12 par défaut en public), arrivées en pleine partie refusables, 1, 3 ou 5 essais en « Rapidité » ; personnage plus détaillé (volume, mèches, ombre), animations au choix (au repos, quand il trouve, effet autour de lui), sourcils et bouche, nouvelles pièces.
- **2026-12-05, personnage en volume** : ombrage façon anime et liseré clair, postures des bras, accessoires du cou, nouvelles animations (regard, clin d’œil, confettis, halo…) et pièces.
