# Skins repeints : prompts ChatGPT

Un skin = une **tenue repeinte** du même personnage, listée dans ses palettes
(`outfit` d'une palette, `skins` dans `avatar.json`). On doit le reconnaître au premier coup d'œil :
même visage, même coiffure ou même écran, mêmes couleurs, seule la tenue change. Les chromas et les
lunettes de Pulsar gardent le dessin d'origine (couleurs, ou lunettes dessinées par le moteur).

Les tenues **clin d'œil** (2026-12-08) vont plus loin : un genre d'anime (ninja, pirate, mécha,
magical girl, arts martiaux, détective, voyou de lycée, vieux maître), et les **accessoires peuvent
changer** eux aussi, jusqu'à perdre un accessoire signature (Groove pirate sans ses lunettes,
Kazoo combat tête nue). Le visage, la coiffure et les couleurs restent : on le reconnaît.
Un clin d'œil à un genre, jamais une copie : aucun nom de série, aucun emblème.

## Fabrication

1. Dans **la conversation ChatGPT des planches d'origine** (« Generate Character Model Sheet »),
   pour garder le trait, envoyer le prompt du skin ci-dessous. Une planche 1536 × 1024, PNG.
2. L'enregistrer sous `docs/avatar-chibi/avatars/<id>/source/<tenue>.png` (`samourai`, `capuche`, `comete`).
3. Dans `avatar.json` : `"skins": [{ "outfit": "<tenue>", "name": "<Nom>" }]`, plus une palette
   `{ "id": "<tenue>", "name": "<Nom>", "outfit": "<tenue>", "values": {} }` (avant « Or »).
   Côté serveur : la palette dans `CHIBI_AVATARS` (`server/domain/chibi.js`) et sa rareté dans
   `RARITY` (`server/domain/packs.js`).
4. `python tools/avatars/split_sheet.py docs/avatar-chibi/avatars/<id>:<tenue>` (la taille suit la
   tenue d'origine), puis `make_masks.py` et `export_web.py` sur tous les avatars.
   Par défaut, la figure neutre du skin prend la hauteur totale de la tenue d'origine : une coiffe
   plus haute ou plus basse rapetisse ou grossit tout le corps. `"scale": "sheet"` dans l'entrée
   `skins` garde plutôt le facteur de la planche d'origine, juste quand ChatGPT dessine le skin à la
   même échelle (vérifier la largeur de la tête, d'une joue à l'autre, sur les deux sorties). Tous les
   skins de Bobine et Kazoo l'ont, Miso aussi sauf Détective, et Maestra Sensei (le bâton dépasse
   la tête).
5. Si la planche porte des lunettes (Pulsar), mesurer les `eyes` de la tenue dans son entrée `skins`.

Une planche ratée (personnage méconnaissable, fond pas gris uni, quatre figures) se régénère : ne
jamais retoucher le personnage. Seule exception : un symbole isolé dans le fond gris (traits
d'effet manga, interdits par la charte) se repeint en gris #808080 avant la découpe.

**État (2026-12-08)** : les neuf planches du trio (Pulsar, Groove, Orbit-7) sont faites et branchées. Retouches faites :
les traits d'effet au-dessus de la pose joyeuse de Comète repeints en gris ; deux mèches coupées au
bord haut de Smoking repeintes en gris ; Comète et Orbit-7 Hiver, sortis en miroir, retournés
figure par figure (chaque figure dans sa propre bande, l'ordre des poses ne change pas). ChatGPT
tourne volontiers Orbit-7 vers la gauche : le prompt de Pilote le précise (l'écouteur visible à
gauche de l'image, l'écran décalé vers la droite) et il est sorti juste. Le navigateur intégré ne télécharge pas : l'image générée se
copie sans perte en la montrant à sa taille naturelle (1536 × 1024, `max-width: none`) dans une
superposition, par tuiles de 640 px capturées puis recollées.

**Bobine, Kazoo, Miso (2026-12-08)** : planches d'origine dans la même conversation (prompts dans
`avatars/<id>/source/PROMPTS.txt`), palettes origine, deux communes, deux rares (lueur), Or et Platine,
et leurs neuf tenues repeintes (prompts plus bas), toutes sorties tournées du bon côté, sans retouche.
Miso a été régénéré une fois : son t-shirt portait un envahisseur pixelisé trop proche d'un jeu existant.
Deux prompts (Pluie, Pyjama) sont restés sans réponse : « Please generate the image described in my
previous message now » a suffi. Pour Miso, le prompt précise « SAME SMALL SIZE as its original sheet ».

**Riff, Maestra (2026-12-08)** : planches d'origine dans la même conversation (prompts dans
`avatars/<id>/source/PROMPTS.txt`), palettes origine, deux communes, deux rares, Or et Platine, et leurs six
tenues repeintes (prompts plus bas), toutes tournées du bon côté. Deux prompts (Garage, Plein air) sont
restés sans réponse et ont demandé la relance. Le chapeau de Plein air et la cape d'Opéra changent la
silhouette sans changer la hauteur de la planche : l'échelle par hauteur suffit. Le liseré du frac de Maestra a la teinte de sa peau : il reste pêche dans
toutes les palettes (impossible à séparer par la couleur).

## Dans l'app : l'atelier des skins (2026-12-08)

