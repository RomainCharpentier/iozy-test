# Prompts de génération d'images — chibis IozyTest

Ce fichier sert à **Romain** pour faire produire les illustrations par une IA de génération d'images (outil à référence d'image recommandé : il faut pouvoir **éditer** une image existante, pas seulement en générer une nouvelle). Claude, dans le dépôt, ne génère pas ces images : il fournit les outils qui les transforment en assets.

Les prompts sont en anglais (meilleurs résultats avec la plupart des modèles). Remplace les `{…}` par les valeurs de la fiche avatar (`FICHE-AVATAR.md`).

---

## 0. Ordre de production d'une tenue

```
1. Planche de recherche (4 propositions)      → tu choisis 1
2. Illustration de base, pose neutral          → tu valides l'identité
3. 6 poses PAR ÉDITION de la base              → contrôle d'alignement
4. Fond de carte de la tenue                   → séparé du personnage
5. (Option) Feuille de couleurs plates         → aide au masquage
6. Import dans le Lab → masques → palettes
```

**Règle d'or : une seule image « mère » par tenue.** Toutes les poses sont des éditions de cette image, avec la même graine si l'outil le permet. Ne jamais regénérer une pose depuis zéro : c'est ce qui a fait dériver Pulsar (casque sur le portrait, bandeau sur la planche).

---

## 1. Bloc de style commun (à coller dans TOUS les prompts)

```text
STYLE: original chibi character illustration for a music quiz game, 2.5 to 3 heads tall,
head about 35% of total height, almond-shaped expressive eyes with defined upper eyelid
(not baby-like), simplified but readable hands and feet.
Clean anime cel shading with two shadow levels plus soft gradients on skin and hair roots.
Variable line art in dark plum-brown (#3a2233), thick on outer contours and contact areas,
thin inside lit areas, never pure black.
Warm key light from top-right; strong neon rim light on the left side in {RIM_COLOR}.
Saturated but controlled colours: one dominant colour, one accent, dark neutrals.
Recolourable areas (hair, clothes, accessories) painted in MID values, not near black or white.
Full body, three-quarter view turned to the right, confident attitude, feet fully visible.
Plain flat neutral grey background #808080, no floor shadow, no gradient, no scenery.
High resolution, crisp edges, centered, generous margin around the character.
```

## 2. Bloc négatif commun

```text
NEGATIVE: text, letters, logo, watermark, signature, UI, frame, border, scenery, floor,
cast shadow, background objects, cropped feet, cropped head, extra fingers, fused hands,
pure black outlines, uniform line weight, front-facing symmetrical pose, baby proportions,
2-head chibi, animal ears (unless requested), sexualized pose, realistic proportions,
3D render, photo, painterly texture, heavy grain, glow covering the character,
copy of an existing character, style of a named artist.
```

Valeurs de `{RIM_COLOR}` : `hot pink #FF5C9A`, `cyan #4FD8E8`, `soft violet #A993FF`, `amber #FFCF5C` (une par avatar, voir la fiche).

---

## 3. Planche de recherche (étape 1)

```text
{STYLE BLOCK}
Character design exploration sheet: 4 different design proposals of the same concept
side by side, same scale, each full body on the same grey background, numbered 1 to 4
with small grey dots only (no text).
CONCEPT: {CONCEPT_EN}
Music universe: {UNIVERSE_EN}.
Body type and gender expression: {BODY_EN}.
Signature silhouette: {SILHOUETTE_EN}.
Outfit: {OUTFIT_EN}.
Key accessory: {ACCESSORY_EN}.
Personality shown in posture: {PERSONALITY_EN}.
{NEGATIVE BLOCK}
```

**Exemple rempli (Pulsar, tenue Studio) :**

