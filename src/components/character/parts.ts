/**
 * Le dessin du personnage 2D : une poupée SVG en calques, assemblée en texte à partir des
 * ids de `CharacterSpec`. Chaque pièce du catalogue serveur (`server/domain/character.js`)
 * a son calque ici. Les couleurs sont celles du personnage (peau, cheveux, tissus) : ce
 * sont des contenus, comme un emoji, pas des couleurs d'interface (qui restent des tokens).
 *
 * Sécurité : le SVG n'est fait que de valeurs de ces tables ; un id inconnu retombe sur
 * la valeur par défaut, aucun texte reçu n'est jamais recopié dans le dessin.
 */

export interface CharacterSpec {
  skin: string
  hair: string
  hairColor: string
  eyes: string
  brows: string
  iris: string
  mouth: string
  marks: string
  outfit: string
  cloth: string
  headwear: string
  glasses: string
  companion: string
  /** Autour du cou : écharpe, collier… */
  neck: string
  /** Posture des bras au repos */
  stance: string
  personality: string
  catchphrase: string
  /** Animation au repos ; « auto » = selon le caractère */
  idle: string
  /** Animation quand il trouve */
  cheer: string
  /** Effet animé autour de lui */
  aura: string
}

export type CharacterSlot = keyof CharacterSpec

export type Expression = 'neutre' | 'joie' | 'triste' | 'surpris' | 'malice'
export type Pose = 'repos' | 'salut' | 'victoire'
/** corps : en pied ; buste : tête et épaules ; tete : la tête seule (pastilles) */
export type Crop = 'corps' | 'buste' | 'tete'

export const DEFAULT_CHARACTER: CharacterSpec = {
  skin: 'peche',
  hair: 'court',
  hairColor: 'chatain',
  eyes: 'grands',
  brows: 'normaux',
  iris: 'noisette',
  mouth: 'sourire',
  marks: 'aucun',
  outfit: 'sweat',
  cloth: 'rose',
  headwear: 'aucun',
  glasses: 'aucun',
  companion: 'aucun',
  neck: 'aucun',
  stance: 'ballants',
  personality: 'enjoue',
  catchphrase: 'trouve',
  idle: 'auto',
  cheer: 'saut',
  aura: 'aucun',
}

/** Ce que le personnage crie quand il trouve (mêmes ids que le serveur, textes fixes) */
export const CATCHPHRASES: Record<string, string> = {
  trouve: 'Trouvé !',
  facile: 'Trop facile !',
  savais: 'Je le savais !',
  yatta: 'Yatta !',
  bingo: 'Bingo !',
  ouf: 'Ouf !',
  fort: 'Trop fort !',
  moi: 'C’est moi !',
  parfait: 'Parfait !',
  eureka: 'Eurêka !',
  banzai: 'Banzaï !',
  sugoi: 'Sugoi !',
  ez: 'EZ.',
  gg: 'GG !',
  maestro: 'Maestro !',
  suivant: 'Au suivant !',
  oreille: 'Quelle oreille !',
  prevu: 'Tout se passe comme prévu.',
}

/** Le cri d'un personnage ; « Trouvé ! » par défaut */
export function catchphraseOf(spec: Partial<CharacterSpec> | null | undefined): string {
  const id = spec?.catchphrase ?? ''
  return Object.prototype.hasOwnProperty.call(CATCHPHRASES, id)
    ? CATCHPHRASES[id]
    : CATCHPHRASES.trouve
}

/** Le caractère d'un personnage (repos, façon de bouger) */
export const PERSONALITIES = ['enjoue', 'tenebreux', 'timide', 'frimeur', 'endormi'] as const
export function personalityOf(spec: Partial<CharacterSpec> | null | undefined): string {
  const id = spec?.personality ?? ''
  return (PERSONALITIES as readonly string[]).includes(id) ? id : 'enjoue'
}

/** Les animations au repos ; « auto » prend celle du caractère */
export const IDLES = [
  'rebond',
  'balance',
  'penche',
  'respire',
  'immobile',
  'danse',
  'tempo',
  'flotte',
  'regard',
  'clin',
  'sautille',
] as const
const IDLE_OF_PERSONALITY: Record<string, string> = {
  enjoue: 'rebond',
  timide: 'balance',
  frimeur: 'penche',
  tenebreux: 'respire',
  endormi: 'respire',
}
export function idleOf(spec: Partial<CharacterSpec> | null | undefined): string {
  const id = spec?.idle ?? 'auto'
  if ((IDLES as readonly string[]).includes(id)) return id
  return IDLE_OF_PERSONALITY[personalityOf(spec)] ?? 'rebond'
}

/** L'animation d'une trouvaille ; un saut par défaut */
export const CHEERS = [
  'saut',
  'secousse',
  'double',
  'pirouette',
  'grandit',
  'salto',
  'fusee',
  'boing',
  'tourbillon',
  'confettis',
] as const
export function cheerOf(spec: Partial<CharacterSpec> | null | undefined): string {
  const id = spec?.cheer ?? ''
  return (CHEERS as readonly string[]).includes(id) ? id : 'saut'
}

/** L'effet autour du personnage ; « aucun » par défaut */
export const AURAS = [
  'aucun',
  'etincelles',
  'notes',
  'coeurs',
  'bulles',
  'flammes',
  'eclairs',
  'etoiles',
  'petales',
  'neige',
  'pixels',
  'halo',
] as const
export function auraOf(spec: Partial<CharacterSpec> | null | undefined): string {
  const id = spec?.aura ?? ''
  return (AURAS as readonly string[]).includes(id) ? id : 'aucun'
}

export const SKIN: Record<string, string> = {
  porcelaine: '#ffe3d1',
  peche: '#f7c9a5',
  miel: '#e2a97f',
  olive: '#cfa77c',
  cannelle: '#c4875c',
  bronze: '#a6683f',
  cacao: '#8e5a3b',
  ebene: '#5c3825',
  invite: '#ddd6ea',
}
export const HAIR: Record<string, string> = {
  nuit: '#2c2442',
  chatain: '#6e4229',
  blond: '#f0cd6a',
  rouge: '#d8473c',
  orange: '#ff8f3a',
  rose: '#ff7ab8',
  bleu: '#5aa6ff',
  neige: '#ebe8f7',
  menthe: '#5fd39a',
  violet: '#9d7bff',
  argent: '#c9cdd8',
  corail: '#ff7f6e',
}
export const IRIS: Record<string, string> = {
  noisette: '#6b4a2f',
  azur: '#3d8bff',
  jade: '#22b597',
  ambre: '#d9822b',
  framboise: '#ff4f8b',
  rubis: '#e0303f',
  amethyste: '#9a5cff',
  or: '#d9a520',
  glace: '#7fdcf5',
}
export const CLOTH: Record<string, string> = {
  rose: '#ff5c9a',
  cyan: '#35c9dc',
  encre: '#2b2e57',
  blanc: '#f3f2fb',
  violet: '#8f74ff',
  ambre: '#ffbf3c',
  vert: '#6fd67a',
  rouge: '#e5484d',
  nuit: '#26223a',
  menthe: '#5fd3a6',
  corail: '#ff7f6e',
  invite: '#8d87a3',
}
const INK = '#24163a'
const PANTS = '#2b2e57'
const SHOES = '#f3f2fb'
const MOUTH = '#6b2235'

/**
 * L'avatar « Invité » : le même pour tout joueur sans compte, qui ne le modifie pas. Teint
 * et tenue gris neutres (ils ne sont pas au catalogue : seul un compte compose le sien).
 */
export const GUEST_CHARACTER: CharacterSpec = {
  skin: 'invite',
  hair: 'court',
  hairColor: 'nuit',
  eyes: 'ronds',
  brows: 'normaux',
  iris: 'noisette',
  mouth: 'sourire',
  marks: 'aucun',
  outfit: 'sweat',
  cloth: 'invite',
  headwear: 'aucun',
  glasses: 'aucun',
  companion: 'aucun',
  neck: 'aucun',
  stance: 'ballants',
  personality: 'enjoue',
  catchphrase: 'trouve',
  idle: 'auto',
  cheer: 'saut',
  aura: 'aucun',
}

/** Le personnage d'un joueur : celui de son compte, sinon l'avatar « Invité » */
export function characterOrGuest(
  look: { character?: CharacterSpec | null } | null | undefined
): CharacterSpec {
  return look?.character ?? GUEST_CHARACTER
}

function mix(hex: string, other: string, t: number): string {
  const a = parseInt(hex.slice(1), 16)
  const b = parseInt(other.slice(1), 16)
  const ch = (v: number, s: number) => (v >> s) & 255
  const m = (s: number) => Math.round(ch(a, s) + (ch(b, s) - ch(a, s)) * t)
  return '#' + ((1 << 24) | (m(16) << 16) | (m(8) << 8) | m(0)).toString(16).slice(1)
}
const dark = (h: string, t = 0.22) => mix(h, '#1a1030', t)
const light = (h: string, t = 0.35) => mix(h, '#ffffff', t)
const pick = (table: Record<string, string>, key: string, fallback: string) =>
  Object.prototype.hasOwnProperty.call(table, key) ? table[key] : table[fallback]

// ---------- Cheveux ----------
const SHORT_BACK =
  'M58,112 C54,58 86,40 120,40 C154,40 186,58 182,112 C180,128 172,138 166,140 L74,140 C68,138 60,128 58,112 Z'
const BACK_HAIR: Record<string, string> = {
  court: SHORT_BACK,
  carre:
    'M54,110 C50,52 86,36 120,36 C154,36 190,52 186,110 L188,166 C172,176 152,174 142,168 L98,168 C88,174 68,176 52,166 Z',
  long: 'M54,108 C50,52 86,36 120,36 C154,36 190,52 186,108 L196,238 C178,252 152,250 140,242 L100,242 C88,250 62,252 44,238 Z',
  couettes: SHORT_BACK,
  queue: SHORT_BACK,
  pique:
    'M60,104 L40,72 L70,74 L60,36 L94,56 L102,18 L124,48 L146,16 L152,54 L184,36 L174,74 L202,72 L180,104 C178,124 170,136 164,140 L76,140 C68,136 62,124 60,104 Z',
  odango: SHORT_BACK,
  hime: 'M54,108 C50,52 86,36 120,36 C154,36 190,52 186,108 L190,236 L50,236 Z',
  afro: 'M44,84 a76,76 0 1,0 152,0 a76,76 0 1,0 -152,0 Z',
  tresse: SHORT_BACK,
  meche:
    'M54,110 C50,52 86,36 120,36 C154,36 190,52 186,110 L188,166 C172,176 152,174 142,168 L98,168 C88,174 68,176 52,166 Z',
  chignon: SHORT_BACK,
  // Boucles : une masse ronde en grappes
  boucles:
    'M58,112 a14,14 0 0,1 4,-30 a16,16 0 0,1 22,-24 a18,18 0 0,1 36,-8 a18,18 0 0,1 36,8 a16,16 0 0,1 22,24 a14,14 0 0,1 4,30 C182,130 174,140 166,142 L74,142 C66,140 58,130 58,112 Z',
  // Longs et ondulés : des vagues jusqu'au bas du dos
  vague:
    'M54,108 C50,52 86,36 120,36 C154,36 190,52 186,108 C198,140 182,160 196,186 C208,210 190,230 200,250 C176,262 156,252 140,246 L100,246 C84,252 64,262 40,250 C50,230 32,210 44,186 C58,160 42,140 54,108 Z',
}
const EXTRA_BACK: Record<string, string[]> = {
  couettes: [
    'M70,78 C34,86 20,150 32,210 C38,234 58,226 56,204 C50,164 56,124 82,96 Z',
    'M170,78 C206,86 220,150 208,210 C202,234 182,226 184,204 C190,164 184,124 158,96 Z',
  ],
  queue: ['M150,56 C206,52 220,128 198,198 C192,218 172,214 178,192 C190,148 184,102 146,84 Z'],
  // Chignons sur le dessus, à la magical girl
  odango: [
    'M50,50 a24,24 0 1,0 48,0 a24,24 0 1,0 -48,0 Z',
    'M142,50 a24,24 0 1,0 48,0 a24,24 0 1,0 -48,0 Z',
  ],
  // Chignon haut, tenu par un élastique
  chignon: ['M96,30 a24,22 0 1,0 48,0 a24,22 0 1,0 -48,0 Z'],
  tresse: [
    'M150,138 a13,11 0 1,0 26,0 a13,11 0 1,0 -26,0 Z',
    'M154,157 a13,11 0 1,0 26,0 a13,11 0 1,0 -26,0 Z',
    'M158,176 a13,11 0 1,0 26,0 a13,11 0 1,0 -26,0 Z',
    'M162,195 a13,11 0 1,0 26,0 a13,11 0 1,0 -26,0 Z',
    'M166,214 a13,11 0 1,0 26,0 a13,11 0 1,0 -26,0 Z',
  ],
}
const SWEPT =
  'M60,114 C56,58 86,44 120,44 C154,44 184,58 180,114 L176,104 C172,84 152,76 132,84 L138,70 C116,80 92,80 78,92 L70,112 Z'
const ZIGZAG =
  'M60,112 C56,60 86,44 120,44 C154,44 184,60 180,112 L172,108 L168,84 L156,100 L148,78 L134,98 L124,74 L112,98 L100,76 L90,100 L78,82 L72,108 Z'