Les planches faites dans une seule longue conversation dérivaient (un personnage qu'on ne
reconnaît plus). L'atelier `/atelier-skins` (admins seulement, aussi en production) change la
méthode : **une nouvelle conversation par skin, la planche d'origine jointe**, et un prompt qui
demande de *modifier cette image* (« EDIT THIS IMAGE ») en copiant tête, visage, coiffure, peau,
taille et poses, seule la tenue change ; il finit par une auto-vérification des trois têtes. Les
accessoires restent, sauf si « tenue clin d'œil » est coché. La tenue se décrit en français ;
« Écrire le prompt » la fait traduire par l'IA du serveur (Claude) en anglais, aux couleurs du
personnage, sans texte, logo ni nom de série, avec une note sur ce qui a été changé ; le texte
anglais reste modifiable (sans clé d'IA sur le serveur, on l'écrit soi-même). Les skins du
personnage s'affichent en vignettes ; un skin choisi se **modifie** : on joint sa propre planche,
on décrit seulement les changements (« la veste en cyan, sans la cape ») et le prompt demande de
garder tout le reste (ou bien on le refait depuis la tenue d'origine). On colle la planche reçue, l'app la
découpe (même résultat que `split_sheet.py`, `make_masks.py`, `export_web.py`), on règle la taille
en superposant la tête d'origine, on enregistre : le skin entre dans les paquets (ou remplace les
images d'un skin existant). Les scripts Python restent pour les skins livrés avec le jeu.

## Raretés (revues le 2026-12-29)

Chromas, les mêmes pour tous : Corail et Cerise communes, Menthe et Minuit rares (lueur), Or et Platine légendaires.

| Rareté | Ce que c'est | Pulsar | Groove | Orbit-7 | Bobine | Kazoo | Miso | Riff | Maestra | Diva | Aura | Roc |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| commune | un détail change | Lecture | Capuche | Nœud papillon | Lunettes | Bonnet | Écharpe | Bandana | Ruban | | | |
| rare | une tenue de tous les jours, ou une seule pièce forte | Électro, Hiver, Rock | Plage | Hiver, Comète | Réalisatrice, Pluie | Jazz, Kiosque | Pyjama, Tournoi | Cuir, Garage | Répétition, Plein air | Loge, Voyage | Pyjama, Ville | Jardin, Hiver |
| légendaire | un costume complet | Samouraï, Astronaute | Smoking, Chevalier | Pilote, Roi | Tapis rouge, Vampire | Tambour-major, Mousquetaire | Détective, Pharaon | Gakuran, Squelette | Sensei, Alchimiste | Super-héroïne | Gothique | Gladiateur |
| mythique | un seul par personnage : toute la silhouette change | Ninja | Pirate | Mécha | Magique | Combat | Mage | Glam | Opéra | Phénix | Abysses | Géode |

Dans `avatar.json` (et `CHIBI_AVATARS` côté serveur), les palettes gardent leur ordre d'arrivée ;
le Profil et l'atelier rangent les skins par rareté.

## Le message commun (une fois, avant le premier skin)

> Next: OUTFIT VARIANTS of the three characters above. Same character, same face, same hair (or
> same screen for Orbit-7), same proportions, same scale, same line art, shading and grey
> background, same three poses and expressions as the character's original sheet. ONLY the
> outfit changes. Same layout: three figures side by side, feet on the same ground line, plain flat
> grey #808080, no text. Keep the art charter.

## La consigne à redire dans chaque prompt

Une planche est sortie en miroir (Comète, retournée figure par figure) et une autre avec des traits
d'effet. Chaque prompt commence donc par :

> Same rules as the previous variants: same character as the original model sheet above, only the
> outfit changes, same line art and shading. FACING THE SAME WAY as the original: three-quarter
> view, face turned towards the RIGHT of the image. Landscape 3:2, three figures side by side (left
> to right: neutral, happy, sad), feet on the same ground line, plain flat grey #808080, no floor, no
> shadow, no text, no logo, no manga symbols (no effect lines, sparkles, sweat drops or hearts).

## Pulsar · Samouraï (`samourai`, légendaire)

> Generate an image: Pulsar's model sheet, outfit variant SAMURAI. Keep her soft cyan-teal hair in a
> high messy bun with loose strands, her big teal eyes and her oversized round headphones with cyan
> cups and pink rims. New outfit: short navy kimono jacket (haori) with an off-white collar and pink
> inner lining, a pink obi sash, wide dark navy hakama trousers, light navy lacquered shoulder plates
> tied with pink cords, a sheathed katana with a cyan cord at her left hip, white tabi socks and dark
> wooden sandals. Colours: dominant cyan #4FD8E8, accent pink #FF5C9A, navy and off-white only.
> POSES: 1 neutral: slight confident smile, one hand on a headphone cup, other hand on the katana
> hilt. 2 happy: big closed-eye smile, one fist raised at shoulder height. 3 sad: small pout, looking
> down, one hand rubbing the back of her neck.

## Groove · Capuche (`capuche`, commune)

> Generate an image: Groove's model sheet, outfit variant HOOD UP. Same warm brown skin, same face,
> small hoop earrings. No cap: the navy hoodie's hood is pulled up over his head, a few dark brown
> curls escaping on the forehead, the round violet-tinted sunglasses pushed up on the hood. Same
> oversized navy hoodie with the amber stripe, off-white track pants, chunky high-top sneakers.
> Colours: dominant amber #FFCF5C, accent violet #A993FF, navy and off-white only.
> POSES: 1 neutral: relaxed swagger, half smile, one hand in the hoodie pocket, the other holding
> the edge of the hood. 2 happy: wide grin with a wink, pointing at the viewer. 3 sad: small pout,
> looking down, pulling the hood forward over his brow.

## Orbit-7 · Comète (`comete`, rare)

> Generate an image: Orbit-7's model sheet, outfit variant NEW HELMET "COMET". Same small DJ robot,
> same face ONLY on the dark navy screen with simple mint pixel shapes, same off-white body with
> violet panels, scarf, navy gloves and boots. New helmet: a streamlined violet racing-style helmet
> around the same round screen, a swept-back fin on top instead of the two antennas, one thin
> antenna with a mint tip at the back, larger round speaker ear pieces with mint rings. Colours:
> dominant violet #A993FF, accent mint #8FE388, navy and off-white only.
> POSES: 1 neutral: two calm dot eyes, small curve smile, hand on the fin. 2 happy: two upward arcs,
> wide smile, fist raised. 3 sad: dot eyes with slanted lines, small wavy mouth, head down, the
> antenna drooping.

## Pulsar · Hiver (`hiver`, rare)

> Generate an image: Pulsar's model sheet, outfit variant WINTER. Keep her soft cyan-teal hair in a
> high messy bun with loose strands, her big teal eyes and her oversized round headphones with cyan
> cups and pink rims. New outfit: a long puffy cyan down coat with a pink zip and navy trim, a
> chunky knitted pink scarf, navy mittens, navy leggings, off-white fur-lined snow boots. Colours:
> dominant cyan #4FD8E8, accent pink #FF5C9A, navy and off-white only.
> POSES: 1 neutral: slight smile, one mittened hand on a headphone cup, the other in a coat pocket.
> 2 happy: big closed-eye smile, both mittened hands raised at shoulder height. 3 sad: small pout,
> looking down, chin hidden in the scarf, shoulders lowered.

## Pulsar · Rock (`rock`, rare)

> Generate an image: Pulsar's model sheet, outfit variant ROCK. Keep her hair, eyes and headphones.
> New outfit: a cropped navy leather jacket with pink lining and small silver studs on the
> shoulders, a plain off-white t-shirt (no print), a cyan plaid mini skirt with a pink belt, navy
> tights, chunky navy combat boots with cyan laces. Colours: dominant cyan #4FD8E8, accent pink
> #FF5C9A, navy and off-white only.
> POSES: 1 neutral: confident smirk, one hand on a headphone cup, the other thumb hooked in the
> belt. 2 happy: big closed-eye grin, one arm raised making the rock-and-roll horns hand sign. 3 sad:
> small pout, looking down, both hands in the jacket pockets.

## Groove · Plage (`plage`, rare)

> Generate an image: Groove's model sheet, outfit variant BEACH. Same warm brown skin, same face,
> same dark brown curls, small hoop earrings. No cap: an amber bucket hat with a violet band, the
> round violet-tinted sunglasses resting on the hat. An open short-sleeve navy shirt with simple
> amber and violet leaf shapes over an off-white tank top, amber board shorts with a violet side
> stripe, navy sandals. Colours: dominant amber #FFCF5C, accent violet #A993FF, navy and off-white
> only.
> POSES: 1 neutral: relaxed half smile, one hand in a shorts pocket, the other tipping the hat. 2
> happy: wide grin with a wink, thumbs up. 3 sad: small pout, looking down, pulling the hat brim
> down.

## Groove · Smoking (`smoking`, légendaire)

> Generate an image: Groove's model sheet, outfit variant TUXEDO. Same warm brown skin, same face,
> small hoop earrings. No cap: his dark brown curls neatly styled up, the round violet-tinted
> sunglasses pushed up in his hair. A navy tuxedo jacket with amber satin lapels and an amber
> pocket square, an off-white shirt, a violet bow tie, navy trousers with an amber side stripe,
> shiny navy shoes. Colours: dominant amber #FFCF5C, accent violet #A993FF, navy and off-white
> only.
> POSES: 1 neutral: cool half smile, one hand adjusting the bow tie, the other in a pocket. 2 happy:
> wide grin with a wink, pointing at the viewer with both hands. 3 sad: small pout, looking down,
> loosening the bow tie.

## Orbit-7 · Hiver (`hiver`, rare)

> Generate an image: Orbit-7's model sheet, outfit variant WINTER. Same small DJ robot, same round
> violet helmet with its two antennas, same face ONLY on the dark navy screen with simple mint pixel
> shapes, same round speaker ear pieces. New: a violet knitted beanie with a mint pompom pulled over
> the top of the helmet between the antennas, a thick off-white puffer jacket with violet panels
> and a mint zip, a long chunky violet knitted scarf, navy mittens, navy snow boots with off-white
> fur trim. Colours: dominant violet #A993FF, accent mint #8FE388, navy and off-white only.
> POSES: 1 neutral: two calm dot eyes, small curve smile, one mittened hand on the beanie. 2 happy:
> two upward arcs, wide smile, both arms raised. 3 sad: dot eyes with slanted lines, small wavy
> mouth, head down, arms hugging itself.

## Orbit-7 · Pilote (`pilote`, légendaire)

> Generate an image: Orbit-7's model sheet, outfit variant PILOT. Same small DJ robot, same round
> violet helmet with its two antennas, same face ONLY on the dark navy screen with simple mint pixel
> shapes, same round speaker ear pieces. New: navy aviator goggles with mint lenses resting on top
> of the helmet (never over the screen), a violet bomber jacket with an off-white fleece collar and
> plain mint patches (no text), its violet scarf longer and flowing back, navy gloves, navy cargo
> trousers, navy boots. Colours: dominant violet #A993FF, accent mint #8FE388, navy and off-white
> only.
> POSES: 1 neutral: two calm dot eyes, small curve smile, one hand adjusting the goggles. 2 happy:
> two upward arcs, wide smile, fist raised. 3 sad: dot eyes with slanted lines, small wavy mouth,
> head down, hands behind its back.

## Bobine · Réalisatrice (`realisatrice`, rare)

> Generate an image: Bobine's model sheet, outfit variant FILM DIRECTOR. Same deep brown skin, same
> face and big dark eyes, same short straight black bob with blunt bangs, small amber hoop earrings.
> No beret: a mid pink baseball cap worn backwards. A navy utility vest with many pockets over an
> off-white t-shirt, a small amber director's viewfinder on a cord around her neck, pink cargo
> trousers rolled at the ankle, navy sneakers with amber laces. Colours: dominant pink #FF5C9A,
> accent amber #FFCF5C, navy and off-white only. POSES: 1 neutral: slight confident smile, one hand
> holding the viewfinder up near her eye, the other on her hip. 2 happy: big closed-eye smile, one
> fist raised at shoulder height. 3 sad: small pout, looking down, one hand rubbing the back of her
> neck.

## Bobine · Pluie (`pluie`, rare)

> Generate an image: Bobine's model sheet, outfit variant RAINY DAY. Same deep brown skin, same face
> and big dark eyes, same short straight black bob with blunt bangs, small amber hoop earrings. Same
> mid pink beret. A short glossy mid pink raincoat with amber toggles, an off-white striped top
> under it, navy leggings, tall amber rain boots, a closed navy umbrella with an amber handle. No
> rain drops drawn. Colours: dominant pink #FF5C9A, accent amber #FFCF5C, navy and off-white only.
> POSES: 1 neutral: slight smile, leaning lightly on the closed umbrella like a cane, other hand in
> a pocket. 2 happy: big closed-eye smile, the closed umbrella raised high in one hand. 3 sad: small
> pout, looking down, holding the closed umbrella low, shoulders lowered.

## Bobine · Tapis rouge (`tapis-rouge`, légendaire)

> Generate an image: Bobine's model sheet, outfit variant RED CARPET GALA. Same deep brown skin,
> same face and big dark eyes, same short straight black bob with blunt bangs, small amber hoop
> earrings. No beret: a small amber hair clip in her bob. A long elegant floor-length mid pink
> evening gown with an off-white satin sash and amber trim, long navy evening gloves, amber drop
> earrings instead of the hoops, a small amber clutch, the dress covers her feet except the tips of
> navy heels. Colours: dominant pink #FF5C9A, accent amber #FFCF5C, navy and off-white only. POSES:
> 1 neutral: slight confident smile, one gloved hand holding the clutch, the other on her hip. 2
> happy: big closed-eye smile, one gloved hand waving at shoulder height. 3 sad: small pout, looking
> down, one gloved hand rubbing the back of her neck.

## Kazoo · Jazz (`jazz`, rare)

> Generate an image: Kazoo's model sheet, outfit variant JAZZ CLUB. Same light freckled skin, same
> face, same short messy auburn hair, same stocky build, still holding his shiny amber trumpet. No
> shako: a navy fedora with an amber band and a small cyan feather. A mid amber waistcoat over an
> off-white shirt with rolled sleeves, a cyan bow tie, navy trousers, navy and off-white two-tone
> shoes. Colours: dominant amber #FFCF5C, accent cyan #4FD8E8, navy and off-white only. POSES: 1
> neutral: cool half smile, trumpet held at his side, other hand tipping the fedora. 2 happy: big
> closed-eye grin, trumpet raised high in one fist, the other fist raised. 3 sad: small pout,
> eyebrows raised in the middle, looking down, trumpet hanging low, other hand rubbing the back of
> his neck.

## Kazoo · Kiosque (`kiosque`, rare)

> Generate an image: Kazoo's model sheet, outfit variant SUMMER BANDSTAND. Same light freckled skin,
> same face, same short messy auburn hair, same stocky build, still holding his shiny amber trumpet.
> No shako: a straw-coloured amber boater hat with a cyan ribbon band. A short-sleeved off-white
> shirt, a mid amber vest with navy piping, a cyan neckerchief, navy shorts with braces, off-white
> knee socks, navy shoes. Colours: dominant amber #FFCF5C, accent cyan #4FD8E8, navy and off-white
> only. POSES: 1 neutral: slight confident smile, trumpet held at his side, other thumb hooked in a
> brace. 2 happy: big closed-eye grin, trumpet raised high in one fist, the other fist raised. 3
> sad: small pout, looking down, trumpet hanging low, the other hand pulling the hat brim down.

## Kazoo · Tambour-major (`tambour-major`, légendaire)

> Generate an image: Kazoo's model sheet, outfit variant DRUM MAJOR. Same light freckled skin, same
> face, same short messy auburn hair, same stocky build, still holding his shiny amber trumpet. No
> shako: a very tall fluffy navy drum major hat with a huge cyan plume on top and an amber chin
> strap. A grand mid amber drum major tunic with off-white crossed sashes, big cyan epaulettes with
> fringes, a short navy cape lined with cyan, navy trousers with an amber side stripe, tall shiny
> navy boots. Colours: dominant amber #FFCF5C, accent cyan #4FD8E8, navy and off-white only. POSES:
> 1 neutral: proud slight smile, trumpet held against his chest, other hand on his hip. 2 happy: big
> closed-eye grin, trumpet raised high in one fist, the other fist raised. 3 sad: small pout,
> looking down, trumpet hanging low, other hand rubbing the back of his neck, the plume drooping.

## Miso · Pyjama (`pyjama`, rare)

> Generate an image: Miso's model sheet, outfit variant PYJAMAS. Same small cream cat, same face,
> big pointed ears, short tail, same small size, still holding the small navy handheld console with
> its violet cross button. A loose mid cyan pyjama shirt and trousers with violet piping and violet
> buttons, a long cyan night cap with a violet pompom flopping between its ears, navy slippers.
> Colours: dominant cyan #4FD8E8, accent violet #A993FF, navy and off-white only. POSES: 1 neutral:
> sleepy slight smile, holding the console in both paws at chest height. 2 happy: big closed-eye
> smile, one paw raised in a fist, the console in the other paw. 3 sad: small pout, ears lowered,
> looking down, the console held low, one paw rubbing the back of its neck.

## Miso · Tournoi (`tournoi`, rare)

> Generate an image: Miso's model sheet, outfit variant ESPORTS TOURNAMENT. Same small cream cat,
> same face, big pointed ears, short tail, same small size, still holding the small navy handheld
> console with its violet cross button. A mid cyan esports team jersey with violet sleeves and a
> plain off-white collar, no text and no logo, a big navy gaming headset with violet ear cups
> resting around its neck, navy jogging trousers, off-white sneakers with cyan soles, short cyan
> fingerless gloves. Colours: dominant cyan #4FD8E8, accent violet #A993FF, navy and off-white only.
> POSES: 1 neutral: focused slight smile, holding the console in both paws at chest height. 2 happy:
> big closed-eye smile, one paw raised in a fist, the console in the other paw. 3 sad: small pout,
> ears lowered, looking down, the console held low, one paw rubbing the back of its neck.

## Miso · Mage (`mage`, mythique)

> Generate an image: Miso's model sheet, outfit variant WIZARD. Same small cream cat, same face, big
> pointed ears, short tail, same small size, still holding the small navy handheld console with its
> violet cross button. A big floppy pointed mid cyan wizard hat with a violet band, its cat ears
> poking through two holes in the hat. A long mid cyan wizard robe with wide violet-lined sleeves
> and an off-white collar, a navy belt with a violet buckle, the robe hem over small navy boots, a
> short navy wooden staff tucked under one arm. Colours: dominant cyan #4FD8E8, accent violet
> #A993FF, navy and off-white only. POSES: 1 neutral: slight confident smile, holding the console in
> both paws like a spellbook. 2 happy: big closed-eye smile, one paw raised in a fist, the console
> in the other paw. 3 sad: small pout, ears lowered, looking down, the console held low, one paw
> rubbing the back of its neck.

## Riff · Cuir (`cuir`, rare)

> Generate an image: Riff's model sheet, outfit variant LEATHER JACKET. Same light skin, same face,
> same tall spiky mid pink mohawk with shaved navy sides, same mint stud earring, still with his
> electric guitar with a mid pink body and a mint pickguard on its navy strap. A short dark navy
> leather biker jacket with mint zips and a pink inner lining, worn open over a plain mid pink
> t-shirt (no print), slim off-white jeans, navy high-top sneakers with mint soles. Colours:
> dominant pink #FF5C9A, accent mint #8FE388, navy and off-white only. POSES: 1 neutral: slight
> confident smirk, one hand on the guitar neck, the other in a jacket pocket. 2 happy: big
> closed-eye grin, one arm raised making the rock-and-roll horns hand sign. 3 sad: small pout,
> eyebrows raised in the middle, looking down, one hand rubbing the back of his neck.

## Riff · Garage (`garage`, rare)

> Generate an image: Riff's model sheet, outfit variant GARAGE BAND. Same light skin, same face,
> same tall spiky mid pink mohawk with shaved navy sides, same mint stud earring, still with his
> electric guitar with a mid pink body and a mint pickguard on its navy strap. An oversized mid pink
> and navy plaid flannel shirt tied around his waist, a plain off-white tank top, mint cargo shorts
> with big pockets, navy and off-white striped knee socks, chunky navy high-top sneakers. Colours:
> dominant pink #FF5C9A, accent mint #8FE388, navy and off-white only. POSES: 1 neutral: relaxed
> half smile, one hand on the guitar neck, the other thumb hooked in a pocket. 2 happy: big
> closed-eye grin, one fist raised high. 3 sad: small pout, looking down, shoulders lowered, one
> hand rubbing the back of his neck.

## Riff · Glam (`glam`, mythique)

> Generate an image: Riff's model sheet, outfit variant GLAM ROCK STAGE. Same light skin, same face,
> same tall spiky mid pink mohawk with shaved navy sides, same mint stud earring, still with his
> electric guitar with a mid pink body and a mint pickguard on its navy strap. A long dramatic mid
> pink stage coat reaching his calves with huge padded pointed shoulders, a high mint collar and
> mint lining, an off-white ruffled shirt, slim navy trousers, very tall navy platform boots with
> mint soles that make him a little taller. Plain fabrics, no sequins, no sparkles. Colours:
> dominant pink #FF5C9A, accent mint #8FE388, navy and off-white only. POSES: 1 neutral: proud
> smirk, one hand on the guitar neck, the other on his hip. 2 happy: big closed-eye grin, one arm
> raised making the rock-and-roll horns hand sign. 3 sad: small pout, looking down, the guitar
> hanging, one hand rubbing the back of his neck.

## Maestra · Répétition (`repetition`, rare)

> Generate an image: Maestra's model sheet, outfit variant REHEARSAL. Same warm olive tan skin with
> soft wrinkles, same face, same big round amber reading glasses, same huge cloud of wild curly
> off-white hair, still holding her thin off-white conductor's baton. A cosy long mid violet knitted
> cardigan with big amber buttons over an off-white turtleneck, a long amber scarf, a navy pleated
> skirt below the knee, navy tights, small navy shoes, a navy folder of sheet music tucked under one
> arm (no visible notes or text). Colours: dominant violet #A993FF, accent amber #FFCF5C, navy and
> off-white only. POSES: 1 neutral: slight smile, the baton held up lightly at chest height, the
> folder under the other arm. 2 happy: big closed-eye smile, the baton raised high, the other fist
> raised. 3 sad: small pout, eyebrows raised in the middle, looking down, the baton held low, the
> other hand rubbing the back of her neck.

## Maestra · Plein air (`plein-air`, rare)

> Generate an image: Maestra's model sheet, outfit variant OPEN-AIR SUMMER CONCERT. Same warm olive
> tan skin with soft wrinkles, same face, same big round amber reading glasses, same huge cloud of
> wild curly off-white hair, still holding her thin off-white conductor's baton. A wide-brimmed
> amber straw sun hat with a violet ribbon resting on top of her cloud of hair (the hair still
> clearly visible around it), a light mid violet linen jacket with rolled sleeves over an off-white
> blouse, cropped navy trousers, navy sandals. Colours: dominant violet #A993FF, accent amber
> #FFCF5C, navy and off-white only. POSES: 1 neutral: slight smile, the baton held up lightly at
> chest height, the other hand holding the hat brim. 2 happy: big closed-eye smile, the baton raised
> high, the other fist raised. 3 sad: small pout, looking down, the baton held low, the other hand
> pulling the hat brim down.

## Maestra · Opéra (`opera`, mythique)

> Generate an image: Maestra's model sheet, outfit variant GRAND OPERA GALA. Same warm olive tan
> skin with soft wrinkles, same face, same big round amber reading glasses, same huge cloud of wild
> curly off-white hair, still holding her thin off-white conductor's baton. A tall ornate amber hair
> comb set in her cloud of hair, a long dramatic mid violet opera cape reaching the floor with a
> very high stand-up collar lined in amber, under it an off-white high-collar blouse with an amber
> brooch, long navy gloves, a long navy skirt, small navy shoes. Colours: dominant violet #A993FF,
> accent amber #FFCF5C, navy and off-white only. POSES: 1 neutral: proud slight smile, the baton
> held up lightly at chest height, the other hand holding the edge of the cape. 2 happy: big
> closed-eye smile, the baton raised high, the cape swept open by the other arm. 3 sad: small pout,
> looking down, the baton held low, the other hand rubbing the back of her neck.

## Tenues clin d'œil (2026-12-08)

Chaque prompt commence par cette consigne, au nom du personnage. Pour Orbit-7, ajouter après
« RIGHT of the image » : « (the speaker ear piece visible on the LEFT of the image, the screen
offset towards the right) ». Mêmes contrôles qu'avant : sens, taille (`heights.py` ou têtes côte à
côte ; `"scale": "sheet"` quand la tête a la taille d'origine mais pas la hauteur ; un nombre, comme
`"scale": 0.8`, quand ChatGPT a dessiné la tête plus grosse que sur la planche d'origine), zones.
Si le personnage dérive (visage, yeux, taille de tête), refaire la planche en retouche de l'originale :
voir « Planches refaites en retouche » ci-dessous.

> Same rules as the previous variants, with one change: this time the outfit AND the accessories
> may change. Same character as <Nom>'s original model sheet above (same face, same hair, same
> skin, same colours), same line art and shading, SAME BODY SIZE as <his/her/its> original sheet.
> FACING THE SAME WAY as the original: three-quarter view, face turned towards the RIGHT of the
> image. Landscape 3:2, three figures side by side (left to right: neutral, happy, sad), feet on
> the same ground line, plain flat grey #808080, no floor, no shadow, no text, no logo, no emblem,
> no manga symbols (no effect lines, sparkles, sweat drops, hearts or stars).