```text
CONCEPT: an energetic electro-pop music producer girl who lives with her headphones on.
Music universe: electro-pop, synthwave, late-night studio.
Body type and gender expression: feminine, slim, early twenties.
Signature silhouette: messy high bun with loose strands + oversized round headphones with glowing LED cups.
Outfit: cropped bomber jacket over a loose tee, high-waist cargo shorts, chunky sneakers, fingerless gloves.
Key accessory: headphones whose LED cups show a small equalizer pattern in cyan.
Personality shown in posture: playful confidence, one hand on a headphone cup, slight head tilt.
RIM_COLOR: cyan #4FD8E8
```

**Critères de choix :** silhouette lisible en noir à 40 px, attitude, mains propres, couleurs en valeurs moyennes. Pas de « meilleure image globale » si la silhouette est banale.

---

## 4. Illustration de base, pose `neutral` (étape 2)

Mode : **édition / variation de la proposition choisie** (image de référence = proposition retenue, isolée).

```text
{STYLE BLOCK}
Using the reference image, produce the final clean version of THIS EXACT character:
same face, same hairstyle, same outfit, same accessories, same colours, same proportions.
Single character, full body, three-quarter view to the right, standing relaxed in the
character's own attitude: {NEUTRAL_POSE_EN}.
Character occupies 85% of the image height, feet at the bottom margin, centered.
Portrait orientation 2:3 (1024x1536 or 2048x3072).
{NEGATIVE BLOCK}
```

**Exemple (Pulsar) :** `{NEUTRAL_POSE_EN}` = `weight on one leg, left hand lightly touching the left headphone cup, right hand in jacket pocket, small confident smile`.

Livrable : `{avatar}/{outfit}/neutral.png` (PNG, 2:3, fond `#808080`).

---

## 5. Les 6 poses par édition (étape 3)

Mode : **édition de `neutral.png`** (image de référence obligatoire). Commencer chaque prompt par le bloc d'identité :

```text
IDENTITY LOCK: edit the reference image. Keep EXACTLY the same character: face shape,
eye colour and shape, hairstyle and every strand group, outfit cut, colours, accessories,
line art style, lighting, canvas size, scale and position of the feet.
Change ONLY the facial expression and the arms/hands as described. Do not move the
feet, do not change the camera, do not add objects.
Same plain grey background #808080.
```

| Pose | Fichier | Ajout au prompt |
|---|---|---|
| `thinking` | `thinking.png` | `Expression: focused listening, eyes slightly narrowed looking up-left, lips pressed. Arms: one hand pressing a headphone cup closer to the ear, other hand at the chin.` |
| `correct` | `correct.png` | `Expression: big open smile, eyes bright, one eye winking is allowed. Arms: right fist raised above shoulder in a victory pump, left hand on hip.` |
| `wrong` | `wrong.png` | `Expression: comic grimace, teeth clenched, one eyebrow up, sweat drop allowed. Arms: right hand on forehead, left arm hanging, shoulders dropped.` |
| `victory` | `victory.png` | `Expression: triumphant laugh, eyes closed in joy. Arms: both arms raised in a V, hands open or making a peace sign. Slight lean back is allowed but feet stay in place.` |
| `defeat` | `defeat.png` | `Expression: disappointed but sympathetic, small sad smile, eyes looking down. Arms: hands behind the head or arms crossed loosely, shoulders low.` |
| `blink` | `blink.png` | `Identical to the reference in every way except the eyes, which are gently closed (curved lash line). Nothing else changes.` |

Les poses doivent refléter l'**attitude propre** de l'avatar (colonne « réaction signature » de la fiche) : Bastion fait les cornes du diable en `victory`, Maëstra salue comme une cheffe d'orchestre, Orbit-7 change l'image de son écran au lieu d'une expression.

**Contrôle à l'œil avant d'importer (le Lab le mesurera aussi) :**

- [ ] coiffure, tenue et accessoires identiques à `neutral` (comparer en clignotant les deux images) ;
- [ ] pieds à la même place, même taille de personnage ;
- [ ] mains à 5 doigts, lisibles ;
- [ ] pas de nouvel objet, pas d'ombre au sol, fond gris uni.

Si une pose dérive : **refaire l'édition**, ne pas corriger à la main dans le moteur.

---

## 6. Fond de carte de la tenue (étape 4)