const FRINGE: Record<string, string> = {
  court: SWEPT,
  carre: ZIGZAG,
  long: 'M60,112 C56,60 86,44 120,44 C154,44 184,60 180,112 L174,110 C168,90 150,74 128,72 C134,82 134,90 130,96 C118,84 98,80 84,86 L68,110 Z',
  couettes: ZIGZAG,
  queue: SWEPT,
  pique:
    'M60,112 C56,60 86,44 120,44 C154,44 184,60 180,112 L172,110 L170,80 L156,104 L150,70 L134,100 L124,62 L112,100 L98,66 L90,104 L74,78 L72,110 Z',
  odango: ZIGZAG,
  // Frange droite, coupée net au-dessus des yeux
  hime: 'M60,112 C56,60 86,44 120,44 C154,44 184,60 180,112 L178,90 L62,90 Z',
  afro: 'M62,108 C58,66 88,56 120,56 C152,56 182,66 178,108 C170,86 150,78 120,78 C90,78 70,86 62,108 Z',
  tresse: SWEPT,
  chignon: SWEPT,
  boucles:
    'M60,112 C56,60 86,44 120,44 C154,44 184,60 180,112 a10,10 0 0,0 -14,-14 a11,11 0 0,0 -18,-8 a11,11 0 0,0 -20,-2 a11,11 0 0,0 -20,0 a11,11 0 0,0 -20,4 a11,11 0 0,0 -18,8 a10,10 0 0,0 -10,12 Z',
  vague:
    'M60,112 C56,60 86,44 120,44 C154,44 184,60 180,112 C176,96 166,84 150,80 C152,88 148,96 142,100 C134,86 120,80 104,82 C108,90 104,98 96,102 C88,94 78,92 70,100 Z',
  // Une longue mèche qui cache l'œil droit
  meche:
    'M60,112 C56,60 86,44 120,44 C154,44 184,60 180,112 L182,150 C168,152 154,140 148,124 C140,106 120,92 98,90 L70,110 Z',
}
const SIDE_LOCKS: Record<string, string[]> = {
  carre: [
    'M62,94 C56,122 58,152 66,170 L76,166 C70,142 70,118 76,100 Z',
    'M178,94 C184,122 182,152 174,170 L164,166 C170,142 170,118 164,100 Z',
  ],
  long: [
    'M62,94 C54,130 56,170 62,200 L74,194 C68,160 68,124 76,100 Z',
    'M178,94 C186,130 184,170 178,200 L166,194 C172,160 172,124 164,100 Z',
  ],
  hime: ['M62,90 L60,178 L78,178 L78,90 Z', 'M178,90 L180,178 L162,178 L162,90 Z'],
  meche: ['M62,94 C56,122 58,152 66,170 L76,166 C70,142 70,118 76,100 Z'],
  vague: [
    'M62,94 C52,120 66,138 56,160 C50,176 60,192 66,200 L76,192 C70,180 64,170 70,156 C78,138 66,120 76,100 Z',
    'M178,94 C188,120 174,138 184,160 C190,176 180,192 174,200 L164,192 C170,180 176,170 170,156 C162,138 174,120 164,100 Z',
  ],
}
const HEAD =
  'M62,106 C62,62 88,52 120,52 C152,52 178,62 178,106 C178,142 152,166 120,168 C88,166 62,142 62,106 Z'
const TORSO = 'M80,252 C78,204 92,184 120,182 C148,184 162,204 160,252 Z'

interface Ctx {
  ids: string
  skin: string
  hair: string
  hairStyle: string
  iris: string
  cloth: string
  acc: string
  outfit: string
  eyes: string
  brows: string
  mouth: string
  marks: string
  personality: string
  stance: string
  expr: Expression
  pose: Pose
  sw: string
}

/** Une étoile à quatre branches (reflets « idole », barrette) */
const sparkle = (cx: number, cy: number, r: number) => {
  const k = r * 0.3
  return `M${cx},${cy - r} L${cx + k},${cy - k} L${cx + r},${cy} L${cx + k},${cy + k} L${cx},${cy + r} L${cx - k},${cy + k} L${cx - r},${cy} L${cx - k},${cy - k} Z`
}

function eyes(c: Ctx): string {
  const Y = 120
  const L = 97
  const R = 143
  const { expr } = c
  // Au repos, le caractère se lit dans le regard ; une émotion passe toujours devant
  const resting = expr === 'neutre'
  const lidded =
    (resting && (c.personality === 'tenebreux' || c.personality === 'endormi')) ||
    (c.eyes === 'blases' && expr !== 'surpris')
  const look = resting && c.personality === 'timide' ? -3 : 0
  const lashes = (x: number, s: number) =>
    `<path d="M${x - 15 * s},${Y - 9} C${x - 8 * s},${Y - 19} ${x + 8 * s},${Y - 19} ${x + 16 * s},${Y - 10}" stroke="${INK}" stroke-width="4" fill="none" stroke-linecap="round"/>` +
    `<path d="M${x - 15 * s},${Y - 10} l${-5 * s},-5" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>`
  const lidLine = (x: number) =>
    `<path d="M${x - 15},${Y - 2} Q${x},${Y - 5} ${x + 15},${Y - 2}" stroke="${INK}" stroke-width="3.5" fill="none" stroke-linecap="round"/>`
  const closed = (x: number) =>
    `<path d="M${x - 12},${Y + 2} Q${x},${Y - 10} ${x + 12},${Y + 2}" stroke="${INK}" stroke-width="4" fill="none" stroke-linecap="round"/>`
  const one = (x: number, s: number, i: number) => {
    if (expr === 'joie' || (expr === 'malice' && i === 1)) return closed(x)
    if (c.eyes === 'chibi') {
      return `<g class="pz-iris"><ellipse cx="${x + look}" cy="${Y + 2}" rx="5.5" ry="7" fill="${INK}"/><circle cx="${x + 2 + look}" cy="${Y - 1}" r="2.2" fill="#fff"/></g>`
    }
    if (c.eyes === 'ronds') {
      // Cartoon : le blanc de l'œil cerné, une pupille noire
      const pr = expr === 'surpris' ? 3.5 : 5.5
      const cid = `${c.ids}-eye${i}`
      const ball = `M${x - 10},${Y} a10,13 0 1,0 20,0 a10,13 0 1,0 -20,0 Z`
      return (
        `<clipPath id="${cid}"><path d="${ball}"/></clipPath>` +
        `<path d="${ball}" fill="#fff"/>` +
        `<g clip-path="url(#${cid})"><g class="pz-iris"><ellipse cx="${x + 2 + look}" cy="${Y + 2}" rx="${pr}" ry="${pr + 1.5}" fill="${INK}"/><circle cx="${x + 4 + look}" cy="${Y - 1}" r="1.8" fill="#fff"/></g>` +
        (lidded
          ? `<rect x="${x - 12}" y="${Y - 16}" width="24" height="15" fill="${c.skin}"/>`
          : '') +
        `</g><path d="${ball}" fill="none" stroke="${INK}" stroke-width="2.5"/>` +
        (lidded ? lidLine(x) : '')
      )
    }
    const shape =
      c.eyes === 'amandes'
        ? `M${x - 14},${Y + 1} C${x - 8},${Y - 11} ${x + 8},${Y - 12} ${x + 14},${Y - 2} C${x + 8},${Y + 9} ${x - 8},${Y + 10} ${x - 14},${Y + 1} Z`
        : c.eyes === 'percants'
          ? `M${x - 15 * s},${Y - 2} L${x + 12 * s},${Y - 9} C${x + 15 * s},${Y + 1} ${x + 8 * s},${Y + 8} ${x},${Y + 8} C${x - 8 * s},${Y + 8} ${x - 13 * s},${Y + 4} ${x - 15 * s},${Y - 2} Z`
          : `M${x - 13},${Y} a13,15 0 1,0 26,0 a13,15 0 1,0 -26,0 Z`
    const cid = `${c.ids}-eye${i}`
    const small = expr === 'surpris' || c.eyes === 'percants'
    const ir = expr === 'surpris' ? 7 : c.eyes === 'percants' ? 8 : 11
    const ix = x + look
    const highlights =
      c.eyes === 'idole'
        ? `<path d="${sparkle(ix + 4, Y - 4, 6)}" fill="#fff"/><path d="${sparkle(ix - 5, Y + 7, 3)}" fill="#fff" opacity=".9"/>`
        : `<circle cx="${ix + 4}" cy="${Y - 5}" r="${small ? 2.5 : 4}" fill="#fff"/><circle cx="${ix - 5}" cy="${Y + 7}" r="2" fill="#fff" opacity=".85"/>`
    const upper =
      c.eyes === 'percants'
        ? `<path d="M${x - 15 * s},${Y - 2} L${x + 12 * s},${Y - 9}" stroke="${INK}" stroke-width="4.5" stroke-linecap="round"/>`
        : lashes(x, s)
    return (
      `<clipPath id="${cid}"><path d="${shape}"/></clipPath>` +
      `<path d="${shape}" fill="#fff"/>` +
      `<g clip-path="url(#${cid})">` +
      `<g class="pz-iris">` +
      `<ellipse cx="${ix}" cy="${Y + 1}" rx="${ir}" ry="${ir + 2}" fill="url(#${c.ids}-iris)" stroke="${dark(c.iris, 0.55)}" stroke-width="1.5"/>` +
      `<ellipse cx="${ix}" cy="${Y + 1}" rx="${small ? 3 : 5}" ry="${small ? 4 : 7}" fill="${INK}"/>` +
      // Le reflet coloré au bas de l'iris
      `<path d="M${ix - ir + 3},${Y + 6} Q${ix},${Y + ir + 4} ${ix + ir - 3},${Y + 6}" stroke="${light(c.iris, 0.55)}" stroke-width="2" fill="none" stroke-linecap="round" opacity=".8"/>` +
      highlights +
      `</g>` +
      `<ellipse cx="${x}" cy="${Y - 12}" rx="16" ry="6" fill="${INK}" opacity=".25"/>` +
      (lidded
        ? `<rect x="${x - 17}" y="${Y - 22}" width="34" height="20" fill="${c.skin}"/>`
        : '') +
      `</g>` +
      `<path d="${shape}" fill="none" stroke="${INK}" stroke-width="1.5" opacity=".5"/>` +
      (lidded ? lidLine(x) : upper) +
      // Paupière du bas, à peine marquée
      (c.eyes === 'percants'
        ? ''
        : `<path d="M${x - 7},${Y + (c.eyes === 'amandes' ? 10 : 14)} Q${x},${Y + (c.eyes === 'amandes' ? 13 : 17)} ${x + 7},${Y + (c.eyes === 'amandes' ? 10 : 14)}" stroke="${INK}" stroke-width="1.6" fill="none" stroke-linecap="round" opacity=".35"/>`)
    )
  }
  const sad = expr === 'triste'
  // Sourcils froncés : regard de shōnen, ou ténébreux au repos
  const fierce =
    expr !== 'surpris' &&
    !sad &&
    (c.eyes === 'percants' || (resting && c.personality === 'tenebreux'))
  const brow = (x: number, s: number, i: number) => {
    // Le premier point est toujours le bout intérieur (côté nez)
    const up = expr === 'surpris' ? 6 : resting && c.personality === 'frimeur' && i === 1 ? 6 : 0
    const inner = Y - 28 - up - (sad ? 6 : 0) + (fierce ? 6 : 0)
    const outer = Y - 25 - up + (sad ? 3 : 0) - (fierce ? 3 : 0)
    const ink = dark(c.hair, 0.35)
    // Points (mayu) : deux petites taches ovales, un peu plus haut
    if (c.brows === 'points') {
      const tilt = sad ? -14 * s : fierce ? 14 * s : 0
      return `<ellipse cx="${x - 3 * s}" cy="${inner - 2}" rx="5.5" ry="3.4" transform="rotate(${tilt} ${x - 3 * s} ${inner - 2})" fill="${ink}"/>`
    }
    const width = (c.brows === 'epais' ? 6.5 : c.brows === 'fins' ? 2.4 : 3.5) + (fierce ? 1 : 0)
    // Arqués : le milieu monte plus haut
    const peak = Y - 32 - up - (c.brows === 'arques' ? 6 : 0)
    const tail = c.brows === 'arques' ? outer + 3 : outer
    return `<path d="M${x - 12 * s},${inner} Q${x},${peak} ${x + 12 * s},${tail}" stroke="${ink}" stroke-width="${width}" fill="none" stroke-linecap="round"/>`
  }
  const tear = sad
    ? `<path d="M${L + 10},${Y + 12} q-4,9 0,12 q4,-3 0,-12 Z" fill="#8fd8ff" stroke="#4aa8e0" stroke-width="1"/>`
    : ''
  // Endormi : les « z » qui s'envolent
  const zzz =
    resting && c.personality === 'endormi'
      ? `<g class="pz-zzz" stroke="${INK}" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M176,58 h10 l-10,11 h10"/><path d="M192,40 h7 l-7,8 h7"/></g>`
      : ''
  return `<g class="pz-eyes"><g class="pz-eye0">${one(L, 1, 0)}</g><g class="pz-eye1">${one(R, -1, 1)}</g></g>${brow(L, -1, 0)}${brow(R, 1, 1)}${tear}${zzz}`
}