## Pulsar · Ninja (`ninja`, mythique, clin d'œil)

> Generate an image now: Pulsar's model sheet, outfit variant NINJA. Keep her soft cyan-teal hair
> in the same high messy bun with loose strands and her big teal eyes. Her oversized round
> headphones (cyan cups, pink rims) now hang around her neck. Tied around her forehead: a long
> navy cloth headband with a plain off-white metal plate engraved with one small musical eighth
> note (no other mark), its long tails fluttering behind her head. A sleeveless navy ninja top
> with a high collar, a long mid pink scarf, navy fingerless gloves and forearm guards, a cyan
> sash belt, navy shorts with the shins wrapped in off-white bandages, a small navy pouch strapped
> on one thigh, navy open-toe ninja sandals, a small rolled cyan scroll tied on her back. Colours:
> dominant cyan #4FD8E8, accent pink #FF5C9A, navy and off-white only. POSES: 1 neutral: confident
> slight smile, one hand making a two-finger ninja hand sign at chest height, the other on her
> hip. 2 happy: big closed-eye grin, one fist raised at shoulder height. 3 sad: small pout,
> looking down, one hand rubbing the back of her neck. Reply only with the image.

## Groove · Pirate (`pirate`, mythique, clin d'œil)

> Generate an image now: Groove's model sheet, outfit variant PIRATE CAPTAIN. Same warm brown
> skin, same face, small hoop earrings, same big voluminous dark brown curls, same round
> violet-tinted sunglasses. No cap: a wide battered straw hat with a violet band sits on his
> curls. A long navy captain's coat with amber trim and amber buttons worn over his shoulders like
> a cape, its sleeves empty and hanging, over an open mid amber shirt, a wide off-white sash at
> the waist, navy knee-length trousers, tall navy boots with amber cuffs. He holds a small amber
> brass spyglass. Colours: dominant amber #FFCF5C, accent violet #A993FF, navy and off-white only.
> POSES: 1 neutral: relaxed swagger, half smile, the spyglass resting on his shoulder, the other
> hand on the hat brim. 2 happy: wide grin with a wink, the spyglass raised high in one fist. 3
> sad: small pout, looking down, pulling the hat brim down over his brow. Reply only with the
> image.

