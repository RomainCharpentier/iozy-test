# Chibis très expressifs avec ChatGPT Pro

Mode d'emploi pour Romain. Il complète [PROMPTS-GENERATION.md](PROMPTS-GENERATION.md) et le remplace sur trois points : l'outil (ChatGPT), le **niveau d'expression** (poussé au maximum) et les poses (le corps entier bouge, pas seulement les bras).

Les prompts sont en anglais : ChatGPT y respecte mieux les contraintes de dessin.

---

## 0. Préparer ChatGPT (une fois)

1. Crée un **Projet** ChatGPT « IozyTest avatars ».
2. Colle les blocs **STYLE**, **EXPRESSION** et **NEGATIVE** ci-dessous dans les **instructions du projet** : chaque conversation les applique sans que tu aies à les recoller.
3. **Une conversation par avatar.** ChatGPT garde le personnage en mémoire dans la conversation : c'est ce qui limite la dérive d'identité.
4. Télécharge chaque image en PNG, au format portrait (1024 × 1536).

---

## 1. Les trois blocs (instructions du projet)

```text
STYLE: original chibi character illustration for a music quiz game. 2.5 to 3 heads tall,
head about 38% of total height. Big expressive almond eyes with a defined upper eyelid
(not baby-like), simplified but readable hands (5 fingers) and feet.
Clean anime cel shading, two shadow levels, soft gradients on skin and hair roots.
Variable line art in dark plum-brown (#3a2233), thick on outer contours, thin inside lit
areas, never pure black. Warm key light from the top right, strong neon rim light on the
left side in the character's RIM_COLOR. One dominant colour, one accent, dark neutrals.
Hair, clothes and accessories painted in MID values (not near black, not near white).
Full body, three-quarter view, feet fully visible, character centred and filling about
85% of the image height. Plain flat grey background #808080, no floor, no cast shadow,
no scenery. Portrait 2:3.
```

```text
EXPRESSION: the character is a cartoon actor. Every emotion is pushed to the maximum and
readable at 64 px: huge mouth shapes (wide open, square scream, wobbly line), eyes that
change shape (sparkling stars, giant teary eyes, tight crescents, blank white circles,
spirals), eyebrows far above or crushing the eyes. The whole body acts the emotion:
squash and stretch, strong line of action, tilted head, exaggerated hands.
Manga emotion symbols are welcome when they help: sweat drops, anger vein, sparkles,
blush lines, tear streams, steam puffs, small motion lines. They stay close to the body,
in the character's colours, never as text.
```

```text
NEGATIVE: text, letters, numbers, logo, watermark, signature, UI, frame, border, scenery,
floor, cast shadow, cropped feet, cropped head, extra or fused fingers, pure black outlines,
uniform line weight, stiff front-facing symmetrical pose, 2-head baby chibi, animal ears
unless requested, sexualized pose, realistic proportions, 3D render, photo, painterly
texture, copy of an existing character, style of a named artist.
```

---

## 2. Premier test : la planche d'expressions de Pulsar

Ne produis pas les poses une à une avant d'avoir validé le **niveau d'expression**. Une seule image, un seul personnage, six états : tu juges en une minute si c'est ce que tu veux.

```text
Character expression sheet, landscape 3:2, six full-body poses of THE SAME character in a
row, same scale, same outfit and hairstyle in every pose, grey background #808080,
no text, no labels.
CHARACTER: Pulsar, an energetic electro-pop producer girl, slim, early twenties.
Signature silhouette: messy high bun with loose strands + oversized round headphones with
glowing cyan LED cups. Cropped bomber jacket over a loose tee, high-waist cargo shorts,
chunky sneakers, fingerless gloves. RIM_COLOR: cyan #4FD8E8.
POSES, left to right:
1. neutral: playful confidence, hip out, one hand on a headphone cup, smirk.
2. thinking: eyes squeezed, tongue poking out, both hands pressing the headphones,
   question-mark-shaped hair strand bouncing, sweat drop.
3. correct: jumping off the ground, star-shaped sparkling eyes, mouth wide open shouting,
   fist pumped high, sparkles around.
4. wrong: frozen in shock, blank white eyes, square screaming mouth, hands pulling on
   the headphones, hair standing up, big sweat drop.
5. victory: leaning back laughing with eyes as tight crescents, both arms up in a V,
   one leg kicked up, confetti-like sparkles in cyan and pink.
6. defeat: melted into a sitting slump, giant teary eyes with tear streams, wobbly pout,
   headphones sliding off, small grey rain cloud above the head (still cute and funny).
```