function mouth(c: Ctx): string {
  const base = baseMouth(c.expr, c.personality, c.mouth)
  // Le petit croc dépasse dès que la bouche est ouverte ou au repos
  const fangY: Partial<Record<Expression, number>> = { neutre: 147, joie: 144, malice: 146 }
  const fy = fangY[c.expr]
  const fang =
    c.mouth === 'croc' && fy !== undefined
      ? `<path d="M124,${fy} L127,${fy + 6} L130,${fy} Z" fill="#fff" stroke="${INK}" stroke-width="1.2" stroke-linejoin="round"/>`
      : ''
  // La langue tirée, au repos seulement (la joie a déjà la sienne)
  const tongue =
    c.mouth === 'langue' && c.expr === 'neutre'
      ? `<path d="M118,150 C118,160 130,160 130,150 Z" fill="#ff7c9c" stroke="${MOUTH}" stroke-width="1.5"/><path d="M124,151 V155" stroke="${MOUTH}" stroke-width="1" opacity=".6"/>`
      : ''
  return base + tongue + fang
}

function baseMouth(expr: Expression, personality: string, style: string): string {
  // Rouge à lèvres : la même bouche, plus marquée
  const lips = style === 'rouge' ? '#d1284f' : MOUTH
  const w = style === 'rouge' ? 4 : 3
  if (expr === 'neutre' && style === 'chat') {
    return `<path d="M109,146 Q114,153 120,147 Q126,153 131,146" stroke="${lips}" stroke-width="${w}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`
  }
  if (style === 'rouge') {
    return legacyMouth(expr, personality)
      .replaceAll(MOUTH, lips)
      .replaceAll('stroke-width="3"', `stroke-width="${w}"`)
  }
  return legacyMouth(expr, personality)
}

function legacyMouth(expr: Expression, personality: string): string {
  switch (expr) {
    case 'joie':
      return `<path d="M107,144 Q120,164 133,144 Z" fill="${MOUTH}"/><ellipse cx="120" cy="154" rx="6" ry="3.6" fill="#ff7c9c"/>`
    case 'triste':
      return `<path d="M110,153 Q120,145 130,153" stroke="${MOUTH}" stroke-width="3" fill="none" stroke-linecap="round"/>`
    case 'surpris':
      return `<ellipse cx="120" cy="150" rx="5.5" ry="7" fill="${MOUTH}"/>`
    case 'malice':
      return `<path d="M110,146 Q115,152 120,146 Q125,152 130,146" stroke="${MOUTH}" stroke-width="3" fill="none" stroke-linecap="round"/>`
  }
  // Au repos, la bouche dit le caractère
  const line = (d: string) =>
    `<path d="${d}" stroke="${MOUTH}" stroke-width="3" fill="none" stroke-linecap="round"/>`
  switch (personality) {
    case 'tenebreux':
      return line('M112,149 L128,148')
    case 'timide':
      return line('M113,149 Q116,146 120,149 Q124,152 127,149')
    case 'frimeur':
      return line('M110,147 Q122,153 132,142')
    case 'endormi':
      return `<ellipse cx="120" cy="149" rx="3.5" ry="3" fill="${MOUTH}"/>`
    default:
      return line('M109,145 Q120,156 131,145')
  }
}

