# Audit de l'interface — décembre 2026

Audit de l'interface d'IozyTest (front React de `src/`) le 2026-12-09, sur la branche `feat/avatars-chibi` (commit `b6bb487`, tenues refaites non commitées comprises). Il complète l'audit produit (`01` à `15`) sans le refaire : on ne parle ici que de ce qu'on voit et de ce qu'on touche.

## Méthode

- **App lancée** avec `npm run dev:all` (front :5173, back :3001), en mode développement.
- **Captures** par Chromium headless (Playwright, son coupé) : bureau 1 280 × 900 d'abord, puis mobile 390 × 844 (tactile émulé), puis 640 × 450 pour simuler un zoom à 200 %. Thème sombre et thème clair.
- **Parcours joués** : invité, création de compte, compte admin, partie « Express » à trois (hôte en bureau avec compte, invité en mobile dans un vrai navigateur, troisième joueur simulé par `socket.io-client`), podium, ouverture de paquets, partie solo en mobile et en clair.
- **Outils** : skill `impeccable` (grille d'audit et détecteur `impeccable detect` sur `src/`), `design:accessibility-review` (WCAG 2.1 AA), `design:ux-copy` (textes), axe-core 4 (règles WCAG 2.0/2.1 A et AA + bonnes pratiques) sur chaque écran, mesure des cibles tactiles, test au clavier.
- **Seconde passe UX/UI** (voir « Partie UX/UI ») : salon avancé, états d'erreur et de chargement, textes, et une revue de design indépendante selon la grille de critique d'`impeccable`.
- **Références** : `docs/CHARTE.md`, `src/styles/charte.css`, `docs/avatar-chibi/CHARTE-AVATARS.md`.

## Note d'ensemble

| # | Dimension | Note | Constat principal |
|---|---|---|---|
| 1 | Accessibilité | 2/4 | L'indice du jeu est illisible (contraste 1,3:1) ; pas de `main` ni de `h1` dans le jeu ; groupes de choix sans flèches |
| 2 | Performance | — | Non mesurée (voir « Ce qui n'a pas été vérifié ») |
| 3 | Charte et thèmes | 3/4 | Jetons bien suivis, deux modes cohérents ; le rose sert aussi aux états et les toasts sortent de la charte |
| 4 | Adaptation aux écrans | 2/4 | Récapitulatif de fin et éditeur qui débordent en mobile ; « Lancer la partie » hors de l'écran en bureau |
| 5 | Cohérence de l'implémentation | 3/4 | Système propre à l'app, quelques reliquats (emojis, styles en ligne, ancienne feuille `index.scss`) |
| **Total** | | **10/16** | Correct, avec quelques défauts qui touchent le cœur du jeu |

**Verdict d'intégrité : réussi.** L'interface a une identité à elle : cadran d'écoute, scène des chibis qui réagissent aux bonnes réponses, podium, cabine du Profil. Ce n'est pas un gabarit générique. Le détecteur relève 9 points (dont 5 avertissements « mouvement à rebond », de simples conseils), rien de systémique.

**Bilan** : 0 P0, 7 P1, 20 P2, 11 P3 pour la partie technique, plus 33 constats UX/UI (4 P1, 17 P2, 12 P3) dans la seconde partie. Heuristiques de Nielsen : **26/40**.

1. L'indice affiché en jeu est illisible dans les deux thèmes.
2. Un paquet fermé avant d'être touché est perdu sans que le joueur voie son contenu.
3. Dans le salon, en bureau, « Lancer la partie » est sous la ligne de flottaison, au bout d'une longue colonne de réglages, alors que l'accueil promet « rien à régler ».
4. En mobile, le récapitulatif de fin de partie déborde : les colonnes sont coupées.
5. Les toasts (sonner) gardent leurs couleurs par défaut : fond clair en mode sombre, contraste insuffisant, et un faux « Erreur : Session invalide » s'affiche quand un invité arrive.

---

## P1 — À corriger avant de mettre en production

### P1-1 · Jeu (révélation) — l'indice est illisible
- **Le problème** : la barre « 💡 Indice : … » s'écrit en `--accent-ink` (l'encre prévue *sur* un aplat rose) sur une teinte rose à 14 %. Le contraste est de **1,32:1 en sombre** (`#0E0F1F` sur `#37223F`) et de **1,26:1 en clair** (blanc sur `#F6DFE8`). Mesuré par axe et visible sur les captures.
- **Pourquoi c'est grave** : WCAG 1.4.3 (minimum 4,5:1). C'est une information de jeu, et personne ne peut la lire, pas seulement les malvoyants.
- **Correction** : `src/pages/GamePage/Game.module.scss`, `.hint` : `color: var(--iozy-text)` (ou `--tone-pink` pour le libellé « Indice »). Garder `--accent-ink` pour les aplats pleins. Au passage, ne pas montrer l'indice *après* la réponse : à la révélation, il n'apporte plus rien.

### P1-2 · Profil, paquets — fermer la fenêtre fait perdre le paquet
- **Le problème** : « Ouvrir un paquet » tire le paquet côté serveur, puis la fenêtre demande « Touche le paquet pour l'ouvrir ». Si on la ferme (croix, Échap) avant de toucher, le compteur baisse quand même et les pièces sont attribuées, ou converties en éclats, sans être montrées. Constaté : 5 → 2 paquets après trois ouvertures fermées sans toucher.
- **Pourquoi c'est grave** : la charte fait de l'ouverture d'un paquet « le seul moment théâtral ». Ici, on perd ce moment, et le joueur ne sait pas ce qu'il a gagné.
- **Correction** : soit ne tirer le paquet qu'au toucher (fermer = rien consommé), soit, à la fermeture, montrer directement les cartes (comme sous mouvement réduit) avec « Voir plus tard ». Dans tous les cas, dire combien il en reste (« Paquet 1 sur 5 »).

### P1-3 · Salon de l'hôte (bureau) — l'action principale est hors de l'écran
- **Le problème** : à 1 280 × 900, « Lancer la partie » est à y ≈ 1 360 px, en bas de la colonne « La partie ». Avant lui : règle, aide à la saisie, essais, indice, équipes, niveau, accès, places, arrivées en cours de partie, rôle, thèmes, chrono et nombre de questions. Ça fait 7 groupes de boutons, 3 cases à cocher, 5 thèmes et 2 curseurs. Le bouton n'est pas collant.
- **Pourquoi c'est grave** : le parcours promis à l'accueil (« Partie rapide… rien à régler ») aboutit à l'écran le plus chargé de l'app, et l'hôte doit faire défiler la page pour trouver comment démarrer. Les trois colonnes sont mal équilibrées (« Joueurs » est presque vide).
- **Correction** : rendre `.actions` collante en bas de la colonne (`position: sticky; bottom: …`), ou remonter « Lancer la partie » sous le résumé de la partie. Replier les réglages avancés (équipes, niveau, places, arrivées, essais, indice) sous « Plus de réglages », fermés par défaut. Le résumé (« 5 extraits · … · environ 2 min ») suffit pour lancer.

### P1-4 · Fin de partie (mobile) — le récapitulatif déborde
- **Le problème** : sur 390 px, le tableau « Les 5 extraits » élargit la page à 610 px. Les colonnes « Le plus rapide », « Toi » et « Réécouter » sont coupées ou hors de l'écran (capture `mobile-guest-fin`).
- **Pourquoi c'est grave** : WCAG 1.4.10 (pas de défilement horizontal à 320 px). Le joueur perd « Réécouter », l'action qui donne envie de revenir sur un extrait.
- **Correction** : sous 600 px, passer le tableau (`ui/end/RecapList.tsx`) en liste de cartes : vignette, réponse, qui a trouvé, puis « Réécouter » en pleine largeur. Ou cacher « Le plus rapide » et réduire « Toi » à une icône.

### P1-5 · Toutes les pages — toasts hors charte et peu contrastés
- **Le problème** : les toasts gardent le style « rich colors » par défaut de sonner. On a un fond vert clair `#ECFDF3` (texte `#008A2E`, **4,25:1**) ou un fond rouge clair `#FFF0F0` (texte `#E60000`, **4,34:1**) en plein mode sombre. Ils se posent en haut à droite, sur le lien de compte, et leur croix de fermeture fait **20 × 20 px**.
- **Pourquoi c'est grave** : WCAG 1.4.3, et la charte n'est pas suivie (« pas de couleur en dur »). C'est l'élément le plus clair de l'écran, et il dit souvent quelque chose de secondaire (« Compte créé »).
- **Correction** : dans `src/App.tsx` (l. 79, `<Toaster position="top-right" richColors closeButton />`), passer `theme` selon le thème de l'app, retirer `richColors` et habiller les toasts avec les jetons (`--iozy-surface`, `--iozy-text`, une bordure gauche en `--iozy-ok` ou `--iozy-danger`). Les placer en bas au centre sur mobile, et prévoir une croix d'au moins 24 px.

### P1-6 · Salon (invité) — faux message d'erreur à l'arrivée
- **Le problème** : après « Entrer dans le salon », l'invité est bien dans la liste, mais un toast rouge s'affiche : « Erreur : Session invalide pour ce joueur ».
- **Pourquoi c'est grave** : c'est le premier écran d'un nouveau venu, et il lui annonce une erreur qui n'existe pas, en jargon technique.
- **Correction** : vérifier si deux `room:join` partent coup sur coup (la page d'invitation puis `useRoomSocket`, ou le double effet de `StrictMode` en dev) avant que le jeton de session soit enregistré. Côté client, ne pas afficher `INVALID_SESSION` quand `room:joined` est déjà arrivé. Observé en mode développement seulement : à confirmer sur un build de production.

### P1-7 · Jeu — pas de repères pour les lecteurs d'écran
- **Le problème** : l'écran de jeu (écoute, révélation, fin) n'a ni `<main>` ni `<h1>`. La progression, le chrono, le score, la catégorie et le champ de réponse sont hors de tout repère (axe : `landmark-one-main`, `page-has-heading-one`, `region`). L'Éditeur, Utilisateurs et l'Atelier des skins n'ont pas de `h1` non plus.
- **Pourquoi c'est grave** : WCAG 1.3.1 et 2.4.6. Un joueur au lecteur d'écran ne peut pas sauter au champ de réponse, l'endroit où tout se joue en 15 secondes.
- **Correction** : envelopper la zone de jeu dans `<main>`. Mettre un `h1` visuellement masqué (« Question 2 sur 5 »), puis « Partie terminée » à la fin. Faire du bandeau une `<header>` et du classement une `<aside aria-label="Classement">`. Dans l'éditeur, passer « Questions » en `h1`.

---

## P2 — À corriger au prochain passage

### Accessibilité

**P2-1 · Accueil — le choix du format ne suit pas le modèle « radio »**
Les trois cartes Express, Soirée et Marathon ont `role="radio"`, mais chacune prend un arrêt de tabulation et les flèches ne changent pas la sélection (testé). Le modèle ARIA attend un seul arrêt et les flèches pour choisir (WCAG 4.1.2). *Correction* : `tabIndex` à 0 sur l'option cochée et -1 sur les autres, et gérer ←/→ dans le groupe. Même remarque pour les groupes du salon (Règle, Équipes, Niveau…) s'ils utilisent le même composant.

**P2-2 · Toutes les pages — pas de lien d'évitement**
Il faut 9 tabulations (logo, 5 onglets, thème, réglages, compte) avant le premier choix de l'accueil (WCAG 2.4.1). *Correction* : un lien « Aller au contenu » visible au focus, en tête d'`AppShell`.

**P2-3 · Fenêtre « Ton nom de joueur » — le focus se perd à la fermeture**
Le focus est bien piégé dans la fenêtre et Échap la ferme, mais il retombe ensuite sur `<body>` au lieu de revenir à « Partie rapide » (WCAG 2.4.3). *Correction* : rendre le focus au déclencheur à la fermeture. Vérifier aussi la fenêtre des paquets.

**P2-4 · Profil, éditeur — le nom accessible ne reprend pas le texte visible**
Les tuiles non tirées s'annoncent « Toits, rare, pas encore tiré » alors qu'on lit « Toits · Rare · 120 éclats ». La pagination de l'éditeur porte `title="Page précédente"` mais affiche « Précédent » (WCAG 2.5.3, axe `label-content-name-mismatch`). *Correction* : commencer le nom accessible par le texte visible (« Toits, rare, 120 éclats, pas encore tiré ») et retirer le `title` superflu.

**P2-5 · Pages sans titre propre**
`/`, `/reglages`, `/editeur` et `/rejoindre/:code` gardent « IozyTest » comme titre d'onglet, alors que `/profil` ou `/ecran` ont le leur (WCAG 2.4.2). *Correction* : « On joue ? · IozyTest », « Réglages · IozyTest », « Éditeur · IozyTest », « Salon K7QF2M · IozyTest ».

**P2-6 · Éditeur — pastilles de catégorie trop peu contrastées**
L'encre sombre sur `--secondary-color` (`#E0337A`) donne **4,44:1** (20 occurrences), et toutes les catégories sont roses (`QuestionEditor.module.scss`, `.questionCategory`). *Correction* : prendre le ton de la catégorie (`--tone-*`, comme les filtres) en teinte, avec un texte en `--iozy-text`. Le rose reste alors réservé à l'action « Importer une vidéo ».

**P2-7 · Salon — pastille « Son ? » à 4,02:1**
Texte rose `#FF5C9A` sur `#592745`, en 12 px. *Correction* : texte en `--iozy-text-dim` sur `--iozy-surface2`, ou rose sur un fond plus sombre.

**P2-8 · Mobile — cibles tactiles petites**
Dans le jeu : Inviter, Son et Quitter font **34 × 34**, Proposer 40 × 40. Dans l'éditeur : Modifier et Supprimer font 34 × 34, collés l'un à l'autre. Dans le Profil : « Créer un compte » / « J'ai déjà un compte » font 28 px de haut, Victoire et Défaite 36 px. Tout passe le minimum AA de 24 px, mais reste sous les 44 px recommandés, sur l'écran où l'on tape vite. *Correction* : 44 px dans la barre de jeu mobile et un écart de 8 px entre Modifier et Supprimer.

### Jeu et salon

**P2-9 · Jeu — points annoncés mais score inchangé**
Le joueur lit « Trouvé en 2,7 s · +109 points » pendant que « Score 0 » et le classement restent à 0 jusqu'à la révélation (dans le mode « Rapidité »). *Pourquoi* : c'est le moment le plus gratifiant, et le chiffre principal dit le contraire. *Correction* : soit compter les points tout de suite, soit écrire « +109 à la révélation » et montrer un « +109 » en attente à côté du score.

**P2-10 · Jeu — invités tous identiques**
Sans compte, chaque joueur est le robot « Invité » gris : sur la scène et dans le classement, Léa et Tom sont le même personnage, et seul le nom les distingue (captures `desktop-host-q2-reveal`). *Pourquoi* : la scène des chibis perd son intérêt dès qu'il y a deux invités ou plus, ce qui est le cas d'une soirée typique. *Correction* (choix de design, à trancher) : prêter à chaque invité une palette « Invité » différente, prise dans la charte, ou un des huit chibis en tenue d'origine, tiré au hasard. Rappeler en douceur que le compte permet de choisir.

**P2-11 · Invitation — avatars en emoji**
« Audit UI t'invite à un blindtest » montre 🎮🎮 au lieu des chibis : `InvitePage.tsx` affiche `p.avatar` brut. *Correction* : utiliser `PlayerAvatar` (tête du chibi), comme dans le salon.

**P2-12 · Fin de partie — libellés inexacts**
« Personne n'a marqué » apparaît au-dessus de « 1er Audit UI · 0 ». Dans le récapitulatif, un extrait où le joueur n'a rien proposé est marqué « passé » (`RecapList.tsx`, `kind === 'silent'`). *Correction* : sans points, pas de rang (« Audit UI · 0 point ») ; écrire « pas répondu » pour `silent` et garder « passé » pour un vrai « Passer ».

### Profil et chibis

**P2-13 · Profil — les palettes non tirées sont des silhouettes noires**
Dans « Palettes de Pulsar », les 12 pièces non tirées montrent un chibi assombri presque noir sous « Pas encore tiré ». On ne voit pas la couleur, qui est justement l'intérêt d'une palette. Même chose pour les effets, sur fond noir. *Correction* : montrer la vignette en couleurs, avec un cadenas et un voile léger. On peut garder un léger assombrissement pour l'état, mais jamais au point de masquer la teinte.

**P2-14 · Profil — « Palettes » mélange palettes et tenues**
La liste « Palettes de Pulsar · 1 sur 13 » met côte à côte des palettes (Aurore, Corail, Or) et des tenues repeintes (Hiver, Rock, Samouraï, Ninja). La charte des avatars les appelle « skins ». *Correction* : titre « Skins de Pulsar », ou deux sous-groupes « Couleurs » et « Tenues ».

**P2-15 · Profil (mobile) — les emplacements cachés hors écran**
La bande Avatar · Palette · Fond défile à l'horizontale. Cadre, Effet et Titre sont hors de l'écran, et rien n'indique qu'il y en a d'autres (« Fond » est coupé net au bord). *Correction* : une grille de 3 × 2 en mobile, comme en bureau, ou un dégradé de bord avec la moitié de la carte suivante visible.

**P2-16 · Couleur d'action diluée**
Le rose sert aussi à l'onglet actif « Créer un compte », à « Sombre » dans les Réglages, à « Niveau 1 », à la bordure de l'emplacement choisi, à la rareté « Mythique », à « +20 XP », à la carte « Ta progression », au code du salon, aux liens et au « Toi » de la scène. La charte dit : « une seule couleur d'action ». *Correction* : passer les états choisis (onglets, segments, tuile choisie) au neutre `--iozy-surface2` avec une bordure `--iozy-line-strong`. Donner à « Mythique » le dégradé de la marque (comme à l'ouverture d'un paquet) plutôt que le rose plat. Garder le rose pour le bouton principal, le score et le focus.

### Mise en page

**P2-17 · Accueil (mobile, zoom 200 %) — le décor passe avant le jeu**
En mobile, le grand logo à anneaux occupe les 280 premiers pixels. À 200 %, il remplit tout l'écran et la barre d'onglets cache le titre. *Correction* : sous 768 px, retirer l'illustration ou la réduire à une bande de 64 px derrière le titre. « Partie rapide » doit rester visible au premier écran.

**P2-18 · Éditeur (mobile) — débordement**
« 38 questions » sort du bloc de recherche (la page fait 417 px pour 390). Les filtres s'alignent à droite et passent sur trois lignes. *Correction* : mettre le compteur sous le champ en mobile et aligner les filtres à gauche, en une ligne qui défile.

**P2-19 · Utilisateurs, Atelier des skins — accès refusé sans issue**
Un invité qui arrive sur `/utilisateurs` voit « Réservé aux administrateurs », dans un grand cadre vide, sans lien. *Correction* : « Réservé aux administrateurs. Connecte-toi avec un compte admin » avec un bouton « Se connecter » vers `/profil`, et une carte à la taille de son contenu.

**P2-20 · Utilisateurs — actions en icônes seules**
Modifier, mot de passe, déconnecter et supprimer sont des icônes sans libellé visible, et la corbeille touche le menu de rôle. *Correction* : une infobulle sur chaque icône (le nom accessible existe déjà), séparer « Supprimer » par un écart et le mettre en rouge au survol, ou le passer dans un menu « … ».

---

## P3 — Finitions

- **P3-1 · Jeu** : le chrono est affiché deux fois (« 0:14 » dans la barre et « 14 » dans le cadran) avec deux couleurs (ambre dans la pastille, cyan puis rose dans l'anneau). Garder le cadran pendant l'écoute et la pastille ailleurs.
- **P3-2 · Jeu (mobile)** : « Trouvé en 0,1 s · +120 points. Les autres cherchent encor… » est tronqué. Raccourcir le message (« Trouvé en 0,1 s · +120 ») ou le laisser passer à la ligne.
- **P3-3 · Fin de partie** : « Éclair : Audit UI en 0,0 s » s'affiche quand la réponse part au chargement. Afficher « moins de 0,1 s ».
- **P3-4 · Paquets** : « Touche le paquet » est écrit aussi en bureau. Écrire « Ouvre le paquet » ou « Clique ou touche le paquet ».
- **P3-5 · Profil** : « Victoire » et « Défaite » flottent sur la scène sans explication (le groupe « Revoir un mouvement » n'est lu que par les lecteurs d'écran). Ajouter le libellé visible « Revoir : », ou une seule icône ▶ « Rejouer une pose ».
- **P3-6 · Profil** : l'emplacement « Cadre · Aucun » montre la tête de l'avatar. Montrer un cadre vide, comme pour « Fond · Aucun ».
- **P3-7 · Salon** : quand les 5 thèmes sont cochés, le résumé dit « Chansons, Animes, Jeux vidéo et 2 autres ». Écrire « Tous les thèmes ».
- **P3-8 · Écran du salon** : « Dans le salon, sur le téléphone de l'hôte : « Écran de salon » » n'a pas de verbe. Écrire « Sur le téléphone de l'hôte, dans le salon, touche « Écran de salon » et saisis ce code ».
- **P3-9 · Lien d'invitation invalide** : le titre dit « ZZZZZZ » mais le champ montre « zzzzzz ». Mettre le champ en majuscules (`text-transform: uppercase`), comme celui de l'accueil.
- **P3-10 · Éditeur** : la pagination utilise les emojis ◀️ ▶️ (carrés bleus, hors charte) en style en ligne (`QuestionEditor.tsx`, l. 488 et 500). Les remplacer par `ChevronLeft` et `ChevronRight` de lucide.
- **P3-11 · Détecteur** : texte en dégradé dans `PackOpening.module.scss` (l. 413) et `Wardrobe.module.scss` (l. 417), et courbes à rebond (`cubic-bezier(…, 1.15)`) dans `PackOpening`, `Equalizer` et `Game` (l. 855). La charte veut un mouvement « doux, jamais agressif » : préférer un *ease-out* sans dépassement, sauf peut-être pour l'éclatement du paquet. `styles/index.scss` (3 300 lignes, déjà signalé dans la charte) porte deux autres textes en dégradé, inutilisés.

---

# Partie UX/UI — parcours, états et textes

Deuxième passe, centrée sur l'expérience plutôt que sur la conformité :

- **Parcours rejoués** : salon public listé sur l'accueil d'un autre joueur, 2 équipes, « J'anime », retrait d'un joueur, pause, vote « Passer », coupure réseau, « Quitter » en pleine partie.
- **États provoqués** : API lente, survols, code à 2 lettres, code inconnu, route inconnue, création de compte vide, mot de passe court, pseudo pris, connexion ratée, réinitialisation des réglages, suppression puis « Annuler » dans l'éditeur, recherche sans résultat, import d'une URL invalide.
- **Revue de design indépendante** : un sous-agent qui n'avait pas lu la première partie a appliqué la grille de critique d'`impeccable` (heuristiques de Nielsen, charge cognitive, personas) à 45 captures.

Les constats techniques déjà listés plus haut ne sont pas répétés ; on y renvoie par leur numéro.

## Verdict de spécificité : à moitié pensée pour ce jeu

- **L'écran de partie appartient à IozyTest** : cadran d'écoute, scène des chibis, champ à essais qui se fige en vert, podium de chibis et « Les moments ». C'est le meilleur de l'app.
- **Avant et après la partie, l'interface est interchangeable.**
  - L'accueil suit le gabarit d'une page d'accueil SaaS : grand titre, trois cartes comme des offres tarifaires, un bouton, et un logo dans des cercles sur la moitié droite.
  - Le salon est un formulaire de réglages.
  - Le Profil ressemble, sous la cabine, à une boutique de tirage : pourcentages, doublons, éclats.
- **En résumé**, le produit vit pendant la partie, et seulement là.

## Heuristiques de Nielsen

| # | Heuristique | Note | Problème clé | Ce qui donnerait le point suivant |
|---|---|---|---|---|
| 1 | Visibilité de l'état | 3 | Le score reste à 0 après « +109 » (P2-9). Le chrono passe au rouge à la révélation, alors qu'il n'y a plus rien à faire. | Score crédité tout de suite, chrono neutre à la révélation |
| 2 | Correspondance avec le monde réel | 2 | Jargon de tirage (éclats, doublon, chances 70/24/5/1 %), phrases elliptiques (« Un clic la porte »), consigne de la télé sans verbe | UX-12, P3-8 |
| 3 | Contrôle et liberté | 3 | Annuler une suppression dans l'éditeur, « Garder », « Rester » : bien. Mais un paquet fermé est perdu (P1-2), et la plus grosse action de l'invité à la fin est « Quitter le salon ». | UX-11 |
| 4 | Cohérence et standards | 2 | Le rose sert à tout, cinq façons de montrer un choix, des termes en double, tutoiement et vouvoiement mêlés | UX-13, UX-14, UX-15 |
| 5 | Prévention des erreurs | 3 | La durée se choisit deux fois (accueil puis curseurs du salon). L'hôte qui projette son écran dévoile les réponses. | UX-1, UX-3 |
| 6 | Reconnaître plutôt que se souvenir | 3 | Pastilles d'essais « ●●● » qui ressemblent à un chargement, icônes seules en mobile, pièces verrouillées en silhouettes noires | UX-8, UX-9, P2-13 |
| 7 | Souplesse et efficacité | 3 | Les formats (Express, Soirée, Marathon) disparaissent au salon : il ne reste que des curseurs. Le QR ne s'agrandit pas. | UX-1, UX-19 |
| 8 | Esthétique et sobriété | 2 | Salon surchargé, cadran de 390 px pour un seul chiffre, moitié droite de l'accueil décorative | UX-1, P3-1, UX-18 |
| 9 | Diagnostic et sortie d'erreur | 3 | La page « code inconnu » est exemplaire. Mais « Session invalide » apparaît (P1-6), une erreur de compte s'affiche sous le mauvais champ, et une mauvaise réponse se voit à peine. | UX-6, UX-16 |
| 10 | Aide et documentation | 2 | Rien n'explique les règles (Rapidité, Classique, calcul des points, indice), ni quoi taper (titre ? artiste ? série ?). | UX-7 |
| **Total** | | **26/40** | **Correct, des améliorations importantes à faire** | |

## Charge cognitive

**5 critères échoués sur 8** : focus unique, groupes de 4 au plus, hiérarchie, une chose à la fois, choix minimaux.

Points de décision à plus de 4 options visibles :

- **Salon, colonne « La partie »** : 13 réglages à plat (Règle, Aide à la saisie, Essais, Indice, Équipes, Niveau, Qui peut entrer, Places, Arrivées, Toi, Thèmes, Chrono, Nombre). Avec les colonnes Inviter et Joueurs, la page compte environ 30 éléments interactifs. Le réglage « Places » a 7 options à lui seul.
- **Profil, personnalisation** : 3 onglets, 6 emplacements, jusqu'à 13 pièces, Victoire et Défaite, « Ouvrir un paquet », « Se déconnecter ». Plus de 20 choix sur un écran.
- **Fin de partie, côté hôte** : Rejouer, Changer les thèmes, Quitter le salon, plus Inviter et Quitter dans la barre, plus les paquets.
- **Révélation en mobile** : 6 réactions et « Suivant ».

## Parcours émotionnel d'une soirée

| Moment | Ressenti | Pourquoi |
|---|---|---|
| Arrivée, « On joue ? » | Bon | Titre chaleureux, bouton rose évident. Mais « rien à régler » est démenti dès l'écran suivant. |
| Saisie du nom | Petite friction | Une fenêtre courte, qui propose aussi deux sorties vers le compte |
| Salon, hôte | **Creux** | Un tableau de bord de 13 réglages, et « Lancer » hors de l'écran |
| Salon, invité | **Creux le plus profond** | Une barre grise « En attente que l'hôte démarre la partie… ». Pas de chibi, pas de son, rien à faire, et « Quitter le salon » comme première action. |
| Écoute | Bonne tension | L'anneau qui se vide et la scène fonctionnent. Mais les invités sont des robots identiques. |
| Bonne réponse | **Pic** | Champ vert, « Trouvé ! », chibi joyeux. Mais le score ne bouge pas. |
| Mauvaise réponse | Plat | Une ligne rouge en petit (« Pas ça. Encore 2 essais. »). Le chibi ne réagit qu'à la révélation. |
| Révélation | Pic gâché | L'habillage YouTube (nom de la chaîne, bouton de partage) prend la vedette, et le chrono rouge stresse pour rien |
| Fin | Fort pour l'hôte en bureau, faible pour l'invité en mobile | « Tu l'emportes » et le podium marchent. Sur le téléphone de l'invité, on voit surtout « Quitter le salon », et la page glisse de côté (P1-4). |
| Retour au Profil | Pic, puis chute | L'ouverture du paquet est le seul moment théâtral. Ensuite viennent des silhouettes noires, des pourcentages et des tarifs de doublons. |

**Règle pic-fin** : la soirée se termine bien pour l'hôte, mal pour l'invité. Or les invités sont la majorité des joueurs.

## Personas : ce qui casse pour chacun

- **Jordan, invité pour la première fois, sur son téléphone**
  - L'hôte lui apparaît en emoji 🎮 sur l'invitation.
  - Il voit un toast « Erreur : Session invalide pour ce joueur ».
  - Il prend les pastilles « Son ? » pour des boutons.
  - Il attend dans un salon vide d'animation.
  - En jeu, il ne sait pas s'il doit taper le titre ou l'artiste, et ses 3 essais ressemblent à un chargement.
  - Sur scène, c'est un robot gris parmi d'autres.
- **L'hôte pressé**
  - On lui promet « Partie rapide · rien à régler », puis on lui montre 13 réglages.
  - Il doit faire défiler pour trouver « Lancer ».
  - Les curseurs Chrono et Nombre remettent en cause le format qu'il a choisi sur l'accueil.
  - Il ignore l'avertissement « n'ont pas testé le son », écrit en petit gris sous le bouton.
- **Le joueur sur téléphone**
  - Le classement reste sous le pli pendant toute la partie.
  - La barre du haut n'a que des icônes de 34 px, et « Quitter » touche « Son ».
  - Le message de statut est tronqué.
  - La fin de partie glisse de côté, et dans le Profil les emplacements sont cachés hors de l'écran.
- **L'hôte qui projette sur la télé**
  - Le lien « la page Écran » s'ouvre sur son propre appareil, sans adresse à taper sur la télé.
  - En « Je joue », sa réponse trouvée s'affiche en grand et en vert devant tout le monde.
  - En « J'anime », la réponse est le plus gros texte de l'écran.
  - Le QR de 180 px ne se scanne pas depuis le canapé.

## Constats UX/UI

Numérotés UX-n et classés par gravité. Les captures citées sont dans `…\scratchpad\shots\`.

### P1

**UX-1 · Salon de l'hôte — la promesse « rien à régler » est trahie** *(complète P1-3)*
- **Écran** : `/salon/:code`, bureau et mobile (`ux-salon-equipes`, `desktop-host-salon-3`).
- **Problème** :
  - Treize réglages sont empilés à plat, sans titre de groupe ni repli.
  - Les curseurs « Chrono par question » et « Nombre de questions » rejouent le choix Express, Soirée ou Marathon déjà fait sur l'accueil.
  - Une case à cocher contient une règle de score : « Indice dès le début (sinon à mi-chrono, et la réponse vaut 60 points au plus) ».
- **Pourquoi** : c'est le seul écran entre « Partie rapide » et le jeu. Chaque réglage visible est une question posée à l'hôte au moment où ses amis attendent.
- **Correction** :
  - En tête de colonne : le résumé (« 5 extraits · tous les thèmes · ≈ 2 min · Rapidité ») et « Lancer la partie ».
  - Juste dessous, les puces Express, Soirée, Marathon et Perso. Les curseurs n'apparaissent qu'en « Perso ».
  - Tout le reste derrière « Modifier les règles », en quatre groupes titrés :
    - Partie : thèmes, niveau ;
    - Règles : règle, essais, indice, aide à la saisie ;
    - Salon : accès, places, arrivées ;
    - Toi : je joue ou j'anime.

**UX-2 · Salon de l'hôte (mobile) — « Lancer la partie » est à trois écrans de défilement**
- **Écran** : salon en 390 px (`mobile-host-salon-clair`). Le bouton est à y ≈ 2 414 sur 2 626.
- **Problème** : le bouton se trouve au bout de la page.
- **Correction** : une barre collée au-dessus de la barre d'onglets, avec « Lancer la partie » à droite et le nombre de joueurs à gauche.

**UX-3 · Projection — rien ne protège l'hôte qui affiche son écran**
- **Écrans** : jeu en « Je joue » (`desktop-host-q1-apres-reponse`), jeu en « J'anime » (`ux-jeu-animateur`), carte « Écran de salon ».
- **Problème** :
  - En « Je joue » (le réglage par défaut), la réponse trouvée reste affichée en grand, en vert.
  - En « J'anime », le titre de l'extrait (« Gangnam Style ») est le plus gros texte de l'écran, sans masque.
  - Pour relier la télé, la carte dit « ouvre la page Écran », mais le lien s'ouvre sur l'appareil de l'hôte et aucune adresse courte n'est affichée.
- **Pourquoi** : un blindtest entre amis se joue souvent devant une télé. Le premier extrait dévoilé ruine la manche pour toute la pièce.
- **Correction** :
  - Afficher en clair l'adresse à taper sur la télé (« iozy…/test/ecran »).
  - En « J'anime » : masquer la réponse derrière un appui long (« Maintenir pour voir »).
  - En « Je joue » : remplacer la réponse par « Trouvé ✓ » après une seconde.

**UX-4 · Jeu — les invités sont tous le même robot** *(relève P2-10 en P1)*
- **Problème** : la revue indépendante et la première passe arrivent au même constat. Dans une soirée, la plupart des joueurs n'ont pas de compte, donc la scène et le classement montrent des robots identiques (`desktop-host-q2-reveal`, `ux-jeu-vote-passer` : trois « Invité » côte à côte).
- **Pourquoi** : c'est l'élément le plus spécifique de l'app qui perd son sens dans le cas d'usage principal.
- **Correction** : voir P2-10, sans filtre de couleur. Prêter à chaque invité un des huit chibis, dans sa tenue d'origine, stable pendant la partie.

### P2

**UX-5 · Salon (invité) — l'attente est vide**
- **Écran** : `mobile-guest-salon`.
- **Problème** : une barre grise « En attente que l'hôte démarre la partie… ». Pas de chibi, pas d'activité. La première action proposée est « Quitter le salon », en haut.
- **Correction** :
  - Montrer la scène des chibis déjà là, en pose neutre, qui se remplit à chaque arrivée.
  - Mettre « Tester le son » en action principale.
  - Expliquer les règles en deux lignes.
  - Mettre « Quitter » en simple lien, en bas.

**UX-6 · Jeu — un essai raté se voit à peine**
- **Problème** : une ligne rouge de 13 px. Pendant l'écoute, le chibi ne réagit pas : la pose `sad` n'arrive qu'à la révélation (`Troupe.tsx`, l. 65), alors que la charte des avatars la prévoit pour une « mauvaise réponse ».
- **Correction** :
  - Une légère secousse du champ, faite par le moteur et coupée sous `prefers-reduced-motion`.
  - La pose `sad` pendant une seconde, puis retour à la pose neutre.

**UX-7 · Jeu — rien n'explique quoi taper ni comment on marque**
- **Problème** :
  - « Ta réponse… » ne dit pas s'il faut le titre, l'artiste ou le nom de la série.
  - La règle « Rapidité » se résume à « Plus tu trouves vite, plus tu marques ».
  - « Classique », l'indice et les équipes ne sont expliqués qu'à l'hôte.
- **Correction** :
  - Un texte indicatif selon le thème : « Titre de la chanson », « Nom de l'anime », « Nom du jeu ».
  - Un « Comment on joue ? » de trois lignes sur l'invitation et dans le salon de l'invité.

**UX-8 · Jeu — les essais « ●●● » ressemblent à un chargement**
- **Écran** : la pastille à droite du champ.
- **Problème** : trois points roses dans un ovale.
- **Correction** : écrire « 3 essais », ou trois traits barrés au fil des essais, avec le même texte pour les lecteurs d'écran.

**UX-9 · Jeu (mobile) — classement invisible, barre d'icônes**
- **Problème** :
  - Le classement est sous le pli pendant toute la partie.
  - Inviter, Son, Pause et Quitter sont des icônes sans libellé.
- **Correction** :
  - Un bandeau compact sous la barre, avec les 3 premiers et « toi ».
  - Garder « Son » à part, et mettre Inviter, Pause et Quitter dans un menu « … ».

**UX-10 · Révélation — la vidéo et le chrono volent la vedette**
- **Problème** :
  - L'habillage YouTube (nom de la chaîne, bouton de partage, logo) occupe la révélation.
  - La pastille du chrono passe au rouge alors que le joueur n'a plus rien à faire.
  - « Pas de réponse » est écrit deux fois.
- **Correction** :
  - Lecteur sans habillage, avec une carte titre IozyTest posée dessus.
  - Pastille neutre pendant la révélation.
  - Masquer le champ de réponse.

**UX-11 · Fin de partie — l'invité n'a rien à faire, à part partir**
- **Problème** :
  - En mobile, le plus gros bouton de l'invité est « Quitter le salon ».
  - L'hôte voit deux sorties : « Quitter » dans la barre et « Quitter le salon ».
  - « Partie terminée » est écrit deux fois, avec deux unités : « 5 questions » et « 5 extraits ».
- **Correction** :
  - Pour l'invité, en action principale : « Rester pour la suivante » (et « Réécouter les extraits » si c'est prévu). « Quitter » devient un lien.
  - Une seule sortie à l'écran.
  - Un seul « Partie terminée ».

**UX-12 · Profil — le vocabulaire de tirage prend le dessus**
- **Problème** :
  - Le Profil affiche « Chances par pièce : Commune 70 %, Rare 24 %, Légendaire 5 %, Mythique 1 % » et « Doublon : 15, 40, 120 ou 300 éclats ».
  - « Un clic la porte. Une pièce pas encore tirée s'essaie sur la scène. » se lit comme un télégramme.
  - « Ouvrir un paquet » reste grisé sous « Aucun paquet à ouvrir ».
- **Pourquoi** : le tirage par paquets est un choix assumé, mais ces tableaux font du Profil une boutique, alors qu'on gagne tout en jouant.
- **Correction** :
  - Pourcentages et tarifs derrière un (i).
  - « Clique pour la porter. Pas encore à toi ? Clique pour l'essayer. »
  - À la place du bouton grisé : « Prochain paquet au niveau 2 », avec la barre d'expérience.

**UX-13 · Partout — plusieurs mots pour la même chose**

| Chose | Mots relevés | À garder |
|---|---|---|
| Un morceau à deviner | « extrait » (accueil, fin), « question » (barre de jeu, salon, éditeur) | « extrait » côté joueur, « question » dans l'éditeur seulement |
| L'historique | « Mes parties » (onglet), « soirées » (« Ton nom dans les soirées », « Gardée dans Soirées »), et « Soirée » est aussi un format | « Mes parties » ; « Soirée » reste le format |
| Le nom | « Ton nom de joueur », « Ton pseudo », « Votre nom », « Pseudo » | « Ton nom » côté jeu, « Pseudo » dans le compte |
| Le joueur sans compte | « Joueur sans nom », avatar « Invité », « Joueur invité » | « Invité » |

**UX-14 · Partout — vouvoiement résiduel et fenêtres de confirmation génériques**

L'app tutoie partout, sauf ici (relevé dans le code) :

| Où | Texte actuel |
|---|---|
| `QuitGameDialog.tsx` | « Vous ne pourrez revenir qu'avec le lien du salon » |
| Réglages, catégories, import | « Êtes-vous sûr de vouloir… ? Cette action est irréversible » |
| `QuestionEditor.tsx` | « Essayez de modifier votre recherche ou vos filtres » |
| `RoomPlayersPanel.tsx` (l. 72), `RoomJoiner.tsx` | « Votre nom » |
| `RoomCreator.tsx` | « Vous devez définir votre nom pour démarrer » |
| `RoomConfigPanel.tsx` | « Vous êtes déjà {n} » |
| `YouTubePlayer.tsx` | « Vous pouvez quand même répondre » |
| `Game.tsx` (l. 1516) | « Votre réponse sera renvoyée » |
| `GameAnnouncer.tsx` (lecteurs d'écran) | « Votre réponse est correcte », « Vous n'avez pas répondu » |
| `useRoomSocket.ts` (l. 293) | « Assurez-vous que le serveur backend est démarré (port 3001) », un message de développeur montré au joueur |

Les fenêtres de confirmation posent aussi problème :
- Elles portent toutes un emoji ⚠️.
- Le bouton destructif change de couleur d'une fenêtre à l'autre : jaune pour « Retirer » et « Réinitialiser » (`ux-salon-exclure`, `ux-reglages-reinit`), saumon pour « Quitter » (`ux-jeu-quitter`).

**Correction** :
- Tutoyer partout.
- Mettre l'action dans le titre et dans le bouton (« Réinitialiser les réglages ? » / « Réinitialiser » / « Garder »).
- Dire ce qui est perdu au lieu de « irréversible ».
- Une seule couleur pour le danger (`--danger`), une icône lucide à la place de l'emoji.
- Remplacer le message serveur par « Impossible de joindre le jeu. Vérifie ta connexion. [Réessayer] ».

La fenêtre « Retirer ce joueur ? » est le bon modèle de texte : « Malik quitte le salon et ne pourra pas revenir dans cette soirée avec cet appareil », avec les boutons « Garder » et « Retirer ».

**UX-15 · Partout — cinq façons de montrer un choix** *(complète P2-16)*
- **Problème** :
  - Les cartes de format ont une bordure rose.
  - Les contrôles segmentés du salon ont une surface à peine plus claire : en pratique, seule la graisse distingue l'option choisie.
  - Les thèmes ont une coche violette.
  - Les pièces du Profil ont une bordure rose et une coche verte.
  - Apparence a un fond rose plein.
  - S'y ajoute la pastille thème et réglages de l'en-tête, teintée rose avec un halo : elle se lit comme un bouton principal.
- **Correction** : un seul style « choisi » (surface 2, bordure forte, coche) appliqué partout, et une pastille d'en-tête neutre.

**UX-16 · Compte — les erreurs du formulaire sont mal placées**
- **Écran** : `ux-compte-vide`, `ux-compte-mdp-court`, `ux-compte-pseudo-pris`, `ux-connexion-ratee`.
- **Problème** :
  - « Ce pseudo est déjà pris » s'affiche sous le champ du mot de passe, pas sous le pseudo.
  - Le mot de passe est vidé après cette erreur, alors qu'il était valide : il faut le retaper.
  - Un formulaire vide ne signale que le pseudo ; on découvre l'erreur du mot de passe au clic suivant.
  - La connexion ratée dit bien « Pseudo ou mot de passe incorrect. ».
- **Correction** :
  - Chaque erreur sous son champ, avec `aria-invalid` et `aria-describedby`.
  - Garder le mot de passe après une erreur de pseudo.
  - Signaler toutes les erreurs d'un coup.

**UX-17 · Salon — équipes**
- **Écran** : `ux-salon-equipes`.
- **Problème** :
  - L'équipe « Rose » prend la couleur d'action. Sa carte, sélectionnée et rose, se confond avec un bouton.
  - Les cartes d'équipe listent les membres avec des emojis 🎮, comme l'invitation (P2-11).
  - En mobile, le segmenté « Chacun pour soi · 2 · 3 · 4 équipes » s'écrase sur trois lignes, et « Places » renvoie « 20 » à la ligne.
- **Correction** :
  - Couleurs d'équipe prises hors du rose d'action (violet, cyan, ambre, vert).
  - Têtes de chibi à la place des emojis.
  - Un sélecteur « − 12 + » pour Places, une grille 2 × 2 pour Équipes.

**UX-18 · Accueil — la moitié droite ne sert à rien**
- **Problème** :
  - Le logo dans ses cercles occupe environ 45 % du premier écran en bureau.
  - Le texte indicatif « K 7 Q F 2 M » espacé ressemble à un code déjà saisi.
  - Dans les cartes de format, « ≈ 5 min » tombe seul sur une ligne.
- **Correction** :
  - Mettre là le chibi du joueur sur sa scène (ou l'Invité), ou les parties publiques en direct.
  - Texte indicatif « Code à 6 lettres ».
  - Cartes de format en « 10 extraits · 5 min », sans le « 20 s ».

**UX-19 · Salon — invitation peu pratique en groupe**
- **Problème** :
  - Le QR fait 180 px dans une colonne latérale.
  - Le code est affiché deux fois : dans le titre « Salon VGVA9F » et dans la carte.
  - La colonne « Joueurs » est vide aux deux tiers, à côté d'une colonne de réglages qui déborde.
  - Les titres de carte n'ont pas la même taille : « Inviter » est plus petit que « Joueurs » et « La partie ».
- **Correction** :
  - « Afficher le QR en grand », en plein écran.
  - Le code une seule fois, dans la carte.
  - Deux colonnes : Inviter et Joueurs, puis La partie.

**UX-20 · Lecteurs d'écran — l'annonce de fin compare des points à un nombre d'extraits**
- **Problème** : `GameAnnouncer.tsx` (l. 76) annonce « Partie terminée. Votre score : ${score} sur ${totalQuestions} ». Le score est en points, donc un joueur entend « Votre score : 309 sur 5 ».
- **Correction** : « Partie terminée. Tu finis 2e avec 309 points. »

**UX-21 · « J'anime » — l'écran de l'animateur est vide**
- **Écran** : `ux-jeu-animateur`.
- **Problème** :
  - Une carte centrée (la réponse, « 11 s · 0 sur 2 ont trouvé », Pause, Révéler) au milieu d'un écran vide.
  - Ni la scène, ni le classement, ni la liste de qui a trouvé.
  - L'animateur, qui mène la soirée, a moins d'information que les joueurs.
- **Correction** : garder la scène et le classement, et ajouter sous la réponse la liste « a trouvé / cherche encore » par joueur.

### P3

- **UX-22 · Accueil** : « Rejoindre » s'active dès 2 lettres et mène à la page d'erreur. Activer le bouton à 6 caractères, ou dire « Il manque 4 lettres ».
- **UX-23 · Route inconnue** : `/nimporte-quoi` renvoie à l'accueil sans rien dire. Une page « Cette page n'existe pas », avec « Retour à l'accueil ».
- **UX-24 · Import** : une URL invalide donne un toast « URL YouTube invalide », loin du champ. Mettre le message sous le champ, avec un exemple d'adresse.
- **UX-25 · Vote « Passer »** : le classement montre « Veut passer » sur la ligne du joueur (`ux-jeu-vote-passer`), mais pas combien il en faut. Ajouter « 1 sur 3 veut passer ».
- **UX-26 · Pause** : la carte de pause, claire (« Le chrono est arrêté pour tout le monde »), recouvre un second bouton « Reprendre » resté actif derrière le voile. Masquer le contrôle d'en dessous (`inert`), sinon les lecteurs d'écran en annoncent deux.
- **UX-27 · Révélation** : 6 réactions sur deux lignes en mobile. En garder 3 ou 4, sur une ligne.
- **UX-28 · Fenêtre du nom** : pendant une « Partie rapide », elle propose aussi « J'ai un compte » et « Créer un compte ». Garder un seul lien discret, « J'ai un compte ».
- **UX-29 · Pied de page** : « IozyTest · version 1.0.0 · b6bb487 » sur chaque écran, invitation comprise. À mettre dans les Réglages.
- **UX-30 · Podium** : « 1ER », « 2E » en capitales. Écrire « 1er », « 2e ».
- **UX-31 · Profil** :
  - une mini-tête du chibi en haut à droite de la scène, qui montre déjà le chibi : à retirer ;
  - les statistiques (Parties, Victoires, Trouvés, Record) flottent hors de la carte : à y intégrer.
- **UX-32 · Jeu (bureau)** : un bandeau logo de 48 px au-dessus de la barre de jeu. Le mettre dans la barre ou le retirer.
- **UX-33 · Éditeur** : des textes indicatifs se lisent comme des valeurs (Année « 2017 », « Ex. Attack on Titan » sur une chanson). Écrire « ex. 1987 » et un exemple selon la catégorie.

### Ce qui marche, côté expérience

- **Suppression dans l'éditeur** : pas de « Êtes-vous sûr ? ». L'extrait part à la corbeille pour 30 jours, et le toast propose « Annuler », qui le remet bien. C'est le bon modèle à étendre aux catégories et à l'import.
- **Retirer un joueur** : le titre est une question, la conséquence est dite avec le nom (« Malik quitte le salon et ne pourra pas revenir… »), et les boutons disent l'action (« Garder », « Retirer »).
- **Salon public** : il apparaît aussitôt sur l'accueil des autres, avec un résumé utile (« Attend des joueurs · Rapidité · 5 extraits · 5 thèmes · 1/12 »).
- **Pause** : l'état est clair et partagé (« Le chrono est arrêté pour tout le monde »).
- **Recherche sans résultat dans l'éditeur** : le compteur dit « 0 question sur 38 totales » et un bouton efface la recherche. Seul le texte, au vouvoiement, est à reprendre (UX-14).
- **Accueil sous API lente** : la page s'affiche tout de suite, sans écran blanc ni sauts de mise en page.

---

## Ce qui marche bien

- **Focus visible partout** : un contour rose de 2 à 3 px sur chaque élément atteint au clavier, et les fenêtres gardent le focus et se ferment à Échap.
- **Mouvement réduit respecté** : sous `prefers-reduced-motion`, le paquet est déjà ouvert, comme la charte le prévoit.
- **Chibis fidèles à leur charte** : trois expressions, pas de symbole manga, `happy` quand le joueur trouve ou monte sur le podium, liseré vert « Trouvé ! » fait par le moteur. Les décors ne passent par aucun filtre de couleur.
- **États vides et erreurs bien écrits** : « Aucun salon public pour l'instant. Ouvre le tien… », « Aucun pour l'instant : finis une partie pour décrocher le premier », « Le salon a peut-être fermé, ou une lettre a glissé ». La page d'invitation (« Audit UI t'invite à un blindtest ») est claire et chaleureuse.
- **Essayer avant d'avoir** : une pièce non tirée s'essaie sur la scène, avec « Il te manque 400 éclats pour l'avoir » et « Revenir ».
- **Zoom 200 %** : aucun débordement horizontal sur l'accueil, le Profil et les Réglages.
- **Thème clair** : cohérent, mêmes rôles, et l'onglet actif passe en encre sombre.
- **axe-core** : aucune erreur sur l'accueil, le Profil (invité et connecté), les Réglages, l'écran du salon, les ateliers et l'édition d'une question.
- **Fin de partie** : « Les moments » (éclair, remontée, personne n'a trouvé) et la carte de progression donnent une vraie conclusion à la partie.

## Problèmes de fond

1. **Le rose fait trop de choses** (P2-16, P2-6, P1-5) : l'accent sert d'état choisi par défaut. C'est une règle à poser dans `src/CLAUDE.md` (« choisi = neutre, action = rose »), plus qu'une série de retouches.
2. **Les écrans de jeu n'ont pas de structure de page** (P1-7) : ils sont hors de la coquille, et donc hors des repères qu'elle pose.
3. **Le mobile est vérifié écran par écran, mais pas les tableaux ni les compteurs** (P1-4, P2-18) : il manque une règle « pas de largeur fixe sous 600 px » pour les tableaux.
4. **Les messages techniques arrivent jusqu'au joueur** (P1-6, toasts « Erreur : … ») : toute erreur socket affichée devrait passer par une table de messages en français courant.

## Ordre de correction proposé

1. **P1-1** l'indice (une ligne de CSS), **P1-5** les toasts, **P2-6** et **P2-7** les contrastes : `/impeccable polish`.
2. **P1-2** les paquets et **P1-6** le faux message d'erreur : de la logique, avec un test chacun.
3. **P1-3** le salon (bouton collant, réglages repliés) : `/impeccable distill`.
4. **P1-4** et **P2-18**, le mobile : `/impeccable adapt`.
5. **P1-7** et **P2-1** à **P2-5**, l'accessibilité structurelle : `/impeccable harden`.
6. **P2-9** à **P2-16**, le jeu et le Profil (dont la question des invités identiques, qui est un choix de design) : `/impeccable critique` sur la scène et la cabine, puis `/impeccable clarify` pour les libellés.
7. **UX-1**, **UX-2** et **UX-3** (salon et projection) : `/impeccable distill` puis `/impeccable shape` sur le mode télé.
8. **UX-13** et **UX-14** (vocabulaire, tutoiement, fenêtres de confirmation) : `/impeccable clarify`, en une passe sur tout `src/`.
9. **UX-5**, **UX-6**, **UX-11** (attente, essai raté, fin de l'invité) : `/impeccable delight`, dans les limites de la charte des avatars.
10. Les P3, puis `/impeccable polish` pour finir.

## Ce qui n'a pas été vérifié

- **Lecture des médias** : le Chromium headless n'a pas les codecs de YouTube (« YouTube Player Error: 5 ») ; ni le son ni la vidéo n'ont été vus jouer. Le cadran et la révélation ont été vus, mais pas la synchronisation avec la musique.
- **Performance** : rien de mesuré (Lighthouse, poids des images de chibis et de décors, fluidité des animations). Les lueurs floutées (`filter: blur(60px)` sur trois disques de 40 vmax) et les recolorations de chibis en canvas mériteraient une mesure sur un téléphone d'entrée de gamme.
- **Vrais appareils et vrais lecteurs d'écran** : tout est en émulation (viewport mobile, tactile simulé). Rien n'a été écouté avec NVDA, VoiceOver ou TalkBack, et les gestes réels (balayage, glisser des curseurs du salon) n'ont pas été essayés.
- **Mode production** : en développement, la banque est ouverte à tous, donc un invité voit l'onglet « Éditeur » et les réponses. Le code (`navItems.ts`, `editorOnly`) le cache en production, mais ça n'a pas été vu dans un build. Le faux « Session invalide » (P1-6) peut venir du double effet de `StrictMode`, propre au mode dev.
- **Écrans non parcourus** : l'atelier des avatars (seulement en capture), l'arrivée en cours de partie, l'écran télé relié pendant une partie (seul l'appairage est vu), une partie de 10 ou 20 extraits, la révélation par l'animateur, l'ouverture complète d'un paquet animé (seule la version sous mouvement réduit a été vue jusqu'aux cartes), le thème clair de l'éditeur et du Profil connecté, et les fenêtres de l'écran Utilisateurs (renommer, mot de passe, supprimer).
- **Coupure réseau** : `setOffline` de Playwright n'a pas coupé le WebSocket déjà ouvert. Le bandeau « Connexion perdue — reconnexion en cours… » existe dans le code (`Game.tsx`, l. 1516), mais il n'a pas été vu. Le test ne prouve rien dans un sens ni dans l'autre.
- **Survol** : vu sur l'accueil seulement (cartes de format, bouton principal).
- **Contrastes non textuels** (WCAG 1.4.11) : bordures de champs, curseurs et anneau du chrono non mesurés au cas par cas.

## Effets de bord de l'audit sur les données locales

- Un compte de test « Audit UI » a été créé puis passé admin pour voir Utilisateurs et l'Atelier des skins. Il a été **supprimé** à la fin, avec sa session et les deux soirées de ses parties (salons `JDUQZ7` et `4LH62F`). `data/accounts.json` et `data/evenings.json` sont revenus à leur contenu d'avant.
- **Liens signalés** : les erreurs de lecture du headless ont signalé des vidéos comme « à réparer ». Quatre ont été remises à « ok » (Take On Me, My Heart Will Go On, Uptown Funk, One Piece). Il reste deux signalements dans `data/link-checks.json` : **Tetris** et **Zelda**. L'un des deux existait avant l'audit (le compteur montrait 1) ; l'autre vient probablement de l'audit. À vérifier dans l'éditeur, « Liens à réparer ».
- **Seconde passe** : la suppression puis « Annuler » dans l'éditeur ont réécrit « Never Gonna Give You Up » en fin de liste, avec `updatedAt` et une catégorie en tableau. `data/questions.json` a été remis au contenu du commit `b6bb487` (il ne reste qu'une différence de fins de ligne, déjà présente avant l'audit). Le salon de test (`VGVA9F`) n'a pas fini sa partie : aucune soirée enregistrée. `data/link-checks.json` a été restauré après chaque partie.
- `data/extract-stats.json` a reçu les statistiques de ces deux parties (temps de réponse par extrait). Elles n'ont pas été retirées.

Captures et journaux (provisoires) : `C:\Users\rchar\AppData\Local\Temp\claude\s\217919710290\scratchpad\shots\` et `…\scratchpad\*.log`.

## Suivi des corrections (2026-12-09, non commité)

Tout est corrigé, sauf ce qui suit.

- **UX-4 / P2-10, invités identiques** : non corrigé, par choix. Le propriétaire garde l'« Invité » gris, qui incite à créer un compte.
- **UX-10, habillage YouTube à la révélation** : fait le 2026-12-09. Un voile transparent couvre le lecteur : la souris ne le survole plus, donc ni partage ni « Plus de vidéos ». Une carte IozyTest opaque, « La réponse » et le titre, recouvre le bandeau du haut de YouTube (`revealShield`, `revealCard`).
- **UX-9, menu « … »** : fait le 2026-12-09. Sous 1024 px, « Son » reste seul et un menu « … » propose « Inviter des joueurs », « Mettre en pause » (hôte) et « Quitter la partie ». Le bandeau du classement sur mobile défile au lieu de couper les noms à une lettre.
- **UX-5, scène des chibis dans le salon de l'invité** : faite le 2026-12-09. La Troupe de la partie, en pose neutre, sous l'attente, se remplit à chaque arrivée. Puis les règles en deux lignes, les joueurs, « Tester le son » en action principale et « Quitter le salon » en lien.
- **P2-14** : fait le 2026-12-09. Le titre est « Skins de X », et les skins sont rangés en « Couleurs » et « Tenues » (une tenue repeinte porte `outfit` dans le manifeste ; une seule grille le temps qu'il se charge).
- **« Joueur invité »**, le nom donné à un joueur effacé d'une soirée : la valeur est stockée côté serveur et dans `eveningService`, elle n'a pas été renommée.
- **Couleur de l'équipe « Rose »** : gardée. Seule la carte de l'équipe choisie est neutre.

**Vérifié dans un navigateur headless** (1 280 × 900 et 390 × 844) :
- accueil, page 404, fenêtre de réinitialisation des réglages, Profil en mobile ;
- salon de l'hôte : « Lancer » est visible sans défiler ;
- salon de l'invité : plus de toast « Session invalide » ;
- partie en bureau et en mobile : bandeau de classement, texte indicatif selon le thème ;
- fin de partie en mobile : plus de débordement.

**Vérifié ensuite dans le navigateur** :
- l'essai raté : le chibi fait la moue, le champ affiche « Pas ça. Encore 2 essais. » ;
- la pause : au clavier, seul « Reprendre » est atteignable ;
- « J'anime » : « Réponse cachée », le bouton « Voir la réponse », et la liste « cherche encore » par joueur ;
- le thème clair : accueil, Profil, éditeur, Réglages, 404, salon, jeu et révélation ;
- l'invitation et « Rejoindre » disent aussi « tous les thèmes » (P3-7).

**Non vérifié dans un navigateur** : un paquet fermé sans le toucher. Il faudrait un compte qui a un paquet en attente ; le cas est couvert par un test unitaire.

`src/CLAUDE.md` est à jour : coquille, salon, `ConfirmDialog`, groupes de choix au clavier, et le chat de partie, qui remplace les réactions le 2026-12-09.
