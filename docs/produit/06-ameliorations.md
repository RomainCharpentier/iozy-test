# 06 - Améliorations

Ce qui existe et doit être réparé, consolidé ou approfondi. Deux familles :

- **F** : fondations, ce qui doit tenir avant le reste.
- **A** : améliorations d'une fonction existante.

Échelle d'effort : voir le [README](README.md). Priorités : **P0** critique, **P1** essentielle, **P2** forte valeur, **P3** différenciante, **P4** exploratoire.

---

# Partie 1 - Fondations

## F-01 - Livrer ce qui est testé

- **Constat (vérifié dans `iozycore-project_1/docs/DEPLOIEMENT.md`)** : depuis la séparation des dépôts le 2026-11-13, IozyTest n'a « pas encore de workflow de publication » ; l'image `ghcr.io/romaincharpentier/iozytest-app` « ne suit plus le code ». Le seul workflow du dépôt (`.github/workflows/controles.yml`) lance les contrôles, rien d'autre. Le NAS tire donc une image d'avant la charte, les thèmes au salon et les champs structurés.
- **Besoin** : que les joueurs aient ce qui est construit.
- **Proposition** : un workflow de publication de l'image à chaque `main` vert, étiquetée par version et par commit ; le pied de page affiche la version réellement servie (il affiche déjà « version 1.0.0 », figée dans `package.json`).
- **Justification** : sans livraison, chaque lot du backlog vaut zéro pour les joueurs.
- **Fonctionnement** : `controles.yml` → si `main` et contrôles verts → `docker build` → push sur ghcr avec les étiquettes `latest`, `sha-<commit>` et la version. `/api/health` renvoie `{ status, version, commit }`. Sur le NAS, `docker compose pull && up -d` (ou Watchtower si tu l'acceptes).
- **Exemples** : tu fusionnes « score à la rapidité » le vendredi ; le samedi soir, le pied de page du NAS dit `1.3.0 · a1b2c3d`.
- **Intégration** : pile Docker d'IozyCore (`docker-compose.nas.yml`), `/api/health`, pied de page.
- **Alternatives** : construire l'image sur le NAS depuis le clone voisin (`../iozytest`), comme la pile locale. Plus simple, mais demande un clone à jour sur le NAS et du temps de construction sur un petit processeur.
- **Valeur ajoutée** : débloque tout le reste.
- **Critères d'acceptation** : un commit sur `main` produit une image en moins de 10 minutes ; `/test/api/health` sur le NAS renvoie le commit attendu ; la version affichée suit les Conventional Commits.
- **Dépendances** : droits d'écriture du dépôt sur ghcr.
- **Complexité** : S.
- **Risques** : publier une version cassée. Atténué par les contrôles qui précèdent, et par l'étiquette `sha-` qui permet de revenir en arrière.
- **Priorité** : **P0**.
- **Confiance** : haute (constat lu dans la documentation de déploiement ; le NAS lui-même n'a pas été ouvert).

## F-02 - Fermer les fuites de réponses

- **Constat (vérifié en jouant)** : `GET /api/questions` est ouvert (`server/config/server.js:56`) et renvoie chaque question avec `mediaUrl` et `answer`. Un invité simulé a lu cette liste, retrouvé chaque extrait par son lien et répondu juste à 2 extraits sur 2. Le socket, lui, est propre (`toPublicQuestion`). Deux autres fuites, plus faciles encore : l'éditeur, visible de tous (A-12), et l'autocomplétion (A-03).
- **Besoin** : une victoire qui vaut quelque chose ; un invité curieux ne doit pas casser la soirée.
- **Proposition** : le jeu n'a plus besoin de lire la banque entière.
  1. **Le serveur tire les extraits lui-même** : `game:start` envoie `{ categories | packId, questionCount, defaultTimeLimit }` ; le serveur lit la banque (aujourd'hui c'est l'hôte qui envoie les questions, voir [08](08-decisions-a-revoir.md), DR-06).
  2. **Lecture de la banque réservée** à qui peut l'éditer (même garde que les écritures, `writeGuard`).
  3. **Deux routes publiques à la place** : `GET /api/bank/summary` (nombre d'extraits par thème, pour l'accueil et le salon) et le dictionnaire d'autocomplétion envoyé avec `game:start` (sans liens, voir A-03).
- **Justification** : c'est la seule triche à la portée de tous ; elle ne demande qu'une URL.
- **Fonctionnement** : l'accueil lit `summary` ; le salon aussi ; la partie reçoit des questions publiques comme aujourd'hui.
- **Exemples** : un invité ouvre `/test/api/questions` → 401 « Réservé à l'éditeur de la banque ».
- **Intégration** : `quickGameService`, `RoomConfigPanel`, `RoomCreator.handleStartGame`, `useAnswerSuggestions`, `questionHandlers.js`, `gameHandlers.js` (`game:start`, `game:restart-with-categories`).
- **Alternatives** : garder le tirage côté client et chiffrer les réponses (inutile : le client a la clé). Masquer seulement `answer` dans la lecture publique : ne suffit pas, l'hôte en a besoin pour tirer.
- **Limite assumée** : le lecteur YouTube a besoin de l'identifiant de la vidéo ; un joueur décidé peut toujours la chercher. Seuls des médias servis par le serveur (N-06) ferment ce dernier trou. Pour un jeu entre amis, fermer les chemins **faciles** suffit.
- **Valeur ajoutée** : l'équité ; condition du score à la rapidité (A-01), qui sans cela récompenserait le tricheur le plus rapide.
- **Critères d'acceptation** : sans droit d'édition, aucune route ne renvoie une réponse avant le reveal ; un test serveur le vérifie pour chaque route ; la partie rapide et le salon fonctionnent sans lire la banque.
- **Dépendances** : aucune. Prépare N-01 (le pack devient un paramètre de `game:start`).
- **Complexité** : M.
- **Risques** : casser la partie rapide ou « Rejouer » ; les tests de salon et de partie couvrent ces chemins.
- **Priorité** : **P0**.
- **Confiance** : haute.

## F-03 - Ne jamais bloquer une salle

- **Constat (vérifié)** : avant chaque extrait, le serveur attend que **tous** les joueurs connectés aient chargé le média. Le code le dit : « Pas de timeout de sécurité - on attend vraiment que tous soient prêts » (`server/handlers/gameHandlers.js:192` et `:320`). Seule une déconnexion débloque.
- **Besoin** : qu'un téléphone lent ou une vidéo qui ne charge pas sur un appareil ne fige pas six personnes.
- **Proposition** : une attente plafonnée. Le « go » part quand tous sont prêts **ou** au bout de 8 s après le premier prêt (réglable côté serveur). Le retardataire reçoit `game:sync` et rattrape le chrono, comme une reconnexion.
- **Justification** : la reconnexion sait déjà raccrocher un joueur en cours de manche ; on réutilise ce chemin.
- **Fonctionnement** : `maybeStartQuestion` pose un minuteur à la première arrivée dans `readyPlayers` ; à expiration, il planifie le « go ». Le panneau des joueurs affiche « en retard » pour le retardataire.
- **Exemples** : le téléphone de Paul met 15 s à charger une vidéo ; les autres commencent à 8 s ; Paul arrive avec 13 s de chrono au lieu de 20.
- **Intégration** : `gameHandlers.js`, `syncPlayerToGame`, `PlayersPanel`.
- **Alternatives** : laisser l'hôte forcer le départ (« Lancer sans Paul ») ; utile en plus, pas à la place.
- **Valeur ajoutée** : plus aucune soirée bloquée.
- **Critères d'acceptation** : un test simule un joueur qui n'envoie jamais `game:ready` ; le « go » part en 8 s ; le joueur qui arrive ensuite reçoit le bon temps restant.
- **Dépendances** : aucune.
- **Complexité** : S.
- **Risques** : un joueur systématiquement pénalisé par sa connexion. Acceptable ; c'est le comportement de tous les jeux en ligne.
- **Priorité** : **P1**.
- **Confiance** : haute pour le constat, moyenne pour la fréquence (dépend des réseaux des invités).

## F-04 - Une vraie base pour la banque et les résultats

- **Constat (vérifié)** : la banque est un fichier `data/questions.json` réécrit en entier à chaque sauvegarde (écritures atomiques et sérialisées, `questionRepository.js`) ; rien d'autre n'est gardé (salons en mémoire, aucun résultat de partie). `data/profiles.json` n'est lu par aucun écran.
- **Besoin** : packs (N-01), historique et statistiques (N-02), santé de la banque (A-08), édition sûre à plusieurs (A-09) : tous demandent des données reliées et interrogeables.
- **Proposition** : SQLite, via le module `node:sqlite` intégré à Node 22+ (aucune dépendance à installer), dans le volume `/app/data`. Tables : `question`, `question_alias`, `category`, `pack`, `pack_question`, `game`, `game_round`, `round_answer`, `media_check`. Migration automatique depuis les JSON au premier démarrage, JSON gardés en sauvegarde.
- **Justification** : un seul fichier, sauvegardable comme aujourd'hui, mais avec des transactions et des requêtes ; c'est la plus petite marche qui débloque la mémoire du jeu.
- **Fonctionnement** : les repositories gardent leur interface ; seule l'implémentation change. Une route d'export JSON reste disponible.
- **Exemples** : « les 10 extraits les plus ratés des animes » devient une requête.
- **Intégration** : tous les repositories serveur ; la pile Docker n'a rien à changer (même volume).
- **Alternatives** : (1) garder les JSON et en ajouter (`games.json`) : simple, mais chaque fonction réinvente l'index et la concurrence. (2) La base PostgreSQL d'IozyCore : partage de comptes facile, mais couple deux apps qui viennent d'être séparées. (3) `better-sqlite3` : plus éprouvé que `node:sqlite`, mais module natif à compiler dans l'image.
- **Valeur ajoutée** : condition de N-01, N-02, A-08, D-02.
- **Critères d'acceptation** : la banque actuelle migre sans perte (test sur une copie) ; tous les tests serveur passent ; l'export JSON redonne la banque d'origine.
- **Dépendances** : aucune. À faire **avant** N-01 et N-02.
- **Complexité** : M.
- **Risques** : `node:sqlite` est récent (marqué expérimental selon la version de Node) ; vérifier son statut dans l'image Node utilisée. Repli : `better-sqlite3`.
- **Priorité** : **P2**.
- **Confiance** : moyenne (le besoin est sûr, le choix technique est à confirmer, voir [14](14-questions-ouvertes.md)).

## F-05 - Une manche décrite une fois, des deux côtés

- **Constat (vérifié)** : `src/pages/GamePage/Game.tsx` fait 1 839 lignes et environ 30 états et refs ; la phase (devinette, révélation) n'a pas de champ et se déduit de `validatedAnswers._validated` (`server/CLAUDE.md`) ; l'enchaînement révélation → question suivante est écrit trois fois dans `gameHandlers.js` ; les noms et la forme des événements Socket.IO ne sont partagés par aucun type.
- **Besoin** : ajouter la rapidité (A-01), l'écran partagé (N-03) ou les équipes (N-04) sans tout casser.
- **Proposition** : (1) côté serveur, une **machine à états de la manche** (`loading → countdown → guessing → reveal → next | end`) dans `domain/round.js`, seule à poser les minuteurs ; (2) un **contrat d'événements** dans un dossier partagé (`shared/events.ts` + schémas zod, lus par le serveur en JS via les schémas) ; (3) côté client, `Game.tsx` découpé en `useGameSocket` (événements → état), `useRoundClock` (chrono) et des vues sans logique.
- **Justification** : chaque nouveau mode de jeu passe par ces trois endroits ; les simplifier une fois coûte moins que les contourner à chaque fois.
- **Fonctionnement** : se fait **par morceaux, au fil d'A-01 et N-03**, pas en lot séparé : chaque lot qui touche la manche déplace ce qu'il touche.
- **Alternatives** : réécriture complète du moteur (refusée : risque élevé, aucun gain visible) ; statu quo (chaque mode ajoute des cas dans `Game.tsx`).
- **Valeur ajoutée** : vitesse et sûreté des lots suivants.
- **Critères d'acceptation** : `Game.tsx` sous 600 lignes ; un seul endroit écrit « révélation → suivante » ; les tests existants (`loadingSync`, `answerRule`, `gameMenus`) passent sans modification de fond.
- **Dépendances** : aucune ; accompagne A-01, A-05, N-03.
- **Complexité** : L (étalé).
- **Risques** : régressions de synchronisation ; les tests de `src/pages/GamePage/__tests__` et `server/handlers/*.test.mjs` sont le filet.
- **Priorité** : **P2**.
- **Confiance** : haute.

## F-06 - Retirer ce qui ne sert plus

- **Constat (vérifié)** : mode solo inatteignable mais présent dans une douzaine de fichiers ; page `/categories` routée mais plus liée ; profils REST sans appelant et sans garde ; `styles/index.scss` (3 839 lignes, aucune classe utilisée, `docs/CHARTE.md`) ; `docs/REVIEW.md` en partie obsolète (il annonce 9 tests front, il y en a 310 ; deux lignes s'y contredisent sur les réglages son et le service worker).
- **Besoin** : un code qui dit la vérité sur ce que fait l'app.
- **Proposition** : supprimer solo (la partie à un joueur passe par un salon, ce qui marche déjà), `/categories`, les profils REST et `data/profiles.json`, `styles/index.scss`. Mettre à jour `REVIEW.md` ou le fondre dans ce dossier.
- **Alternatives** : faire renaître le solo en « défi » (N-05) : alors il naîtra sur le moteur en ligne, pas sur l'ancien code.
- **Valeur ajoutée** : `Game.tsx` perd ses branches solo ; moins de surface pour F-05.
- **Critères d'acceptation** : aucune occurrence de `SoloGameStrategy` ; contrôles verts.
- **Dépendances** : décision sur le solo ([14](14-questions-ouvertes.md), Q-08).
- **Complexité** : S à M.
- **Risques** : faibles.
- **Priorité** : **P2**.
- **Confiance** : haute.

---

# Partie 2 - Améliorations

## A-01 - Le score à la rapidité

- **Constat (vérifié)** : `validateAnswers` donne +1 par bonne réponse et +1 par champ juste (`server/domain/game.js:235`), sans rapport avec le temps. La réponse est modifiable jusqu'au reveal, sans retour juste ou faux avant (`src/CLAUDE.md`, « Réponse »).
- **Besoin** : B-06, la vitesse est l'émotion du blindtest. Aujourd'hui, la stratégie gagnante est d'attendre et de corriger.
- **Proposition** : des points qui baissent avec le temps, et un retour immédiat avec essais limités.
  - **Points** : 100 au départ du chrono, jusqu'à 40 à la fin, linéaire ; +20 pour le premier qui trouve ; champs à deviner : 30 chacun.
  - **Essais** : 3 essais par extrait. Une réponse envoyée (Entrée ou suggestion choisie) est jugée tout de suite : « trouvé » (le champ se fige, son de réussite) ou « non » (essai perdu). La frappe n'envoie plus rien toute seule.
  - **Aux autres** : « Léa a trouvé » s'affiche dans le classement, sans la réponse.
- **Justification** : c'est la règle de presque tous les jeux musicaux (voir [15](15-produits-comparables.md)) ; elle crée la tension qui manque.
- **Fonctionnement** : `game:answer` devient `game:guess { roomCode, text, field? }` ; le serveur compare, enregistre `{ correct, atMs }`, renvoie `game:guess-result` au joueur et `game:player-found` à la salle. La validation de fin de chrono ne fait plus que totaliser. La révélation montre « en 3,4 s ».
- **Exemples** (chrono de 20 s, points = 100 − 60 × t / 20) : Hugo trouve le premier en 2 s (94 + 20 = 114 points) ; Léa en 12 s (64) ; Paul se trompe trois fois et n'a plus d'essai.
- **Intégration** : A-03 (sans autocomplétion trop généreuse, les essais limités se contourneraient en essayant trois suggestions), A-11 (l'indice baisse le plafond), N-02 (temps de réponse gardés), N-04 (score d'équipe).
- **Alternatives** :
  1. **Rapidité silencieuse** : pas de retour avant le reveal, le temps compté est celui de la dernière modification. Moins de tension, mais aucun moyen de « sonder » la bonne réponse.
  2. **Classement seul** : 1er, 2e, 3e à trouver (5, 3, 2 points). Plus simple à lire, moins fin.
  3. **Garder le mode actuel** en option « Classique, sans chrono de points » pour les enfants.
  Recommandation : essais limités, avec le mode actuel gardé comme option de salon.
- **Valeur ajoutée** : la plus forte du dossier pour le plaisir de jeu.
- **Critères d'acceptation** : deux joueurs justes à 2 s et 12 s n'ont pas le même score ; un 4e essai est refusé par le serveur ; aucune réponse n'est révélée à un autre joueur avant le reveal ; le podium affiche des points cohérents ; le temps d'un joueur part du début réel de la lecture sur son appareil, pas de la réception du signal ([conception/01](conception/01-revision-de-l-audit.md), R-08) ; l'instant de chaque bonne réponse reste dans l'état de la partie jusqu'à la fin, pour le récapitulatif et les moments (R-14).
- **Dépendances** : F-02 (sinon le tricheur gagne plus vite), A-03.
- **Complexité** : M.
- **Risques** : les réseaux lents désavantagés de quelques centaines de millisecondes (le temps est mesuré à la réception serveur ; acceptable entre amis). Changer une règle connue des habitués : l'annoncer dans le salon (A-06).
- **Priorité** : **P1**.
- **Confiance** : haute sur le besoin ; moyenne sur le barème exact (à régler en jouant).

## A-02 - Les autres façons de dire la bonne réponse

- **Constat (vérifié)** : `compareAnswers` normalise (accents, casse, ponctuation) puis tolère une distance d'édition de 1 (≤ 5 caractères) ou 10 % (`server/domain/answerUtils.js`). Une question n'a qu'une `answer` ; aucun champ d'alias.
- **Besoin** : B-07. Les animes ont trois titres (japonais, anglais, français), les films deux, les chansons des sous-titres (« feat. », « (Remastered) »).
- **Proposition** :
  1. Un champ **« Autres réponses acceptées »** (`aliases: string[]`, 10 au plus) dans l'éditeur.
  2. **Préremplissage** par l'aide au nommage : AniList donne les titres romaji, anglais et natif ; Wikidata les libellés dans plusieurs langues.
  3. **Normalisation enrichie** : articles initiaux ignorés (le, la, les, l', the, a), parenthèses et ce qui suit « : » ou « - » acceptés en option (« Pirates des Caraïbes » valide pour « Pirates des Caraïbes : La Malédiction du Black Pearl »), « & » = « et » = « and ».
- **Fonctionnement** : la comparaison teste la réponse et chaque alias ; la révélation montre la réponse principale et « aussi accepté : … ».
- **Exemples** : « Shingeki no Kyojin », « Attack on Titan », « L'Attaque des Titans » : trois bonnes réponses pour un même opening.
- **Intégration** : `AnswerSuggestions`, `QuestionFieldsEditor`, A-03 (les alias entrent dans le dictionnaire), F-04 (table d'alias).
- **Alternatives** : augmenter la tolérance d'orthographe : ne résout pas les traductions et accepte plus de fausses réponses.
- **Valeur ajoutée** : moins de « mais c'est pareil ! » en soirée ; la justice perçue du jeu.
- **Critères d'acceptation** : les trois titres ci-dessus sont acceptés ; « Attack » seul est refusé ; un test de `answerUtils` couvre articles et sous-titres.
- **Dépendances** : aucune (fonctionne avec le JSON actuel).
- **Complexité** : S (normalisation) + M (alias dans l'éditeur et préremplissage).
- **Risques** : sous-titres trop permissifs (« Star Wars » valide pour tous les épisodes). D'où l'option par question.
- **Priorité** : **P1**.
- **Confiance** : haute.

## A-03 - Une autocomplétion qui aide sans souffler

- **Constat (vérifié en jouant)** : `useAnswerSuggestions` propose les réponses de **toutes les questions des thèmes de la partie**, lues par l'API REST. Avec 39 extraits, taper deux lettres réduit le choix à une ou deux réponses ; « Bohemian Rhapsody » est proposé pour un extrait de film.
- **Besoin** : B-08. Aider à l'orthographe (titres longs, japonais) sans transformer la partie en QCM.
- **Proposition** : en deux temps.
  1. **(S)** Suggestions seulement à partir de 3 caractères, et réglage de salon « Aide à la saisie : activée / désactivée ».
  2. **(M)** Un **dictionnaire plus grand que la banque** : réponses et alias de la banque **plus** des titres « leurres » du même genre, tirés des référentiels déjà branchés (AniList, Wikidata, Deezer) et gardés en cache. Envoyé avec `game:start`, sans aucun lien (F-02).
- **Justification** : c'est la méthode des jeux d'anime en ligne (voir [15](15-produits-comparables.md)) : la liste contient tous les animes connus, pas seulement ceux de la partie.
- **Exemples** : « Nar » propose « Naruto », « Naruto Shippuden », « Narcos », « Nárnia » ; seul le premier est dans la banque.
- **Intégration** : A-01, A-02, F-02, `server/infrastructure/referenceSources.js`.
- **Alternatives** : supprimer l'autocomplétion (dur pour les titres japonais et sur téléphone) ; ne proposer que la banque entière, tous thèmes (meilleur qu'aujourd'hui, encore trop petit).
- **Critères d'acceptation** : pour une banque de 39 extraits, le dictionnaire d'une partie contient au moins 500 titres ; aucun lien ni identifiant de question n'y figure.
- **Dépendances** : F-02 pour l'acheminement ; A-02 pour les alias.
- **Complexité** : S puis M.
- **Risques** : leurres mal choisis (titres trop obscurs, faciles à écarter). Les tirer parmi les titres populaires du référentiel.
- **Priorité** : **P1**.
- **Confiance** : haute.

## A-04 - Le récapitulatif de fin de partie

- **Constat (vérifié en jouant)** : l'écran de fin est un podium (`ui/Podium.tsx`) : scores, « Rejouer », « Changer les thèmes », « Quitter ». Rien sur les extraits joués.
- **Besoin** : B-15, B-16, B-18. Le moment où l'on refait la partie (« le troisième, c'était quoi ? »), et la découverte musicale.
- **Proposition** : sous le podium, **« Les extraits »** : pour chacun, la vignette, la réponse (et artiste, année si renseignés), qui l'a trouvé et en combien de temps, le plus rapide de la partie, l'extrait que personne n'a eu. Deux actions : **« Réécouter la partie »** (une playlist YouTube anonyme des vidéos jouées) et **« Partager »** (texte court ou image : « IozyTest · 1er · 7/10 · Animes »).
- **Fonctionnement** : `game:end` envoie le résumé des manches (déjà connu du serveur : questions, réponses validées, temps avec A-01). La playlist se construit avec l'adresse `youtube.com/watch_videos?video_ids=…` (*hypothèse : à vérifier, cette adresse n'est pas documentée par YouTube*), repli : la liste de liens.
- **Exemples** : après une partie « Années 80 », Léa ajoute « Take On Me » à ses favoris depuis le récapitulatif.
- **Intégration** : N-02 (le récapitulatif devient la fiche d'une partie de l'historique), A-01 (temps), A-08 (un extrait marqué illisible y apparaît comme tel).
- **Alternatives** : afficher la réponse plus longtemps à chaque révélation : contraire à A-05.
- **Critères d'acceptation** : après une partie de 10 extraits, les 10 réponses sont lisibles sans quitter l'écran de fin ; un invité voit le même récapitulatif que l'hôte.
- **Dépendances** : aucune (meilleur avec A-01).
- **Complexité** : M.
- **Risques** : écran de fin chargé ; garder le podium en premier, le récapitulatif en dessous.
- **Priorité** : **P1**.
- **Confiance** : haute.

## A-05 - Un rythme de soirée

- **Constat (vérifié)** : la révélation dure autant que le chrono (`gameHandlers.js:208`, « même durée que le guess ») ; « Passer » demande l'unanimité des connectés ; le salon n'annonce aucune durée. Mesure en local : 24 s par extrait à 10 s de chrono, environ 45 s au réglage par défaut.
- **Besoin** : B-04, B-09.
- **Proposition** : révélation de **8 s fixes** (réglage serveur), « Suivant » à la **majorité** des connectés, l'hôte peut forcer « Suivant » ; le salon affiche « environ 6 min ».
- **Exemples** : 10 extraits à 20 s : 10 × (3 + 1 + 20 + 8) ≈ 5 min 20 au lieu de 7 min 30.
- **Intégration** : F-05 (un seul endroit pour la révélation), A-04 (ce qu'on ne lit pas à la révélation se lit au récapitulatif).
- **Alternatives** : révélation proportionnelle au chrono (40 %) ; réglable au salon (un curseur de plus).
- **Critères d'acceptation** : la révélation dure 8 s quel que soit le chrono ; avec 3 joueurs, 2 votes suffisent ; la durée annoncée est à ±15 % de la durée réelle.
- **Dépendances** : aucune.
- **Complexité** : S.
- **Risques** : vidéo de révélation coupée trop tôt pour qui aime réécouter : le récapitulatif la rend accessible.
- **Priorité** : **P1**.
- **Confiance** : moyenne (8 s est une valeur de départ à éprouver).

## A-06 - Annoncer les règles et tenir les promesses

- **Constat (vérifié)** : « Partie rapide » dit « On lance tout de suite » (`HomeMenu.tsx:99`) mais ouvre un salon ; nulle part l'app ne dit comment on marque.
- **Besoin** : B-01, P1 du fichier [05](05-parcours-et-experience.md).
- **Proposition** : sous-titre « Le salon s'ouvre, prêt à partager » ; dans le salon et sur l'écran « Rejoindre », trois lignes calculées : « 10 extraits · Animes, Jeux vidéo · environ 6 min » et « Plus tu trouves vite, plus tu marques · 3 essais » (avec A-01).
- **Complexité** : S.
- **Critères d'acceptation** : aucune promesse de l'interface n'est fausse ; un invité lit les règles avant le premier extrait.
- **Dépendances** : A-01 pour la seconde ligne.
- **Risques** : aucun.
- **Priorité** : **P2**.
- **Confiance** : haute.

## A-07 - Un salon fait pour inviter

- **Constat (vérifié)** : le salon donne un lien à copier et un code ; pas de QR code, pas de partage natif, pas de moyen d'écarter un joueur ; les invités ne voient pas les réglages choisis.
- **Besoin** : B-02 ; la soirée en présentiel (montrer un QR code est plus rapide que dicter « 7WIGP7 »).
- **Proposition** : QR code du lien d'invitation (grand, dans le salon) ; bouton « Partager » natif sur téléphone (`navigator.share`), copie ailleurs ; l'hôte peut retirer un joueur ; les invités voient thèmes, nombre d'extraits et durée.
- **Exemples** : Romain pose son téléphone sur la table, QR affiché ; tout le monde scanne.
- **Intégration** : N-03 (l'écran de salon affiche le même QR), A-06.
- **Complexité** : S à M.
- **Critères d'acceptation** : un téléphone qui scanne le QR arrive sur « Rejoindre le salon » ; un joueur retiré ne peut pas revenir avec le même jeton.
- **Risques** : retirer un joueur par erreur : confirmation.
- **Priorité** : **P2**.
- **Confiance** : haute.

## A-08 - Une banque qui se surveille

- **Constat (vérifié)** : aucun contrôle des liens YouTube ; un extrait illisible s'affiche « indisponible » chez le joueur (`YouTubePlayer.tsx`, `MediaUnavailable`) et personne d'autre ne le sait. L'éditeur n'a ni tri ni filtre par qualité.
- **Besoin** : B-20, B-28 ; besoin qui croît avec le temps.
- **Proposition** :
  1. **Vérification** côté serveur, à l'import et chaque semaine : l'adresse oEmbed publique de YouTube répond différemment pour une vidéo supprimée, privée ou non intégrable (*hypothèse : comportement à confirmer avant d'en dépendre*). Résultat gardé par question.
  2. **Signalement en partie** : un client qui ne peut pas lire l'extrait envoie `game:media-error` ; si tous échouent, l'extrait est sauté et compté comme non joué.
  3. **Filtres de l'éditeur** : « à vérifier », « sans indice », « sans fin d'extrait », « sans durée », « jamais joué » (avec N-02), « trop facile / trop dur » (avec D-02).
- **Exemples** : lundi, l'éditeur affiche « 3 extraits à vérifier » ; deux vidéos ont été supprimées, une n'est plus intégrable.
- **Intégration** : F-04, A-04, D-02, N-06 (remplacer un lien mort par un fichier).
- **Alternatives** : API YouTube Data officielle (clé, quotas, plus fiable).
- **Critères d'acceptation** : une vidéo supprimée est marquée sous une semaine ; une partie ne bloque jamais sur un extrait illisible.
- **Dépendances** : F-03 ; F-04 pour garder l'état.
- **Complexité** : M.
- **Risques** : faux positifs (vidéo bloquée seulement dans un pays) ; l'état est un avertissement, jamais une suppression automatique.
- **Priorité** : **P2**.
- **Confiance** : moyenne.

## A-09 - Éditer sans risque

- **Constat (vérifié)** : la sauvegarde automatique de la liste fait un `PUT /api/questions` qui remplace tout `questions.json` ; fragile avec deux onglets (`src/CLAUDE.md`). L'identifiant d'une question YouTube **est** son lien (`questionService.ts:84`, `generateId`) : une même vidéo ne peut porter qu'une question. Aucune annulation.
- **Besoin** : B-22, B-24.
- **Proposition** : (1) plus aucune écriture globale depuis l'interface : création, modification et suppression par question (les routes existent déjà) ; `PUT /api/questions` réservé à l'import en masse ; (2) un identifiant propre à chaque question (UUID), le lien devenant un champ ; (3) une **corbeille** de 30 jours ; (4) un contrôle de version (`updatedAt`) qui refuse d'écraser une modification plus récente (409, message « modifiée ailleurs, recharge »).
- **Exemples** : trois extraits d'une compilation « Zelda OST » (0:00-0:30, 4:12-4:40, 9:05-9:35) ; une suppression par erreur se rattrape depuis la corbeille.
- **Intégration** : F-04 (plus simple avec une base), `questionDraw.js` (le dédoublonnage par lien doit devenir par identifiant, sinon les trois extraits d'une compilation se dédoublonneraient).
- **Complexité** : M.
- **Critères d'acceptation** : deux onglets qui modifient deux questions différentes ne perdent rien ; deux extraits d'une même vidéo coexistent et peuvent sortir dans la même partie (au choix) ; une question supprimée se restaure.
- **Dépendances** : F-04 conseillé.
- **Risques** : migration des identifiants existants (garder l'ancien en alias de lecture).
- **Priorité** : **P1** pour (1) et (4), **P2** pour (2) et (3).
- **Confiance** : haute.

## A-10 - Compléter la banque en lot

- **Constat (vérifié)** : l'aide au nommage marche vidéo par vidéo ; les champs structurés, livrés le 2026-12-03, ne sont remplis sur aucun des 39 extraits ; 24 extraits sur 39 n'ont pas d'indice.
- **Besoin** : B-19 ; rendre utiles les champs déjà construits (artiste à deviner, année au récapitulatif).
- **Proposition** : un écran **« Compléter la banque »** : la liste des extraits incomplets, une proposition par ligne (réponse, alias, artiste, année, type), « Tout accepter » ou ligne à ligne. Même mécanisme pour une playlist importée.
- **Fonctionnement** : file d'appels côté serveur, respectant la cadence des référentiels (Wikidata un appel toutes les 250 ms, déjà en place) ; l'IA seulement si elle est activée, avec le coût estimé affiché avant de lancer.
- **Exemples** : 20 openings importés → 2 minutes de relecture au lieu de 20 saisies.
- **Intégration** : A-02 (alias), A-04 (récapitulatif plus riche), A-11 (indice composé depuis les champs, déjà prévu par `composeHint`).
- **Complexité** : M.
- **Critères d'acceptation** : sur la banque actuelle, au moins 30 extraits sur 39 reçoivent une proposition d'artiste ou d'année ; rien n'est écrit sans validation.
- **Dépendances** : aucune.
- **Risques** : coût de l'IA (petit, mais réel) ; propositions fausses validées trop vite : afficher la source de chaque proposition.
- **Priorité** : **P2**.
- **Confiance** : moyenne (le taux de réussite des référentiels sur cette banque n'a pas été mesuré).

## A-11 - Un indice qui se mérite

- **Constat (vérifié)** : l'indice s'affiche dès le début de l'extrait (`QuestionCard.tsx:541`), sans effet sur le score.
- **Besoin** : B-12 : un coup de pouce quand personne ne trouve, sans gâcher l'extrait pour ceux qui savent.
- **Proposition** : l'indice apparaît à **mi-chrono** ; une réponse trouvée après l'indice plafonne à 60 points (avec A-01). Réglage de salon « Indice dès le début » pour les parties avec des enfants.
- **Complexité** : S (avec A-01).
- **Critères d'acceptation** : l'indice n'est pas dans le DOM avant mi-chrono (pas seulement masqué) ; le plafond s'applique.
- **Dépendances** : A-01.
- **Risques** : aucun notable.
- **Priorité** : **P2**.
- **Confiance** : moyenne.

## A-12 - L'éditeur à ceux qui éditent

- **Constat (vérifié en jouant)** : « Éditeur » est l'une des deux destinations de la navigation (`navItems.ts`), pour tous ; la liste affiche chaque réponse, avec la vignette et le titre YouTube.
- **Besoin** : B-26.
- **Proposition** : l'entrée « Éditeur » n'apparaît que pour qui peut écrire (compte Iozy non invité ou jeton, la règle de `writeGuard`) ; une route `GET /api/editor/status` le dit au client, comme `GET /api/suggest/status` le fait pour l'IA. Pour les autres, `/editor` affiche « Réservé à l'éditeur de la banque » et un lien de connexion.
- **Intégration** : F-02 (la lecture de la banque suit la même règle), `lib/account`.
- **Alternatives** : laisser l'éditeur visible en lecture et flouter les réponses : complique l'écran pour un gain nul.
- **Complexité** : S.
- **Critères d'acceptation** : un invité sans compte ne voit ni l'entrée, ni la liste ; le propriétaire connecté les voit.
- **Dépendances** : F-02.
- **Risques** : en développement, sans jeton, les écritures sont ouvertes : l'éditeur y reste visible, c'est voulu.
- **Priorité** : **P1**.
- **Confiance** : haute.

## A-13 - Revenir dans sa partie après un rechargement

- **Constat (vérifié dans `src/CLAUDE.md`)** : `GameContext` n'est pas persisté ; un rechargement sur `/game` ou `/room/create` renvoie à l'accueil. La reconnexion réseau, elle, fonctionne.
- **Besoin** : B-13. Sur téléphone, un rechargement arrive (glisser vers le bas, onglet purgé par le système).
- **Proposition** : garder `{ roomCode, origin }` dans `sessionStorage` ; au chargement de `/game` sans contexte, tenter `room:rejoin` avec le jeton de session déjà stocké (`utils/sessionToken.ts`) ; en cas de succès, reprendre ; sinon, accueil avec « Ta partie est terminée ».
- **Complexité** : S.
- **Critères d'acceptation** : recharger en pleine manche ramène dans la même manche avec le même score.
- **Dépendances** : aucune.
- **Risques** : boucle de reprise sur un salon disparu : une seule tentative.
- **Priorité** : **P1**.
- **Confiance** : haute.

## A-14 - « Tu entends ? » avant le premier extrait *(conception)*

- **Constat (déduit, non vérifié sur téléphone)** : la lecture démarre sur un signal du serveur, sans geste du joueur ; or les navigateurs mobiles (Safari surtout) bloquent souvent le son d'une lecture qui ne suit pas un geste. Le code prévoit un bouton « Son » et un écran de transition (`MediaSyncOverlay`), mais rien ne vérifie, avant la partie, que chaque joueur entend.
- **Besoin** : ne pas découvrir à la première manche qu'un invité n'a pas de son (et perdre ses points de rapidité).
- **Proposition** : dans le salon, une pastille par joueur « son vérifié » ; un bouton « Tester le son » joue deux secondes (ce geste débloque aussi la lecture sur téléphone). L'hôte voit qui n'a pas testé.
- **Intégration** : A-07 (salon), N-03 (les manettes n'ont pas besoin de son : la pastille disparaît).
- **Complexité** : S.
- **Critères d'acceptation** : sur un iPhone, après « Tester le son », le premier extrait se lit avec le son sans autre geste.
- **Dépendances** : aucune.
- **Risques** : un test de plus avant de jouer ; il reste facultatif.
- **Priorité** : **P2** (P1 si le blocage est confirmé sur un vrai téléphone).
- **Confiance** : basse tant que ce n'est pas essayé sur un iPhone.
