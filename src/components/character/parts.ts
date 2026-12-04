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
  iris: string
  outfit: string
  cloth: string
  headwear: string
  glasses: string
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
  iris: 'noisette',
  outfit: 'sweat',
  cloth: 'rose',
  headwear: 'aucun',
  glasses: 'aucun',
}

export const SKIN: Record<string, string> = {
  porcelaine: '#ffe3d1',
  peche: '#f7c9a5',
  miel: '#e2a97f',
  cannelle: '#c4875c',
  cacao: '#8e5a3b',
  ebene: '#5c3825',
}
export const HAIR: Record<string, string> = {
  nuit: '#2c2442',
  chatain: '#6e4229',
  blond: '#f0cd6a',
  rouge: '#d8473c',
  rose: '#ff7ab8',
  bleu: '#5aa6ff',
  neige: '#ebe8f7',
  menthe: '#5fd39a',
  violet: '#9d7bff',
}
export const IRIS: Record<string, string> = {
  noisette: '#6b4a2f',
  azur: '#3d8bff',
  jade: '#22b597',
  ambre: '#d9822b',
  framboise: '#ff4f8b',
  amethyste: '#9a5cff',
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
}
const INK = '#24163a'
const PANTS = '#2b2e57'
const SHOES = '#f3f2fb'
const MOUTH = '#6b2235'

/** Les pièces libres, pour un personnage d'invité tiré d'une graine */
const FREE: Record<CharacterSlot, string[]> = {
  skin: Object.keys(SKIN),
  hair: ['court', 'carre', 'long', 'couettes'],
  hairColor: ['nuit', 'chatain', 'blond', 'rouge'],
  eyes: ['grands', 'ronds'],
  iris: ['noisette', 'azur', 'jade'],
  outfit: ['sweat', 'tshirt'],
  cloth: ['rose', 'cyan', 'encre', 'blanc'],
  headwear: ['aucun', 'meche'],
  glasses: ['aucun', 'aucun', 'aucun', 'lunettes'],
}