## Orbit-7 · Mécha (`mecha`, mythique, clin d'œil)

> Generate an image now: Orbit-7's model sheet, outfit variant MECHA ARMOUR. Same small DJ robot,
> same round helmet, same face ONLY on the dark navy screen with simple mint pixel shapes, same
> round speaker ear pieces. New: heavy mecha armour over its body: big blocky violet shoulder
> plates with mint vents, a chunky off-white chest plate with a small round mint core light, a
> tall sharp V-shaped mint crest on the forehead of the helmet above the screen instead of the two
> antennas, navy armoured gauntlets, thick violet armoured boots with small mint thrusters at the
> heels, two small violet thruster pods on its back. Colours: dominant violet #A993FF, accent mint
> #8FE388, navy and off-white only. POSES: 1 neutral: two calm dot eyes, small curve smile, one
> armoured fist resting in the other palm. 2 happy: two upward arcs, wide smile, fist raised. 3
> sad: dot eyes with slanted lines, small wavy mouth, head down, hands behind its back. Reply only
> with the image.

## Bobine · Magique (`magique`, mythique, clin d'œil)

> Generate an image now: Bobine's model sheet, outfit variant MAGICAL GIRL. Same deep brown skin,
> same face and big dark eyes, same short straight black bob with blunt bangs, small amber hoop
> earrings. No beret and no camera: a big amber ribbon bow on one side of her hair. A magical girl
> outfit: a mid pink dress with a big off-white sailor collar edged with pink stripes, a large
> amber bow on the chest with a small round off-white brooch, short puffed sleeves, long off-white
> gloves, a short layered pink and off-white skirt, pink knee-high boots with amber trim. She
> holds a short magic wand topped with a small amber film reel. Colours: dominant pink #FF5C9A,
> accent amber #FFCF5C, navy and off-white only. POSES: 1 neutral: confident smile, the wand held
> up at chest height, the other hand on her hip. 2 happy: big closed-eye smile, the wand raised
> high. 3 sad: small pout, looking down, the wand held low, the other hand rubbing the back of her
> neck. Reply only with the image.