```text
Background illustration for a character collection card, portrait 2:3, NO character.
Theme: {CARD_THEME_EN}. Soft depth of field, simple shapes, dark base #0E0F1F to #20233F
with accents in {RIM_COLOR}. Leave the central vertical area calm and darker so a
character can stand in front. No text, no logo, no frame.
```

Exemple (Pulsar, Studio) : `{CARD_THEME_EN}` = `late-night music studio, blurred synthesizers and monitor lights, floating equalizer bars`.

Livrable : `card-bg.png`, 1024 × 1536.

---

## 7. (Option) Feuille de couleurs plates (étape 5)

Utile quand le masquage automatique se trompe (cheveux et vêtements de couleurs proches).

```text
IDENTITY LOCK (see above). Repaint the reference as a flat colour-ID map for masking:
no shading, no line art, no highlights. Fill each region with ONE flat colour exactly:
skin = #00FF00, hair = #FF0000, eyes (iris) = #FFFF00, main clothes = #0000FF,
clothing accents = #FF00FF, gear/headphones body = #00FFFF, glowing parts = #FF8000,
everything else (mouth, teeth, eye whites, shoes soles) = #FFFFFF.
Background = #000000. Same canvas, same silhouette, pixel-aligned with the reference.
```

Les IA respectent mal l'alignement au pixel : cette feuille sert d'**aide** au masquage dans le Lab (segmentation au clic), pas de masque final.

---

## 8. Formats de livraison

```
avatars/{avatar}/source/                    ← ce que l'IA a produit (archivé, non publié)
  research-sheet.png
  {outfit}/neutral.png
  {outfit}/thinking.png
  {outfit}/correct.png
  {outfit}/wrong.png
  {outfit}/victory.png
  {outfit}/defeat.png
  {outfit}/blink.png
  {outfit}/card-bg.png
  {outfit}/flat-ids.png                     ← facultatif
  PROMPTS.txt                               ← prompts réellement utilisés + modèle + graine
```

| Élément | Format | Taille | Fond |
|---|---|---|---|
| Poses | PNG 8 bits RGB | 1024 × 1536 minimum (2048 × 3072 idéal) | Gris uni `#808080` |
| Fond de carte | PNG | 1024 × 1536 | Complet |
| Feuille plate | PNG sans compression avec perte | Même taille que les poses | Noir |

L'outil d'import du dépôt produit ensuite : détourage, masques RGB, WebP 1024 et 512, manifeste.

---

## 9. Trio de validation (phase 2) : prompts prêts

### Pulsar — tenue « Studio »
Voir l'exemple de la section 3. `RIM_COLOR` cyan.

### Groove — tenue « Street »
```text
CONCEPT: a laid-back hip-hop beatmaker guy who always has a comeback.
Music universe: hip-hop, lo-fi beats, block party.
Body type and gender expression: masculine, medium build, late twenties, warm brown skin.
Signature silhouette: backwards cap over big voluminous curls + oversized hoodie.
Outfit: oversized hoodie with a bold graphic shape (no text), track pants, high-top sneakers, small hoop earrings.
Key accessory: round tinted sunglasses pushed up on the cap.
Personality shown in posture: relaxed swagger, pointing at the viewer with a half smile.
RIM_COLOR: amber #FFCF5C
```

### Orbit-7 — tenue « Booth »
```text
CONCEPT: a small cheerful DJ robot whose face is a round screen.
Music universe: club, techno, arcade.
Body type and gender expression: non-human robot, rounded compact body, short limbs.
Signature silhouette: big round screen-head with two antenna + chunky shoulder pads.
Outfit: glossy shell panels with a scarf, DJ gloves, magnetic boots.
Key accessory: the face screen shows simple pixel eyes (two dots and a curve).
Personality shown in posture: bouncy, one hand on an imaginary turntable.
RIM_COLOR: soft violet #A993FF
Expression note: Orbit-7 expresses emotions ONLY through the screen image (pixel eyes, wave, heart),
its body stays robotic.
```
