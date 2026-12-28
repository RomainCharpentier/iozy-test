/**
 * Règles d'une partie en ligne (phase 2 « Une manche tendue »), même modèle que
 * `server/domain/round.js` :
 * - `speed` (rapidité) : chaque réponse envoyée (Entrée ou suggestion) est jugée tout de
 *   suite, 3 essais, 100 points au départ du chrono jusqu'à 40 à la fin, +20 au premier ;
 * - `classic` : une réponse modifiable jusqu'à la fin du chrono, 1 point.
 */

export type RuleMode = 'speed' | 'classic'

/** Manches spéciales (X-02, règle classique) : même liste que `server/domain/round.js` */
export type RoundVariant = 'steps' | 'image' | 'flash' | 'tempo'
export const VARIANTS: RoundVariant[] = ['steps', 'image', 'flash', 'tempo']
export type SpecialsRate = 'never' | 'sometimes' | 'often'
export const SPECIALS_CHOICES: SpecialsRate[] = ['never', 'sometimes', 'often']
/** Nom et règle en trois mots, pour le salon et l'annonce de la manche */
export const VARIANT_INFO: Record<RoundVariant, { name: string; rule: string }> = {
  steps: { name: 'Par paliers', rule: '1 s, 3 s, puis le reste' },
  image: { name: 'À l’image', rule: 'sans le son' },
  flash: { name: 'Éclair', rule: '8 s, 2 points' },
  tempo: { name: 'Vitesse folle', rule: 'au ralenti ou accéléré, 2 points' },
}

/** « Vitesse folle » : « Au ralenti », « × 0,5 » */
export function tempoLabel(rate: number) {
  return {
    name: rate < 1 ? 'Au ralenti' : 'Accéléré',
    factor: `×\u00a0${rate.toLocaleString('fr-FR')}`,
  }
}

export interface GameRules {
  mode: RuleMode
  /** Indice affiché dès le début ; sinon à mi-chrono (A-11) */
  hintAtStart: boolean
  /** Faux : partie sans indice (le serveur les retire) */
  hints: boolean
  /** Suggestions pendant la frappe (A-03) */
  typingHelp: boolean
  /** « Quatre choix » : un titre à choisir parmi quatre au lieu d'écrire, un seul essai */
  choices: boolean
  /** « Survie » : trois vies, la partie s'arrête au dernier debout (sans équipes seulement) */
  survival: boolean
  /** « Le dernier choisit » le thème, tous les trois extraits */
  lastPicks: boolean
  /** Essais par cible en règle « rapidité » : 1, 3 ou 5 */
  attempts: number
  /** Fréquence des manches spéciales (les deux règles) */
  specials: SpecialsRate
  /** Variantes qui peuvent être tirées */
  variants: RoundVariant[]
}

export const DEFAULT_RULES: GameRules = {
  mode: 'classic',
  hintAtStart: false,
  hints: true,
  typingHelp: true,
  choices: false,
  survival: false,
  lastPicks: false,
  attempts: 3,
  // Éclair (8 s), à l'image (sans son) et par paliers (son haché) se demandent : personne ne
  // s'attend à les voir tomber après avoir choisi un chrono
  specials: 'never',
  variants: VARIANTS,
}
/** Ce que le serveur applique sans règles (client d'avant) : le comportement d'avant */
export const CLASSIC_RULES: GameRules = {
  mode: 'classic',
  hintAtStart: true,
  hints: true,
  typingHelp: true,
  choices: false,
  survival: false,
  lastPicks: false,
  attempts: 3,
  specials: 'never',
  variants: VARIANTS,
}

export const MAX_ATTEMPTS = 3
/** Essais au choix de l'hôte (même liste que le serveur) */
export const ATTEMPT_CHOICES = [1, 3, 5] as const
/** Révélation fixe côté serveur (REVEAL_MS), transition et avance du « go » */
export const REVEAL_SECONDS = 8
const TRANSITION_SECONDS = 3
const GO_LEAD_SECONDS = 1
/** Saisie minimale avant les suggestions (A-03) */
export const SUGGESTION_MIN_CHARS = 3

