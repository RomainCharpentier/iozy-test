/**
 * Les packs (N-01) : une sélection d'extraits qui se joue d'un geste. Un pack ne
 * possède pas ses extraits : le supprimer n'en supprime aucun. Tout le monde voit la
 * bibliothèque (des nombres, jamais une réponse) ; le contenu d'un pack, sa corbeille
 * et sa santé (A-08, A-09) sont réservés à qui édite la banque.
 */
import {
  ApiError,
  linksApi,
  packsApi,
  suggestApi,
  trashApi,
  type AnswerSuggestion,
  type LinkIssue,
  type Pack,
  type PackCover,
  type PackDetail,
  type PackInput,
  type PackSummary,
  type PackTone,
  type TrashEntry,
} from '@/api'
import type { Question } from '@/types'

export type { LinkIssue, Pack, PackCover, PackDetail, PackInput, PackSummary, PackTone, TrashEntry }

export const PACK_NAME_MAX = 60
export const PACK_DESCRIPTION_MAX = 280
export const PACK_TONES: { id: PackTone; label: string }[] = [
  { id: 'rose', label: 'Rose' },
  { id: 'violet', label: 'Violet' },
  { id: 'cyan', label: 'Cyan' },
  { id: 'ambre', label: 'Ambre' },
  { id: 'vert', label: 'Vert' },
]
export const DEFAULT_COVER: PackCover = { emoji: '🎵', tone: 'violet' }

/** L'identité d'un extrait dans un pack : son id, sinon son lien (anciens extraits) */
export function questionKey(question: Pick<Question, 'id' | 'mediaUrl'>): string {
  return question.id || question.mediaUrl
}

/** La bibliothèque publique ; vide si le serveur ne répond pas. */
export async function loadPacks(): Promise<PackSummary[]> {
  try {
    return await packsApi.list()
  } catch {
    return []
  }
}

export async function loadPack(id: string): Promise<PackDetail> {
  return packsApi.get(id)
}

export async function createPack(input: PackInput): Promise<Pack> {
  return packsApi.create(input)
}

export async function savePack(pack: Pack): Promise<Pack> {
  const { id, name, description, cover, questionIds, updatedAt } = pack
  return packsApi.update(id, { name, description, cover, questionIds, updatedAt })
}

export async function deletePack(id: string): Promise<void> {
  return packsApi.remove(id)
}

export function isPackConflict(error: unknown): boolean {
  return error instanceof ApiError && error.status === 409
}

export function isNotFound(error: unknown): boolean {
  return error instanceof ApiError && error.status === 404
}

/** « 25 extraits · ≈ 12 min » : la durée compte l'extrait et sa révélation de 8 s. */
export function describePackSize(count: number, timeLimit = 20): string {
  const minutes = Math.max(1, Math.round((count * (timeLimit + 8 + 4)) / 60))
  return `${count} extrait${count > 1 ? 's' : ''} · ≈ ${minutes} min`
}

/** Le nom d'un pack vérifié avant l'envoi ; un message, ou null s'il est bon. */
export function checkPackName(name: string): string | null {
  const trimmed = name.trim()
  if (!trimmed) return 'Donne un nom au pack.'
  if (trimmed.length > PACK_NAME_MAX) return `${PACK_NAME_MAX} caractères au plus.`
  return null
}

// ── Corbeille (A-09) ─────────────────────────────────────────────────────────

export async function loadTrash(): Promise<TrashEntry[]> {
  return trashApi.list()
}

export async function restoreFromTrash(id: string): Promise<Question> {
  return trashApi.restore(id)
}

export async function purgeFromTrash(id: string): Promise<void> {
  return trashApi.purge(id)
}

/** Jours restants avant que la corbeille ne vide l'extrait (30 jours) */
export function daysLeftInTrash(deletedAt: string, now = Date.now()): number {
  const elapsed = (now - new Date(deletedAt).getTime()) / 86_400_000
  return Math.max(0, Math.ceil(30 - elapsed))
}

// ── Santé de la banque (A-08) ────────────────────────────────────────────────

export async function loadLinkIssues(): Promise<LinkIssue[]> {
  return linksApi.list()
}

export async function checkLinksNow(): Promise<{ checked: number; dead: number }> {
  return linksApi.check()
}

export async function dismissLinkIssue(key: string): Promise<void> {
  return linksApi.dismiss(key)
}

export function describeLinkIssue(issue: LinkIssue): string {
  if (issue.status === 'dead') return 'vidéo retirée, privée ou intégration refusée'
  const reports = issue.reports ?? 1
  return `illisible en partie (signalé ${reports} fois)`
}

// ── Import en lot (A-10) ─────────────────────────────────────────────────────

/**
 * Une réponse proposée par vidéo, d'un coup (références publiques d'abord, IA en
 * complément : Q-07). `null` quand rien n'est proposé ou que l'aide est en panne.
 */
export async function proposeAnswers(
  titles: string[],
  categories: string[]
): Promise<(AnswerSuggestion | null)[]> {
  const proposals: (AnswerSuggestion | null)[] = []
  // Le serveur prend 50 vidéos par appel
  for (let start = 0; start < titles.length; start += 50) {
    const chunk = titles.slice(start, start + 50)
    try {
      const { results } = await suggestApi.batch(chunk.map((title) => ({ title, categories })))
      chunk.forEach((_, i) => {
        const raw = results?.[i]?.suggestions as unknown
        const list = Array.isArray(raw)
          ? (raw as AnswerSuggestion[])
          : ((raw as { suggestions?: AnswerSuggestion[] } | undefined)?.suggestions ?? [])
        // Les références publiques d'abord, l'IA en complément (Q-07)
        proposals.push(list.find((s) => !isAiSource(s.source)) ?? list[0] ?? null)
      })
    } catch {
      chunk.forEach(() => proposals.push(null))
    }
  }
  return proposals
}

/** Une proposition venue d'un référentiel public est « sûre » ; celle de l'IA est à confirmer. */
export function isConfidentProposal(suggestion: AnswerSuggestion | null): boolean {
  return !!suggestion && !isAiSource(suggestion.source)
}

function isAiSource(source: string | undefined): boolean {
  return /^(ia|ai)$/i.test(source ?? '')
}
