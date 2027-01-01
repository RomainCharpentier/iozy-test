# Charte graphique d'IozyTest — « Néon maîtrisé »

IozyTest a sa propre charte, plus colorée et plus vivante que celle des autres apps Iozy, mais posée : une seule couleur d'action, des lueurs qui dérivent lentement au lieu de clignoter, deux modes (sombre par défaut, clair) avec les mêmes rôles. Les maquettes validées sont sur le canevas « IozyTest — charte colorée » (piste A v2).

## Le nom

**IozyTest** dans les textes, les titres de page et les `aria-label`. Dans la marque (logo, en-tête, bandeau de jeu), le mot s'écrit en minuscules, **iozy** en encre et **test** en accent : dans Plus Jakarta Sans, le « I » capitale se lit « l ». « Blindtest » reste le nom du *genre* dans les textes (« le blindtest entre amis »), jamais celui de l'app.

Ce qui ne change pas de nom : les clés `localStorage` (`blindtest-settings`, `blindtest-player-id`, `blindtest-session-token:*`) — les renommer réinitialiserait profils et réglages de tous les joueurs — et les identifiants d'hébergement (`render.yaml`, URL Railway).

## Le logo « Onde »

Une tuile carrée arrondie au dégradé rose → violet, quatre barres d'égaliseur dedans (l'écoute). Lisible à 16 px. Le même dessin à plusieurs endroits, à retoucher ensemble :

- `LogoMark` dans `src/components/common/Logo.tsx` : SVG en ligne, suit le thème choisi dans l'app (`--brand-from`, `--brand-to`, `--brand-ink`) ;
- `public/favicon.svg` : suit le thème du système ;
- `public/logo.svg` : icône d'installation, couleurs du mode sombre figées ;
- `public/apple-touch-icon.png` (180 × 180, tuile pleine : l'iPhone arrondit lui-même) et `public/partage.jpg` (1200 × 630, aperçu d'un lien) : tirés du même dessin.

## Couleurs