/** Ce qui se lit sur la figure : rousseur, cicatrice, moustaches… */
function marks(c: Ctx): string {
  const ink = dark(c.skin, 0.45)
  switch (c.marks) {
    case 'rousseur':
      return `<g fill="${dark(c.skin, 0.3)}" opacity=".75">${[
        [80, 136],
        [86, 140],
        [92, 135],
        [148, 135],
        [154, 140],
        [160, 136],
      ]
        .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.7"/>`)
        .join('')}</g>`
    case 'grain':
      return `<circle cx="150" cy="148" r="2.2" fill="${dark(c.skin, 0.55)}"/>`
    case 'pansement':
      return `<g transform="rotate(-12 120 129)"><rect x="106" y="124" width="28" height="10" rx="4" fill="#f6dcb6" stroke="${INK}" stroke-width="1.5"/><g fill="#d9b48a"><circle cx="117" cy="129" r="1"/><circle cx="123" cy="129" r="1"/><circle cx="120" cy="126.5" r="1"/><circle cx="120" cy="131.5" r="1"/></g></g>`
    case 'cicatrice':
      // Sous l'œil gauche, avec ses deux points de suture
      return `<g stroke="${ink}" stroke-width="2.2" stroke-linecap="round" fill="none"><path d="M86,136 Q94,140 102,136"/><path d="M90,133 L91,140 M97,133 L98,140"/></g>`
    case 'moustaches':
      return `<g stroke="${ink}" stroke-width="2.2" stroke-linecap="round" opacity=".85"><path d="M72,132 L90,135 M72,140 L90,140 M74,148 L90,144"/><path d="M168,132 L150,135 M168,140 L150,140 M166,148 L150,144"/></g>`
    case 'etoile':
      return `<path d="${sparkle(152, 140, 6)}" fill="#ff5c9a" stroke="${INK}" stroke-width="1"/>`
    case 'paillettes':
      return `<g fill="#ffcf5c" stroke="${INK}" stroke-width=".8"><path d="${sparkle(82, 140, 5)}"/><path d="${sparkle(92, 148, 3)}"/><path d="${sparkle(158, 140, 5)}"/><path d="${sparkle(148, 148, 3)}"/></g>`
    case 'peinture':
      // Deux traits sur chaque joue
      return `<g stroke="#e5484d" stroke-width="4" stroke-linecap="round" opacity=".9"><path d="M74,134 L92,131 M76,143 L94,140"/><path d="M166,134 L148,131 M164,143 L146,140"/></g>`
    case 'joues':
      return `<g stroke="#ff4f86" stroke-width="2" stroke-linecap="round" opacity=".7"><path d="M78,140 l4,-5 M84,141 l4,-5 M90,142 l4,-5"/><path d="M146,142 l4,-5 M152,141 l4,-5 M158,140 l4,-5"/></g>`
    default:
      return ''
  }
}

/** Les couleurs fixes des tenues clins d'œil (le tissu choisi ne s'y applique pas) */
const FIXED = {
  damierA: '#2f8f5b',
  damierB: '#1c1f24',
  ninja: '#ff8a2a',
  ninjaDark: '#2a2a3a',
  pirate: '#d8343c',
  sash: '#ffcf5c',
  coat: '#f3f2fb',
  cape: '#3f7a4a',
  jacket: '#8a5a36',
  detective: '#2f4a8a',
  tie: '#e5484d',
  metal: '#c9cfdc',
  leather: '#2a2630',
  tux: '#1d1a2e',
  petal: '#ff8fc0',
  suit: '#eef0f8',
  mage: '#3a2f6b',
  gold: '#ffcf5c',
}

/** La manche suit la tenue */
function sleeveOf(c: Ctx): string {
  switch (c.outfit) {
    case 'marin':
    case 'labo':
      return CLOTH.blanc
    case 'pirate':
      return c.skin
    case 'damier':
      return FIXED.damierA
    case 'ninja':
      return FIXED.ninja
    case 'cape':
      return FIXED.jacket
    case 'detective':
      return FIXED.detective
    case 'rock':
      return FIXED.leather
    case 'gala':
      return FIXED.tux
    case 'pilote':
      return FIXED.suit
    case 'magicien':
      return FIXED.mage
    case 'chevalier':
      return FIXED.metal
    default:
      return c.cloth
  }
}

/** La cape d'éclaireur flotte derrière le corps : dessinée avant les jambes */
function capeBack(c: Ctx): string {
  if (c.outfit !== 'cape') return ''
  return `<path d="M84,190 C70,220 62,250 56,286 L184,286 C178,250 170,220 156,190 Z" fill="${dark(FIXED.cape, 0.12)}" ${c.sw}/>`
}

function outfit(c: Ctx): string {
  const col = c.cloth
  const sh = dark(col, 0.25)
  const hi = light(col, 0.3)
  const sw = c.sw
  const parts: string[] = []
  const clipped = (fill: string, inner: string) => {
    const cid = `${c.ids}-torso`
    return (
      `<clipPath id="${cid}"><path d="${TORSO}"/></clipPath><path d="${TORSO}" fill="${fill}"/>` +
      `<g clip-path="url(#${cid})">${inner}</g><path d="${TORSO}" fill="none" ${sw}/>`
    )
  }
  switch (c.outfit) {
    case 'marin':
      parts.push(`<path d="${TORSO}" fill="${CLOTH.blanc}" ${sw}/>`)
      parts.push(
        `<path d="M90,188 L120,214 L150,188 L158,204 L120,230 L82,204 Z" fill="${col}" ${sw}/>`
      )
      parts.push(
        `<path d="M88,198 L120,222 L152,198" stroke="#fff" stroke-width="2.5" fill="none"/>`
      )
      parts.push(`<path d="M110,214 L130,214 L120,236 Z" fill="${CLOTH.rose}" ${sw}/>`)
      break
    case 'veste':
      parts.push(`<path d="${TORSO}" fill="${col}" ${sw}/>`)
      parts.push(`<path d="M106,184 L120,228 L134,184 Z" fill="${CLOTH.blanc}"/>`)
      parts.push(
        `<path d="M106,184 L114,212 L104,206 Z M134,184 L126,212 L136,206 Z" fill="${sh}"/>`
      )
      parts.push(`<circle cx="120" cy="238" r="2.5" fill="${sh}"/>`)
      break
    case 'raye':
      parts.push(
        clipped(
          col,
          [196, 212, 228, 244]
            .map(
              (y) =>
                `<rect x="70" y="${y}" width="100" height="7" fill="${CLOTH.blanc}" opacity=".9"/>`
            )
            .join('')
        )
      )
      parts.push(
        `<path d="M106,183 Q120,194 134,183" stroke="${sh}" stroke-width="5" fill="none" stroke-linecap="round"/>`
      )
      break
    case 'tshirt':
      parts.push(`<path d="${TORSO}" fill="${col}" ${sw}/>`)
      parts.push(
        `<path d="M108,183 Q120,196 132,183" fill="${c.skin}" stroke="${sh}" stroke-width="3"/>`
      )
      parts.push(
        `<g fill="${hi}" opacity=".9"><circle cx="114" cy="230" r="5"/><circle cx="130" cy="226" r="5"/><path d="M118,230 V208 L134,204 V226 h-3 V209 l-10,2.5 V230 Z"/></g>`
      )
      break
    case 'uniforme':
      // Blazer d'uniforme, chemise blanche et cravate
      parts.push(`<path d="${TORSO}" fill="${col}" ${sw}/>`)
      parts.push(`<path d="M104,184 L120,222 L136,184 Z" fill="${CLOTH.blanc}" ${sw}/>`)
      parts.push(
        `<path d="M115,187 L125,187 L123,196 L127,220 L120,228 L113,220 L117,196 Z" fill="${FIXED.tie}" ${sw}/>`
      )
      parts.push(
        `<path d="M104,184 L112,214 L100,208 Z M136,184 L128,214 L140,208 Z" fill="${sh}"/>`
      )
      parts.push(`<rect x="138" y="214" width="12" height="3" rx="1.5" fill="${hi}"/>`)
      break
    case 'maillot':
      // Maillot de foot, le numéro 10 des meneurs de jeu
      parts.push(
        clipped(
          col,
          `<rect x="70" y="182" width="16" height="80" fill="${CLOTH.blanc}" opacity=".85"/><rect x="154" y="182" width="16" height="80" fill="${CLOTH.blanc}" opacity=".85"/>`
        )
      )
      parts.push(
        `<path d="M108,183 L120,196 L132,183" stroke="${CLOTH.blanc}" stroke-width="4" fill="none" stroke-linejoin="round"/>`
      )
      parts.push(
        `<text x="120" y="236" text-anchor="middle" font-family="Arial Black, Arial, sans-serif" font-weight="900" font-size="28" fill="${CLOTH.blanc}" stroke="${sh}" stroke-width="1">10</text>`
      )
      break
    case 'damier': {
      // Haori à damier vert et noir, ouvert sur l'uniforme sombre
      const squares: string[] = []
      for (let y = 176; y < 256; y += 12)
        for (let x = 74; x < 168; x += 12)
          if (((x - 74) / 12 + (y - 176) / 12) % 2 === 0)
            squares.push(`<rect x="${x}" y="${y}" width="12" height="12" fill="${FIXED.damierB}"/>`)
      parts.push(clipped(FIXED.damierA, squares.join('')))
      parts.push(`<path d="M108,184 L132,184 L130,252 L110,252 Z" fill="${FIXED.damierB}" ${sw}/>`)
      parts.push(
        `<path d="M108,184 L120,200 L132,184" stroke="${CLOTH.blanc}" stroke-width="2.5" fill="none"/>`
      )
      break
    }
    case 'ninja':
      // Survêtement orange, épaules sombres, col blanc relevé
      parts.push(
        clipped(
          FIXED.ninja,
          `<path d="M70,176 H170 V206 C150,198 90,198 70,206 Z" fill="${FIXED.ninjaDark}"/>`
        )
      )
      parts.push(
        `<path d="M100,188 Q120,198 140,188 L138,178 Q120,188 102,178 Z" fill="${CLOTH.blanc}" ${sw}/>`
      )
      parts.push(`<path d="M120,198 V252" stroke="${CLOTH.blanc}" stroke-width="3"/>`)
      parts.push(`<circle cx="120" cy="208" r="3" fill="${CLOTH.blanc}"/>`)
      break
    case 'pirate':
      // Gilet rouge ouvert et ceinture jaune
      parts.push(`<path d="${TORSO}" fill="${c.skin}" ${sw}/>`)
      parts.push(
        `<path d="M80,252 C78,204 92,184 112,182 L104,252 Z" fill="${FIXED.pirate}" ${sw}/>`
      )
      parts.push(
        `<path d="M160,252 C162,204 148,184 128,182 L136,252 Z" fill="${FIXED.pirate}" ${sw}/>`
      )
      parts.push(`<rect x="80" y="236" width="80" height="12" rx="3" fill="${FIXED.sash}" ${sw}/>`)
      break
    case 'labo':
      // Blouse de savant fou, ouverte sur un pull de la couleur choisie
      parts.push(`<path d="${TORSO}" fill="${FIXED.coat}" ${sw}/>`)
      parts.push(`<path d="M108,184 L132,184 L128,252 L112,252 Z" fill="${col}"/>`)
      parts.push(
        `<path d="M106,184 L114,216 L102,210 Z M134,184 L126,216 L138,210 Z" fill="${dark(FIXED.coat, 0.12)}" ${sw}/>`
      )
      parts.push(
        `<rect x="134" y="222" width="16" height="12" rx="2" fill="none" stroke="${dark(FIXED.coat, 0.25)}" stroke-width="2"/><path d="M140,212 V224" stroke="${CLOTH.cyan}" stroke-width="3" stroke-linecap="round"/>`
      )
      break
    case 'cape':
      // Chemise blanche, veste courte et sangles d'éclaireur ; la cape tient au cou
      parts.push(`<path d="${TORSO}" fill="${CLOTH.blanc}" ${sw}/>`)
      parts.push(
        `<path d="M80,236 C78,204 92,184 110,182 L106,236 Z M160,236 C162,204 148,184 130,182 L134,236 Z" fill="${FIXED.jacket}" ${sw}/>`
      )
      parts.push(
        `<path d="M96,200 L144,238 M144,200 L96,238" stroke="${dark(FIXED.jacket, 0.35)}" stroke-width="3"/>`
      )
      parts.push(
        `<path d="M84,198 C92,182 148,182 156,198 L150,206 C136,196 104,196 90,206 Z" fill="${FIXED.cape}" ${sw}/>`
      )
      parts.push(
        `<circle cx="120" cy="194" r="3.5" fill="${FIXED.sash}" stroke="${INK}" stroke-width="1.5"/>`
      )
      break
    case 'detective':
      // Veste bleue, chemise blanche et nœud papillon rouge du petit détective
      parts.push(`<path d="${TORSO}" fill="${FIXED.detective}" ${sw}/>`)
      parts.push(`<path d="M106,184 L120,222 L134,184 Z" fill="${CLOTH.blanc}"/>`)
      parts.push(
        `<path d="M106,184 L114,214 L102,208 Z M134,184 L126,214 L138,208 Z" fill="${dark(FIXED.detective, 0.25)}"/>`
      )
      parts.push(
        `<path d="M120,192 L106,185 L106,199 Z M120,192 L134,185 L134,199 Z" fill="${FIXED.tie}" ${sw}/><circle cx="120" cy="192" r="3" fill="${dark(FIXED.tie, 0.2)}"/>`
      )
      break
    case 'kimono':
      // Col croisé blanc et large ceinture (obi)
      parts.push(`<path d="${TORSO}" fill="${col}" ${sw}/>`)
      parts.push(`<path d="M132,184 L104,236 L112,240 L138,190 Z" fill="${CLOTH.blanc}" ${sw}/>`)
      parts.push(`<path d="M108,184 L124,214 L118,222 L102,192 Z" fill="${CLOTH.blanc}" ${sw}/>`)
      parts.push(
        `<rect x="80" y="224" width="80" height="16" rx="3" fill="${dark(col, 0.35)}" ${sw}/>`
      )
      parts.push(`<path d="M80,232 H160" stroke="${FIXED.sash}" stroke-width="2.5"/>`)
      break
    case 'rock':
      // Blouson de cuir ouvert sur un t-shirt de la couleur choisie, clous aux épaules
      parts.push(`<path d="${TORSO}" fill="${FIXED.leather}" ${sw}/>`)
      parts.push(`<path d="M108,184 L132,184 L128,252 L112,252 Z" fill="${col}"/>`)
      parts.push(
        `<path d="M106,184 L116,212 L102,204 Z M134,184 L124,212 L138,204 Z" fill="${light(FIXED.leather, 0.12)}" ${sw}/>`
      )
      parts.push(
        `<g fill="${FIXED.metal}"><circle cx="92" cy="194" r="2.2"/><circle cx="98" cy="190" r="2.2"/><circle cx="148" cy="194" r="2.2"/><circle cx="142" cy="190" r="2.2"/></g>`
      )
      parts.push(
        `<path d="M112,226 V250 M128,226 V250" stroke="${FIXED.metal}" stroke-width="2" stroke-dasharray="2 2"/>`
      )
      break
    case 'gala':
      // Smoking : revers satinés, chemise blanche, nœud papillon et pochette
      parts.push(`<path d="${TORSO}" fill="${FIXED.tux}" ${sw}/>`)
      parts.push(`<path d="M106,184 L120,226 L134,184 Z" fill="${CLOTH.blanc}"/>`)
      parts.push(
        `<path d="M106,184 L116,222 L100,212 Z M134,184 L124,222 L140,212 Z" fill="${light(FIXED.tux, 0.18)}" ${sw}/>`
      )
      parts.push(
        `<path d="M120,192 L107,186 L107,198 Z M120,192 L133,186 L133,198 Z" fill="${INK}"/><circle cx="120" cy="192" r="2.5" fill="${INK}"/>`
      )
      parts.push(`<path d="M140,214 L150,212 L148,220 Z" fill="${col}"/>`)
      parts.push(
        `<g fill="${light(FIXED.tux, 0.4)}"><circle cx="120" cy="208" r="1.6"/><circle cx="120" cy="216" r="1.6"/></g>`
      )
      break
    case 'idole': {
      // Robe d'idole : col à volants, nœud sur la poitrine, jupe évasée à festons
      const hem = Array.from({ length: 6 }, () => 'a8,6 0 0,0 16,0').join(' ')
      parts.push(
        `<path d="M84,236 L68,266 ${hem} L156,236 Z" fill="${col}" ${sw}/>` +
          `<path d="M70,262 ${hem}" stroke="${CLOTH.blanc}" stroke-width="3" fill="none" transform="translate(0,-4)"/>`
      )
      parts.push(`<path d="${TORSO}" fill="${col}" ${sw}/>`)
      parts.push(
        `<path d="M100,186 a5,5 0 0,0 10,4 a5,5 0 0,0 10,0 a5,5 0 0,0 10,0 a5,5 0 0,0 10,-4" stroke="${CLOTH.blanc}" stroke-width="4" fill="none" stroke-linecap="round"/>`
      )
      parts.push(
        `<path d="M120,206 L104,196 L104,216 Z M120,206 L136,196 L136,216 Z" fill="${light(col, 0.45)}" ${sw}/><circle cx="120" cy="206" r="4" fill="${FIXED.gold}" ${sw}/>`
      )
      parts.push(
        `<rect x="82" y="232" width="76" height="7" rx="3" fill="${dark(col, 0.3)}"/><path d="${sparkle(146, 222, 4)}" fill="#fff" opacity=".9"/>`
      )
      break
    }
    case 'pyjama':
      // Pyjama une pièce, constellé d'étoiles, trois gros boutons
      parts.push(
        clipped(
          light(col, 0.35),
          [
            [92, 200],
            [140, 196],
            [104, 236],
            [150, 230],
            [124, 216],
          ]
            .map(([x, y]) => `<path d="${sparkle(x, y, 5)}" fill="#fff" opacity=".85"/>`)
            .join('')
        )
      )
      parts.push(
        `<path d="M104,184 Q120,196 136,184" stroke="${col}" stroke-width="5" fill="none" stroke-linecap="round"/>` +
          `<g fill="${col}" ${sw}><circle cx="120" cy="204" r="3.5"/><circle cx="120" cy="220" r="3.5"/><circle cx="120" cy="236" r="3.5"/></g>`
      )
      break
    case 'magicien':
      // Robe de magicien : étoiles d'or, galon au milieu, col montant
      parts.push(
        clipped(
          FIXED.mage,
          [
            [94, 206],
            [146, 200],
            [100, 240],
            [144, 238],
          ]
            .map(([x, y]) => `<path d="${sparkle(x, y, 5)}" fill="${FIXED.gold}"/>`)
            .join('') +
            `<rect x="114" y="182" width="12" height="80" fill="${FIXED.gold}"/><rect x="117" y="182" width="6" height="80" fill="${col}"/>`
        )
      )
      parts.push(
        `<path d="M96,186 L104,176 Q120,186 136,176 L144,186 Q120,198 96,186 Z" fill="${dark(FIXED.mage, 0.25)}" ${sw}/>`
      )
      break
    case 'chevalier':
      // Armure : plastron de métal, tabard de la couleur choisie, un blason doré
      parts.push(
        clipped(
          FIXED.metal,
          `<path d="M70,176 H170 V206 C150,214 90,214 70,206 Z" fill="${light(FIXED.metal, 0.25)}"/>`
        )
      )
      parts.push(`<path d="M100,196 L140,196 L136,254 L104,254 Z" fill="${col}" ${sw}/>`)
      parts.push(
        `<path d="M112,206 H128 V220 Q120,230 112,220 Z" fill="${FIXED.gold}" ${sw}/><path d="M120,208 V224 M114,214 H126" stroke="${dark(FIXED.gold, 0.4)}" stroke-width="2"/>`
      )
      parts.push(
        `<path d="M84,192 Q92,184 104,184 M156,192 Q148,184 136,184" stroke="${dark(FIXED.metal, 0.35)}" stroke-width="2.5" fill="none"/>` +
          `<g fill="${dark(FIXED.metal, 0.3)}"><circle cx="90" cy="232" r="2"/><circle cx="150" cy="232" r="2"/></g>`
      )
      break
    case 'pilote':
      // Combinaison de pilote : blanche, plastron et flancs de la couleur choisie
      parts.push(
        clipped(
          FIXED.suit,
          `<path d="M70,176 H170 V212 C150,204 90,204 70,212 Z" fill="${col}"/>` +
            `<rect x="70" y="214" width="14" height="50" fill="${dark(col, 0.2)}"/><rect x="156" y="214" width="14" height="50" fill="${dark(col, 0.2)}"/>`
        )
      )
      parts.push(
        `<path d="M104,184 Q120,192 136,184 L134,176 Q120,184 106,176 Z" fill="${dark(col, 0.35)}" ${sw}/>`
      )
      parts.push(
        `<rect x="108" y="212" width="24" height="18" rx="5" fill="${dark(FIXED.suit, 0.15)}" ${sw}/><circle cx="120" cy="221" r="4" fill="#4fd8e8" stroke="${INK}" stroke-width="1.5"/>`
      )
      parts.push(`<path d="M120,230 V252" stroke="${dark(FIXED.suit, 0.25)}" stroke-width="2"/>`)
      break
    default:
      parts.push(`<path d="${TORSO}" fill="${col}" ${sw}/>`)
      parts.push(
        `<path d="M90,190 C98,204 142,204 150,190 C142,178 98,178 90,190 Z" fill="${sh}" ${sw}/>`
      )
      parts.push(
        `<path d="M112,198 L110,220 M128,198 L130,220" stroke="${CLOTH.blanc}" stroke-width="2.5" stroke-linecap="round"/>`
      )
      parts.push(`<path d="M100,230 H140 V244 Q120,250 100,244 Z" fill="${sh}" opacity=".7"/>`)
  }
  parts.push(`<path d="M146,196 C156,212 158,232 158,252 L146,252 Z" fill="${INK}" opacity=".12"/>`)
  return parts.join('')
}

/** Un bras : un trait de manche (avec son ombre côté droit) et une main au bout */
function limb(
  c: Ctx,
  pts: [number, number][],
  hand: 'main' | 'poing' | 'v' | 'aucune' = 'main'
): string {
  const sleeve = sleeveOf(c)
  const d = 'M' + pts.map(([x, y]) => `${x},${y}`).join(' L')
  const [x2, y2] = pts[pts.length - 1]
  const [x1, y1] = pts[pts.length - 2]
  const len = Math.hypot(x2 - x1, y2 - y1) || 1
  const hx = x2 + ((x2 - x1) / len) * 6
  const hy = y2 + ((y2 - y1) / len) * 6
  const join = 'stroke-linecap="round" stroke-linejoin="round" fill="none"'
  let palm = ''
  if (hand === 'main' || hand === 'poing') {
    palm =
      `<circle cx="${hx}" cy="${hy}" r="8" fill="${c.skin}" stroke="${INK}" stroke-width="2.5"/>` +
      `<path d="M${hx + 2},${hy + 3} q3,-1 4,-4" stroke="${dark(c.skin, 0.3)}" stroke-width="1.6" ${join}/>`
  } else if (hand === 'v') {
    // Le signe V : deux doigts levés
    palm =
      `<path d="M${hx - 4},${hy - 4} L${hx - 7},${hy - 18} M${hx + 2},${hy - 5} L${hx + 4},${hy - 19}" stroke="${INK}" stroke-width="7.5" ${join}/>` +
      `<path d="M${hx - 4},${hy - 4} L${hx - 7},${hy - 18} M${hx + 2},${hy - 5} L${hx + 4},${hy - 19}" stroke="${c.skin}" stroke-width="3.5" ${join}/>` +
      `<circle cx="${hx}" cy="${hy}" r="8" fill="${c.skin}" stroke="${INK}" stroke-width="2.5"/>`
  }
  return (
    `<path d="${d}" stroke="${INK}" stroke-width="19" ${join}/>` +
    `<path d="${d}" stroke="${sleeve}" stroke-width="15" ${join}/>` +
    `<path d="${d}" transform="translate(3.5,1)" stroke="${dark(sleeve, 0.22)}" stroke-width="5" ${join}/>` +
    `<path d="${d}" transform="translate(-3.5,-1)" stroke="${light(sleeve, 0.3)}" stroke-width="2.5" opacity=".7" ${join}/>` +
    palm
  )
}

/** Les bras croisés passent devant le buste : dessinés après la tenue */
export const STANCES = ['ballants', 'hanches', 'croises', 'v', 'poches'] as const
function frontArms(c: Ctx): boolean {
  return c.pose === 'repos' && c.stance === 'croises'
}

function arms(c: Ctx): string {
  if (c.pose === 'victoire')
    return (
      limb(c, [
        [90, 196],
        [62, 150],
      ]) +
      limb(c, [
        [150, 196],
        [178, 150],
      ])
    )
  if (c.pose === 'salut')
    return (
      limb(c, [
        [90, 198],
        [84, 236],
      ]) +
      limb(c, [
        [150, 196],
        [180, 156],
      ])
    )
  switch (c.stance) {
    case 'hanches':
      // Poings sur les hanches, coudes écartés
      return (
        limb(
          c,
          [
            [90, 198],
            [68, 222],
            [90, 240],
          ],
          'poing'
        ) +
        limb(
          c,
          [
            [150, 198],
            [172, 222],
            [150, 240],
          ],
          'poing'
        )
      )
    case 'croises':
      return (
        limb(
          c,
          [
            [92, 200],
            [100, 226],
            [140, 220],
          ],
          'aucune'
        ) +
        limb(
          c,
          [
            [148, 200],
            [140, 228],
            [102, 222],
          ],
          'main'
        )
      )
    case 'v':
      return (
        limb(c, [
          [90, 198],
          [84, 236],
        ]) +
        limb(
          c,
          [
            [150, 198],
            [172, 184],
            [160, 158],
          ],
          'v'
        )
      )
    case 'poches':
      // Mains dans les poches : le coude dehors, la main cachée
      return (
        limb(
          c,
          [
            [90, 198],
            [80, 224],
            [94, 238],
          ],
          'aucune'
        ) +
        limb(
          c,
          [
            [150, 198],
            [160, 224],
            [146, 238],
          ],
          'aucune'
        )
      )
    default:
      return (
        limb(c, [
          [90, 198],
          [84, 236],
        ]) +
        limb(c, [
          [150, 198],
          [156, 236],
        ])
      )
  }
}

/** Ce qui se porte autour du cou */
function neckwear(id: string, c: Ctx): string {
  const sw = c.sw
  switch (id) {
    case 'echarpe':
      // Écharpe à rayures, un pan qui tombe
      return (
        `<path d="M98,176 C104,190 136,190 142,176 L146,186 C138,200 102,200 94,186 Z" fill="${c.acc}" ${sw}/>` +
        `<path d="M128,190 L134,224 L122,226 L118,192 Z" fill="${dark(c.acc, 0.12)}" ${sw}/>` +
        `<path d="M120,208 L132,206 M121,216 L133,214" stroke="#fff" stroke-width="3" opacity=".7"/>` +
        `<path d="M104,186 l2,6 M114,190 l1,6 M126,190 l-1,6 M136,186 l-2,6" stroke="#fff" stroke-width="2.5" opacity=".6"/>`
      )
    case 'collier':
      return (
        `<path d="M104,182 Q120,200 136,182" stroke="${INK}" stroke-width="1.5" fill="none"/>` +
        [104, 110, 116, 122, 128, 134]
          .map(
            (x, i) =>
              `<circle cx="${x + 1}" cy="${184 + [1, 5, 8, 8, 5, 1][i]}" r="3" fill="#fbf7f0" stroke="${INK}" stroke-width="1.2"/>`
          )
          .join('') +
        `<path d="${sparkle(120, 197, 5)}" fill="${FIXED.gold}" stroke="${INK}" stroke-width="1"/>`
      )
    case 'cloche':
      // Collier de chat, une clochette dorée
      return (
        `<path d="M104,180 Q120,192 136,180 L136,186 Q120,198 104,186 Z" fill="#e5484d" ${sw}/>` +
        `<circle cx="120" cy="196" r="6" fill="${FIXED.gold}" ${sw}/><path d="M116,197 H124" stroke="${INK}" stroke-width="1.5"/><circle cx="118" cy="193" r="1.5" fill="#fff"/>`
      )
    case 'foulard':
      return (
        `<path d="M100,178 L140,178 L120,206 Z" fill="${FIXED.pirate}" ${sw}/>` +
        `<g fill="#fff" opacity=".85"><circle cx="112" cy="184" r="1.8"/><circle cx="128" cy="184" r="1.8"/><circle cx="120" cy="194" r="1.8"/></g>`
      )
    case 'casque':
      // Le casque audio posé autour du cou
      return (
        `<path d="M96,186 C96,204 144,204 144,186" stroke="${INK}" stroke-width="7" fill="none" stroke-linecap="round"/>` +
        `<path d="M96,186 C96,204 144,204 144,186" stroke="${c.acc}" stroke-width="3.5" fill="none" stroke-linecap="round"/>` +
        `<rect x="86" y="176" width="16" height="22" rx="7" fill="${c.acc}" ${sw}/><rect x="138" y="176" width="16" height="22" rx="7" fill="${c.acc}" ${sw}/>`
      )
    case 'medaille':
      return (
        `<path d="M108,180 L118,206 M132,180 L122,206" stroke="${CLOTH.cyan}" stroke-width="5"/>` +
        `<circle cx="120" cy="212" r="8" fill="${FIXED.gold}" ${sw}/><path d="${sparkle(120, 212, 4)}" fill="#fff" opacity=".85"/>`
      )
    default:
      return ''
  }
}

function headwear(id: string, c: Ctx): string {
  const sw = c.sw
  switch (id) {
    case 'casque':
      return (
        `<path d="M52,118 C44,24 196,24 188,118" stroke="${INK}" stroke-width="9" fill="none" stroke-linecap="round"/>` +
        `<path d="M52,118 C44,24 196,24 188,118" stroke="${c.acc}" stroke-width="4" fill="none" stroke-linecap="round" opacity=".9"/>` +
        `<rect x="40" y="98" width="22" height="38" rx="10" fill="${c.acc}" ${sw}/><rect x="178" y="98" width="22" height="38" rx="10" fill="${c.acc}" ${sw}/>` +
        `<rect x="46" y="106" width="6" height="22" rx="3" fill="#fff" opacity=".55"/><rect x="188" y="106" width="6" height="22" rx="3" fill="#fff" opacity=".55"/>`
      )
    case 'chat':
      return (
        `<path d="M70,72 L62,22 L102,50 Z" fill="${c.hair}" ${sw}/><path d="M74,62 L69,34 L92,50 Z" fill="#ff9cc3"/>` +
        `<path d="M170,72 L178,22 L138,50 Z" fill="${c.hair}" ${sw}/><path d="M166,62 L171,34 L148,50 Z" fill="#ff9cc3"/>`
      )
    case 'couronne':
      return (
        `<path d="M94,50 L98,20 L109,36 L120,14 L131,36 L142,20 L146,50 Z" fill="#ffcf5c" ${sw}/>` +
        `<circle cx="120" cy="40" r="4" fill="#ff5c9a"/><circle cx="104" cy="44" r="3" fill="#4fd8e8"/><circle cx="136" cy="44" r="3" fill="#4fd8e8"/>`
      )
    case 'casquette':
      return `<path d="M62,84 C60,36 180,36 178,84 Z" fill="${c.acc}" ${sw}/><path d="M150,80 C178,74 202,80 210,90 L150,92 Z" fill="${dark(c.acc, 0.25)}" ${sw}/><circle cx="120" cy="44" r="4" fill="${dark(c.acc, 0.3)}"/>`
    case 'etoile':
      return `<path d="M164,58 l5,10 11,1.6 -8,7.8 1.9,11 -9.9,-5.2 -9.9,5.2 1.9,-11 -8,-7.8 11,-1.6 Z" fill="#ffcf5c" ${sw}/>`
    case 'aureole':
      return `<ellipse cx="120" cy="26" rx="32" ry="8" fill="none" stroke="#ffe08a" stroke-width="5"/><ellipse cx="120" cy="26" rx="32" ry="8" fill="none" stroke="#fff" stroke-width="1.5" opacity=".8"/>`
    case 'meche':
      return `<path d="M120,46 C112,22 136,12 146,22 C132,20 126,30 126,46 Z" fill="${c.hair}" ${sw}/>`
    case 'noeud':
      // Gros nœud de magical girl, sur le côté
      return `<g transform="rotate(-14 160 52)"><path d="M160,52 L132,36 C126,48 126,58 132,68 Z M160,52 L188,36 C194,48 194,58 188,68 Z" fill="${c.acc}" ${sw}/><circle cx="160" cy="52" r="8" fill="${dark(c.acc, 0.2)}" ${sw}/></g>`
    case 'bandeau':
      // Bandeau de ninja : plaque de métal gravée d'une simple spirale
      return (
        `<path d="M60,82 C82,70 158,70 180,82 L180,96 C158,84 82,84 60,96 Z" fill="${CLOTH.encre}" ${sw}/>` +
        `<path d="M178,86 L198,100 L192,108 Z M180,92 L196,114 L188,118 Z" fill="${CLOTH.encre}" ${sw}/>` +
        `<rect x="98" y="72" width="44" height="20" rx="4" fill="${FIXED.metal}" ${sw}/>` +
        `<path d="M114,84 c0,-6 12,-6 12,0 c0,5 -8,5 -8,0 c0,-2 4,-2 4,0" stroke="${dark(FIXED.metal, 0.45)}" stroke-width="2" fill="none" stroke-linecap="round"/>` +
        `<circle cx="103" cy="77" r="1.5" fill="${dark(FIXED.metal, 0.4)}"/><circle cx="137" cy="77" r="1.5" fill="${dark(FIXED.metal, 0.4)}"/>`
      )
    case 'paille':
      // Chapeau de paille au ruban rouge
      return (
        `<ellipse cx="120" cy="70" rx="76" ry="15" fill="#f2cf6b" ${sw}/>` +
        `<path d="M84,70 C82,28 158,28 156,70 Z" fill="#f2cf6b" ${sw}/>` +
        `<path d="M84,60 C104,55 136,55 156,60 L156,70 C136,66 104,66 84,70 Z" fill="${FIXED.pirate}" ${sw}/>` +
        `<path d="M58,72 C80,78 160,78 182,72" stroke="#d9ae46" stroke-width="2" fill="none"/>`
      )
    case 'aviateur':
      // Lunettes d'aviateur remontées sur le front
      return (
        `<path d="M58,80 C80,64 160,64 182,80" stroke="#6b4a2f" stroke-width="8" fill="none" stroke-linecap="round"/>` +
        `<circle cx="102" cy="70" r="15" fill="#7fd3ff" stroke="#6b4a2f" stroke-width="5"/><circle cx="138" cy="70" r="15" fill="#7fd3ff" stroke="#6b4a2f" stroke-width="5"/>` +
        `<path d="M96,64 l6,-4 M132,64 l6,-4" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".8"/>`
      )
    case 'renard':
      // Masque de renard porté sur le côté de la tête
      return (
        `<g transform="rotate(18 164 56)"><path d="M140,46 L146,20 L160,38 L170,38 L184,20 L188,46 C192,66 180,82 164,84 C148,82 136,66 140,46 Z" fill="#fbf7f0" ${sw}/>` +
        `<path d="M148,26 L156,38 M180,26 L172,38" stroke="#e5484d" stroke-width="3" stroke-linecap="round"/>` +
        `<path d="M148,56 L158,52 M180,56 L170,52" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>` +
        `<path d="M150,64 l6,4 M178,64 l-6,4" stroke="#e5484d" stroke-width="2.5" stroke-linecap="round"/><circle cx="164" cy="74" r="3" fill="${INK}"/></g>`
      )
    case 'sorcier':
      return (
        `<path d="M86,64 C100,42 112,22 146,8 C136,28 150,46 156,64 Z" fill="#3a2f6b" ${sw}/>` +
        `<ellipse cx="120" cy="66" rx="72" ry="12" fill="#3a2f6b" ${sw}/>` +
        `<path d="M90,58 C108,54 136,54 152,58 L154,64 C134,60 108,60 88,64 Z" fill="${FIXED.sash}"/>` +
        `<path d="${sparkle(134, 36, 6)}" fill="${FIXED.sash}"/>`
      )
    case 'fleur':
      return (
        `<g fill="${FIXED.petal}" ${sw}>` +
        [0, 72, 144, 216, 288]
          .map(
            (a) =>
              `<circle cx="${(160 + Math.cos((a * Math.PI) / 180) * 8).toFixed(1)}" cy="${(60 + Math.sin((a * Math.PI) / 180) * 8).toFixed(1)}" r="6"/>`
          )
          .join('') +
        `</g><circle cx="160" cy="60" r="4.5" fill="#ffcf5c" ${sw}/>`
      )
    case 'bonnet':
      // Bonnet tricoté, revers et pompon
      return (
        `<path d="M62,90 C56,26 184,26 178,90 Z" fill="${c.acc}" ${sw}/>` +
        `<path d="M92,44 V82 M120,36 V82 M148,44 V82" stroke="${dark(c.acc, 0.2)}" stroke-width="3" opacity=".6"/>` +
        `<rect x="56" y="78" width="128" height="18" rx="9" fill="${dark(c.acc, 0.18)}" ${sw}/>` +
        `<circle cx="120" cy="28" r="12" fill="${CLOTH.blanc}" ${sw}/>`
      )
    case 'lapin':
      return (
        `<g ${sw}><ellipse cx="98" cy="32" rx="11" ry="30" transform="rotate(-14 98 32)" fill="#fbf7f0"/><ellipse cx="142" cy="32" rx="11" ry="30" transform="rotate(14 142 32)" fill="#fbf7f0"/></g>` +
        `<ellipse cx="98" cy="34" rx="5" ry="20" transform="rotate(-14 98 34)" fill="#ff9cc3"/><ellipse cx="142" cy="34" rx="5" ry="20" transform="rotate(14 142 34)" fill="#ff9cc3"/>`
      )
    case 'bandana':
      // Bandana noué derrière la tête, à pois
      return (
        `<path d="M60,84 C80,58 160,58 180,84 L180,92 C158,78 82,78 60,92 Z" fill="${FIXED.pirate}" ${sw}/>` +
        `<path d="M178,86 L200,78 L196,96 Z M180,90 L198,106 L188,108 Z" fill="${FIXED.pirate}" ${sw}/>` +
        `<g fill="#fff" opacity=".85"><circle cx="90" cy="76" r="2.5"/><circle cx="110" cy="70" r="2.5"/><circle cx="130" cy="70" r="2.5"/><circle cx="150" cy="76" r="2.5"/></g>`
      )
    case 'toque':
      // Toque de chef, bien gonflée
      return (
        `<path d="M86,74 L86,54 C68,50 70,20 92,26 C96,6 144,6 148,26 C170,20 172,50 154,54 L154,74 Z" fill="#fbfaff" ${sw}/>` +
        `<path d="M86,64 H154" stroke="${dark('#fbfaff', 0.18)}" stroke-width="2.5"/><path d="M104,32 Q108,46 104,56 M136,32 Q132,46 136,56" stroke="${dark('#fbfaff', 0.15)}" stroke-width="2" fill="none"/>`
      )
    case 'tricorne':
      // Tricorne de capitaine, galon doré
      return (
        `<path d="M84,66 C86,28 154,28 156,66 Z" fill="#1d1a2e" ${sw}/>` +
        `<path d="M52,78 C76,44 164,44 188,78 C162,64 78,64 52,78 Z" fill="#26223a" ${sw}/>` +
        `<path d="M58,74 C82,52 158,52 182,74" stroke="${FIXED.gold}" stroke-width="3" fill="none"/>` +
        `<circle cx="120" cy="48" r="7" fill="#fbf7f0" ${sw}/><path d="M117,47 h6 M120,44 v6" stroke="${INK}" stroke-width="1.5"/>`
      )
    case 'loup':
      // Oreilles de loup, grises et touffues
      return (
        `<path d="M66,78 L58,20 L104,52 Z" fill="#8d8fa3" ${sw}/><path d="M72,66 L66,34 L92,52 Z" fill="#e8e6f2"/>` +
        `<path d="M174,78 L182,20 L136,52 Z" fill="#8d8fa3" ${sw}/><path d="M168,66 L174,34 L148,52 Z" fill="#e8e6f2"/>` +
        `<path d="M60,30 l6,4 M180,30 l-6,4" stroke="${INK}" stroke-width="2" stroke-linecap="round"/>`
      )
    case 'diademe':
      // Diadème doré, une pierre au milieu
      return (
        `<path d="M72,80 C92,66 148,66 168,80" stroke="${INK}" stroke-width="7" fill="none" stroke-linecap="round"/>` +
        `<path d="M72,80 C92,66 148,66 168,80" stroke="${FIXED.gold}" stroke-width="4" fill="none" stroke-linecap="round"/>` +
        `<path d="M108,70 L120,50 L132,70 Z" fill="${FIXED.gold}" ${sw}/>` +
        `<path d="M114,66 L120,56 L126,66 Z" fill="#ff5c9a"/><circle cx="96" cy="72" r="2.5" fill="#4fd8e8"/><circle cx="144" cy="72" r="2.5" fill="#4fd8e8"/>`
      )
    case 'antennes':
      // Deux antennes à ressort, une boule au bout
      return (
        `<g fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"><path d="M100,54 C96,44 104,40 98,30 C94,22 100,18 96,10"/><path d="M140,54 C144,44 136,40 142,30 C146,22 140,18 144,10"/></g>` +
        `<circle cx="96" cy="10" r="7" fill="${c.acc}" ${sw}/><circle cx="144" cy="10" r="7" fill="${c.acc}" ${sw}/>` +
        `<circle cx="94" cy="8" r="2.2" fill="#fff" opacity=".8"/><circle cx="142" cy="8" r="2.2" fill="#fff" opacity=".8"/>`
      )
    case 'cornes':
      return (
        `<path d="M88,58 C80,42 84,28 94,20 C94,34 100,46 106,54 Z" fill="#c8324a" ${sw}/>` +
        `<path d="M152,58 C160,42 156,28 146,20 C146,34 140,46 134,54 Z" fill="#c8324a" ${sw}/>`
      )
    default:
      return ''
  }
}

