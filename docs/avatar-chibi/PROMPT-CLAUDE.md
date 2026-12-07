# Mission : la collection d'avatars chibi d'IozyTest

> **À lire en entier avant toute action.** Ce fichier est le cahier des charges. Les images citées sont dans `images/`, les exemples dans `specification/`, les prompts de génération d'images dans `prompts-ia/` et la base technique dans `prototype/`.

![Schéma complet : du prompt au salon de 12 joueurs](images/01-schema-complet.png)

---

## 0. Comment lire ce kit

```
docs/avatar-chibi/
├── PROMPT-CLAUDE.md                  ← ce fichier (la mission)
├── README.md                         ← mode d'emploi pour Romain
├── images/
│   ├── 01-schema-complet.png         ← tout le système en un schéma
│   ├── 02-amq-tenues-annote.png      ← AnimeMusicQuiz : écran des tenues (inspiration)
│   ├── 03-amq-palettes-annote.png    ← AnimeMusicQuiz : couleurs d'une tenue (inspiration)
│   ├── 04-proportions-chibi.png      ← gabarit de proportions 2,5 à 3 têtes
│   ├── 05-pulsar-reference-portrait.png  ← qualité de rendu visée (lumière, encrage, couleurs)
│   ├── 06-pulsar-planche-directions.png  ← six univers déjà explorés
│   ├── 07-proto-recoloration.png     ← moteur v3 : recoloration multizone (vrai rendu)
│   ├── 08-proto-masques.png          ← moteur v3 : masques de zones (assets de test)
│   ├── 09-proto-lab.png              ← Avatar Lab v3
│   └── 10-proto-maquettes.png        ← maquettes UX v3 (à adapter au chibi)
├── specification/
│   ├── avatar-manifest.chibi.example.json   ← manifeste complet d'un avatar (schéma v4)
│   ├── player-config.example.json           ← configuration d'un joueur + format réseau
│   └── catalogue.example.json               ← index du catalogue, raretés, saisons
├── prompts-ia/
│   ├── PROMPTS-GENERATION.md         ← prompts exacts pour l'IA de génération d'images
│   └── FICHE-AVATAR.md               ← fiche à remplir pour chaque nouvel avatar
└── prototype/                        ← moteur v3 fonctionnel (recoloration OKLab, manifeste, Lab, 8 tests)
```

**Distinction obligatoire partout (code, UI, captures, rapports) :**

| Étiquette | Signification |
|---|---|
| **rendu moteur** | Image dessinée en direct par le moteur à partir d'un manifeste |
| **illustration de référence** | Image de direction artistique, pas un asset exploitable |
| **asset de test** | Asset dérivé automatiquement des références, en attendant la production |

---

## 1. Ton rôle

Tu travailles dans le dépôt IozyTest comme :

- directeur artistique et character designer (cohérence de la collection) ;
- product designer et UX designer (collection, personnalisation, progression) ;
- architecte frontend et développeur rendu 2D/animation web ;
- développeur fullstack responsable (API, persistance, tests, migration).

Tu respectes l'architecture, les conventions et les tests existants du dépôt. **Tout le code, les identifiants, les commentaires et les messages techniques sont en anglais ; tout ce que tu écris pour Romain est en français.**

---

## 2. Contexte : ce qui a été tenté, ce qui reste

| Itération | Idée | Résultat | Ce qu'on garde |
|---|---|---|---|
| v1 | Générateur de pièces SVG universelles | Visages génériques, cheveux en bandes, rendu « générateur d'avatars » | Moteur de couleur OKLab, registre versionné, tests |
| v2 | Étalon SVG dessiné + pipeline d'assets | Toujours loin de la référence ; 260 à 430 Ko par avatar | Séparation dessin / ingestion / moteur, validation stricte des assets |
| v3 | Illustration raster + masques de zones recolorés en OKLab | **Fonctionne** : fidélité totale, ombres conservées, 12 instances fluides | Tout le moteur (`prototype/`) |
| **v4 (cette mission)** | **Collection de chibis inspirée d'AnimeMusicQuiz**, rendus avec le moteur v3 | À construire | — |

Leçons à ne jamais oublier :