function hash(seed: string): number {
  let h = 2166136261
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

/** Un personnage stable pour une graine (l'id d'un joueur sans compte) */
export function characterFromSeed(seed: string): CharacterSpec {
  const out = { ...DEFAULT_CHARACTER }
  let h = hash(seed || 'invite')
  for (const slot of Object.keys(FREE) as CharacterSlot[]) {
    const choices = FREE[slot]
    out[slot] = choices[h % choices.length]
    h = Math.imul(h ^ (h >>> 13), 2654435761) >>> 0
  }
  return out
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
}
const EXTRA_BACK: Record<string, string[]> = {
  couettes: [
    'M70,78 C34,86 20,150 32,210 C38,234 58,226 56,204 C50,164 56,124 82,96 Z',
    'M170,78 C206,86 220,150 208,210 C202,234 182,226 184,204 C190,164 184,124 158,96 Z',
  ],
  queue: ['M150,56 C206,52 220,128 198,198 C192,218 172,214 178,192 C190,148 184,102 146,84 Z'],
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
  expr: Expression
  pose: Pose
  sw: string
}

function eyes(c: Ctx): string {
  const Y = 120
  const L = 97
  const R = 143
  const { expr } = c
  const lashes = (x: number, s: number) =>
    `<path d="M${x - 15 * s},${Y - 9} C${x - 8 * s},${Y - 19} ${x + 8 * s},${Y - 19} ${x + 16 * s},${Y - 10}" stroke="${INK}" stroke-width="4" fill="none" stroke-linecap="round"/>` +
    `<path d="M${x - 15 * s},${Y - 10} l${-5 * s},-5" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>`
  const closed = (x: number) =>
    `<path d="M${x - 12},${Y + 2} Q${x},${Y - 10} ${x + 12},${Y + 2}" stroke="${INK}" stroke-width="4" fill="none" stroke-linecap="round"/>`
  const one = (x: number, s: number, i: number) => {
    if (expr === 'joie' || (expr === 'malice' && i === 1)) return closed(x)
    if (c.eyes === 'ronds') {
      return `<ellipse cx="${x}" cy="${Y}" rx="6.5" ry="8.5" fill="${INK}"/><circle cx="${x + 2.5}" cy="${Y - 3}" r="2.6" fill="#fff"/>`
    }
    const shape =
      c.eyes === 'amandes'
        ? `M${x - 14},${Y + 1} C${x - 8},${Y - 11} ${x + 8},${Y - 12} ${x + 14},${Y - 2} C${x + 8},${Y + 9} ${x - 8},${Y + 10} ${x - 14},${Y + 1} Z`
        : `M${x - 13},${Y} a13,15 0 1,0 26,0 a13,15 0 1,0 -26,0 Z`
    const cid = `${c.ids}-eye${i}`
    const small = expr === 'surpris'
    const ir = small ? 7 : 11
    return (
      `<clipPath id="${cid}"><path d="${shape}"/></clipPath>` +
      `<path d="${shape}" fill="#fff"/>` +
      `<g clip-path="url(#${cid})">` +
      `<ellipse cx="${x}" cy="${Y + 1}" rx="${ir}" ry="${ir + 2}" fill="url(#${c.ids}-iris)"/>` +
      `<ellipse cx="${x}" cy="${Y + 1}" rx="${small ? 3 : 5}" ry="${small ? 4 : 7}" fill="${INK}"/>` +
      `<ellipse cx="${x}" cy="${Y - 12}" rx="16" ry="6" fill="${INK}" opacity=".25"/>` +
      `<circle cx="${x + 4}" cy="${Y - 5}" r="${small ? 2.5 : 4}" fill="#fff"/>` +
      `<circle cx="${x - 5}" cy="${Y + 7}" r="2" fill="#fff" opacity=".85"/>` +
      `</g>` +
      `<path d="${shape}" fill="none" stroke="${INK}" stroke-width="1.5" opacity=".5"/>` +
      lashes(x, s)
    )
  }
  const sad = expr === 'triste'
  const brow = (x: number, s: number) => {
    // Le premier point est toujours le bout intérieur (côté nez)
    const up = expr === 'surpris' ? 6 : 0
    const inner = Y - 28 - up - (sad ? 6 : 0)
    const outer = Y - 25 - up + (sad ? 3 : 0)
    return `<path d="M${x - 12 * s},${inner} Q${x},${Y - 32 - up} ${x + 12 * s},${outer}" stroke="${dark(c.hair, 0.35)}" stroke-width="3.5" fill="none" stroke-linecap="round"/>`
  }
  const tear = sad
    ? `<path d="M${L + 10},${Y + 12} q-4,9 0,12 q4,-3 0,-12 Z" fill="#8fd8ff" stroke="#4aa8e0" stroke-width="1"/>`
    : ''
  return `<g class="pz-eyes">${one(L, 1, 0)}${one(R, -1, 1)}</g>${brow(L, -1)}${brow(R, 1)}${tear}`
}

function mouth(expr: Expression): string {
  switch (expr) {
    case 'joie':
      return `<path d="M107,144 Q120,164 133,144 Z" fill="${MOUTH}"/><ellipse cx="120" cy="154" rx="6" ry="3.6" fill="#ff7c9c"/>`
    case 'triste':
      return `<path d="M110,153 Q120,145 130,153" stroke="${MOUTH}" stroke-width="3" fill="none" stroke-linecap="round"/>`
    case 'surpris':
      return `<ellipse cx="120" cy="150" rx="5.5" ry="7" fill="${MOUTH}"/>`
    case 'malice':
      return `<path d="M110,146 Q115,152 120,146 Q125,152 130,146" stroke="${MOUTH}" stroke-width="3" fill="none" stroke-linecap="round"/>`
    default:
      return `<path d="M110,146 Q120,154 130,146" stroke="${MOUTH}" stroke-width="3" fill="none" stroke-linecap="round"/>`
  }
}

function outfit(c: Ctx): string {
  const col = c.cloth
  const sh = dark(col, 0.25)
  const hi = light(col, 0.3)
  const sw = c.sw
  const parts: string[] = []
  switch (c.outfit) {
    case 'marin':
      parts.push(`<path d="${TORSO}" fill="${CLOTH.blanc}" ${sw}/>`)
      parts.push(`<path d="M90,188 L120,214 L150,188 L158,204 L120,230 L82,204 Z" fill="${col}" ${sw}/>`)
      parts.push(`<path d="M88,198 L120,222 L152,198" stroke="#fff" stroke-width="2.5" fill="none"/>`)
      parts.push(`<path d="M110,214 L130,214 L120,236 Z" fill="${CLOTH.rose}" ${sw}/>`)
      break
    case 'veste':
      parts.push(`<path d="${TORSO}" fill="${col}" ${sw}/>`)
      parts.push(`<path d="M106,184 L120,228 L134,184 Z" fill="${CLOTH.blanc}"/>`)
      parts.push(`<path d="M106,184 L114,212 L104,206 Z M134,184 L126,212 L136,206 Z" fill="${sh}"/>`)
      parts.push(`<circle cx="120" cy="238" r="2.5" fill="${sh}"/>`)
      break
    case 'raye': {
      const cid = `${c.ids}-torso`
      parts.push(`<clipPath id="${cid}"><path d="${TORSO}"/></clipPath>`)
      parts.push(`<path d="${TORSO}" fill="${col}"/>`)
      parts.push(
        `<g clip-path="url(#${cid})">${[196, 212, 228, 244].map((y) => `<rect x="70" y="${y}" width="100" height="7" fill="${CLOTH.blanc}" opacity=".9"/>`).join('')}</g>`
      )
      parts.push(`<path d="${TORSO}" fill="none" ${sw}/>`)
      parts.push(`<path d="M106,183 Q120,194 134,183" stroke="${sh}" stroke-width="5" fill="none" stroke-linecap="round"/>`)
      break
    }
    case 'tshirt':
      parts.push(`<path d="${TORSO}" fill="${col}" ${sw}/>`)
      parts.push(`<path d="M108,183 Q120,196 132,183" fill="${c.skin}" stroke="${sh}" stroke-width="3"/>`)
      parts.push(
        `<g fill="${hi}" opacity=".9"><circle cx="114" cy="230" r="5"/><circle cx="130" cy="226" r="5"/><path d="M118,230 V208 L134,204 V226 h-3 V209 l-10,2.5 V230 Z"/></g>`
      )
      break
    default:
      parts.push(`<path d="${TORSO}" fill="${col}" ${sw}/>`)
      parts.push(`<path d="M90,190 C98,204 142,204 150,190 C142,178 98,178 90,190 Z" fill="${sh}" ${sw}/>`)
      parts.push(`<path d="M112,198 L110,220 M128,198 L130,220" stroke="${CLOTH.blanc}" stroke-width="2.5" stroke-linecap="round"/>`)
      parts.push(`<path d="M100,230 H140 V244 Q120,250 100,244 Z" fill="${sh}" opacity=".7"/>`)
  }
  parts.push(`<path d="M146,196 C156,212 158,232 158,252 L146,252 Z" fill="${INK}" opacity=".12"/>`)
  return parts.join('')
}

function arms(c: Ctx): string {
  const sleeve = c.outfit === 'marin' ? CLOTH.blanc : c.cloth
  const arm = (x1: number, y1: number, x2: number, y2: number) =>
    `<path d="M${x1},${y1} L${x2},${y2}" stroke="${INK}" stroke-width="19" stroke-linecap="round"/>` +
    `<path d="M${x1},${y1} L${x2},${y2}" stroke="${sleeve}" stroke-width="15" stroke-linecap="round"/>` +
    `<circle cx="${x2}" cy="${y2 + (y2 > y1 ? 6 : -6)}" r="8" fill="${c.skin}" stroke="${INK}" stroke-width="2.5"/>`
  if (c.pose === 'victoire') return arm(90, 196, 62, 150) + arm(150, 196, 178, 150)
  if (c.pose === 'salut') return arm(90, 198, 84, 240) + arm(150, 196, 180, 156)
  return arm(90, 198, 84, 240) + arm(150, 198, 156, 240)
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
    default:
      return ''
  }
}