function glasses(id: string): string {
  switch (id) {
    case 'lunettes':
      return `<g fill="#bfe9ff" fill-opacity=".18" stroke="${INK}" stroke-width="3"><circle cx="97" cy="121" r="16"/><circle cx="143" cy="121" r="16"/></g><path d="M113,119 Q120,114 127,119" stroke="${INK}" stroke-width="3" fill="none"/>`
    case 'soleil':
      return `<g fill="${INK}" stroke="${INK}" stroke-width="3"><rect x="79" y="110" width="34" height="22" rx="9"/><rect x="127" y="110" width="34" height="22" rx="9"/></g><path d="M113,118 H127" stroke="${INK}" stroke-width="3"/><path d="M86,116 l10,-3 M134,116 l10,-3" stroke="#fff" stroke-width="2.5" stroke-linecap="round" opacity=".6"/>`
    case 'coeur':
      return `<g fill="#ff4f8b" fill-opacity=".85" stroke="${INK}" stroke-width="3" stroke-linejoin="round"><path d="M97,130 C79,120 86,106 97,115 C108,106 115,120 97,130 Z"/><path d="M143,130 C125,120 132,106 143,115 C154,106 161,120 143,130 Z"/></g><path d="M112,118 Q120,113 128,118" stroke="${INK}" stroke-width="3" fill="none"/>`
    case 'cache':
      // Cache-œil de pirate sur l'œil droit, sangle en travers
      return `<path d="M64,98 L176,114" stroke="${INK}" stroke-width="3"/><ellipse cx="143" cy="121" rx="15" ry="13" fill="${INK}"/><path d="M134,116 q6,-4 12,-2" stroke="#fff" stroke-width="2" fill="none" opacity=".35"/>`
    case 'pixel': {
      // Lunettes pixel : des carrés noirs en escalier, un reflet blanc
      const px = (x: number, y: number, w = 6, h = 6, fill = INK) =>
        `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"/>`
      return (
        px(76, 110, 88, 6) +
        px(80, 116, 30, 6) +
        px(130, 116, 30, 6) +
        px(86, 122, 18, 6) +
        px(136, 122, 18, 6) +
        px(86, 116, 6, 6, '#fff') +
        px(136, 116, 6, 6, '#fff')
      )
    }
    case 'visiere':
      // Visière néon d'un seul tenant
      return `<rect x="74" y="107" width="92" height="26" rx="13" fill="#35c9dc" fill-opacity=".55" stroke="${INK}" stroke-width="3"/><path d="M84,114 H124" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".75"/>`
    case 'monocle':
      return `<circle cx="143" cy="121" r="16" fill="#bfe9ff" fill-opacity=".18" stroke="#ffcf5c" stroke-width="3.5"/><path d="M158,128 C166,150 160,170 152,186" stroke="#ffcf5c" stroke-width="2" fill="none" stroke-dasharray="3 3"/>`
    case 'stratege':
      // Lunettes de stratège : deux pointes rouges qui filent vers le haut
      return `<g fill="#ff3b5c" fill-opacity=".85" stroke="${INK}" stroke-width="3" stroke-linejoin="round"><path d="M117,114 L66,96 L86,132 Z"/><path d="M123,114 L174,96 L154,132 Z"/></g><path d="M117,114 H123" stroke="${INK}" stroke-width="3"/>`
    case 'scouter':
      // Détecteur de puissance : oreillette et visière verte sur l'œil gauche
      return `<rect x="44" y="100" width="18" height="30" rx="5" fill="${FIXED.metal}" stroke="${INK}" stroke-width="2.5"/><path d="M52,104 L112,104 L112,132 L60,128 Z" fill="#4dff88" fill-opacity=".45" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/><path d="M70,110 L104,110" stroke="#fff" stroke-width="2" opacity=".7"/>`
    default:
      return ''
  }
}

