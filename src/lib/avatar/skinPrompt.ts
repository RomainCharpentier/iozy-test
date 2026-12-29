// Le prompt d'un skin pour ChatGPT (atelier des skins). Contre la dérive (un personnage qu'on ne
// reconnaît plus), le prompt part de la planche d'origine jointe et demande de la *modifier* :
// tête, visage, coiffure, peau, taille et poses restent ceux de l'image, seule la tenue change.
// Les descriptions reprennent les prompts des planches (docs/avatar-chibi/avatars/*/source/PROMPTS.txt).

export interface CharacterBrief {
  name: string
  /** her, his, its */
  pronoun: string
  face: string
  hair: string
  body: string
  /** les accessoires signature, qu'une tenue clin d'œil peut changer */
  accessories: string
  colours: string
}

export const CHARACTER_BRIEFS: Record<string, CharacterBrief> = {
  pulsar: {
    name: 'Pulsar',
    pronoun: 'her',
    face: 'young woman, light skin, big teal eyes, small nose and mouth',
    hair: 'soft cyan-teal hair in a high messy bun with loose strands',
    body: 'slim, average height (the reference height of the collection)',
    accessories: 'oversized round headphones with cyan cups and pink rims',
    colours: 'dominant cyan #4FD8E8, accent pink #FF5C9A',
  },
  groove: {
    name: 'Groove',
    pronoun: 'his',
    face: 'young man, warm brown skin, relaxed confident face, small hoop earrings',
    hair: 'dark brown curls',
    body: 'slim, a little taller than Pulsar',
    accessories: 'round violet-tinted sunglasses and his cap',
    colours: 'dominant amber #FFCF5C, accent violet #A993FF',
  },
  'orbit-7': {
    name: 'Orbit-7',
    pronoun: 'its',
    face: 'small DJ robot whose face exists ONLY on a dark navy screen, drawn with simple mint pixel shapes (dot eyes, small mouth)',
    hair: 'a round violet helmet around the screen, with two antennas',
    body: 'small and round, off-white body with violet panels, navy gloves and boots',
    accessories: 'round speaker ear pieces and a violet scarf',
    colours: 'dominant violet #A993FF, accent mint #8FE388',
  },
  bobine: {
    name: 'Bobine',
    pronoun: 'her',
    face: 'young woman, deep brown skin',
    hair: 'short straight black bob with blunt bangs',
    body: 'slim, average height',
    accessories: 'a mid pink beret tilted to one side and a small vintage film camera on a strap',
    colours: 'dominant pink #FF5C9A, accent amber #FFCF5C',
  },
  kazoo: {
    name: 'Kazoo',
    pronoun: 'his',
    face: 'young man, light skin with freckles, round cheerful face',
    hair: 'short messy auburn hair',
    body: 'short and stocky with a round build',
    accessories: 'a tall amber marching band shako hat with a cyan plume and a shiny amber trumpet',
    colours: 'dominant amber #FFCF5C, accent cyan #4FD8E8',
  },
  miso: {
    name: 'Miso',
    pronoun: 'its',
    face: 'small round anthropomorphic cat, cream-coloured fur with a slightly darker cream muzzle and inner ears, big round eyes',
    hair: 'big pointed cat ears and a short tail',
    body: 'standing on two legs, SMALLER than the other characters (about 80% of Pulsar), same head-to-body ratio',
    accessories: 'a small retro handheld game console in a navy case',
    colours: 'dominant cyan #4FD8E8, accent violet #A993FF',
  },
  riff: {
    name: 'Riff',
    pronoun: 'his',
    face: 'young East Asian man, light skin, a small mint stud earring',
    hair: 'a tall spiky mid pink mohawk with shaved navy sides',
    body: 'lanky and slim, about as tall as Pulsar mohawk included',
    accessories: 'an electric guitar with a pink body and a mint pickguard on a navy strap',
    colours: 'dominant pink #FF5C9A, accent mint #8FE388',
  },
  maestra: {
    name: 'Maestra',
    pronoun: 'her',
    face: 'small energetic old woman, warm olive tan skin with a few soft wrinkles, big round amber reading glasses',
    hair: 'a huge cloud of wild curly off-white hair',
    body: 'small, slightly shorter than Pulsar',
    accessories: 'a thin off-white conductor’s baton',
    colours: 'dominant violet #A993FF, accent amber #FFCF5C',
  },
  diva: {
    name: 'Diva',
    pronoun: 'her',
    face: 'woman in her thirties, dark brown skin, full cheeks, warm confident face, amber drop earrings',
    hair: 'navy-black hair in a very tall smooth oval beehive updo with a round top, a pink ribbon tied around its base with a knot at the back, a soft swept fringe on the forehead',
    body: 'round and full-figured, average height, tall updo included in the figure height',
    accessories: 'a large open pink feather fan with a navy handle',
    colours: 'dominant amber #FFCF5C, accent pink #FF5C9A',
  },
  aura: {
    name: 'Aura',
    pronoun: 'her',
    face: 'jellyfish girl, pale lavender skin, calm face, violet eyes',
    hair: 'instead of hair, a wide smooth pink jellyfish bell with a scalloped edge in front of the forehead, darker pink petal shapes on top, and long wavy pink and violet tentacles hanging from under it',
    body: 'slim, average height',
    accessories: 'a small navy hand microphone with a violet band',
    colours: 'dominant pink #FF5C9A, accent violet #A993FF',
  },
  roc: {
    name: 'Roc',
    pronoun: 'his',
    face: 'gentle stone golem, smooth slate-blue stone head sunk between the shoulders, no nose, large dark eyes',
    hair: 'no hair: a two-leaf mint sprout growing on top of the head (drooping in the sad pose), a cluster of pointed cyan crystals on the shoulder at the LEFT side of the image',
    body: 'very wide and massive, made of big smooth slate-blue stones, huge forearms, short legs, mint moss on the shoulders and forearms, a little shorter than the others',
    accessories: 'none, both hands stay empty',
    colours: 'dominant cyan #4FD8E8, accent mint #8FE388, slate-blue stone',
  },
}