**Si ce n'est pas assez expressif**, réponds dans la même conversation : `Push every expression twice as far: bigger mouths, stronger eye shapes, more body movement.`
**Si c'est trop** : `Keep the poses but tone the faces down by 30%.`

Garde la planche que tu préfères : c'est la référence de style pour les autres avatars (tu la joins en début de leur conversation avec `Same drawing style and expression level as this sheet, different character:`).

---

## 3. Production d'une tenue (après validation de la planche)

### 3.1 L'image de base `neutral`

Dans la même conversation, joins la planche validée :

```text
From pose 1 of this sheet, produce the final clean single-character image of THIS EXACT
character: same face, hair, outfit, accessories, colours and proportions.
Full body, portrait 2:3 (1024x1536), feet at the bottom margin, centred.
```

### 3.2 Les poses, toujours par modification de la base

Joins **à chaque fois** `neutral.png`, puis :

```text
IDENTITY LOCK: edit the attached image. Keep EXACTLY the same character: face shape, eye
colour, hairstyle and every strand group, outfit cut and colours, accessories, line art,
lighting, canvas size and character scale. Keep the feet on the same ground line.
The body, arms, head and face may move freely to act the emotion below.
Same plain grey background #808080.
POSE: {copie la ligne de la pose depuis la planche}
```

| Fichier | Pose |
|---|---|
| `thinking.png` | ligne 2 de la planche |
| `correct.png` | ligne 3 (le saut : les pieds quittent le sol, c'est voulu) |
| `wrong.png` | ligne 4 |
| `victory.png` | ligne 5 |
| `defeat.png` | ligne 6 |
| `blink.png` | `Identical to the attached image except the eyes, gently closed. Nothing else changes.` |

**Différence avec le kit d'origine :** le kit n'autorisait que le visage et les bras à bouger. Pour des chibis très expressifs, tout le corps bouge. Le moteur le supporte : chaque pose a ses propres masques, et seule la ligne du sol sert d'ancre. Ce qui doit rester identique : coiffure, tenue, accessoires, couleurs, échelle.

### 3.3 Contrôle avant de me les donner

- [ ] Même coiffure, même tenue, mêmes accessoires que `neutral` (fais défiler les images d'avant en arrière).
- [ ] Même taille de personnage, pieds sur la même ligne (sauf le saut de `correct`).
- [ ] Mains à 5 doigts, lisibles.
- [ ] Fond gris uni, pas d'ombre au sol, aucun texte.
- [ ] L'émotion se lit en réduisant l'image à la taille d'une vignette.

Si une pose dérive : refais la modification à partir de `neutral.png`, ne repars jamais de zéro.

---

## 4. Où déposer les images

```
docs/avatar-chibi/avatars/{avatar}/source/
  expression-sheet.png          la planche validée
  {outfit}/neutral.png … blink.png
  PROMPTS.txt                   les prompts réellement utilisés
```

Je les passe ensuite dans l'outil d'import : détourage, masques de couleurs, manifeste, aperçu dans le Lab.

---

## 5. Les deux autres avatars du trio

Même procédure, en joignant la planche Pulsar validée comme référence de style.

**Groove** (RIM_COLOR amber #FFCF5C) : laid-back hip-hop beatmaker, masculine, medium build, warm brown skin, backwards cap over big voluminous curls, oversized hoodie with a bold graphic shape (no text), track pants, high-tops, small hoops, round tinted sunglasses on the cap. Expressions : `correct` = points at the viewer with a huge cocky grin and a wink ; `wrong` = jaw on the floor, sunglasses falling off ; `victory` = mic-drop pose ; `defeat` = hoodie pulled over the face, only grumpy eyes showing.

**Orbit-7** (RIM_COLOR soft violet #A993FF) : small cheerful DJ robot, round screen head with two antennas, chunky shoulder pads, scarf, DJ gloves, magnetic boots. **Le visage n'existe que sur l'écran** : pixel eyes, and the screen shows the emotion (hearts, big pixel tears, glitch static on `wrong`, fireworks on `victory`, a low battery icon on `defeat`). The body acts as much as a cartoon: antennas bending, springs, sparks.
