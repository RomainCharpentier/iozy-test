# Charte graphique des avatars chibi

Déclinaison de la charte « Néon maîtrisé » ([docs/CHARTE.md](../CHARTE.md)) pour les personnages. Elle prime sur les blocs de style de `prompts-ia/`. Le principe est le même que pour l'interface : **coloré mais posé**. Le personnage porte l'identité, le moteur porte les effets.

## 1. Trois expressions, pas plus

| Id | Quand | Expression | Geste |
|---|---|---|---|
| `neutral` | salon, écoute, attente | sourire léger, regard assuré | une main sur l'accessoire signature |
| `happy` | bonne réponse, podium | grand sourire, yeux plissés | un seul geste net (poing levé, V, pouce) |
| `sad` | mauvaise réponse, hors podium | moue, sourcils relevés au centre, regard bas | épaules basses, une main à la nuque |

- L'émotion se lit **au visage d'abord**, puis par **un seul geste**. Pas de saut, pas de corps tordu : la silhouette reste la même d'une pose à l'autre (les pieds ne bougent pas).
- **Aucun symbole manga dessiné** (étoiles, gouttes, larmes, nuage, veine, confettis) : les particules, sauts et secousses sont faits par le moteur, dans les couleurs de la charte, et coupés sous mouvement réduit.
- **Effets et finis** (2026-12-07), faits par le moteur, jamais peints : les effets du Profil (ondes, halo, éclats, égaliseur, projecteur, prisme, `components/avatar/ChibiEffect`) se posent derrière le chibi ; les palettes rares ont une lueur, l'Or et le Platine en plus un reflet posé en diagonale. Seuls les effets bougent : les finis restent immobiles (`finish` dans `avatar.json` : `glow`, `gold`, `platinum`). Les couleurs d'une palette Or ou Platine restent dans l'ordre des valeurs ; c'est le fini qui les fait briller.
- **Skins** (2026-12-07) : propres à chaque personnage, listés avec ses palettes, toujours reconnaissables. Pas de case « Accessoire » à part. Deux sortes : (1) une palette qui pose aussi des lunettes (`accessory`), dessinées par le moteur sur les yeux mesurés de chaque pose (`eyes`), au trait de l'illustration : seulement là où elles vont (Pulsar Lecture et Électro, rares ; pas Groove, qui en porte déjà, ni Orbit-7, qui a un écran) ; (2) une **tenue repeinte** (`outfit` d'une palette, `skins` dans `avatar.json`) : même visage et même coiffure, seule la tenue change, **tournée du même côté que la planche d'origine** (trois quarts vers la droite de l'image ; une planche en miroir se retourne figure par figure). Trois par personnage (raretés : `prompts-ia/SKINS.md`) : Pulsar Hiver, Rock, Samouraï ; Groove Capuche, Plage, Smoking ; Orbit-7 Hiver, Pilote, Comète ; Bobine Réalisatrice, Pluie, Tapis rouge ; Kazoo Jazz, Kiosque, Tambour-major ; Miso Pyjama, Tournoi, Mage ; Riff Cuir, Garage, Glam ; Maestra Répétition, Plein air, Opéra. S'y ajoute (2026-12-08) une quatrième tenue, **clin d'œil** à un genre d'anime, où les accessoires peuvent changer aussi (un accessoire signature peut disparaître, le visage, la coiffure et les couleurs restent ; aucun nom de série ni emblème) : Pulsar Ninja, Groove Pirate, Orbit-7 Mécha, Bobine Magique, Kazoo Combat, Miso Détective, Riff Gakuran, Maestra Sensei (raretés et prompts dans `prompts-ia/SKINS.md`). Vague du 2026-12-29 : un skin commun et un légendaire de plus par personnage, quatre pour Diva et Aura. Un nouvel avatar doit donner ses `eyes` pour porter des lunettes.
- Victoire = `happy` + mouvement du moteur. Réflexion = `neutral` + respiration. Le clignement reste une option.

## 2. Couleurs

Chaque avatar a **une dominante et un accent pris dans la charte**, plus des neutres sombres. Rien d'autre de saturé.

| Rôle | Valeurs |
|---|---|
| Accents de la charte | rose `#FF5C9A`, cyan `#4FD8E8`, violet `#A993FF`, ambre `#FFCF5C`, vert `#8FE388` |
| Neutres de tenue | `#20233F`, `#2E3157`, `#3B3F6B` (tissus sombres), `#EEF0FF` (blancs cassés) |
| Trait | prune `#2A1F3D`, jamais noir pur |
| Fond de génération | gris uni `#808080` |

