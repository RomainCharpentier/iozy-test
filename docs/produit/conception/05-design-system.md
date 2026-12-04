# 05 - Design system

Le système de la charte « Néon maîtrisé » ([docs/CHARTE.md](../../CHARTE.md), valeurs dans `src/styles/charte.css`) prolongé pour les écrans de ce dossier. **L'identité ne change pas** : mêmes couleurs, même police (Plus Jakarta Sans), mêmes rayons, une seule couleur d'action. Ce qui s'ajoute : des composants de jeu, une échelle pour la télé, une grammaire des états, des règles de mouvement et d'accessibilité écrites.

La version illustrée est [maquettes/design-system.html](../maquettes/design-system.html) (composants rendus en sombre et en clair, composants de jeu).

---

## 1. Principes

1. **Une action dominante par écran.** Le rose ne sert qu'à elle (« Partie rapide », « Lancer la partie », « Valider »). Tout le reste est neutre.
2. **L'état se dit trois fois.** Couleur, icône et mots : « Son vérifié » en vert avec un haut-parleur ; un essai raté éteint un point et écrit « Encore 2 essais ».
3. **Lisible au pouce et de loin.** Cibles de 44 px au moins sur téléphone ; sur la télé, le texte principal fait au moins 48 px.
4. **Le néon se mérite.** Lueurs, ombre rose et animations marquent les moments forts (trouver, gagner) ; un écran de réglage reste calme.
5. **Le jeu ne ment pas.** Aucune promesse que l'écran suivant ne tient ; aucune règle cachée qui change le score.

## 2. Couleurs

Les jetons existent déjà ; rien n'est ajouté. Ratios WCAG calculés le 2026-12-03 sur les valeurs de `charte.css` (luminance relative). Seuils AA : 4,5:1 pour le texte courant, 3:1 pour le grand texte et les éléments graphiques.

| Rôle | Jeton | Sombre | Ratios sur fond / surface / surface 2 | Clair | Ratios |
|---|---|---|---|---|---|
| Fond | `--iozy-bg` | #0E0F1F | — | #F6F5FC | — |
| Surface | `--iozy-surface` | #171930 | — | #FFFFFF | — |
| Surface 2 | `--iozy-surface2` | #20233F | — | #ECEBF7 | — |
| Texte | `--iozy-text` | #EEF0FF | 16,8 / 15,2 / 13,5 | #16172E | 16,2 / 17,6 / 14,9 |
| Texte discret | `--iozy-text-dim` | #A9ADCF | 8,6 / 7,9 / 7,0 | #55587A | 6,3 / 6,9 / 5,8 |
| Action | `--iozy-accent` | #FF5C9A | 6,6 / 6,0 / 5,3 | #C21A5E | 5,4 / 5,8 / 4,9 |
| Info, chrono | `--iozy-info` | #4FD8E8 | 11,1 / 10,1 / 9,0 | #0A6F7B | 5,4 / 5,9 / 5,0 |
| Cyan des thèmes | `--tone-cyan` | #4FD8E8 | 11,1 / 10,1 / 9,0 | #0A7C8A | 4,5 / 4,9 / **4,2** |
| Violet | `--tone-violet` | #A993FF | 7,5 / 6,8 / 6,0 | #6A4FE0 | 5,1 / 5,5 / 4,7 |
| Avertissement, indice | `--iozy-warn` | #FFCF5C | 12,9 / 11,8 / 10,4 | #8A5F00 | 5,2 / 5,6 / 4,8 |
| Juste, trouvé | `--iozy-ok` | #8FE388 | 12,2 / 11,1 / 9,8 | #2B7A36 | 4,9 / 5,3 / 4,5 |
| Faux, erreur | `--iozy-danger` | #FF8A8A | 8,4 / 7,6 / 6,7 | #B3261E | 6,0 / 6,5 / 5,5 |

