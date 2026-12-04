# 05 - Parcours et expérience

Chaque parcours est joué tel qu'il existe (vérifié en local le 2026-12-03 sauf mention), puis comparé à l'expérience idéale.

---

## P1 - Première visite d'un invité

**Scénario** : Léa reçoit un lien `…/test/?room=7WIGP7` sur son téléphone pendant un appel vidéo.

| Étape | Aujourd'hui | Ressenti |
|---|---|---|
| Ouvre le lien | Porte « Choisis ton nom » (si aucun nom sur l'appareil) | Clair, joli |
| Tape son nom | Arrive sur « Rejoindre le salon 7WIGP7 », nom prérempli | Bien : un écran de plus, mais il nomme le salon |
| Rejoint | Liste des joueurs, attente de l'hôte | Elle ne sait pas ce qui l'attend : thèmes, durée, règles |
| La partie démarre | Écran « Question 1 sur 10 », puis le cadran | Elle découvre les règles en jouant (une réponse, modifiable, pas de vitesse) |

**Frictions** : deux écrans de nom (porte puis « Votre nom » du salon) quand on arrive par un lien ; aucune règle annoncée ; on ne sait pas si la vitesse compte.

**Idéal** : un seul écran « Rejoindre le salon de Romain » avec le nom, l'avatar, et une ligne « 10 extraits · Animes et Jeux vidéo · environ 7 min · plus tu réponds vite, plus tu marques ». Un bouton. Rien d'autre.

---

## P2 - L'hôte lance une soirée

**Scénario** : Romain veut lancer une partie pour quatre amis à distance.

| Étape | Aujourd'hui | Ressenti |
|---|---|---|
| « Partie rapide » | Ouvre un salon (le bouton dit « On lance tout de suite ») | Petite trahison du libellé, mais le salon est utile |
| Partage | « Partager le lien » copie ; en HTTP local, la copie échoue et un toast affiche le lien | Correct |
| Règle | Coche les thèmes, deux curseurs | Rapide |
| Démarre | « Démarrer la partie » | — |

**Frictions** : le libellé ; pas de QR code pour une soirée en vrai ; le choix se limite aux genres.

**Idéal** : l'accueil propose **les packs récents** (« Openings 2000 », « Le Noël de la famille ») en plus de la partie rapide ; un clic ouvre le salon déjà réglé avec le QR code en grand ; « Démarrer » quand tout le monde est là.

---

## P3 - Une manche (le cœur du jeu)

**Scénario joué** : 2 extraits, chrono 10 s, un hôte et un invité.

| Temps | Aujourd'hui (vérifié) |
|---|---|
| 0 s | Écran « Question 1 sur 2 » pendant le chargement |
| ~3 s | Tous prêts → « go » 1 s plus tard → chrono |
| pendant | L'hôte tape « Bo » : l'autocomplétion propose « Bohemian Rhapsody » pour un extrait **de film** |
| fin du chrono | Révélation : vidéo, « Raté ! La bonne réponse : Pirates des Caraïbes », les réponses de chacun dans le classement |
| +10 s | Question suivante |

Mesure : **48 s pour 2 extraits à 10 s de chrono**, soit 24 s par extrait. Au réglage par défaut (20 s), environ **45 s par extrait**, **7 à 8 minutes pour 10 extraits**, dont près de la moitié en révélation et en transition. *(Déduit de la mesure et de `gameHandlers.js:208`.)*

**Frictions** :

1. **Aucune course** : trouver en premier ne rapporte rien. On peut attendre et changer sa réponse.
2. **L'autocomplétion fait le travail** : taper deux lettres suffit à voir les candidats.
3. **La révélation traîne** : 20 s pour lire une réponse et voir qui a trouvé.
4. **Aucun « presque »** : « Pirates of the Caribbean » serait compté faux.

**Idéal** : la musique part, le chrono file, le premier qui trouve fait sonner une note et voit « +100, 1er ». Les autres voient « Léa a trouvé » sans voir la réponse. À la fin du chrono, 6 à 8 s de révélation avec la vidéo, qui a trouvé et en combien de temps, puis on enchaîne. Une partie de 10 extraits tient en 5 minutes.

---

## P4 - Fin de partie

| Aujourd'hui (vérifié) | Idéal |
|---|---|
| Podium soigné : « Bot l'emporte », marches, « Rejouer », « Changer les thèmes », « Quitter le salon » | Le podium, **puis** le récapitulatif : les 10 extraits avec leur réponse, qui les a trouvés et en combien de temps, le plus rapide, l'extrait que personne n'a eu ; un bouton « Réécouter la partie » (playlist YouTube) ; une carte à partager |
| Les invités attendent l'hôte | Les invités peuvent proposer une revanche ; l'hôte valide |

---

## P5 - Soirée en présentiel (déduit, non joué)

**Scénario** : six personnes dans un salon, une télé, des téléphones.

| Aujourd'hui | Problème |
|---|---|
| Chacun ouvre le lien sur son téléphone | Six sons décalés, ou on coupe tout sauf un appareil |
| L'hôte met son ordinateur sur la télé | Il joue alors depuis la télé, à côté des autres, et doit taper au clavier |
| Un grand-parent veut regarder | Il n'a pas de place : soit il joue, soit il ne voit rien |

**Idéal** (N-03) : l'ordinateur branché sur la télé ouvre « Écran de salon » : il joue l'extrait, montre le chrono, le classement et un QR code. Les téléphones ne jouent aucun son : ce sont des manettes (champ de réponse, score personnel). Le spectateur regarde la télé.

---

## P6 - Enrichir la banque

**Scénario** : Romain veut ajouter 20 openings d'anime.

| Étape | Aujourd'hui (vu et lu) |
|---|---|
| Éditeur → « Importer une vidéo » | Colle une playlist YouTube |
| Pour chaque vidéo | Coche la catégorie, choisit la réponse (l'aide au nommage se demande vidéo par vidéo ; pour une playlist, rien n'est rempli d'office, `src/CLAUDE.md`), règle début et fin |
| Importe | Toast de succès, retour à la liste |

**Frictions** : 20 nommages à la main ; aucune vérification que la vidéo est lisible dans une iframe (certaines vidéos refusent l'intégration) ; impossible de ranger ces 20 extraits dans un « pack Openings » ; impossible de prendre deux extraits d'une même compilation.

**Idéal** : coller la playlist → l'app propose réponse, artiste, type (Opening 3) pour les 20, l'hôte valide d'un coup d'œil et corrige deux lignes → les extraits arrivent dans un pack « Openings » ; ceux qui ne s'intègrent pas sont signalés avant l'import.

---

## P7 - Reprise après un incident

| Incident | Aujourd'hui | Idéal |
|---|---|---|
| Wi-Fi coupé 10 s | Reconnexion automatique, même question (lu ; couvert par `server/handlers/synchronization.test.mjs` et `src/utils/__tests__/socket.test.ts`) | Idem |
| Téléphone verrouillé 1 min | Grâce de 20 s dépassée, le joueur reste dans la liste comme déconnecté, `room:rejoin` le reprend (lu) | Idem, avec « Tu as manqué 2 extraits » |
| **Rechargement de la page en partie** | Retour à l'accueil (`GameContext` non persisté) ; il faut retrouver le code | La page revient dans la partie |
| Serveur redémarré | Salons perdus, toutes les parties en cours s'arrêtent (rooms en mémoire) | Message clair « La partie a été interrompue », retour au salon recréé ; acceptable pour un usage entre amis |
| Un joueur charge mal l'extrait | Tout le salon attend, sans limite | Le « go » part après quelques secondes ; le retardataire rattrape |
| Extrait supprimé de YouTube | Le joueur voit « extrait indisponible » ; l'hôte n'est pas prévenu | Extrait sauté automatiquement, signalé dans l'éditeur |

---

## P8 - Le cinquième samedi (usage intensif, hypothèse)

Le groupe joue toutes les semaines. Au bout d'un mois :

- ils reconnaissent les 39 extraits dès la première note ;
- ils ne savent pas qui est le meilleur en animes, ni s'ils progressent ;
- Romain passe plus de temps à remplir l'éditeur qu'à jouer.

**Idéal** : chaque semaine, un pack nouveau (créé en 10 minutes grâce à l'enrichissement en lot) ; le tirage évite ce que le groupe a déjà entendu ; un tableau « saison » des soirées.

---

## Le diagnostic transversal

| Qualité | Note | Commentaire |
|---|---|---|
| Lancer | Bonne | Deux clics |
| Comprendre les règles | Faible | Rien n'est expliqué avant de jouer |
| Tension du jeu | Faible | Pas de vitesse, autocomplétion trop généreuse |
| Rythme | Moyenne | Transitions bonnes, révélation longue |
| Équité | Moyenne | Tolérance d'orthographe oui, alias non, triche facile |
| Après la partie | Faible | Podium seul |
| Création | Moyenne | Bon outil unitaire, rien en lot, rien pour organiser |
| Présentiel | Faible | Pas conçu pour |
| Robustesse | Bonne | Hors rechargement et attente sans limite |
| Accessibilité | Bonne | Annonces, libellés, mouvement réduit ; le jeu reste par nature fondé sur l'ouïe |