/** Règles lues dans un message du serveur ; tout ce qui manque prend `fallback` */
export function readRules(input: unknown, fallback: GameRules = CLASSIC_RULES): GameRules {
  if (!input || typeof input !== 'object') return fallback
  const raw = input as Partial<Record<keyof GameRules, unknown>>
  return {
    mode: raw.mode === 'speed' || raw.mode === 'classic' ? raw.mode : fallback.mode,
    hintAtStart: typeof raw.hintAtStart === 'boolean' ? raw.hintAtStart : fallback.hintAtStart,
    hints: typeof raw.hints === 'boolean' ? raw.hints : fallback.hints,
    typingHelp: typeof raw.typingHelp === 'boolean' ? raw.typingHelp : fallback.typingHelp,
    choices: typeof raw.choices === 'boolean' ? raw.choices : fallback.choices,
    survival: typeof raw.survival === 'boolean' ? raw.survival : fallback.survival,
    lastPicks: typeof raw.lastPicks === 'boolean' ? raw.lastPicks : fallback.lastPicks,
    attempts:
      typeof raw.attempts === 'number' &&
      (ATTEMPT_CHOICES as readonly number[]).includes(raw.attempts)
        ? raw.attempts
        : fallback.attempts,
    specials: SPECIALS_CHOICES.includes(raw.specials as SpecialsRate)
      ? (raw.specials as SpecialsRate)
      : fallback.specials,
    variants: Array.isArray(raw.variants)
      ? VARIANTS.filter((v) => (raw.variants as unknown[]).includes(v))
      : fallback.variants,
  }
}

/** Durée d'une partie, en minutes arrondies (au moins 1) : transition, chrono, révélation */
export function estimateMinutes(questionCount: number, timeLimitSeconds: number): number {
  const perQuestion = TRANSITION_SECONDS + GO_LEAD_SECONDS + timeLimitSeconds + REVEAL_SECONDS
  return Math.max(1, Math.round((questionCount * perQuestion) / 60))
}

/** « 10 extraits · Animes, Jeux vidéo · environ 6 min » (A-06) */
export function describeGame({
  questionCount,
  themeNames,
  timeLimitSeconds,
  totalThemes,
  survival = false,
}: {
  questionCount: number
  themeNames: string[]
  timeLimitSeconds: number
  /** Nombre de thèmes de la banque : tous cochés, on écrit « tous les thèmes » */
  totalThemes?: number
  /** « Survie » : ni nombre d'extraits ni durée connus d'avance */
  survival?: boolean
}): string {
  const parts = [survival ? 'Survie' : `${questionCount} extrait${questionCount > 1 ? 's' : ''}`]
  if (totalThemes && totalThemes > 1 && themeNames.length >= totalThemes) {
    parts.push('tous les thèmes')
  } else if (themeNames.length > 0) {
    parts.push(
      themeNames.length > 3
        ? `${themeNames.slice(0, 3).join(', ')} et ${themeNames.length - 3} autre${themeNames.length - 3 > 1 ? 's' : ''}`
        : themeNames.join(', ')
    )
  }
  if (!survival) parts.push(`environ ${estimateMinutes(questionCount, timeLimitSeconds)} min`)
  return parts.join(' · ')
}

/** Une équipe n'a pas de vies : « Survie » ne vaut que chacun pour soi (comme au serveur) */
export function rulesWithTeams(rules: GameRules, teams = 0): GameRules {
  return teams > 0 ? { ...rules, survival: false } : rules
}