/** Le compagnon, assis aux pieds du personnage (en pied seulement) */
function companion(id: string, c: Ctx): string {
  const sw = c.sw
  const eye = (x: number, y: number, r = 2.6) =>
    `<circle cx="${x}" cy="${y}" r="${r}" fill="${INK}"/><circle cx="${x + 0.9}" cy="${y - 0.9}" r="${r * 0.35}" fill="#fff"/>`
  let body: string
  switch (id) {
    case 'chat':
      body =
        `<path d="M62,284 C76,282 80,262 70,254" stroke="#22203a" stroke-width="5" fill="none" stroke-linecap="round"/>` +
        `<ellipse cx="44" cy="276" rx="18" ry="13" fill="#22203a" ${sw}/>` +
        `<path d="M32,246 L30,230 L42,240 Z M56,246 L58,230 L46,240 Z" fill="#22203a" ${sw}/>` +
        `<circle cx="44" cy="252" r="14" fill="#22203a" ${sw}/>` +
        `<ellipse cx="39" cy="251" rx="2.6" ry="3.4" fill="#ffd34d"/><ellipse cx="49" cy="251" rx="2.6" ry="3.4" fill="#ffd34d"/>` +
        `<path d="M42,258 l2,2 l2,-2" stroke="#ff9cc3" stroke-width="1.5" fill="none"/>`
      break
    case 'slime':
      body =
        `<path d="M22,288 C20,270 32,252 46,236 C60,252 72,270 70,288 Z" fill="#5aa6ff" ${sw}/>` +
        `<path d="M34,262 C36,254 40,248 44,244" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" opacity=".7"/>` +
        eye(40, 272) +
        eye(54, 272) +
        `<path d="M43,279 Q47,283 51,279" stroke="${INK}" stroke-width="2" fill="none" stroke-linecap="round"/>`
      break
    case 'suie': {
      const spikes: string[] = []
      for (let k = 0; k < 18; k++) {
        const a = (k / 18) * Math.PI * 2
        const r = k % 2 === 0 ? 19 : 14
        spikes.push(`${(46 + Math.cos(a) * r).toFixed(1)},${(270 + Math.sin(a) * r).toFixed(1)}`)
      }
      body =
        `<polygon points="${spikes.join(' ')}" fill="#1a1726"/>` +
        `<circle cx="40" cy="268" r="5" fill="#fff"/><circle cx="53" cy="268" r="5" fill="#fff"/>` +
        `<circle cx="40" cy="268" r="2.2" fill="${INK}"/><circle cx="53" cy="268" r="2.2" fill="${INK}"/>`
      break
    }
    case 'fantome':
      body =
        `<path d="M28,288 L28,262 C28,240 64,240 64,262 L64,288 L58,282 L52,288 L46,282 L40,288 L34,282 Z" fill="#f6f4ff" ${sw}/>` +
        eye(40, 262) +
        eye(52, 262) +
        `<ellipse cx="46" cy="272" rx="3" ry="3.6" fill="${MOUTH}"/>` +
        `<ellipse cx="35" cy="268" rx="3.5" ry="2" fill="#ff9cc3" opacity=".6"/><ellipse cx="57" cy="268" rx="3.5" ry="2" fill="#ff9cc3" opacity=".6"/>`
      break
    case 'renardeau':
      body =
        `<path d="M58,286 C82,284 84,256 66,250 C72,262 68,276 56,278 Z" fill="#ff8a2a" ${sw}/><path d="M76,262 C80,256 78,252 72,250 C74,256 72,260 70,262 Z" fill="#fff"/>` +
        `<ellipse cx="44" cy="276" rx="16" ry="12" fill="#ff8a2a" ${sw}/>` +
        `<path d="M28,240 L32,226 L42,238 Z M60,240 L56,226 L46,238 Z" fill="#ff8a2a" ${sw}/>` +
        `<path d="M28,244 C28,234 60,234 60,244 C60,256 52,262 44,262 C36,262 28,256 28,244 Z" fill="#ff8a2a" ${sw}/>` +
        `<path d="M32,250 C36,262 52,262 56,250 C52,256 36,256 32,250 Z" fill="#fff"/>` +
        eye(38, 247, 2.3) +
        eye(50, 247, 2.3) +
        `<circle cx="44" cy="255" r="2" fill="${INK}"/>`
      break
    case 'note':
      // Une croche vivante, la musique en personne
      body =
        `<path d="M52,276 V232 C60,238 70,240 72,252 C66,246 60,246 56,246 V276" fill="#8f74ff" ${sw}/>` +
        `<ellipse cx="42" cy="276" rx="14" ry="10" transform="rotate(-18 42 276)" fill="#8f74ff" ${sw}/>` +
        eye(37, 274, 2.3) +
        eye(47, 272, 2.3) +
        `<path d="M38,281 Q42,284 46,280" stroke="${INK}" stroke-width="1.8" fill="none" stroke-linecap="round"/>`
      break
    case 'grenouille':
      body =
        `<ellipse cx="46" cy="274" rx="20" ry="14" fill="#6fd67a" ${sw}/>` +
        `<circle cx="36" cy="258" r="8" fill="#6fd67a" ${sw}/><circle cx="56" cy="258" r="8" fill="#6fd67a" ${sw}/>` +
        `<circle cx="36" cy="258" r="4.5" fill="#fff"/><circle cx="56" cy="258" r="4.5" fill="#fff"/>` +
        eye(36, 258, 2.6) +
        eye(56, 258, 2.6) +
        `<path d="M36,274 Q46,282 56,274" stroke="${INK}" stroke-width="2" fill="none" stroke-linecap="round"/>` +
        `<ellipse cx="46" cy="280" rx="10" ry="5" fill="#d9f5c8" opacity=".8"/>`
      break
    case 'axolotl':
      body =
        `<path d="M24,262 l-8,-6 M24,268 l-10,0 M24,274 l-8,6 M68,262 l8,-6 M68,268 l10,0 M68,274 l8,6" stroke="#ff6fa8" stroke-width="4" stroke-linecap="round"/>` +
        `<ellipse cx="46" cy="270" rx="22" ry="17" fill="#ffb3d1" ${sw}/>` +
        `<ellipse cx="46" cy="284" rx="12" ry="5" fill="#ffb3d1" ${sw}/>` +
        eye(38, 266, 2.6) +
        eye(54, 266, 2.6) +
        `<path d="M42,274 Q46,277 50,274" stroke="${INK}" stroke-width="1.8" fill="none" stroke-linecap="round"/>` +
        `<ellipse cx="33" cy="272" rx="3" ry="1.8" fill="#ff6fa8" opacity=".6"/><ellipse cx="59" cy="272" rx="3" ry="1.8" fill="#ff6fa8" opacity=".6"/>`
      break
    case 'lapin':
      body =
        `<ellipse cx="38" cy="236" rx="6" ry="16" transform="rotate(-10 38 236)" fill="#fbfaff" ${sw}/><ellipse cx="54" cy="236" rx="6" ry="16" transform="rotate(10 54 236)" fill="#fbfaff" ${sw}/>` +
        `<ellipse cx="38" cy="237" rx="2.6" ry="10" transform="rotate(-10 38 237)" fill="#ff9cc3"/><ellipse cx="54" cy="237" rx="2.6" ry="10" transform="rotate(10 54 237)" fill="#ff9cc3"/>` +
        `<ellipse cx="46" cy="276" rx="17" ry="13" fill="#fbfaff" ${sw}/>` +
        `<circle cx="46" cy="258" r="13" fill="#fbfaff" ${sw}/>` +
        eye(41, 256, 2.3) +
        eye(51, 256, 2.3) +
        `<path d="M44,262 L48,262 L46,264.5 Z" fill="#ff7c9c"/>`
      break
    case 'poussin':
      body =
        `<ellipse cx="46" cy="272" rx="17" ry="15" fill="#ffd84d" ${sw}/>` +
        `<path d="M44,258 C40,250 46,246 48,252 C50,246 54,250 50,258" fill="#ffd84d" ${sw}/>` +
        `<path d="M58,272 C66,268 68,276 60,280" fill="#ffc21a" ${sw}/>` +
        eye(40, 268, 2.3) +
        eye(52, 268, 2.3) +
        `<path d="M43,274 L49,274 L46,279 Z" fill="#ff8a2a" stroke="${INK}" stroke-width="1.2"/>` +
        `<path d="M38,287 l-3,3 M40,287 v4 M52,287 v4 M54,287 l3,3" stroke="#ff8a2a" stroke-width="2" stroke-linecap="round"/>`
      break
    case 'hibou':
      body =
        `<path d="M28,256 L30,240 L40,250 Z M64,256 L62,240 L52,250 Z" fill="#8a5a36" ${sw}/>` +
        `<ellipse cx="46" cy="268" rx="19" ry="21" fill="#8a5a36" ${sw}/>` +
        `<ellipse cx="46" cy="276" rx="11" ry="11" fill="#f2dcb8"/>` +
        `<path d="M40,272 q2,2 4,0 M48,272 q2,2 4,0 M44,278 q2,2 4,0" stroke="#c8a77a" stroke-width="1.4" fill="none"/>` +
        `<circle cx="39" cy="258" r="7.5" fill="#fff" ${sw}/><circle cx="53" cy="258" r="7.5" fill="#fff" ${sw}/>` +
        eye(39, 258, 3.6) +
        eye(53, 258, 3.6) +
        `<path d="M43,264 L49,264 L46,270 Z" fill="#ffb03a" stroke="${INK}" stroke-width="1.2"/>`
      break
    case 'pingouin':
      body =
        `<ellipse cx="46" cy="266" rx="18" ry="22" fill="#22203a" ${sw}/>` +
        `<ellipse cx="46" cy="272" rx="11" ry="15" fill="#fff"/>` +
        eye(40, 256, 2.3) +
        eye(52, 256, 2.3) +
        `<path d="M42,262 L50,262 L46,268 Z" fill="#ffb03a" stroke="${INK}" stroke-width="1.2"/>` +
        `<ellipse cx="38" cy="288" rx="6" ry="3" fill="#ffb03a" ${sw}/><ellipse cx="54" cy="288" rx="6" ry="3" fill="#ffb03a" ${sw}/>`
      break
    case 'vinyle':
      body =
        `<circle cx="46" cy="266" r="20" fill="#1a1726" ${sw}/>` +
        `<circle cx="46" cy="266" r="15" fill="none" stroke="#3a3550" stroke-width="1.5"/><circle cx="46" cy="266" r="11" fill="none" stroke="#3a3550" stroke-width="1.5"/>` +
        `<circle cx="46" cy="266" r="7" fill="#ff5c9a"/><circle cx="46" cy="266" r="1.6" fill="#1a1726"/>` +
        `<circle cx="38" cy="256" r="3.4" fill="#fff"/><circle cx="54" cy="256" r="3.4" fill="#fff"/><circle cx="38.6" cy="256.6" r="1.8" fill="${INK}"/><circle cx="54.6" cy="256.6" r="1.8" fill="${INK}"/>` +
        `<ellipse cx="38" cy="288" rx="5" ry="2.5" fill="${INK}"/><ellipse cx="54" cy="288" rx="5" ry="2.5" fill="${INK}"/>`
      break
    case 'robot':
      body =
        `<path d="M46,236 V228" stroke="${INK}" stroke-width="2.5"/><circle cx="46" cy="226" r="3.5" fill="#ff5c9a" ${sw}/>` +
        `<rect x="30" y="236" width="32" height="24" rx="7" fill="${FIXED.metal}" ${sw}/>` +
        `<rect x="35" y="242" width="22" height="10" rx="5" fill="${INK}"/><rect x="38" y="245" width="5" height="4" rx="2" fill="#4fd8e8"/><rect x="49" y="245" width="5" height="4" rx="2" fill="#4fd8e8"/>` +
        `<rect x="32" y="262" width="28" height="22" rx="5" fill="#aab2c4" ${sw}/><circle cx="46" cy="273" r="4" fill="${FIXED.sash}"/>` +
        `<rect x="34" y="284" width="8" height="4" rx="2" fill="${INK}"/><rect x="50" y="284" width="8" height="4" rx="2" fill="${INK}"/>`
      break
    case 'dragon':
      body =
        `<path d="M60,280 C80,282 82,266 74,260 C76,270 70,274 60,272 Z" fill="#46b36a" ${sw}/>` +
        `<path d="M30,262 L14,248 L22,270 Z M62,262 L78,248 L70,270 Z" fill="#8fe0a8" ${sw}/>` +
        `<ellipse cx="46" cy="276" rx="17" ry="13" fill="#46b36a" ${sw}/><ellipse cx="46" cy="280" rx="9" ry="7" fill="#d9f5c8"/>` +
        `<path d="M36,240 L34,230 L40,238 Z M56,240 L58,230 L52,238 Z" fill="#ffe08a" ${sw}/>` +
        `<ellipse cx="46" cy="250" rx="16" ry="13" fill="#46b36a" ${sw}/>` +
        eye(40, 248) +
        eye(52, 248) +
        `<path d="M42,256 Q46,259 50,256" stroke="${INK}" stroke-width="1.8" fill="none" stroke-linecap="round"/>`
      break
    default:
      return ''
  }
  return `<g class="pz-pet">${body}</g>`
}