export interface SkinPromptInput {
  avatar: string
  /** la nouvelle tenue, décrite par l'éditeur (en anglais de préférence) */
  outfit: string
  /** une tenue clin d'œil : les accessoires signature peuvent changer ou disparaître */
  freeAccessories?: boolean
  /** modifier un skin : son nom ; la planche jointe est la sienne et `outfit` liste les changements */
  from?: string
}

/** Le prompt à coller dans ChatGPT, avec la planche d'origine jointe */
export function buildSkinPrompt({ avatar, outfit, freeAccessories, from }: SkinPromptInput) {
  const c = CHARACTER_BRIEFS[avatar]
  if (!c) throw new Error(`Personnage inconnu : ${avatar}`)
  // un skin peut avoir d'autres accessoires que la tenue d'origine : l'image jointe fait foi
  const owned = from ? 'as in the attached image' : c.accessories
  const accessories = freeAccessories
    ? `- ${c.pronoun} accessories (${owned}) MAY change or disappear to fit the ${from ? 'changes' : 'new outfit'}`
    : `- ${c.pronoun} accessories, unchanged: ${owned}`
  return [
    from
      ? `The attached image is the model sheet of ${c.name}, a chibi character, wearing ${c.pronoun} "${from}" outfit. EDIT THIS IMAGE: keep everything and apply ONLY the changes below. Do not redesign the character or the rest of the outfit.`
      : `The attached image is the ORIGINAL model sheet of ${c.name}, a chibi character. EDIT THIS IMAGE: keep the same character and change ONLY ${c.pronoun} outfit. Do not redesign the character.`,
    '',
    'KEEP EXACTLY AS IN THE ATTACHED IMAGE (copy them, do not reinterpret):',
    `- the head and face: ${c.face}; same head size, same eyes, same expression in each pose`,
    `- the hair: ${c.hair}`,
    `- the body: ${c.body}; same height and proportions, same skin tone`,
    accessories,
    ...(from ? ['- every part of the outfit that the changes do not mention'] : []),
    '- the line art, the flat shading, the scale',
    '',
    from ? `CHANGES: ${outfit.trim()}` : `NEW OUTFIT: ${outfit.trim()}`,
    `Colours: ${c.colours}, navy and off-white only.`,
    '',
    'LAYOUT, unchanged: landscape 1536 × 1024, the same three figures at the same places and the same size as in the attached image, left to right neutral, happy, sad, with the same poses and expressions (hands may hold a prop of the new outfit). Three-quarter view, face turned towards the RIGHT of the image. Feet on the same ground line. Plain flat grey background #808080, no floor, no shadow, no text, no logo, no emblem, no manga symbols (no effect lines, sparkles, sweat drops or hearts).',
    '',
    `Before answering, compare your three heads with the attached image: if the face, the hair or the head size differs, fix it. Reply only with the image.`,
  ].join('\n')
}
