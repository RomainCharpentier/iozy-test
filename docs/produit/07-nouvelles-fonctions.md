# 07 - Nouvelles fonctions

Ce qui n'existe pas encore. Trois familles :

- **N** : fonctions qu'un groupe attend d'un blindtest, absentes aujourd'hui.
- **D** : idées différenciantes, qui feraient d'IozyTest autre chose qu'un quiz musical de plus.
- **X** : idées exploratoires, à valider avant d'y passer du temps.

Chaque idée prolonge l'un des cinq piliers de [10](10-vision-cible.md) (lancer, jouer juste, ensemble, nourrir, se souvenir). Les idées marquées *(conception)* sont nées pendant la phase de maquettes ([conception/01](conception/01-revision-de-l-audit.md)). Les maquettes associées sont dans [maquettes/](maquettes/index.html).

---

# Partie 1 - Fonctions attendues

## N-01 - Les packs

- **Constat (vérifié)** : la banque a un seul axe d'organisation, la catégorie, qui est un genre (`data/categories.json` : Chansons, Séries TV, Animes, Films, Jeux vidéo). Une partie se règle par cases à cocher.
- **Besoin** : B-03, B-25, B-27. Une soirée a une **ambiance** (« Années 80 », « Génériques du club Dorothée », « Openings Naruto », « Le Noël de la famille ») qui traverse les genres.
- **Proposition** : le **pack**, une liste nommée et ordonnée d'extraits, avec un titre, une couverture (mosaïque des vignettes), une description, un niveau indicatif. Un extrait peut être dans plusieurs packs. Les genres restent, comme **filtres** et comme packs automatiques (« Tous les animes »).
- **Justification** : c'est l'unité naturelle de préparation d'une soirée et de partage ; elle remplace la « catégorie fourre-tout » qu'on serait tenté de créer.
- **Fonctionnement** :
  - Bibliothèque « Packs » : packs récents, packs du propriétaire, packs automatiques par genre.
  - Page d'un pack : couverture, nombre d'extraits, durée estimée, état de santé (A-08), dernière partie (N-02), « Jouer ce pack ».
  - Créer un pack : depuis une playlist YouTube (A-10), depuis une sélection d'extraits de la banque, ou vide.
  - Partie rapide = pack « Toute la banque ».