## Kazoo · Combat (`combat`, mythique, clin d'œil)

> Generate an image now: Kazoo's model sheet, outfit variant MARTIAL ARTIST. Same light freckled
> skin, same face, same short messy auburn hair, same stocky build. No shako: bare head with his
> messy hair. A martial arts gi: a mid amber gi top with wide sleeves over a navy undershirt, a
> cyan belt tied at the waist with long ends, matching mid amber wide trousers, cyan wristbands,
> navy boots with off-white laces. His shiny amber trumpet is slung on his back by a navy strap,
> the bell visible over his shoulder. Colours: dominant amber #FFCF5C, accent cyan #4FD8E8, navy
> and off-white only. POSES: 1 neutral: confident grin, fists raised in a fighting stance. 2
> happy: big closed-eye grin, one fist punching up high. 3 sad: small pout, eyebrows raised in the
> middle, looking down, one hand rubbing the back of his neck. Reply only with the image.

## Miso · Détective (`detective`, légendaire, clin d'œil)

> Generate an image now: Miso's model sheet, outfit variant DETECTIVE. Same small cream cat, same
> face, big pointed ears, short tail, SAME SMALL SIZE as its original sheet. No console: it holds
> a big magnifying glass with a violet handle and an off-white lens. A small mid cyan blazer over
> an off-white shirt, a violet bow tie, navy shorts, navy socks and small navy shoes, big round
> navy glasses. Colours: dominant cyan #4FD8E8, accent violet #A993FF, navy and off-white only.
> POSES: 1 neutral: clever half smile, holding the magnifying glass up beside its face (the face
> stays visible). 2 happy: big closed-eye smile, one paw pointing forward, the magnifying glass in
> the other paw. 3 sad: small pout, ears lowered, looking down, the magnifying glass held low, one
> paw rubbing the back of its neck. Reply only with the image.