**Un défaut** : `--tone-cyan` en mode clair fait 4,2:1 sur la surface 2. Aujourd'hui aucun texte n'est en défaut (vérifié : `Game.module.scss:365` l'emploie sur la surface blanche, 4,9:1 ; `HomeMenu.module.scss:102` sur un égaliseur, élément graphique). Mais les maquettes posent des badges et des compteurs cyan sur la surface 2. **Correctif : donner à `--tone-cyan` la valeur de `--iozy-info` en mode clair (#0A6F7B)**, déjà dans la charte et conforme partout. Question Q-15.

**À surveiller** : le vert clair sur la surface 2 est juste au seuil (4,5:1). Ne pas l'employer en dessous de 15 px.

**Emplois** : rose = l'action et le score de « toi » ; cyan = le temps (chrono, progression) et les barres de chiffres ; vert = trouvé, son vérifié ; rouge = raté, retiré, erreur ; ambre = indice, à vérifier, avertissement ; violet = thèmes et avatars. Un statut n'emprunte jamais la couleur d'un thème.

## 3. Typographie

| Style | Bureau et téléphone | Télé | Emploi |
|---|---|---|---|
| Affiche | 68 px / 800, interlettrage −3 % | 96 à 120 px | « On joue ? », « Léa gagne ! » |
| Titre 1 | 44 px / 800 | 72 px | Titre d'écran |
| Titre 2 | 24 px / 800 | 56 px | Titre de carte, réponse révélée sur téléphone |
| Titre 3 | 17 px / 800 | 34 px | Sous-partie |
| Texte | 15 px / 400 à 600 | 28 à 30 px | Courant |
| Petit | 13 px | 22 px, minimum à la télé | Méta, aides |
| Chiffres | `tabular-nums`, 800 | cadran de 200 px | Score, chrono, compteurs |

Les chiffres qui changent (score, chrono) sont toujours en chiffres tabulaires, pour ne pas faire danser la mise en page.

## 4. Espacements, rayons, marges

- **Espacements** : 4, 8, 12, 16, 24, 32, 40 px.
- **Rayons** (jetons existants) : 14 contrôles (`--iozy-radius-control`), 18 cartes (`--iozy-radius-card`), 22 grandes cartes (`--iozy-radius-card-lg`), 26 panneaux et feuilles (`--iozy-radius-sheet`), 99 pastilles.
- **Marges d'écran** : 40 px au bureau, 16 à 18 px sur téléphone, 64 px sur la télé (zone sûre des téléviseurs).
- **Largeur de contenu** : 1 200 px au plus au bureau.

## 5. Composants

### Ceux qui existent (iozykit et `components/common/`)

Boutons (principal, secondaire, fantôme, danger, petit), champs, segments, puces, cartes et verre, pastilles d'avatar, liste de joueurs, `EmptyState`, `SectionHeader`, `IconPill`, `Equalizer`. Les maquettes les reprennent tels quels.

### Ceux qu'ajoutent les maquettes

| Composant | Rôle | États | Où |
|---|---|---|---|
| **Essais** | Trois points sous le champ de réponse | plein, éteint (raté), coché (trouvé) | `manche-m-rate`, `manche-m-epuise` |
| **Fil « a trouvé »** | Annonce qui a trouvé, jamais quoi | entrée 240 ms, reste 2,5 s, empile 3 au plus | `manche-devinette`, `ecran-manche` |
| **Ligne de classement** | Joueur, état de la manche, points | cherche, trouvé · temps, essai raté, a passé, déconnecté | `manche-devinette` |
| **Cadran** | Chrono circulaire et égaliseur | normal, < 5 s (pulsation), indice débloqué | `manche-devinette`, `ecran-manche` |
| **Bandeau d'indice** | Annonce l'indice et son coût | à venir (« à 0:10 »), débloqué | `manche-m-indice` |
| **Pastille de son** | Dit qui entend | vérifié, en test, sans son, sur l'écran de salon | `salon-hote` |
| **Carte de format** | Express, Soirée, Marathon, Sur mesure | choisi, disponible | `lancement-accueil`, `salon-reglages` |
| **Couverture de pack** | Mosaïque des quatre premières vignettes (emojis en invité) | normale, à vérifier, invité (sans vignettes) | `packs-bibliotheque` |
| **Invitation** | Code lisible de loin, QR, lien | normal, copié | `salon-hote`, `ecran-attente` |
| **Moment** | Une ligne qui raconte la partie | éclair, personne, remontée, personnel | `fin-podium` |
| **Manette** | Écran téléphone quand la télé joue | saisie, trouvé, plus d'essai | `ecran-m-manette` |
| **Bande de classement** | Classement compact en bas de la révélation télé | — | `ecran-revelation` |

### Règles de construction

- Un composant de jeu reçoit son état du serveur ; il ne déduit rien seul (par exemple, le nombre d'essais restants vient de `game:guess-result`).
- Les textes d'état sont des phrases (« Encore 2 essais »), pas des codes (« 2/3 »).
- Toute couleur passe par un jeton ; aucune valeur en dur dans un module SCSS.

## 6. Grammaire des états

| État | Forme | Exemple |
|---|---|---|
| Première utilisation | Écran plein : explication et 1 à 3 entrées | `lancement-banque-vide`, `soirees-vide` |
| Chargement | Squelettes à la forme du contenu, jamais un rond qui tourne seul | `lancement-injoignable` |
| Succès | Retour immédiat sur place, confirmation discrète (« Enregistré il y a 2 s ») | `manche-m-trouve`, `packs-extrait` |
| Erreur récupérable | Bandeau ou message sous le champ, qui dit quoi faire | `lancement-m-code-faux`, `manche-m-illisible` |
| Avertissement | Bandeau ambre et une action | `packs-a-verifier` |
| Suppression | Corbeille et toast « Annuler » ; pas de « Êtes-vous sûr ? » | `packs-corbeille` |
| Conflit | Fenêtre de choix champ par champ | `packs-conflit` |
| Interruption, reprise | Feuille qui dit ce qui est gardé et combien de temps | `manche-m-coupure`, `lancement-m-reprise` |
| Indisponible | Action grisée avec la raison, jamais cachée sans un mot | `lancement-injoignable` |
| Droits | Bandeau cadenas qui dit qui peut faire quoi | `packs-m-lecture-seule` |

Exception à « pas de confirmation » : **retirer un joueur** d'un salon garde une confirmation, parce qu'on ne peut pas annuler pour lui ce qu'il a vu (`salon-m-retire`).

## 7. Mouvement

Les durées de la charte restent (`--duration-enter` 0,6 s, apparitions 0,45 s, survol 180 ms, `--ease-out-soft`). S'ajoutent :

| Moment | Mouvement |
|---|---|
| Réponse jugée | Le champ vire au vert ou au rouge en 160 ms ; vibration de 30 ms sur téléphone |
| « a trouvé » | Glisse en 240 ms, reste 2,5 s |
| Dernières 5 secondes | Le cadran pulse une fois par seconde |
| Podium | Monte marche par marche (3e, 2e, 1er), 1,2 s au total |
| Révélation | Fondu de la réponse en 300 ms ; les points comptent en 600 ms |

Sous `prefers-reduced-motion` : aucun déplacement, seulement des fondus de 120 ms ; la pulsation devient un changement de couleur ; la vibration reste (elle n'est pas visuelle).

## 8. Ce que le design system demande au code

| Changement | Effort | Lien |
|---|---|---|
| `--tone-cyan` clair = #0A6F7B | S (une ligne) | Q-15 |
| Échelle télé : une classe de contexte `.tv` qui multiplie les tailles de texte | S | N-03 |
| Composants de jeu dans `components/game/` (essais, fil, cadran, pastille de son, moment) | M, au fil de A-01, A-14, A-04 | F-05 |
| Couverture de pack | S | N-01 |
| Retirer `styles/index.scss` (3 800 lignes non référencées, signalé par la charte) | S | F-06 |

Le reste (contextes d'usage, accessibilité, clair et sombre) est dans [06](06-contextes-d-usage.md).