- **Exemples** : Romain prépare « Noël 2026 » mardi : 15 extraits Disney et 10 génériques de dessins animés ; samedi, un clic.
- **Intégration** : F-02 (`game:start` reçoit un `packId`), F-04 (tables `pack`), A-08 (santé par pack), N-02 (historique par pack), D-02 (difficulté par pack), D-03 (le pack contributif d'une soirée).
- **Alternatives** : (1) catégories libres multiples (déjà possible : les catégories se créent) : mélange genre et ambiance, la liste des cases explose. (2) Étiquettes sur les extraits + filtres combinés : puissant mais demande un réglage à chaque partie. Recommandation : packs, genres en filtre.
- **Valeur ajoutée** : la préparation d'une soirée tient en dix minutes ; la banque reste lisible à 500 extraits.
- **Critères d'acceptation** : créer un pack depuis 20 extraits existants en moins d'une minute ; lancer un pack depuis l'accueil en deux clics ; supprimer un pack ne supprime aucun extrait.
- **Dépendances** : F-02, F-04.
- **Complexité** : L.
- **Risques** : doublon conceptuel avec les catégories ; l'interface ne doit montrer les genres que comme filtres.
- **Priorité** : **P1**.
- **Confiance** : haute sur le besoin, moyenne sur le mot (« pack », « playlist » ou « sélection », voir [14](14-questions-ouvertes.md), Q-05).

## N-02 - La mémoire des soirées

- **Constat (vérifié)** : rien n'est gardé après `game:end` ; les salons vivent en mémoire ; l'identité est un `playerId` sur l'appareil, ou le pseudo du compte Iozy.
- **Besoin** : B-21, B-30, B-31. « Qui est le plus fort en animes ? », « on a joué quoi à Noël ? », « cet extrait, personne ne l'a jamais trouvé ».
- **Proposition** : chaque partie terminée est enregistrée (date, pack, joueurs, scores, réponses et temps par extrait). Trois vues : **Soirées** (liste, fiche d'une soirée = le récapitulatif A-04), **Joueurs** (pour un compte Iozy : parties, taux de réussite par genre, temps moyen, meilleur extrait), **Extraits** (taux de réussite, pour l'éditeur et D-02).
- **Fonctionnement** : écriture en fin de partie (une transaction, F-04) ; un invité sans compte apparaît sous son nom dans la soirée, sans profil durable ; un compte Iozy relie ses parties d'un appareil à l'autre.
- **Exemples** : le 1er janvier, la page « Soirées » affiche « Noël 2026 · 4 parties · Léa 1re ».
- **Intégration** : A-04, N-07 (soirée = plusieurs parties d'un salon), D-02, A-08 (« jamais joué »), compte Iozy.
- **Alternatives** : statistiques sur l'appareil seulement (localStorage) : simple, mais perdues au changement de téléphone et invisibles pour le groupe.
- **Valeur ajoutée** : la raison de revenir ; les données qui rendent la banque plus intelligente.
- **Critères d'acceptation** : une partie terminée apparaît dans « Soirées » ; un compte Iozy voit ses chiffres sur deux appareils ; un invité peut demander l'effacement de son nom (respect de la vie privée).
- **Dépendances** : F-04, A-04.
- **Complexité** : L.
- **Risques** : données personnelles (noms d'invités) : garder le minimum, durée de conservation à décider ([14](14-questions-ouvertes.md), Q-09).
- **Priorité** : **P2**.
- **Confiance** : moyenne (hypothèse d'un groupe d'habitués).

## N-03 - L'écran de salon (la télé joue, les téléphones répondent)

- **Constat (vérifié)** : chaque client lit l'extrait (`QuestionCard`, lecteurs dans `components/media/players`) ; il n'existe ni rôle « écran » ni rôle « spectateur ».
- **Besoin** : B-10, B-14. La soirée en présentiel.
- **Proposition** : trois rôles dans un salon.
  - **Écran** : un appareil (ordinateur sur la télé, tablette) qui joue l'extrait, montre le cadran, le classement, « Léa a trouvé », la révélation, et le QR code entre les manches. Il ne joue pas.
  - **Joueur** : comme aujourd'hui ; quand le salon a un écran, son téléphone devient une **manette** : pas de son, pas de vidéo, le champ de réponse, ses essais, son score.
  - **Animateur** *(conception)* : l'hôte qui ne joue pas (il connaît la banque, voir DR-10) : il pilote depuis l'écran ou son téléphone (pause, suivant, valider à la main une réponse refusée à tort).
- **Justification** : c'est le modèle qui a fait le succès des jeux de soirée sur télé (voir [15](15-produits-comparables.md)) ; il règle le son, l'équité de lecture (un seul lecteur, donc un seul départ) et la place du spectateur.
- **Fonctionnement** : « Ouvrir l'écran de salon » depuis le salon (ou l'adresse `/test/ecran`, qui affiche un code de jumelage) ; le serveur attend le « prêt » de l'écran seul ; les manettes reçoivent les mêmes événements sans média.
- **Exemples** : voir le scénario S3 de [conception/04](conception/04-parcours-en-maquettes.md).
- **Intégration** : F-05 (rôle dans la machine à états), A-01 (le temps compte depuis le départ de l'écran : plus juste qu'aujourd'hui), A-07 (QR), N-04 (équipes autour de la télé).
- **Alternatives** : (1) synchroniser finement le son de tous les téléphones : techniquement fragile (latences variables). (2) Couper le son des manettes à la main : déjà possible (« Son »), mais ni l'écran ni le spectateur n'existent.
- **Valeur ajoutée** : ouvre l'usage présentiel, probablement le plus fréquent pour un blindtest *(hypothèse)*.
- **Critères d'acceptation** : un salon avec un écran et quatre manettes joue une partie de 10 extraits sans aucun son sur les manettes ; la manette tient sur un écran de 360 px sans défilement ; l'écran est lisible à 3 m (texte principal ≥ 48 px en 1080p).
- **Dépendances** : F-05, A-01 conseillé.
- **Complexité** : L.
- **Risques** : deux modes à maintenir ; le mode actuel reste le cas par défaut à distance.
- **Priorité** : **P2**.
- **Confiance** : moyenne (dépend de la part des parties en présentiel, non mesurée).

## N-04 - Les équipes

- **Constat** : chaque joueur est seul (vérifié).
- **Besoin** : B-11 (enfants avec un adulte, couples, grands groupes).
- **Proposition** : l'hôte active les équipes dans le salon ; deux à quatre équipes colorées (tons de la charte) ; chacun choisit la sienne ; le score d'équipe est la meilleure réponse de l'équipe sur chaque extrait (pas la somme, pour ne pas favoriser l'équipe la plus nombreuse).
- **Intégration** : N-03 (équipes autour d'un téléphone partagé), A-01, podium par équipe.
- **Complexité** : M.
- **Critères d'acceptation** : deux équipes inégales (2 contre 4) ont des chances égales sur un même extrait.
- **Dépendances** : A-01.
- **Priorité** : **P3**.
- **Confiance** : moyenne.

## N-05 - Le défi (jouer chacun son tour)

- **Constat (vérifié)** : un mode solo existe dans le code, inatteignable (F-06).
- **Besoin** : jouer sans être disponibles en même temps ; s'entraîner seul ; prolonger une soirée.
- **Proposition** : « Défier » depuis un pack ou depuis le récapitulatif d'une partie : un lien qui fige le tirage (mêmes extraits, mêmes départs) ; chacun joue quand il veut, seul ; le classement du défi se remplit au fil des parties.
- **Intégration** : N-01, N-02, A-04 (« Défier quelqu'un sur cette partie »).
- **Alternatives** : réanimer le solo actuel (même moteur à côté du moteur en ligne : non) ; un « défi du jour » commun à tous (plus engageant, demande une banque large).
- **Complexité** : M (le moteur en ligne avec un seul joueur fait déjà l'essentiel).
- **Critères d'acceptation** : deux personnes qui ouvrent le même lien entendent les mêmes extraits aux mêmes départs ; le classement du défi les compare.
- **Dépendances** : F-04, N-02.
- **Priorité** : **P3**.
- **Confiance** : moyenne.

## N-06 - Des extraits servis par IozyTest

- **Constat (vérifié)** : les lecteurs audio, vidéo et image existent (`components/media/players`), mais l'éditeur ne crée que des questions YouTube ; le README demande de déposer des fichiers dans `public/media` à la main.
- **Besoin** : B-23, B-28 (liens morts), et le dernier trou de F-02 : l'identifiant YouTube visible par le client.
- **Proposition** : téléverser un fichier (MP3, MP4, image) ou **découper un extrait** depuis un fichier du NAS ; IozyTest le stocke dans son volume et le sert sous une adresse opaque (`/test/media/7f3a…`), valable le temps de la partie.
- **Intégration** : A-08 (remplacer un lien mort par un fichier), N-01, X-02 (manches visuelles avec des images).
- **Alternatives** : continuer avec YouTube seul : rien à stocker, mais dépendance totale et triche possible.
- **Complexité** : M à L (stockage, taille, formats).
- **Risques** : droits d'auteur (usage privé entre amis, sur le NAS : à garder privé) ; place disque.
- **Priorité** : **P3**.
- **Confiance** : moyenne.

## N-07 - La soirée : un classement qui dure le temps d'un salon *(conception)*

- **Constat (vérifié)** : « Rejouer » remet tous les scores à zéro (`restartGame`, `player.score = 0`) ; le salon survit pourtant à plusieurs parties.
- **Besoin** : une soirée, c'est trois ou quatre parties ; le groupe veut savoir qui gagne **la soirée**.
- **Proposition** : le salon garde un **classement de soirée** (cumul des places ou des points), affiché sur le podium (« Soirée : Léa mène, 2 victoires ») et dans le salon entre deux parties.
- **Intégration** : N-02 (une soirée enregistrée = un salon), A-04, N-03 (affiché sur l'écran entre deux parties).
- **Complexité** : S (en mémoire) puis M (enregistré).
- **Critères d'acceptation** : après trois parties, le podium montre le classement de la partie et celui de la soirée.
- **Dépendances** : aucune pour la version en mémoire.
- **Priorité** : **P2**.
- **Confiance** : moyenne.

---

# Partie 2 - Idées différenciantes

## D-01 - Le blindtest de ta collection

- **Constat (vérifié)** : IozyCore catalogue les jeux vidéo (et mangas, jeux de société) possédés par chaque compte (`iozycore-project_1/docs/CONCEPTION.md`) ; IozyTest connaît le compte Iozy connecté.
- **Besoin** *(hypothèse)* : jouer sur ce qu'on aime vraiment ; donner à IozyCore une raison ludique de plus.
- **Proposition** : un pack automatique « Ma collection » : les extraits dont un champ (titre du jeu, de l'anime) correspond à une œuvre de ta collection IozyCore. À plusieurs : « Les collections du salon ».
- **Justification** : c'est le lien naturel entre les deux apps Iozy, et ce qu'aucun jeu musical grand public ne peut faire.
- **Fonctionnement** : IozyTest lit, avec le cookie du compte, une route IozyCore qui liste les titres possédés ; correspondance par titre normalisé et par alias (A-02).
- **Intégration** : N-01, A-02, A-10 (les champs structurés rendent la correspondance fiable).
- **Alternatives** : import manuel d'une liste de titres.
- **Complexité** : M (une route côté IozyCore, une correspondance côté IozyTest).
- **Risques** : peu d'extraits correspondants au début ; ne montrer le pack qu'au-delà de 10 extraits.
- **Priorité** : **P3**.
- **Confiance** : basse (besoin à confirmer, voir Q-11).

## D-02 - Des extraits qui connaissent leur difficulté

- **Constat** : aucune donnée de réussite (vérifié).
- **Besoin** : B-05, B-29. Les habitués connaissent les extraits ; les enfants ne trouvent rien.
- **Proposition** : chaque extrait reçoit une difficulté calculée (taux de réussite et temps moyen, N-02) ; le salon propose « Facile / Mélangé / Expert » ; le tirage évite ce que **les joueurs présents** ont déjà entendu récemment ; l'éditeur signale « trop facile » (100 % en moins de 3 s) et « introuvable » (0 % sur 5 parties).
- **Justification** : la banque devient meilleure à chaque soirée, sans travail de l'hôte.
- **Intégration** : N-02, A-08, N-01 (niveau du pack calculé), D-03.
- **Complexité** : M.
- **Critères d'acceptation** : après 20 parties, au moins 80 % des extraits joués ont une difficulté ; « Expert » ne tire que des extraits sous 40 % de réussite.
- **Dépendances** : N-02.
- **Priorité** : **P3**.
- **Confiance** : moyenne.

## D-03 - Chacun apporte ses extraits *(conception)*

- **Constat (déduit)** : l'hôte a constitué la banque ; il connaît les réponses quand il joue (DR-10). La banque est petite (39). Les invités ne contribuent à rien.
- **Besoin** : B-19 (nourrir la banque), équité de l'hôte, implication des invités (« ma chanson va passer ! »).
- **Proposition** : un salon **contributif** : avant de lancer, chaque joueur colle 1 à 5 liens YouTube depuis son téléphone (la réponse est proposée par l'aide au nommage, il la valide). La partie mélange tous les apports ; on ne marque pas de points sur ses propres extraits (affiché « ton extrait ! » à la place du champ). À la fin, l'hôte peut garder les apports dans un pack.
- **Justification** : règle en un seul geste trois problèmes (contenu, équité de l'hôte, implication) et transforme l'attente du salon en moment de jeu.
- **Fonctionnement** : file d'apports dans le salon (en mémoire), validée par `writeGuard` allégé : un apport n'entre dans la banque que si l'hôte le garde.
- **Exemples** : voir le scénario S5 de [conception/04](conception/04-parcours-en-maquettes.md).
- **Intégration** : A-10 (nommage), N-01 (pack « Soirée du 14 »), A-08 (apport non intégrable refusé tout de suite), N-03.
- **Alternatives** : laisser les invités éditer la banque (contraire à A-12).
- **Complexité** : M.
- **Critères d'acceptation** : un invité sans compte ajoute un extrait depuis son téléphone en moins de 30 s ; il ne peut pas marquer sur cet extrait ; rien n'entre dans la banque sans l'hôte.
- **Dépendances** : F-02 (tirage serveur), A-10.
- **Risques** : extraits inadaptés ajoutés par un invité (l'hôte peut retirer un apport avant de lancer).
- **Priorité** : **P2**.
- **Confiance** : moyenne (idée née en maquettant le salon ; à éprouver en vraie soirée).

---

# Partie 3 - Idées exploratoires

## X-01 - Répondre à voix haute

Sur la manette (N-03), un bouton micro : la reconnaissance vocale du navigateur transcrit, la réponse part comme un essai. Utile pour les enfants et pour les titres longs. **À valider** : qualité de la reconnaissance en français sur des titres anglais et japonais, support des navigateurs. Complexité M. Priorité **P4**.

## X-02 - Des manches qui changent la règle

Quelques variantes, une par manche, pour casser la routine : **intro progressive** (1 s, puis 2, puis 4 : plus tôt tu réponds, plus tu gagnes), **image floutée** qui se précise (affiches, jaquettes de jeux : les lecteurs d'image existent), **à l'envers**. **À valider** : chaque variante coûte un mode dans la machine à états (F-05) ; en garder une ou deux après essai. Priorité **P4**.

## X-03 - Un pack à partir d'une idée

« Openings d'animes des années 2000 » → l'app propose 20 vidéos (référentiels pour les titres, recherche YouTube pour les liens), l'hôte valide. **À valider** : la recherche YouTube demande une clé d'API et des quotas ; la qualité des liens trouvés (versions officielles, intégrables). Priorité **P4**.

## X-04 - Sortir du cercle

Partager un pack avec une autre installation (fichier d'export), voire un catalogue public de packs. **À valider** : pour qui est IozyTest (Q-01) ; droits d'auteur des liens partagés. Priorité **P4**.

---

## Idées écartées, et pourquoi

| Idée | Raison |
|---|---|
| Classement mondial, salons publics | Contraire à l'usage entre amis et à l'hébergement sur le NAS ; demande modération et comptes |
| Monnaie virtuelle, récompenses à collectionner | Mécanique d'engagement sans rapport avec le plaisir de deviner |
| QCM à quatre choix | Plus facile à jouer sur téléphone, mais retire ce qui fait le blindtest : retrouver le titre soi-même. Le mode « Facile » de D-02 et l'indice (A-11) jouent ce rôle |
| Intégration Spotify | Exige un compte payant par joueur pour la lecture complète ; YouTube et les fichiers (N-06) suffisent |
| Chat dans le salon | Les joueurs se parlent déjà (même pièce ou appel vidéo) |