Valeurs dans `src/styles/charte.css`. Le clair est une pénombre lavande, sans blanc pur (2026-12-21 : le blanc fatiguait les yeux et jurait avec le néon ; 2027-01-01 : assombrie d'un cran et lueurs doublées, « trop blanc » encore). Texte vérifié en WCAG AA (≥ 4,5:1) sur le fond, la surface et la surface 2 de chaque mode.

| Rôle | Sombre | Clair | Usage |
| --- | --- | --- | --- |
| Fond | `#0E0F1F` | `#CBC5DE` | le fond de page, sous les lueurs |
| Surface | `#171930` | `#DAD5E9` | cartes, barre de jeu |
| Surface 2 | `#20233F` | `#BEB6D6` | survol, élément choisi, pistes vides |
| Champ (`--field-surface`) | `#0E0F1F` | `#E8E4F2` | champs de saisie et cases à cocher |
| Texte | `#EEF0FF` | `#16172E` | |
| Texte discret | `#A9ADCF` | `#36385A` | sous-titres, libellés |
| **Action (rose)** | `#FF5C9A` (encre `#0E0F1F`) | `#8F0E40` (encre blanche) | la seule couleur d'action : « Créer un salon », « Lancer », score, focus |
| Cyan | `#4FD8E8` | `#054650` | minuteur, question en cours |
| Violet | `#A993FF` | `#4325B0` | thèmes, avatars |
| Ambre | `#FFCF5C` | `#573B00` | avertissement |
| Vert (juste) | `#8FE388` | `#174D20` | bonne réponse |
| Rouge (faux) | `#FF8A8A` | `#8A1510` | mauvaise réponse, erreur |

Règles :

- **Une seule couleur d'action.** Les boutons secondaires, la barre du haut de la partie et « Passer » restent neutres (surface + ligne).
- Les tons (`--tone-cyan`, `--tone-violet`…) servent aux thèmes et aux états, jamais à un deuxième bouton principal.
- **Choisi = neutre, action = rose.** Un état choisi (segment, onglet, carte de format, chip, tuile) prend la surface 2 et la ligne forte (`--iozy-surface2`, `--iozy-line-strong`), avec une graisse ou une coche, jamais l'aplat ni la bordure rose (`ds.chipActive` le fait). Le rose reste au bouton principal, au score et au focus.
- **Pas de couleur en dur** dans les composants : toujours un jeton (voir `src/CLAUDE.md`, « Charte »).

## Fond

Trois lueurs floues (rose en haut à droite, cyan à gauche, violet en bas) qui dérivent lentement (22 s), posées par `.ambient-glow` dans `index.html`, sous tout le contenu. Pas d'autre dégradé de fond.

## Typographie

Une seule famille, **Plus Jakarta Sans** (`@fontsource/plus-jakarta-sans`, auto-hébergée) : 800 pour les titres et les chiffres forts, 700 pour les boutons et libellés, 400 à 600 pour le texte. Chiffres à chasse fixe (`font-variant-numeric: tabular-nums`) pour le score, le minuteur et les compteurs.

## Formes

Rayons : 14 px pour les contrôles, 18 px pour les cartes, 22 px pour les grandes cartes, 26 px pour les panneaux, pastilles en `999px`. Bordures d'une ligne (`--iozy-line`), ombres douces ; l'ombre rose ne va qu'à l'action principale.

## Mouvement

Doux, jamais agressif. Tout s'arrête sous `prefers-reduced-motion`.

- **Lueurs du fond** : dérive lente, 22 s, en boucle.
- **Égaliseur** (`components/common/Equalizer`) : 1,6 s, barres décalées ; il bat tant que l'extrait joue.
- **Cadran d'écoute** (`components/media/Soundwave`) : l'anneau du minuteur se vide en continu (transition linéaire d'1 s par seconde), le halo respire (3,2 s), l'anneau passe au rose sous 5 s.
- **Entrées** : fondu et 10 px de montée, 0,6 s, décalées de 40 à 80 ms.
- **Apparition** (réponse, vidéo, cadran) : léger zoom de 96 % à 100 %, 0,45 s.
- **Survol** : levée de 2 px, 180 ms.
- **Danse** : au salon, dans « Personnaliser » et sur la télé pendant la partie, quand le joueur appuie sur « Danser » ; 1,6 s au plus, puis le personnage redevient immobile.
- **Ouverture d'un paquet** (Profil) : le seul moment théâtral. Une scène de nuit dans les deux thèmes : le sachet se déchire, puis une grande carte à la fois se retourne et la pièce entière prend la couleur de sa rareté (argent, cyan, ambre, les quatre tons pour une mythique). Le film holographique reste derrière le personnage : il ne change jamais ses couleurs. Rien ne clignote, et tout est déjà ouvert sous mouvement réduit.

Les `@keyframes` se définissent dans le module CSS qui les cite : un module renomme les noms d'animation qu'il référence.

## Où la charte se branche

- `src/main.tsx` charge la police, puis `iozykit/css/tokens.css`, **`src/styles/charte.css`** (qui redonne leur valeur aux rôles `--iozy-*`, avec les mêmes sélecteurs : il gagne), `iozykit/css/base.css` et `iozykit/css/components.css`.
- Le paquet `iozykit` (épinglé sur un tag dans `package.json`) ne fournit plus que des classes de composants (`iozy-btn`, `iozy-verre`, barres de navigation) et des règles globales (focus, survol, mouvement réduit). Ses couleurs et ses polices ne sont plus utilisées.
- `src/styles/design-tokens.scss` : les noms historiques de l'app (`--accent-primary`, `--bg-secondary`, `--text-secondary`, `--radius-md`…) sont des **alias** des `--iozy-*`, plus quelques dérivés par thème (accent foncé, teintes denses).
- Thèmes : clair sur `:root`, sombre sur `.dark-theme` ; `settingsService` pose `.dark-theme` / `.light-theme` sur `<html>`, `index.html` part en `dark-theme` (le défaut de l'app), et `public/theme.js` passe au clair avant la première image.
- Pour changer une couleur : `charte.css` (et ses dérivés dans `design-tokens.scss`), en revérifiant le contraste ; reporter la couleur dans `public/offline.html`, `public/manifest.json` et les `theme-color` d'`index.html` si c'est le fond, et refaire `src/pages/SettingsPage/accueil-*.webp` (l'accueil en 1440 × 900, réduit à 480 × 300).

## Les pièces propres à l'app

- **La coquille** (`components/layout/AppShell.tsx`, `navItems.ts`) : le même en-tête partout, partie comprise (marque, destinations, télé, son, réglages, compte), au site et au joueur ; deux capsules de verre flottantes ; en partie, la scène est encadrée dessous, à la même largeur ; le salon et la partie ont leur capsule dans le coin de la scène (`RoomBar` : chat, pause, quitter) ; dès 1280 px le chat est une colonne ouverte à côté de la scène, à deux ils font la largeur de l'en-tête ; destinations au pouce sous 1024 px, sauf dans un salon. Une seule largeur pour l'en-tête et tous les écrans : `--page-max` (106rem, `charte.css`). **De l'air** (2026-12-29, demande de Romain : « oppressant, tout est zoomé ») : marges, écart entre les blocs, intérieur des panneaux et hauteur des écrans viennent de `--page-edge`, `--page-gap`, `--panel-pad` et `--screen-h` (`AppShell.module.scss`), jamais d'une valeur en dur ; de 1024 à 1599 px, tout est à 90 %, les plus petits textes gardent 12 px. Hors coquille : `/ecran`, la télé.
- **La scène** (`components/common/Scene`) : un décor en grand (`public/decors/grand`, `wideStageOf`), des personnages debout sur son sol avec leur ombre, immobiles ; sombre dans les deux thèmes. Accueil, invitation, code inconnu, Profil.
- **Les primitives** (`components/common/`) : `SectionHeader`, `BackLink`, `IconPill`, `EmptyState`, `PlayerList`, `Equalizer`. Icônes `lucide-react` ; les emojis des thèmes sont du contenu et restent.
- **L'écran de jeu** : barre du haut neutre (progression en segments, chrono, score, actions en icônes), cadran d'écoute au centre pendant le guess, vidéo réponse en 16:9 puis la carte de résultat (verdict, bonne réponse, compte à rebours de la question suivante).

## Ce qui reste à faire

- L'intérieur de l'éditeur (liste, formulaire, gestionnaire de catégories), le salon et le podium suivent les nouvelles couleurs par les jetons mais gardent leur mise en page : à repasser sur la charte dans un lot dédié.
- `styles/index.scss` ne garde que les règles de base (`*`, `body`, champs, `#root`) : les 4 400 lignes de classes mortes sont retirées (2026-12-22).