1. **Le code ne dessine pas les personnages.** Les illustrations viennent d'une IA de génération d'images ou d'un illustrateur ; le moteur les assemble et les recolore.
2. **La modularité universelle tue le dessin.** Chaque avatar est une création indépendante qui déclare ses propres options.
3. **L'identité dérive entre images générées.** Dans les références actuelles, le portrait porte un casque et la planche d'expressions un bandeau : c'est le premier risque du pipeline.

---

## 3. Vision produit : une collection de chibis, inspirée d'AnimeMusicQuiz

![AnimeMusicQuiz — tenues annotées](images/02-amq-tenues-annote.png)

![AnimeMusicQuiz — couleurs d'une tenue annotées](images/03-amq-palettes-annote.png)

> Les captures d'AnimeMusicQuiz servent à comprendre la **structure** du système, pas à copier un style, un personnage ou un élément graphique. Aucun asset, nom de personnage ou visuel d'AMQ ne doit apparaître dans IozyTest.

### 3.1 Ce qu'on reprend

- **Un seul format visuel : le chibi en pied**, utilisé partout (carte de collection, aperçu, salon, jeu, podium). Pas de buste à côté.
- **La hiérarchie Avatar → Tenue → Couleur → Poses.**
- **Des déclinaisons de couleur composées** : sur la capture 03, cheveux, yeux, vêtements et accents changent ensemble et restent harmonieux. Chez nous, elles sont produites **à l'exécution par recoloration**, avec une seule illustration par tenue, au lieu de 8 dessins.
- **La rareté portée par la tenue et par la palette**, avec des filtres (possédé, verrouillé, standard, saison, exclusive).
- **Les poses en jeu** : le chibi réagit (bonne réponse, mauvaise réponse, victoire, défaite).
- **Le crédit de l'artiste** sur chaque tenue.

### 3.2 Ce qu'on ne reprend pas

| Chez AMQ (d'après les captures) | Chez IozyTest | Pourquoi |
|---|---|---|
| Un seul teint de peau pour tous | **Peau = axe indépendant, toujours libre**, combinable avec toute palette | Représentation des joueurs |
| « Unavailable » : tenue perdue pour toujours | Une tenue limitée **revient** plus tard par une autre voie (rotation, défi, collection) | Pas de frustration fabriquée |
| « Avatar Bonus », « Skin Bonus » | **Aucun avantage en partie** ; au plus un bonus cosmétique (titre, fond) | Pas de « payer pour gagner » |
| Histoire de fond imposée | Pas de récit : nom de tenue, univers musical, crédit artiste | Le joueur s'approprie l'avatar |
| Style très kawaii (oreilles, grands yeux enfantins, poses mignonnes) | **Chibi IozyTest « kawaii modéré »** : 2,5 à 3 têtes, lumière néon, encrage vivant (section 4) | Identité propre, compatible avec la charte |

### 3.3 Le modèle de données

| Niveau | Définition | Exemple | Rareté possible |
|---|---|---|---|
| **Avatar** | Un personnage chibi, sa silhouette, son univers | `pulsar` (pop-électro, chignon + casque) | Débloqué par niveau, collection, saison |
| **Tenue** (`outfit`) | Une illustration dessinée + sa planche de poses + ses palettes | `studio`, `festival`, `hiver` | `standard`, `season`, `exclusive` |
| **Palette** | Un jeu de couleurs composé pour une tenue, appliqué par recoloration | `origin`, `glacier`, `aurore` | `standard`, `limited` |
| **Peau** | Teinte de peau libre, indépendante de la palette | 7 nuanciers + sélecteur libre | **Jamais verrouillée** |
| **Retouches d'identité** | Couleur des cheveux et des yeux, par-dessus la palette | `hair: #3a2a2e` | Libres (décision à valider, voir 11.2) |
| **Variante** | Option dessinée propre à une tenue | Motif lumineux du casque : égaliseur, onde, cœur | Par valeur |
| **Pose** | Image dessinée de la tenue dans une expression | `neutral`, `thinking`, `correct`, `wrong`, `victory`, `defeat`, `blink` | Poses bonus déblocables |
| **Animation / effet** | Mouvement du moteur + effet visuel | Saut de victoire + notes de musique | Effets exclusifs par tenue |
| **Présentation** | Fond de carte, cadre, titre | Cadre « Arc-en-néon », titre « Oreille absolue » | Progression, succès, saisons |

**Exemple complet de ce que possède un joueur :**

```json
{
  "avatar": "pulsar",
  "outfit": "studio",
  "palette": "glacier",
  "skin": "#8a5a44",
  "identity": { "hair": null, "eyes": "#c9822b" },
  "variants": { "ledMotif": "wave" },
  "presentation": { "frame": "neon-arc", "title": "perfect-pitch", "cardBackground": "studio-default" }
}
```

---

## 4. Direction artistique : la bible du chibi IozyTest

### 4.1 Proportions

![Proportions du chibi](images/04-proportions-chibi.png)

- **2,5 à 3 têtes de haut** ; la tête fait 33 à 40 % de la hauteur.
- Yeux grands mais **pas enfantins** : forme en amande, paupière marquée, regard qui exprime une attitude.
- Mains et pieds simplifiés mais lisibles (une pose de victoire doit se lire par les mains).
- **La silhouette de la coiffure est le premier signe de reconnaissance** : chaque avatar doit être identifiable en silhouette noire à 40 px.

### 4.2 Rendu (repris de Pulsar)

![Qualité de rendu visée](images/05-pulsar-reference-portrait.png)

| Élément | Règle | Comment le vérifier |
|---|---|---|
| Encrage | Trait brun-prune, jamais noir pur ; épais aux contours extérieurs et aux zones de contact, fin dans la lumière | Zoom 200 % dans le Lab |
| Ombres | Cel shading à 2 niveaux + dégradés doux sur la peau et les racines des cheveux | Recoloration peau claire ↔ foncée sans perte de modelé |
| Lumière | Principale chaude en haut à droite ; **contre-jour néon à gauche** dans un accent de la charte (rose `#FF5C9A`, cyan `#4FD8E8`, violet `#A993FF` ou ambre `#FFCF5C`) | Identique sur tous les avatars, côte à côte dans le Lab |
| Couleurs | 1 dominante + 1 accent de la charte + neutres sombres ; les zones recolorables peintes en **valeurs moyennes** | Palette extrême (noir, blanc) testée dans le Lab |
| Pose de base | 3/4 tourné vers la droite, attitude affirmée (jamais de face, raide, symétrique) | Revue artistique |
| Fond | Fond uni gris `#808080` à la génération ; les fonds de carte sont des assets séparés | Détourage propre |

### 4.3 Univers de la collection

![Six univers déjà explorés](images/06-pulsar-planche-directions.png)

Un seul **style de rendu** pour toute la collection ; la diversité vient des personnages, des morphologies, des univers musicaux et vestimentaires. Collection de lancement recommandée (8 avatars) :

| Avatar | Univers | Morphologie, expression de genre | Silhouette | Personnalisation propre | Réaction signature |
|---|---|---|---|---|---|
| Pulsar | Pop-électro | Féminine, mince | Chignon décoiffé + gros casque | Motif lumineux du casque | Hoche la tête en rythme |
| Groove | Hip-hop | Masculine, carrure moyenne | Casquette + boucles volumineuses | Casquettes, lunettes, créoles | Pointe le joueur, sourire en coin |
| Encre vive | Rock indé | Androgyne, cheveux mi-longs | Mèches en pointe + col relevé | Médiator, bracelets | Accord de guitare imaginaire |
| Souffle | Cosy, folk | Féminine, ronde | Longue chevelure ondulée + casque blanc | Pétales, foulard | Ferme les yeux, sourire doux |
| Bastion | Métal | Masculine, massive, barbe | Crête + épaules larges | Chaînes, peintures de scène | Cornes du diable, cri muet |
| Circuit | Futuriste | Neutre, crâne rasé d'un côté | Visière + col technique | Motif de visière, hologrammes | Visière qui s'allume |
| Orbit-7 | Robot DJ | Non humain | Tête-écran ronde + antennes | Couleur de coque, visages d'écran | L'écran affiche une onde qui monte |
| Maëstra | Élégant, classique | Féminine, 50 ans, cheveux argent | Chignon haut + longues boucles d'oreilles | Baguette de chef, broche | Salut de cheffe d'orchestre |

### 4.4 À éviter absolument

Chibi bébé (2 têtes), oreilles d'animal par défaut, poses sexualisées, visage de face symétrique, contour noir uniforme, fond intégré au personnage, texte ou logo, imitation d'un artiste nommé ou d'un personnage existant, éléments d'AnimeMusicQuiz.

---

## 5. Poses, réactions et animations en jeu

### 5.1 Poses obligatoires par tenue

| Pose (`id`) | Quand | Description à dessiner |
|---|---|---|
| `neutral` | Salon, attente, repos | Debout, détendu, attitude de l'avatar |
| `thinking` | Pendant l'écoute de l'extrait | Main au menton ou casque tenu, regard concentré |
| `correct` | Bonne réponse | Grand sourire, poing levé ou signe de victoire |
| `wrong` | Mauvaise réponse | Grimace, main sur le front, épaules basses |
| `victory` | Fin de partie, 1re place (et podium) | Pose triomphante propre à l'avatar |
| `defeat` | Fin de partie, hors podium | Affaissé mais pas misérable (rester sympathique) |
| `blink` | Clignement d'yeux | Identique à `neutral`, yeux fermés |

Poses bonus déblocables (exemples) : `confident`, `proud`, `bored`, `laugh`, `shocked`, pose de victoire alternative.

### 5.2 Correspondance événement → pose → mouvement

| Événement de jeu | Pose | Mouvement du moteur | Effet |
|---|---|---|---|
| Entrée dans le salon | `neutral` | Apparition (fondu + petit saut) | — |
| Extrait en cours | `thinking` | Respiration lente | Notes discrètes si l'avatar a un casque |
| Bonne réponse | `correct` | Saut (`hop`, 0,6 s) | Particules de l'accent de l'avatar |
| Mauvaise réponse | `wrong` | Secousse (`shake`, 0,5 s) | — |
| Série de 5 bonnes réponses | `correct` | Saut + halo | Effet de série (déblocable) |
| Fin de partie, 1re place | `victory` | Bond + rotation légère (`cheer`, 0,9 s) | Effet de victoire de la tenue |
| Fin de partie, autres | `defeat` ou `neutral` | Affaissement (`slump`) | — |
| Inactif 3 à 6 s | `blink` | 120 ms | — |

Règles :

- les réactions de 12 joueurs **se décalent de 60 à 90 ms** pour éviter l'effet de bloc ;
- `prefers-reduced-motion` : pas de saut, de secousse ni de particules ; seule la pose change ;
- une pose absente retombe sur sa pose de repli déclarée (`victory → correct → neutral`) et le Lab le signale.

### 5.3 Animation : deux niveaux

1. **Lancement** : poses dessinées + mouvements du moteur (transformations), comme dans le prototype (`animations` du manifeste, `AvatarView.play()`).
2. **Plus tard, pour les tenues premium** : squelette 2D (Rive ou Spine) sur les calques du chibi. **Ne pas l'implémenter maintenant** ; prévoir seulement un champ `rig` facultatif dans le schéma.

---

## 6. Progression, raretés, collection

| Rareté | Code | Comment on l'obtient | Retour possible |
|---|---|---|---|
| Standard | `standard` | Débloqué au départ ou par niveau de compte | Toujours disponible |
| Collection | `collection` | En complétant une collection thématique (ex. 10 manches « Opening » gagnées) | Toujours disponible |
| Saison | `season` | Pendant une saison (paliers) | Revient lors d'une saison « rétro » ou par défi |
| Exclusive | `exclusive` | Événement, succès difficile | Revient par un défi équivalent |
| Limitée (palette) | `limited` | Palette de saison d'une tenue standard | Revient dans la boutique de rotation |

Règles anti-frustration :

1. 3 avatars complets au départ (tenue `standard` + 3 palettes chacun).
2. Chaque élément verrouillé affiche **sa condition exacte et la progression** (« 7/10 manches Opening gagnées »).
3. Aucun tirage aléatoire payant.
4. Pas de contenu perdu pour toujours.
5. **La rareté change l'accès, jamais la qualité** : une tenue standard est aussi belle qu'une exclusive.
6. Si le dépôt a déjà une économie (monnaie, tickets, niveaux), **l'audit d'abord** : adapte les coûts à l'existant au lieu d'en inventer une.

Sources de déblocage : niveau de compte, succès, maîtrise d'une catégorie musicale (opening, ending, ballade, rock…), séries, saisons, collections thématiques, défis propres à un avatar (« gagner 10 manches avec Pulsar » débloque sa 2e tenue).

---

## 7. Architecture technique

### 7.1 Choix de rendu (déjà décidé et prouvé)

**Illustrations raster (WebP) recolorées par masques de zones dans l'espace OKLab, cuites une fois par configuration, mises en cache, puis dessinées en Canvas 2D.** Les animations sont des transformations ; les effets d'interface (particules, halos, motifs lumineux) sont dessinés par une bibliothèque d'effets commune.

![Recoloration multizone du prototype](images/07-proto-recoloration.png)

![Masques de zones du prototype](images/08-proto-masques.png)

Le prototype (`prototype/`) contient :

| Fichier | Rôle | À faire |
|---|---|---|
| `src/recolor.js` | Recoloration OKLab par zones, pure (sans DOM) | Reprendre tel quel, déplacer dans un worker |
| `src/manifest.js` | Validation, résolution de configuration, format réseau (schéma v3) | Faire évoluer vers le schéma v4 (tenues, palettes, poses, rareté) |
| `src/renderer.js` | Chargement, cuisson en cache, réductions successives, effets, vues, boucle unique | Adapter au framework du dépôt, ajouter les nouveaux mouvements |
| `tools/make_test_asset.py` | Détourage et masques automatiques (assets de test) | Base du futur outil de masques |
| `test/` | 8 tests Node, dont la recoloration sur les vrais PNG | Garder et étendre |
| `lab/` | Avatar Lab v3 + maquettes | Faire évoluer (section 10) |

Lance `cd prototype && npm test && npm run lab` avant de commencer, et ouvre `prototype/out/avatar-lab-v3.html` pour voir le moteur fonctionner.

### 7.2 Schéma de manifeste v4

Exemple complet : `specification/avatar-manifest.chibi.example.json`. Points clés :

```json
{
  "schema": "iozytest.avatar/4",
  "id": "pulsar",
  "version": "1.0.0",
  "rendering": {
    "canvas": { "width": 1024, "height": 1536 },
    "framing": { "full": [0, 0, 1024, 1536], "head": [262, 150, 500, 500], "chip": [302, 210, 420, 420] },
    "lod": [ { "maxSize": 48, "framing": "chip" }, { "maxSize": 160, "framing": "head" }, { "maxSize": 100000, "framing": "full" } ]
  },
  "zones": { "skin": { "map": "0.g", "source": "#e3a27b" }, "hair": { "map": "0.r", "source": "#da8eab" } },
  "outfits": [ {
    "id": "studio", "rarity": "standard",
    "frames": { "neutral": { "base": "studio/neutral.webp", "zones": ["studio/neutral-zones-a.png", "studio/neutral-zones-b.png"] } },
    "palettes": [ { "id": "glacier", "rarity": "standard", "values": { "hair": "#f2eaf7", "outfitMain": "#3b2e78" } } ]
  } ],
  "poses": { "required": ["neutral", "thinking", "correct", "wrong", "victory", "defeat"], "fallback": { "victory": "correct", "defeat": "wrong", "thinking": "neutral" } }
}
```

Règles du schéma :

- **Masques dans les canaux RGB, alpha opaque.** Le navigateur prémultiplie l'alpha et efface les données RGB là où l'alpha vaut 0 ; c'est un bug réellement rencontré dans le prototype. La validation refuse `.a`.
- `source` = couleur réellement peinte dans la zone (médiane), calculée par l'outil d'import.
- `keepValue` (0 à 1) limite l'écart de valeur quand une palette va vers des teintes extrêmes.
- Identifiants d'avatar, de tenue, de palette, de pose et de variante **stables pour toujours** ; un renommage passe par `migrations`.
- Un champ inconnu est ignoré avec un avertissement, jamais une erreur bloquante côté client.

### 7.3 Configuration joueur, réseau, versions

Exemples : `specification/player-config.example.json`.

- **Stockage serveur** : la configuration active + 3 favoris par joueur.
- **Format réseau compact**, envoyé une fois à l'entrée dans le salon : `pulsar@1.0.0/studio/glacier|skin=8a5a44,eyes=c9822b,ledMotif=wave` (moins de 160 octets).
- **Les réactions ne transitent pas** : elles découlent des événements de jeu existants (bonne ou mauvaise réponse, fin de partie) ; chaque client choisit la pose.
- **Résolution tolérante** (déjà implémentée et testée dans `manifest.js`) : élément retiré → défaut ; élément verrouillé → défaut + avertissement ; client en retard d'une version → il affiche ce qu'il connaît.

### 7.4 Budgets de performance

| Poste | Cible | Mesuré dans le prototype (bureau) |
|---|---|---|
| Recoloration d'une pose, source 1024 × 1536 | < 150 ms, dans un worker | Non mesuré (300 px : < 60 ms) |
| Dessin de 12 avatars animés | < 2 ms par image sur mobile moyen | 0,8 ms pour 60 vues (Chrome bureau) |
| Mémoire, 12 avatars en jeu | < 30 Mo de bitmaps | 6,4 Mo pour 35 cuissons (300 px) |
| Poids réseau, une tenue complète (7 poses) | < 1,5 Mo en WebP | Non mesuré |
| Premier affichage du salon | Avatars visibles < 1 s (pose `neutral` d'abord, autres poses en arrière-plan) | Non mesuré |

Stratégie : charger d'abord `neutral` en 512 px ; recolorer en worker (`OffscreenCanvas`) ; cuire les autres poses pendant le temps libre ; cache LRU par (avatar, tenue, palette, peau, pose, taille).

---

## 8. Pipeline de production des assets

Romain fait produire les images par une IA de génération externe avec les prompts de `prompts-ia/PROMPTS-GENERATION.md`. **Tu ne génères aucune illustration et tu ne remplaces jamais une illustration manquante par un dessin SVG ou procédural.** Tu développes les outils qui transforment ces images en assets validés.

| # | Étape | Qui | Automatisable | Sortie |
|---|---|---|---|---|
| 1 | Fiche avatar (`prompts-ia/FICHE-AVATAR.md`) | Romain | Non | 1 page |
| 2 | Illustration de base de la tenue, pose `neutral` | IA + choix humain | Partiellement | PNG 1024 × 1536 (ou 2048 × 3072), fond `#808080` |
| 3 | Poses par **édition** de la base (jamais regénération) | IA à référence | Partiellement | 6 PNG alignés |
| 4 | Contrôle d'identité et d'alignement | Outil + Romain | **Oui** : différence hors visage et bras | Rapport |
| 5 | Détourage + décontamination des bords | Outil | Oui (BiRefNet ou ToonOut) | PNG transparent |
| 6 | Masques de zones | Outil + correction au pinceau | Semi | 2 à 3 PNG de masques |
| 7 | Couleurs sources, manifeste | Outil | Oui | `manifest.json` |
| 8 | Palettes composées (6 à 8) | Romain dans le Lab | Non (choix artistique) | `palettes[]` |
| 9 | Export WebP 1024 + 512, recadrages | Outil | Oui | Dossier de tenue |
| 10 | Validation (schéma, couverture des masques, fuites, contraste clair/sombre, poids, captures 32/40/128/300) | CI + Lab | Oui | Rapport |
| 11 | Import au catalogue derrière un drapeau | Commande | Oui | Catalogue mis à jour |

---

## 9. UX/UI à concevoir et intégrer

![Maquettes du prototype v3 (buste) à adapter au chibi](images/10-proto-maquettes.png)

**Commence par l'audit de l'interface existante d'IozyTest** (composants, design system, navigation, état) et intègre ces écrans dans ses conventions. Charte « Néon maîtrisé » : fond `#0E0F1F`, surfaces `#171930` et `#20233F`, texte `#EEF0FF`, action `#FF5C9A`, accents cyan, violet, ambre ; thèmes clair et sombre ; mouvements doux.

| Écran | Contenu | Exigences |
|---|---|---|
| **Collection** | Bandeau ou grille des avatars ; filtres (possédés, verrouillés, rareté, univers, nouveautés, favoris) ; progression globale | Un avatar verrouillé reste visible et beau (désaturé + condition) |
| **Fiche avatar** | Grille des tenues (cartes chibi avec rareté), panneau latéral : chibi actif, poses cliquables, crédit artiste | Inspiré de la capture 02, avec notre charte |
| **Tenue → couleurs** | Grille des palettes de la tenue (vignettes recolorées par le moteur), puis peau et retouches d'identité | Inspiré de la capture 03 ; vignettes = rendu moteur, pas des images stockées |
| **Personnalisation** | Grand chibi, peau en tête, palettes, variantes, aléatoire harmonieux, réinitialiser, avant/après, 3 favoris, aperçu des poses et animations | Options générées depuis le manifeste ; rien de codé pour un avatar précis |
| **Salon de 12** | Chibis à 64–96 px en cadrage `head` ou `full` selon la place, état prêt/en attente | Silhouettes distinctes ; pose `neutral` + respiration |
| **Scène de jeu** | Rangée de chibis ; pose `thinking` pendant l'extrait, réactions à la révélation | Décalage entre joueurs ; mouvement réduit respecté |
| **Fin de partie** | Podium : 1er en `victory` (grand), 2e et 3e en `correct` ; autres en `defeat` | Effet de victoire de la tenue |
| **Profil** | Chibi en grand, cadre, titre, collection | Vitrine sociale |
| **Pastilles d'en-tête** | 32 et 40 px, cadrage `chip` | Lisibles en clair et en sombre |

---

## 10. Avatar Lab (outil interne)

![Avatar Lab v3](images/09-proto-lab.png)

À faire évoluer à partir de `prototype/lab/` :

- import d'un dossier d'avatar (manifeste + images), validation et liste des assets manquants ;
- navigation Avatar → Tenue → Palette → Peau → Pose ;
- **éditeur de palettes** : créer, nommer, classer en rareté et exporter les palettes d'une tenue ;
- inspection des zones (surimpression), **pinceau de correction des masques**, segmentation au clic ;
- **calque d'oignon** : superposer chaque pose à `neutral` et mesurer l'écart hors visage et bras ;
- lecture des animations et réactions, simulation d'une manche complète (salon → extrait → révélation → podium) ;
- 12 joueurs simultanés, compteurs (temps de cuisson, coût de dessin, mémoire) ;
- petites tailles 32 / 40 / 64 / 128 / 300 px, fonds clair, sombre et damier ;
- **silhouettes noires de toute la collection côte à côte** à 40 px ;
- export du manifeste et des captures de référence pour la non-régression.

---

## 11. Plan de travail

### 11.1 Ta première intervention (dans cet ordre)

1. **Audit du dépôt** : architecture, framework frontend, état, API, persistance, système d'avatars existant (anciennes versions incluses), économie et progression existantes, tests, scripts. Donne un résumé et les points de friction.
2. **Lance le prototype** (`prototype/`), lis ses tests et son code.
3. **Propose l'intégration** : où vivent le moteur, le catalogue, la configuration joueur, le Lab ; comment l'ancien système reste en place derrière un drapeau.
4. **Liste les décisions à valider** (11.2) avec ta recommandation pour chacune.
5. **Implémente la phase 1** seulement après validation de Romain.

### 11.2 Décisions à faire valider par Romain

| Décision | Recommandation par défaut |
|---|---|
| Niveau de « kawaii » | Modéré : 2,5 à 3 têtes, pas d'oreilles d'animal par défaut |
| Retouches d'identité par-dessus la palette | Peau libre toujours ; cheveux et yeux libres ; zones de tenue uniquement par palettes |
| Taille de la collection de lancement | 8 avatars, 1 tenue standard + 1 tenue débloquable chacun |
| Canevas des sources | 1024 × 1536 en jeu, master 2048 × 3072 archivé |
| Animation | Poses + mouvements du moteur ; squelette Rive ou Spine reporté |
| Économie | Réutiliser l'existante du dépôt |

### 11.3 Phases

| Phase | Contenu | Validation pour passer à la suite |
|---|---|---|
| 0 | Audit + plan d'intégration | Romain valide le plan |
| 1 | Moteur v4 intégré (schéma v4, worker, poses, mouvements), Lab v4, **avatar de test Pulsar** issu des assets actuels | 12 avatars de test en salon dans le budget de performance |
| 2 | Romain produit le trio (Pulsar chibi, Groove, Orbit-7) avec les prompts ; outillage d'import et de masques | **Validation artistique** : le trio donne envie de jouer |
| 3 | Écrans : collection, fiche, couleurs, personnalisation, salon, jeu, podium, profil, pastilles ; persistance et format réseau ; migration des anciennes configurations | Partie complète jouable à 12, thèmes clair et sombre, mobile |
| 4 | Progression et raretés, première saison, collection de 8 | Aucun écran de déblocage sans condition affichée |

---

## 12. Livrables attendus à chaque phase

1. Le code (moteur, API, UI, outils), dans les conventions du dépôt.
2. Les tests : unitaires (résolution, recoloration, validation), intégration (API, persistance), non-régression visuelle (captures de référence).
3. Le Lab mis à jour.
4. Des **captures du vrai rendu**, chacune étiquetée (rendu moteur / référence / asset de test).
5. La documentation (`README` du module, schéma du manifeste, procédure d'ajout d'un avatar).
6. Un bilan en français : ce qui est fait, ce qui ne l'est pas, les commandes réellement exécutées et leurs résultats, les risques.

---

## 13. Critères d'acceptation

### Artistiques (revue de Romain dans le Lab)

- [ ] Donne envie d'être choisi, au même niveau que les autres avatars de la collection.
- [ ] Reconnaissable en silhouette noire à 40 px parmi tous les autres.
- [ ] Respecte la bible : proportions, encrage, lumière néon, palette, attitude.
- [ ] Toutes les poses montrent **le même personnage** (coiffure, tenue, accessoires identiques).
- [ ] Chaque palette est harmonieuse ; peau de très claire à très foncée sans perte de modelé.
- [ ] Lisible en thème clair et sombre, sans halo de détourage.

### Techniques (automatiques)

- [ ] Manifeste v4 valide, sans asset manquant ; poses obligatoires présentes ou repli déclaré.
- [ ] Masques en RGB, alpha opaque ; couverture des zones = alpha à 2 % près.
- [ ] Recoloration identité : écart ≤ 2 niveaux par canal ; ordre des valeurs conservé ≥ 97 % ; encre quasi noire stable.
- [ ] Configuration réseau < 160 octets, aller-retour identique ; configurations anciennes résolues sans erreur.
- [ ] Écart d'alignement nul hors visage et bras entre `neutral` et chaque pose.
- [ ] Budgets de la section 7.4 respectés, mesurés sur mobile réel.
- [ ] `prefers-reduced-motion` respecté ; navigation clavier et textes alternatifs dans la collection et la personnalisation.

---

## 14. Interdits

- Dessiner un personnage en SVG ou par code « en attendant » les illustrations.
- Présenter un asset de test ou une référence comme un rendu de production.
- Copier un style, un personnage, un nom ou un élément d'AnimeMusicQuiz ou d'un artiste nommé.
- Verrouiller la couleur de peau ; créer du contenu perdu pour toujours ; lier un avantage de jeu à un avatar.
- Supprimer l'ancien système d'avatars avant la phase 3 validée.
- Ajouter une dépendance lourde (moteur 3D, framework de jeu) sans justification mesurée.
- Prétendre avoir lancé une commande, un test ou une mesure que tu n'as pas réellement lancée.

---

## 15. Annexes

- Manifeste complet : `specification/avatar-manifest.chibi.example.json`
- Configurations et format réseau : `specification/player-config.example.json`
- Catalogue, raretés, saisons : `specification/catalogue.example.json`
- Prompts de génération : `prompts-ia/PROMPTS-GENERATION.md`
- Fiche avatar : `prompts-ia/FICHE-AVATAR.md`
- Prototype et ses tests : `prototype/README.md`

### Glossaire

| Terme | Sens |
|---|---|
| Cuisson | Recoloration d'une pose pour une configuration, résultat mis en cache |
| Zone | Région recolorable définie par un masque (cheveux, peau, tenue principale…) |
| Couleur source | Couleur réellement peinte dans la zone, point de départ de la recoloration |
| Palette | Jeu de couleurs cibles pour les zones d'une tenue |
| Cadrage | Rectangle de l'image affiché selon la taille (`full`, `head`, `chip`) |
| Repli | Pose ou valeur utilisée quand l'élément demandé manque ou est verrouillé |