## Riff · Gakuran (`gakuran`, légendaire, clin d'œil)

> Generate an image now: Riff's model sheet, outfit variant SCHOOL DELINQUENT. Same light skin,
> same face, same tall spiky mid pink mohawk with shaved navy sides, same mint stud earring. A
> long dark navy school uniform coat with a very high stiff collar, worn open and reaching his
> calves, mint buttons, a thin mint chain hanging from the collar, a plain mid pink t-shirt
> underneath (no print), wide navy trousers, navy shoes. His electric guitar with a mid pink body
> is slung on his back by its navy strap, the neck rising over one shoulder. Colours: dominant
> pink #FF5C9A, accent mint #8FE388, navy and off-white only. POSES: 1 neutral: cool half smile,
> both hands in his trouser pockets, standing tall. 2 happy: big closed-eye grin, one arm raised
> making the rock-and-roll horns hand sign. 3 sad: small pout, eyebrows raised in the middle,
> looking down, one hand rubbing the back of his neck. Reply only with the image.

## Maestra · Sensei (`sensei`, légendaire, clin d'œil)

> Generate an image now: Maestra's model sheet, outfit variant MARTIAL ARTS MASTER. Same warm
> olive tan skin with soft wrinkles, same face, same big round amber reading glasses, same huge
> cloud of wild curly off-white hair. Instead of her conductor's baton: a long navy wooden walking
> staff, taller than her, with an amber cord wound near the top. A loose mid violet kung-fu jacket
> with off-white knotted buttons and wide sleeves, a wide amber sash at the waist, wide navy
> trousers, shins wrapped in off-white cloth, navy cloth shoes, a small amber gourd hanging from
> the sash. Colours: dominant violet #A993FF, accent amber #FFCF5C, navy and off-white only.
> POSES: 1 neutral: calm wise smile, both hands resting on top of the staff. 2 happy: big
> closed-eye smile, the staff raised high in one hand, the other fist raised. 3 sad: small pout,
> looking down, leaning on the staff with one hand, the other hand rubbing the back of her neck.
> Reply only with the image.

## Planches refaites en retouche (2026-12-08)

L'audit des skins a trouvé cinq tenues clin d'œil où le personnage dérivait : Kazoo Combat (tête
plus grosse, yeux clairs), Riff Gakuran (proportions moins chibi), Miso Tournoi (dessiné plus grand),
Maestra Sensei et Pulsar Ninja (visage et yeux différents). Elles ont été refaites en **retouche de la
planche d'origine** plutôt qu'en suite de conversation, et les cinq sont sorties à la bonne taille,
avec le même visage (contrôle : silhouettes superposées origine/skin, `heights.py`).

1. Joindre la planche d'origine : ChatGPT › Espace › Images › menu du fichier › « En discuter »
   (titres inventés par ChatGPT : reconnaître la planche à l'œil ou par une empreinte de couleurs
   comparée à `source/model-sheet.png`). Pulsar, Groove et Orbit-7 n'y sont pas : joindre le fichier
   du dépôt.
2. Envoyer le prompt du skin (section ci-dessus) précédé de :

> The attached image is the ORIGINAL model sheet of <Nom>. EDIT THIS IMAGE to make <his/her/its>
> outfit variant <VARIANTE>: change only <his/her/its> clothes and accessories, keep everything
> else. KEEP EXACTLY as in the attached image: the same face (same eyes, same eye colour, same
> eyebrows, same mouth style), <coiffure et signes du personnage>, the same skin, the same head
> size, the same body size and the same chibi proportions, the same line art and flat cel shading,
> three figures side by side (left to right: neutral, happy, sad), each facing the same way as in
> the attached image (three-quarter view, face turned towards the RIGHT of the image), feet on the
> same ground line, plain flat grey #808080 background, no floor, no shadow, no text, no logo, no
> emblem, no manga symbols (no effect lines, sparkles, sweat drops, hearts or stars). NEW OUTFIT: …