function glasses(id: string): string {
  if (id !== 'lunettes') return ''
  return `<g fill="#bfe9ff" fill-opacity=".18" stroke="${INK}" stroke-width="3"><circle cx="97" cy="121" r="16"/><circle cx="143" cy="121" r="16"/></g><path d="M113,119 Q120,114 127,119" stroke="${INK}" stroke-width="3" fill="none"/>`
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
export function drawCharacter(spec: Partial<CharacterSpec> | null | undefined, opts: DrawOptions): string {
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
      `<clipPath id="${ids}-head"><path d="${HEAD}"/></clipPath></defs>`
  )
  p.push('<g class="pz-body">')
  for (const d of EXTRA_BACK[hairStyle] || []) p.push(`<path d="${d}" fill="${dark(hair, 0.08)}" ${sw}/>`)
  if (hairStyle === 'couettes') {
    p.push(`<circle cx="72" cy="90" r="7" fill="${acc}" ${sw}/><circle cx="168" cy="90" r="7" fill="${acc}" ${sw}/>`)
  }
  if (hairStyle === 'queue') p.push(`<circle cx="152" cy="76" r="7" fill="${acc}" ${sw}/>`)
  p.push(`<path d="${BACK_HAIR[hairStyle]}" fill="${dark(hair, 0.12)}" ${sw}/>`)
  if (crop !== 'tete') {
    p.push(
      `<rect x="100" y="246" width="17" height="32" rx="6" fill="${PANTS}" ${sw}/><rect x="123" y="246" width="17" height="32" rx="6" fill="${PANTS}" ${sw}/>`
    )
    p.push(
      `<ellipse cx="107" cy="282" rx="14" ry="7" fill="${SHOES}" ${sw}/><ellipse cx="133" cy="282" rx="14" ry="7" fill="${SHOES}" ${sw}/>`
    )
  }
  // Bras levés : dessinés après les cheveux, sinon une chevelure longue les cache
  const raised = c.pose !== 'repos'
  if (!raised) p.push(arms(c))
  p.push(outfit(c))
  p.push(`<path d="M110,158 L110,184 Q120,190 130,184 L130,158 Z" fill="${dark(skin, 0.12)}" ${sw}/>`)
  p.push(
    `<ellipse cx="63" cy="118" rx="8" ry="11" fill="${skin}" ${sw}/><ellipse cx="177" cy="118" rx="8" ry="11" fill="${skin}" ${sw}/>`
  )
  p.push(`<path d="${HEAD}" fill="${skin}" ${sw}/>`)
  // Ombre portée de la frange, gardée dans la tête
  p.push(
    `<g clip-path="url(#${ids}-head)"><path d="${FRINGE[hairStyle]}" transform="translate(0,7)" fill="${dark(skin, 0.16)}"/></g>`
  )
  p.push(
    `<ellipse cx="84" cy="141" rx="10" ry="5" fill="#ff6b9a" opacity=".32"/><ellipse cx="156" cy="141" rx="10" ry="5" fill="#ff6b9a" opacity=".32"/>`
  )
  p.push(`<path d="M119,133 l2,4" stroke="${dark(skin, 0.3)}" stroke-width="2" stroke-linecap="round"/>`)
  p.push(eyes(c))
  p.push(mouth(c.expr))
  for (const d of SIDE_LOCKS[hairStyle] || []) p.push(`<path d="${d}" fill="${hair}" ${sw}/>`)
  p.push(`<path d="${FRINGE[hairStyle]}" fill="${hair}" ${sw}/>`)
  p.push(`<path d="M82,62 C98,52 132,50 156,60" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" opacity=".32"/>`)
  p.push(`<path d="M92,72 l8,-4 M140,66 l9,3" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".28"/>`)
  if (raised) p.push(arms(c))
  p.push(glasses(s.glasses))
  p.push(headwear(s.headwear, c))
  p.push('</g></svg>')
  return p.join('')
}