/** Où flottent les particules de l'effet, selon le cadrage */
const AURA_SPOTS: Record<'corps' | 'buste', [number, number][]> = {
  corps: [
    [34, 70],
    [206, 58],
    [24, 160],
    [214, 150],
    [44, 226],
    [200, 236],
    [70, 24],
    [176, 18],
  ],
  buste: [
    [48, 60],
    [192, 52],
    [42, 150],
    [198, 140],
    [62, 204],
    [182, 206],
    [84, 22],
    [160, 18],
  ],
}

/** Une particule de l'effet, centrée sur (0,0) */
function auraParticle(id: string, i: number): string {
  switch (id) {
    case 'etincelles':
      return `<path d="${sparkle(0, 0, i % 2 ? 6 : 9)}" fill="#fff3b0" stroke="#ffcf5c" stroke-width="1"/>`
    case 'notes':
      return i % 2
        ? `<path d="M-3,6 V-10 L9,-13 V3" stroke="${INK}" stroke-width="2.5" fill="none"/><ellipse cx="-6" cy="6" rx="4.5" ry="3.5" fill="#8f74ff" stroke="${INK}" stroke-width="1.5"/><ellipse cx="6" cy="3" rx="4.5" ry="3.5" fill="#8f74ff" stroke="${INK}" stroke-width="1.5"/>`
        : `<path d="M2,6 V-12 C6,-8 10,-8 12,-4" stroke="${INK}" stroke-width="2.5" fill="none"/><ellipse cx="-2" cy="6" rx="5" ry="4" fill="#ff5c9a" stroke="${INK}" stroke-width="1.5"/>`
    case 'coeurs':
      return `<path d="M0,8 C-14,-2 -8,-12 0,-5 C8,-12 14,-2 0,8 Z" fill="${i % 2 ? '#ff5c9a' : '#ff8fc0'}" stroke="${INK}" stroke-width="1.5"/>`
    case 'bulles':
      return `<circle r="${i % 3 === 0 ? 9 : 6}" fill="#bfe9ff" fill-opacity=".35" stroke="#7fd3ff" stroke-width="1.8"/><circle cx="-2.5" cy="-2.5" r="2" fill="#fff" opacity=".9"/>`
    case 'flammes':
      return `<path d="M0,10 C-10,4 -6,-6 0,-14 C2,-6 10,-4 8,4 C6,9 3,10 0,10 Z" fill="#ff8a2a" stroke="${INK}" stroke-width="1.5"/><path d="M0,8 C-4,4 -2,-1 0,-5 C2,0 4,3 0,8 Z" fill="#ffd84d"/>`
    case 'eclairs':
      return `<path d="M3,-14 L-6,2 L0,2 L-3,14 L8,-3 L2,-3 Z" fill="#ffe14d" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round"/>`
    case 'petales':
      return `<path d="M0,-8 C7,-6 8,4 0,8 C-8,4 -7,-6 0,-8 Z" fill="${i % 2 ? '#ffc2dc' : '#ff9cc3'}" stroke="${dark('#ff9cc3', 0.3)}" stroke-width="1"/><path d="M0,-5 V4" stroke="#fff" stroke-width="1" opacity=".7"/>`
    case 'neige':
      return `<g stroke="#fff" stroke-width="2" stroke-linecap="round"><path d="M0,-7 V7 M-6,-3.5 L6,3.5 M-6,3.5 L6,-3.5"/></g><circle r="1.8" fill="#bfe9ff"/>`
    case 'pixels':
      return `<rect x="-4" y="-4" width="8" height="8" fill="${['#ff5c9a', '#35c9dc', '#ffcf5c', '#8f74ff'][i % 4]}" stroke="${INK}" stroke-width="1.2"/>`
    case 'etoiles':
      return `<path d="M0,-10 l3,6.5 7,1 -5,5 1.2,7 -6.2,-3.3 -6.2,3.3 1.2,-7 -5,-5 7,-1 Z" fill="#ffcf5c" stroke="${INK}" stroke-width="1.3"/>`
    default:
      return ''
  }
}

/** La gerbe de confettis d'une trouvaille : chaque morceau part dans sa direction */
function confetti(): string {
  const colors = ['#ff5c9a', '#35c9dc', '#ffcf5c', '#8f74ff', '#6fd67a']
  const bits: string[] = []
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * Math.PI * 2
    const r = 70 + (k % 3) * 18
    const dx = Math.round(Math.cos(a) * r)
    const dy = Math.round(Math.sin(a) * r - 20)
    bits.push(
      `<rect class="pz-bit" x="-3" y="-5" width="6" height="10" rx="1.5" fill="${colors[k % colors.length]}" style="--dx:${dx}px;--dy:${dy}px;--rot:${k * 47}deg"/>`
    )
  }
  return `<g class="pz-confetti" transform="translate(120,120)">${bits.join('')}</g>`
}