3. La retouche sort parfois en 1535 × 1024 : ajouter à droite une colonne du gris du bord avant
   `split_sheet.py` (c'est du fond, pas le personnage).

Les planches dessinées à l'échelle de l'originale prennent `"scale": "sheet"` (Kazoo Combat,
Miso Tournoi, Maestra Sensei) ; Riff Gakuran et Pulsar Ninja gardent l'échelle par hauteur, qui
tombe juste (même hauteur que l'originale).

Sept autres tenues ont été refaites de la même façon le même jour : Pulsar Hiver (visage qui
dérivait) et Rock, Groove Plage, Smoking et Pirate, Orbit-7 Hiver et Comète (tête et écran plus
gros que l'original). Toutes sortent à la hauteur de l'originale (1,00× à l'audit) et gardent
l'échelle par hauteur. Pour Orbit-7, ajouter au prompt « the speaker ear piece visible on the LEFT
of the head, the screen offset towards the right ».

## Même tête sur tous les skins (2026-12-29)

Huit planches refaites parce que la tête ne ressemblait plus au personnage : Bobine Ciné et Magique,
Miso Mage et Détective, Kazoo Kiosque et Combat, Orbit-7 Pilote et Mécha (lavande de la planche d'origine).
Méthode retenue : donner à ChatGPT **la planche existante du skin** à modifier (« EDIT IMAGE 1, KEEP it
exactly, CHANGE ONLY the head ») et une planche juste du personnage en image 2, puis une retouche ciblée
des défauts dans la même conversation. Tenue, accessoires et poses ne bougent pas. Ne jamais coller une
tête découpée ni redessiner un chapeau déjà bien porté. Découper à l'échelle du skin déjà en ligne, puis
regarder les sept couleurs (`patches` à revoir : bouche de Bobine Ciné).

## Agrandir la collection (2026-12-29)

Trois personnages, Diva, Aura et Roc (`avatars/<id>/source/PROMPTS.txt`), et 25 planches de skins, une
conversation ChatGPT par planche : la planche d'origine jointe, le prompt fait par `buildSkinPrompt`
(`src/lib/avatar/skinPrompt.ts`) avec la tenue ci-dessous. Toutes en `"scale": "sheet"`, sauf Aura
Abysses. Bobine Lunettes n'a pas de planche : des lunettes carrées posées par le moteur (`accessory`,
`eyes`). La langue est presque toujours de la teinte de l'accent : une boîte `skin` dans `patches`
pour la pose contente. Pour Aura, des tenues amples et couvrantes. Roc ne
tient rien : la pierre reste dans la zone `skin`, une couleur ne change que ses cristaux et sa mousse.

### Diva · Loge (`loge`, rare)

> a cosy long dressing gown in mid amber satin, tied at the waist with a pink sash, with a wide
> off-white quilted shawl collar and cuffs, over an off-white nightdress down to the ankles; soft
> pink slippers with an off-white pompom. No gloves: bare hands in the same dark brown skin.

### Diva · Voyage (`voyage`, rare)

> an elegant winter travel outfit: a long navy coat fitted at the waist and flaring at the bottom,
> with a wide fluffy amber faux-fur collar, amber fur cuffs, two rows of amber buttons and a pink
> belt; an amber dress hem visible under the coat; off-white gloves; navy ankle boots. A small
> round amber handbag hangs from the strap on her hip on the left side of the image.

### Diva · Super-héroïne (`super-heroine`, légendaire)

> a superheroine costume: a mid amber long-sleeved bodysuit with one plain navy diagonal band and
> no emblem, a wide pink belt with a round amber buckle, a short flared navy skirt, navy gloves,
> navy knee boots with amber cuffs, and a long pink cape fastened at the shoulders and flowing
> behind her on the LEFT side of the image. No mask.

### Diva · Phénix (`phenix`, mythique)

> a PHOENIX costume that changes the whole silhouette: two large feathered wings growing from her
> back, open on both sides, mid amber with pink tips, made of a few big simple feathers; a bodice
> of overlapping amber feathers; a long skirt made of three layers of big feathers going from
> amber at the waist to pink at the hem, with three long tail feathers on the LEFT side of the
> image; navy long gloves with amber feather cuffs; navy shoes. The fan is made of the same amber
> and pink feathers. Each figure stays under 450 px wide, wings included, with plain grey between
> the figures.

### Aura · Pyjama (`pyjama`, rare)

> a loose two-piece navy pyjama with pink piping, off-white buttons and a small round collar,
> sleeves a little too long, an oversized chunky violet knitted cardigan worn open over it, and
> big fluffy pink slippers.

### Aura · Ville (`ville`, rare)

> a city outfit: a mid violet duffle coat down to the knees with pink toggles and an off-white
> lining, a navy turtleneck, navy tights, chunky pink ankle boots with off-white soles, and a
> small off-white shoulder bag on a navy strap.

### Aura · Gothique (`gothique`, légendaire)

> a Victorian gothic outfit: a navy corset dress with a full knee-length skirt of three ruffled
> layers edged with violet lace, an off-white jabot with a plain round pink brooch, long navy bell
> sleeves lined with violet lace, navy tights, high navy platform boots with violet laces.

### Aura · Abysses (`abysses`, mythique)

> a LITTLE KEEPER OF THE DEEP SEA costume that changes the whole silhouette: a big loose
> bell-shaped dark navy robe falling straight from the shoulders to the ankles, closed up to the
> neck, long wide sleeves, no waistline, the body shape fully hidden like under a rain cape; its
> bottom edge is a wide ring of rounded violet fins; two rows of simple round pink dots down the
> front of the robe, painted flat with no glow; a high violet fin-shaped collar standing behind
> her neck; navy round-toed boots just visible; and, growing from the top front of her bell, one
> thin curved navy anglerfish stalk ending in a round off-white light, painted flat with no glow.
> Same slim childlike chibi body and proportions as the attached sheet. She holds a short navy
> lantern staff topped with a round pink pearl instead of the microphone. Leave at least 40 pixels
> of grey between the three figures.

Deuxième essai : le premier, une robe bustier, ne convenait pas à un personnage aussi jeune.
Dessinée plus petite que l’originale : `"scale": 1.09`.

### Orbit-7 · Nœud papillon (`noeud`, commune)

> EXACTLY the outfit of the attached image, every garment, shoe and accessory unchanged, with ONE
> single difference: the violet scarf is replaced by a big simple violet bow tie with a small mint
> round knot, worn at the neck just under the helmet. Nothing else changes.

### Kazoo · Bonnet (`bonnet`, commune)

> EXACTLY the outfit of the attached image, every garment, shoe and accessory unchanged, with ONE
> single difference: instead of the tall shako hat, a chunky knitted amber beanie with a wide
> folded cyan rib and a big round off-white pompom, really worn: the folded rib passes in front of
> the forehead, the auburn hair comes out only below it, nothing goes through it. Head, hair below
> the hat and body keep exactly the same size, so the figure is a little shorter. Nothing else
> changes, he keeps his trumpet.

### Miso · Écharpe (`echarpe`, commune)

> EXACTLY the outfit of the attached image, every garment, shoe and accessory unchanged, with ONE
> single difference: a thick knitted violet scarf wrapped once around the neck over the hoodie,
> one short end hanging on the chest with a small off-white fringe. Nothing else changes.

### Riff · Bandana (`bandana`, commune)

> EXACTLY the outfit of the attached image, every garment, shoe and accessory unchanged, with ONE
> single difference: a plain pink bandana with a few small off-white dots, tied around the neck,
> the folded triangle on the upper chest. Nothing else changes.

### Maestra · Ruban (`ruban`, commune)

> EXACTLY the outfit of the attached image, every garment, shoe and accessory unchanged, with ONE
> single difference: a wide plain amber ribbon tied around the cloud of white hair like a
> headband, passing in front of the hair above the forehead, with a big simple bow on the side of
> the head turned towards the viewer. The hair keeps its exact shape and size. Nothing else
> changes.

### Pulsar · Astronaute (`astronaute`, légendaire)

> an ASTRONAUT costume: a puffy off-white space suit with navy joints at the elbows, waist and
> knees, a wide cyan metal neck ring, pink piping, a simple navy chest box with three plain round
> cyan and pink buttons (no letters, no symbols), big off-white gloves, chunky navy moon boots.
> Her head is bare: same high messy bun, and she keeps her headphones with cyan cups and pink rims
> on her ears exactly as in the attached image. A round space helmet with a navy visor and a pink
> rim is held under one arm in the neutral and sad poses, and rests against her hip in the happy
> pose.

### Groove · Chevalier (`chevalier`, légendaire)

> a KNIGHT costume: off-white plate armour with navy edges (breastplate, rounded shoulder plates,
> arm guards, leg plates, pointed-toe armoured boots), a short amber tabard over the breastplate
> with one plain wide violet vertical stripe (no emblem), a short violet cape, a navy belt with a
> sheathed sword with an amber hilt at his hip. NO hat, NO cap, NO helmet and NO sunglasses: his
> head is bare with all his dark brown curls visible, his hoop earrings stay.

Retouche : les deux mains gantées de marine, pouce compris.

### Orbit-7 · Roi (`roi`, légendaire)

> a KING costume: a simple off-white crown with five rounded points, mint round stones and a
> violet band, sitting on top of the violet helmet BETWEEN the two antennas, which stay visible
> with their mint tips; a long violet royal cape with a wide off-white fur collar with small navy
> spots, closed by a round mint clasp, open at the front on the same off-white and violet robot
> body; navy gloves and boots; it holds a short off-white and violet sceptre topped with a round
> mint ball. No scarf. The screen face, the helmet and the ear pieces stay exactly the same.

### Bobine · Vampire (`vampire`, légendaire)

> a classic VAMPIRE costume: a long navy cape with a pink lining and a very high pointed collar
> standing behind her head, closed by a round amber brooch; an off-white shirt with a ruffled
> jabot, a fitted navy waistcoat with amber buttons, wide navy trousers, polished navy boots with
> a small heel. NO beret and NO camera: her straight black bob and blunt bangs are fully visible.
> Normal closed mouth, NO fangs, NO blood, nothing scary.

### Kazoo · Mousquetaire (`mousquetaire`, légendaire)

> a MUSKETEER costume: a wide-brimmed amber hat with one big cyan feather, really worn: the brim
> passes in front of the forehead and the auburn hair comes out only below it, nothing goes
> through it; a short cyan cape over one shoulder, an amber tabard with a plain off-white border
> (NO cross, NO emblem) over a navy doublet, a wide off-white lace collar, off-white cuffs, puffy
> navy breeches, tall navy boots with folded tops, a wide navy belt with an amber buckle and a
> sheathed rapier. No trumpet. Keep his short stocky round build.

### Miso · Pharaon (`pharaon`, légendaire)

> a PHARAOH costume: a cyan and off-white striped royal headdress falling on both sides of the
> face to the shoulders, with a plain violet band across the forehead (no snake, no emblem), BOTH
> big cat ears coming out above the headdress and fully visible; a wide round collar with cyan,
> violet and off-white rings covering the shoulders, a sleeveless off-white tunic to the knees
> with a cyan belt and a violet front panel, violet arm bands, simple navy sandals; it holds a
> short cyan and navy striped crook. No game console. SAME SMALL SIZE as the attached sheet, same
> tail.

Retouche : tunique marine à fin ourlet blanc cassé (elle se confondait avec le pelage), oreilles
basses dans la pose triste.

### Riff · Squelette (`squelette`, légendaire)

> a friendly SKELETON costume: a navy jumpsuit covering arms and legs, with thick padded off-white
> cartoon bones sewn on it in relief (simple ribs on the chest, arm bones, a pelvis shape, leg
> bones), navy gloves with simple off-white finger bones, a pink hood lying down on his back, a
> wide pink belt, chunky navy boots with mint laces. His face is NOT painted: same bare face, same
> mint stud earring, same pink mohawk. He keeps his pink electric guitar with the mint pickguard
> on its navy strap.

### Maestra · Alchimiste (`alchimiste`, légendaire)

> an ALCHEMIST costume: a long open violet coat reaching the ankles with wide navy cuffs and big
> patch pockets, over an off-white shirt, a navy leather apron and navy trousers, a thick navy
> belt carrying three small round glass flasks with amber liquid and corks, navy ankle boots. She
> keeps her big round amber glasses on her nose, and a pair of round brass-amber workshop goggles
> is pushed up in the front of her white hair, which keeps its exact shape and size. Instead of
> the baton she holds a small round-bottom flask with amber liquid, no smoke, no bubbles, no glow.

### Roc · Jardin (`jardin`, rare)

> a gardener outfit: a big off-white work apron with two straps, two buttons and one navy pocket,
> tied behind his back, and a wide off-white straw hat with a cyan ribbon worn on his head; his
> mint two-leaf sprout grows out through the top of the hat, fully visible. The cyan crystals and
> the moss stay. Leave plain grey between the three figures: no figure gets wider than in the
> attached image. Hands empty in all three poses.

### Roc · Hiver (`hiver`, rare)

> a winter outfit: a very big chunky knitted mint scarf wrapped around his neck, one end hanging
> on his chest, thick off-white snow lying on his shoulders, on top of his head around the sprout
> and on his feet instead of the moss patches, and the pointed cyan crystals become long clear
> cyan icicles standing at the same place with the same outline. The belly stone stays visible.
> Leave plain grey between the three figures: no figure gets wider than in the attached image.
> Hands empty in all three poses.

### Roc · Gladiateur (`gladiateur`, légendaire)

> a GLADIATOR costume: an open-faced navy helmet with a tall cyan brush crest running from front
> to back, his face fully visible and his sprout coming out at the front of the crest; one large
> off-white layered shoulder guard on the shoulder at the RIGHT side of the image, held by a navy
> strap across the chest; a very wide navy belt with a round plain cyan buckle; a short skirt of
> thick off-white leather strips with navy studs; navy wrist guards; navy sandals with straps.
> The crystals stay on the other shoulder. No weapon, no shield. Leave plain grey between the
> three figures: no figure gets wider than in the attached image. Hands empty in all three poses.

### Roc · Géode (`geode`, mythique)

> a LIVING GEODE that changes the whole silhouette: his round belly stone has opened like a split
> geode, a big oval hollow with a thick off-white rim, filled with simple large faceted cyan
> crystals, painted flat with no glow; a crown of seven tall pointed cyan crystals grows around
> the back of his head, the mint sprout still in front of it on top of the head; huge clusters of
> big cyan crystals replace the moss on BOTH shoulders; smaller cyan crystals along his forearms;
> feet edged with small mint crystals. His face and the slate-blue stone of his head, arms and
> legs stay the same. Leave plain grey between the three figures: no figure gets wider than in
> the attached image. Hands empty in all three poses.

Deux retouches ensuite, planche jointe : Jardin, les boutons marron passent en marine ; Gladiateur,
l'épaulière et la sangle de la pose contente du même côté que les autres, le métal gris en blanc cassé.