/** La règle en une ligne, pour le salon et l'écran « Rejoindre » (A-06) */
export function describeRules(rules: GameRules): string {
  const specials = rules.specials && rules.specials !== 'never' && (rules.variants?.length ?? 0) > 0
  const oneTry = rules.choices || rules.attempts === 1
  return [
    rules.choices && 'Quatre titres au choix',
    rules.survival
      ? `Trois vies · ${
          oneTry
            ? '1 seul essai'
            : rules.mode === 'speed'
              ? `${rules.attempts} essais`
              : 'une réponse par extrait, modifiable jusqu’à la fin'
        }`
      : rules.mode === 'speed'
        ? `Plus tu trouves vite, plus tu marques · ${oneTry ? '1 seul essai' : `${rules.attempts} essais`}`
        : rules.choices
          ? '1 seul essai · 1 point'
          : 'Une réponse par extrait, modifiable jusqu’à la fin · 1 point',
    rules.lastPicks && 'le dernier choisit le thème',
    specials && 'manches spéciales',
    rules.hints === false && 'sans indice',
  ]
    .filter(Boolean)
    .join(' · ')
}

/** Les règles en quelques mots, sur la ligne repliée « Règles » du salon :
 *  « Classique, manches spéciales, indice à mi-chrono » */
export function rulesBrief(rules: GameRules): string {
  const hint =
    rules.hints === false
      ? 'sans indice'
      : rules.hintAtStart
        ? 'indice dès le début'
        : 'indice à mi-chrono'
  const specials = rules.specials && rules.specials !== 'never' && (rules.variants?.length ?? 0) > 0
  const mode =
    rules.mode !== 'speed'
      ? 'Classique'
      : rules.choices
        ? 'Rapidité'
        : `Rapidité, ${rules.attempts === 1 ? '1 essai' : `${rules.attempts} essais`}`
  return [
    mode,
    rules.survival && 'survie',
    rules.choices && 'quatre choix',
    rules.lastPicks && 'le dernier choisit',
    specials && 'manches spéciales',
    hint,
  ]
    .filter(Boolean)
    .join(', ')
}

/** Secondes avant l'ouverture de l'indice (0 : déjà ouvert) : dès le début si l'hôte
 *  le veut, sinon à mi-chrono (A-11) */
export function secondsUntilHint(
  rules: GameRules,
  secondsRemaining: number,
  totalSeconds: number,
  variant?: RoundVariant
) {
  // Par paliers : l'indice n'arrive qu'au troisième
  if (variant === 'steps') return Math.max(0, Math.ceil(secondsRemaining - totalSeconds / 3))
  return rules.hintAtStart ? 0 : Math.max(0, Math.ceil(secondsRemaining - totalSeconds / 2))
}

/** Les paliers : trois tiers du chrono ; le son joue 1 s, puis 3 s, puis jusqu'au bout */
const STEP_PLAY_SECONDS = [1, 3]

/**
 * Palier (0, 1, 2) et son état `elapsed` secondes après le départ. `heard` : secondes
 * de son vraiment entendues ; elles seules comptent au premier palier (le son part un peu avant
 * ou après le chrono).
 */
export function stepState(elapsed: number, totalSeconds: number, heard = elapsed) {
  const third = totalSeconds / 3
  const step = Math.min(2, Math.max(0, Math.floor(elapsed / third)))
  const played = step === 0 ? heard : Math.min(elapsed - third, heard)
  const playing = step === 2 || played < STEP_PLAY_SECONDS[step]
  return { step, playing, worth: 3 - step }
}

/** Flou de l'image (px) à la manche « À l'image » : 22 au départ, 4 à la fin, jamais net */
export function imageBlur(elapsed: number, totalSeconds: number) {
  const ratio = totalSeconds > 0 ? Math.min(1, Math.max(0, elapsed / totalSeconds)) : 0
  return Math.round(22 - 18 * ratio)
}

/** « 3,4 s » */
export function formatFoundAt(atMs: number): string {
  if (atMs < 100) return 'moins de 0,1 s'
  return `${(atMs / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 1, minimumFractionDigits: 1 })} s`
}