/** L'effet animé autour du personnage (les mouvements sont dans Character.module.scss) */
function aura(id: string, crop: Crop): string {
  if (id === 'aucun' || crop === 'tete') return ''
  // Le halo : un anneau lumineux qui tourne derrière la tête
  if (id === 'halo') {
    return (
      `<g class="pz-aura"><g transform="translate(120,104)"><g class="pz-halo">` +
      `<circle r="84" fill="none" stroke="#ffe08a" stroke-width="5" stroke-dasharray="18 12" opacity=".75"/>` +
      `<circle r="74" fill="none" stroke="#fff" stroke-width="2" stroke-dasharray="4 10" opacity=".7"/>` +
      `</g></g></g>`
    )
  }
  const spots = AURA_SPOTS[crop]
  return (
    `<g class="pz-aura">` +
    spots
      .map(
        ([x, y], i) =>
          `<g transform="translate(${x},${y})"><g class="pz-p" style="animation-delay:${-(i * 0.37).toFixed(2)}s">${auraParticle(id, i)}</g></g>`
      )
      .join('') +
    `</g>`
  )
}

const VIEWBOX: Record<Crop, string> = {
  corps: '0 0 240 300',
  buste: '30 6 180 220',
  tete: '42 8 156 170',
}

export interface DrawOptions {
  /** Préfixe unique des ids SVG (dégradés, découpes) : plusieurs personnages par page */
  ids: string
  expression?: Expression
  pose?: Pose
  crop?: Crop
}

/** Le personnage en SVG (texte), prêt à poser dans un conteneur */
export function drawCharacter(
  spec: Partial<CharacterSpec> | null | undefined,
  opts: DrawOptions
): string {
  const s = { ...DEFAULT_CHARACTER, ...(spec || {}) }
  const ids = opts.ids.replace(/[^a-zA-Z0-9_-]/g, '')
  const crop = opts.crop ?? 'corps'
  const skin = pick(SKIN, s.skin, 'peche')
  const hair = pick(HAIR, s.hairColor, 'chatain')
  const hairStyle = Object.prototype.hasOwnProperty.call(BACK_HAIR, s.hair) ? s.hair : 'court'
  const iris = pick(IRIS, s.iris, 'noisette')
  const cloth = pick(CLOTH, s.cloth, 'rose')
  // Les accessoires colorés (casque, casquette, élastiques) prennent une teinte qui tranche
  const acc = s.cloth === 'cyan' ? CLOTH.rose : CLOTH.cyan
  const c: Ctx = {
    ids,
    skin,
    hair,
    hairStyle,
    iris,
    cloth,
    acc,
    outfit: s.outfit,
    eyes: s.eyes,
    brows: s.brows,
    mouth: s.mouth,
    marks: s.marks,
    personality: personalityOf(s),
    stance: (STANCES as readonly string[]).includes(s.stance) ? s.stance : 'ballants',
    expr: opts.expression ?? 'neutre',
    pose: opts.pose ?? 'repos',
    sw: `stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"`,
  }
  const sw = c.sw
  const p: string[] = []
  p.push(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${VIEWBOX[crop]}" focusable="false" aria-hidden="true">`
  )
  p.push(
    `<defs><linearGradient id="${ids}-iris" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${dark(iris, 0.45)}"/><stop offset=".55" stop-color="${iris}"/><stop offset="1" stop-color="${light(iris, 0.45)}"/></linearGradient>` +
      // Le volume : une peau éclairée d'en haut à gauche, des cheveux qui brillent au-dessus
      `<radialGradient id="${ids}-skin" cx=".4" cy=".35" r=".75"><stop offset="0" stop-color="${light(skin, 0.16)}"/><stop offset=".65" stop-color="${skin}"/><stop offset="1" stop-color="${dark(skin, 0.1)}"/></radialGradient>` +
      `<linearGradient id="${ids}-hair" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${light(hair, 0.18)}"/><stop offset=".5" stop-color="${hair}"/><stop offset="1" stop-color="${dark(hair, 0.14)}"/></linearGradient>` +
      `<linearGradient id="${ids}-shade" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".2"/></linearGradient>` +
      `<radialGradient id="${ids}-blush"><stop offset="0" stop-color="#ff6b9a" stop-opacity=".55"/><stop offset="1" stop-color="#ff6b9a" stop-opacity="0"/></radialGradient>` +
      // Un liseré clair autour de la silhouette : le personnage se détache de tout fond
      `<filter id="${ids}-sticker" x="-10%" y="-10%" width="120%" height="120%"><feMorphology in="SourceAlpha" operator="dilate" radius="1.8" result="grow"/><feFlood flood-color="#fff" flood-opacity=".75"/><feComposite in2="grow" operator="in" result="ring"/><feMerge><feMergeNode in="ring"/><feMergeNode in="SourceGraphic"/></feMerge></filter>` +
      `<clipPath id="${ids}-head"><path d="${HEAD}"/></clipPath>` +
      `<clipPath id="${ids}-back"><path d="${BACK_HAIR[hairStyle]}"/></clipPath>` +
      `<clipPath id="${ids}-fringe"><path d="${FRINGE[hairStyle]}"/></clipPath>` +
      `<clipPath id="${ids}-tshade"><path d="${TORSO}"/></clipPath>` +
      `<clipPath id="${ids}-locks">${(SIDE_LOCKS[hairStyle] || []).map((d) => `<path d="${d}"/>`).join('')}</clipPath></defs>`
  )
  // L'effet autour du personnage, derrière lui (jamais sur une pastille)
  if (crop !== 'tete') p.push(aura(auraOf(s), crop))
  // Trouvaille « confettis » : une gerbe cachée derrière lui, que .hop et .demo font éclater
  if (crop !== 'tete' && cheerOf(s) === 'confettis') p.push(confetti())
  // Son ombre au sol
  if (crop === 'corps')
    p.push(`<ellipse cx="120" cy="289" rx="46" ry="6" fill="${INK}" opacity=".16"/>`)
  // Le liseré (filtre) n'est posé qu'en pied et en buste : une pastille reste légère
  p.push(crop === 'tete' ? '<g>' : `<g filter="url(#${ids}-sticker)">`)
  p.push('<g class="pz-body">')
  for (const d of EXTRA_BACK[hairStyle] || [])
    p.push(`<path d="${d}" fill="${dark(hair, 0.08)}" ${sw}/>`)
  if (hairStyle === 'couettes') {
    p.push(
      `<circle cx="72" cy="90" r="7" fill="${acc}" ${sw}/><circle cx="168" cy="90" r="7" fill="${acc}" ${sw}/>`
    )
  }
  if (hairStyle === 'queue') p.push(`<circle cx="152" cy="76" r="7" fill="${acc}" ${sw}/>`)
  if (hairStyle === 'chignon')
    p.push(`<rect x="106" y="46" width="28" height="8" rx="4" fill="${acc}" ${sw}/>`)
  p.push(`<path d="${BACK_HAIR[hairStyle]}" fill="${dark(hair, 0.16)}" ${sw}/>`)
  p.push(
    `<g clip-path="url(#${ids}-back)"><path d="${BACK_HAIR[hairStyle]}" fill="${dark(hair, 0.32)}" transform="translate(9,6)" opacity=".55"/></g>`
  )
  if (crop !== 'tete') p.push(capeBack(c))
  if (crop !== 'tete') {
    p.push(
      `<rect x="100" y="246" width="17" height="32" rx="6" fill="${PANTS}" ${sw}/><rect x="123" y="246" width="17" height="32" rx="6" fill="${PANTS}" ${sw}/>` +
        `<path d="M110,248 h5 v26 q-2,2 -5,1 Z M133,248 h5 v26 q-2,2 -5,1 Z" fill="#000" opacity=".22"/>` +
        `<path d="M104,254 V272 M127,254 V272" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".18"/>`
    )
    p.push(
      `<ellipse cx="107" cy="282" rx="14" ry="7" fill="${SHOES}" ${sw}/><ellipse cx="133" cy="282" rx="14" ry="7" fill="${SHOES}" ${sw}/>` +
        // Semelles et lacets
        `<path d="M94,285 Q107,290 120,285 M120,285 Q133,290 146,285" stroke="${dark(SHOES, 0.3)}" stroke-width="2" fill="none"/>` +
        `<path d="M103,279 l5,-2 M104,283 l5,-2 M129,279 l5,-2 M130,283 l5,-2" stroke="${CLOTH.rose}" stroke-width="1.6" stroke-linecap="round"/>` +
        `<ellipse cx="99" cy="279" rx="4" ry="2.2" fill="#fff" opacity=".8"/><ellipse cx="125" cy="279" rx="4" ry="2.2" fill="#fff" opacity=".8"/>`
    )
  }
  // Bras levés : dessinés après les cheveux, sinon une chevelure longue les cache
  const raised = c.pose !== 'repos'
  const front = frontArms(c)
  if (!raised && !front) p.push(arms(c))
  p.push(outfit(c))
  // Le volume du buste, en aplats : une ombre franche à droite, l'ombre du cou sous le col,
  // deux plis, une lumière à gauche
  p.push(
    `<g clip-path="url(#${ids}-tshade)">` +
      `<path d="${TORSO}" fill="url(#${ids}-shade)"/>` +
      `<path d="M142,180 C158,192 160,220 156,256 L172,256 L172,176 Z" fill="#000" opacity=".16"/>` +
      `<path d="M98,176 Q120,200 142,176 Z" fill="#000" opacity=".2"/>` +
      `<path d="M76,244 H164 V258 H76 Z" fill="#000" opacity=".12"/>` +
      `<path d="M140,214 q6,8 4,18" stroke="#000" stroke-width="2" fill="none" stroke-linecap="round" opacity=".16"/>` +
      `<path d="M86,214 C86,200 92,190 102,186" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" opacity=".28"/>` +
      `</g>`
  )
  p.push(
    `<path d="M110,158 L110,184 Q120,190 130,184 L130,158 Z" fill="${dark(skin, 0.12)}" ${sw}/>` +
      // L'ombre du menton sur le cou
      `<path d="M111,159 L129,159 L129,170 Q120,177 111,170 Z" fill="${dark(skin, 0.28)}"/>`
  )
  p.push(neckwear(s.neck, c))
  if (front && !raised) p.push(arms(c))
  p.push(
    `<ellipse cx="63" cy="118" rx="8" ry="11" fill="${skin}" ${sw}/><ellipse cx="177" cy="118" rx="8" ry="11" fill="${skin}" ${sw}/>` +
      `<path d="M62,112 q4,6 0,12 M178,112 q-4,6 0,12" stroke="${dark(skin, 0.3)}" stroke-width="2" fill="none" stroke-linecap="round"/>`
  )
  p.push(`<path d="${HEAD}" fill="url(#${ids}-skin)" ${sw}/>`)
  // En aplats dans la tête : l'ombre côté droit, l'ombre portée de la frange, un liseré de
  // lumière à gauche
  p.push(
    `<g clip-path="url(#${ids}-head)">` +
      `<path d="M158,58 C176,78 180,118 168,142 C158,160 140,168 116,170 L186,172 L186,50 Z" fill="${dark(skin, 0.16)}"/>` +
      `<path d="${FRINGE[hairStyle]}" transform="translate(0,7)" fill="${dark(skin, 0.18)}"/>` +
      `<path d="M68,100 C66,122 74,142 92,156" stroke="${light(skin, 0.45)}" stroke-width="3" fill="none" stroke-linecap="round" opacity=".5"/>` +
      `</g>`
  )
  p.push(
    `<ellipse cx="84" cy="141" rx="13" ry="7" fill="url(#${ids}-blush)"/><ellipse cx="156" cy="141" rx="13" ry="7" fill="url(#${ids}-blush)"/>`
  )
  // Le nez : une petite ombre et un point de lumière
  p.push(
    `<path d="M121,130 L124,137 L118,138 Z" fill="${dark(skin, 0.22)}"/><circle cx="118.5" cy="131" r="1.4" fill="#fff" opacity=".7"/>`
  )
  p.push(marks(c))
  p.push(eyes(c))
  p.push(mouth(c))
  for (const d of SIDE_LOCKS[hairStyle] || [])
    p.push(
      `<path d="${d}" fill="url(#${ids}-hair)" ${sw}/><g clip-path="url(#${ids}-locks)"><path d="${d}" fill="#000" opacity=".14" transform="translate(4,0)"/></g>`
    )
  // La frange en deux tons : l'ombre au bas des mèches, la base décalée par-dessus
  p.push(`<path d="${FRINGE[hairStyle]}" fill="${dark(hair, 0.24)}" ${sw}/>`)
  p.push(
    `<g clip-path="url(#${ids}-fringe)">` +
      `<path d="${FRINGE[hairStyle]}" transform="translate(-2,-6)" fill="url(#${ids}-hair)"/>` +
      // Des mèches dessinées
      `<g stroke="${dark(hair, 0.3)}" stroke-width="2" fill="none" stroke-linecap="round" opacity=".45"><path d="M88,58 Q98,78 92,100"/><path d="M112,48 Q120,70 112,94"/><path d="M134,50 Q140,72 134,92"/><path d="M156,60 Q150,80 156,102"/></g>` +
      // L'anneau de lumière des cheveux d'anime, en dents de scie
      `<path d="M70,74 C92,58 148,56 172,72 L168,80 L160,74 L152,80 L144,72 L134,78 L126,70 L116,77 L106,70 L96,78 L88,72 L78,80 Z" fill="${light(hair, 0.42)}" opacity=".85"/>` +
      `</g>`
  )
  p.push(`<path d="${FRINGE[hairStyle]}" fill="none" ${sw}/>`)
  p.push(
    `<path d="M92,64 l8,-4 M140,60 l9,3" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".55"/>`
  )
  if (raised) p.push(arms(c))
  p.push(glasses(s.glasses))
  p.push(headwear(s.headwear, c))
  p.push('</g>')
  if (crop === 'corps') p.push(companion(s.companion, c))
  p.push('</g>')

  p.push('</svg>')
  return p.join('')
}