- Cheveux, tenue et accessoires en **valeurs moyennes** (la recoloration a besoin de marge).
- La peau n'est pas une couleur de charte et **ne se modifie pas** : chaque avatar garde le teint dessiné (décision du 2026-12-07, trop complexe à gérer). La zone `skin` existe pour que les palettes ne la touchent jamais. La diversité vient de la collection : varier les teints d'un avatar à l'autre.
- **La collection** (2026-12-29), onze avatars, chacun sa dominante et son accent : Pulsar (électro, cyan et rose), Groove (hip-hop, ambre et violet), Orbit-7 (robot DJ, violet et vert), Bobine (cinéphile, rose et ambre, béret et trench), Kazoo (fanfare, ambre et cyan, shako et trompette), Miso (chat du jeu vidéo, cyan et violet, plus petit que les autres), Riff (punk, rose et menthe, crête et guitare), Maestra (cheffe d'orchestre âgée, violet et ambre, nuage de cheveux blancs et frac), Diva (chanteuse de cabaret, ambre et rose, ronde, chignon ruche et éventail), Aura (fille-méduse, rose et violet, cloche et longs tentacules), Roc (golem de pierre, cyan et menthe sur pierre ardoise, très large, cristaux et pousse à deux feuilles, rien dans les mains). Un nouvel avatar doit se distinguer en silhouette noire (coiffe, accessoire, taille), pas seulement par ses couleurs.
- La **bouche ouverte** reste à la peau : quand sa couleur est proche de la dominante (Bobine, Riff) ou d'un sombre de la tenue (Miso, Maestra), ses teintes (langue, intérieur) vont dans les graines de la zone `skin`, sinon une palette la recolore.
- Le rouge et le vert du jeu (« juste », « faux ») ne servent pas de dominante.

## 3. Rendu

- **Proportions** : 2,5 têtes, tête à 40 % de la hauteur, corps simple, mains lisibles à 4 doigts plus le pouce.
- **Trait** : contour extérieur épais et régulier, traits intérieurs fins ; formes propres, peu de mèches.
- **Ombrage** : cel shading à **un seul niveau d'ombre**, aplats nets, un seul reflet dans les cheveux et les yeux. Pas de dégradé, pas de texture.
- **Lumière** : clé neutre en haut à droite ; **un liseré de contre-jour fin** à gauche dans l'accent de l'avatar. Pas de halo, pas de lueur qui déborde.
- **Cadrage** : en pied, trois quarts vers la droite, personnage centré sur 85 % de la hauteur.
- **Lisibilité** : la silhouette (coiffure + accessoire) doit se reconnaître en noir à 40 px.

## 4. De la planche aux assets

1. ChatGPT : une planche des 3 poses côte à côte (bloc de la section 5), enregistrée dans `avatars/<id>/source/model-sheet.png` avec le prompt dans `PROMPTS.txt`. Les avatars suivants se génèrent dans la même conversation, pour garder le style.
2. `python tools/avatars/split_sheet.py avatars/<id>:<tenue> [...]` : une image 1024 × 1536 par pose, même échelle pour toute la collection (ou `height` dans `avatar.json` : la hauteur de la tenue d'origine en pixels, pour une planche dessinée à une autre taille), pieds à y = 1490 ; un skin garde la taille de sa tenue d'origine (hauteur totale, ou `"scale": "sheet"` : le facteur de la planche d'origine, ou un nombre qui le multiplie pour une planche dessinée plus grande, voir `prompts-ia/SKINS.md`).
3. `avatars/<id>/avatar.json` : nom, univers, tenue, les couleurs peintes de chaque zone (teinte de base et teinte d'ombre) et les palettes proposées au joueur.
4. `python tools/avatars/make_masks.py avatars/<id> [...]` : détourage (`<pose>-cut.png`), masques (`<pose>-zones-a|b.png`) et `zones.derived.json` (canal et couleur source de chaque zone, couverture). Une ombre de tissu prise pour de la peau rejoint son tissu (`absorb_shades`) ; ce qui reste se corrige à la main dans `patches` d'`avatar.json`. Vérifier en Platine et en Menthe : ce sont les couleurs qui montrent les taches.

Les zones sont des **rôles de couleur** : deux parties peintes de la même couleur (les cheveux et les coques du casque de Pulsar) changent ensemble. Le trait n'est dans aucune zone, donc aucune palette ne le touche. Une palette qui inverse clair et sombre (tenue blanche ↔ marine) casse le rendu : les palettes gardent l'ordre des valeurs.

## 5. Bloc de prompt (ChatGPT)

```text
ART CHARTER (strict): clean original chibi character for a music quiz app with a calm
neon identity. 2.5 heads tall, head 40% of height, simple body, readable hands.
Thick even outer contour and thin inner lines in dark plum #2A1F3D, never pure black.
Flat cel shading with ONE shadow level, crisp flat fills, one highlight in hair and eyes,
no gradients, no texture. Neutral key light from the top right and a thin rim light on
the left in the character's accent colour, no glow, no bloom.
Colours: one dominant and one accent from this palette only: pink #FF5C9A, cyan #4FD8E8,
violet #A993FF, amber #FFCF5C, mint #8FE388; clothes in dark navy neutrals #20233F,
#2E3157, #3B3F6B and off-white #EEF0FF. Hair, clothes and accessories in mid values.
Full body, three-quarter view facing right, feet fully visible, plain flat grey
background #808080, no floor, no shadow, no scenery.
Expressions are clear but restrained: the face shows the emotion and the body makes one
simple gesture. NO manga symbols, no sparkles, no sweat drops, no tears, no confetti,
no motion lines, no text, no logo, no watermark.
```
