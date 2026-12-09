/**
 * Règles d'une partie en ligne (phase 2 « Une manche tendue »), même modèle que
 * `server/domain/round.js` :
 * - `speed` (rapidité) : chaque réponse envoyée (Entrée ou suggestion) est jugée tout de
 *   suite, 3 essais, 100 points au départ du chrono jusqu'à 40 à la fin, +20 au premier ;
 * - `classic` : une réponse modifiable jusqu'à la fin du chrono, 1 point.
 */

export type RuleMode = 'speed' | 'classic'

export interface GameRules {
  mode: RuleMode
  /** Indice affiché dès le début ; sinon à mi-chrono (A-11) */
  hintAtStart: boolean
  /** Suggestions pendant la frappe (A-03) */
  typingHelp: boolean
  /** Essais par cible en règle « rapidité » : 1, 3 ou 5 */
  attempts: number
}

export const DEFAULT_RULES: GameRules = {
  mode: 'speed',
  hintAtStart: false,
  typingHelp: true,
  attempts: 3,
}
/** Ce que le serveur applique sans règles (client d'avant) : le comportement d'avant */
export const CLASSIC_RULES: GameRules = {
  mode: 'classic',
  hintAtStart: true,
  typingHelp: true,
  attempts: 3,
}

export const MAX_ATTEMPTS = 3
/** Essais au choix de l'hôte (même liste que le serveur) */
export const ATTEMPT_CHOICES = [1, 3, 5] as const
export const FIELD_POINTS = 30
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
    typingHelp: typeof raw.typingHelp === 'boolean' ? raw.typingHelp : fallback.typingHelp,
    attempts:
      typeof raw.attempts === 'number' &&
      (ATTEMPT_CHOICES as readonly number[]).includes(raw.attempts)
        ? raw.attempts
        : fallback.attempts,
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
}: {
  questionCount: number
  themeNames: string[]
  timeLimitSeconds: number
  /** Nombre de thèmes de la banque : tous cochés, on écrit « tous les thèmes » */
  totalThemes?: number
}): string {
  const parts = [`${questionCount} extrait${questionCount > 1 ? 's' : ''}`]
  if (totalThemes && totalThemes > 1 && themeNames.length >= totalThemes) {
    parts.push('tous les thèmes')
  } else if (themeNames.length > 0) {
    parts.push(
      themeNames.length > 3
        ? `${themeNames.slice(0, 3).join(', ')} et ${themeNames.length - 3} autre${themeNames.length - 3 > 1 ? 's' : ''}`
        : themeNames.join(', ')
    )
  }
  parts.push(`environ ${estimateMinutes(questionCount, timeLimitSeconds)} min`)
  return parts.join(' · ')
}

/** La règle en une ligne, pour le salon et l'écran « Rejoindre » (A-06) */
export function describeRules(rules: GameRules): string {
  return rules.mode === 'speed'
    ? `Plus tu trouves vite, plus tu marques · ${rules.attempts === 1 ? '1 seul essai' : `${rules.attempts} essais`}`
    : 'Une réponse par extrait, modifiable jusqu’à la fin · 1 point'
}

/** L'indice est-il visible à ce moment de la manche (A-11) ? */
export function isHintVisible({
  rules,
  isReveal,
  secondsRemaining,
  totalSeconds,
}: {
  rules: GameRules
  isReveal: boolean
  secondsRemaining: number
  totalSeconds: number
}): boolean {
  if (isReveal || rules.hintAtStart || rules.mode === 'classic') return true
  return secondsRemaining <= totalSeconds / 2
}

/** « 3,4 s » */
export function formatFoundAt(atMs: number): string {
  if (atMs < 100) return 'moins de 0,1 s'
  return `${(atMs / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 1, minimumFractionDigits: 1 })} s`
}
