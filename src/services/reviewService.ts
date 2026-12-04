/**
 * « À vérifier » (A-02) : les écritures qu'un hôte a acceptées en soirée. L'éditeur les
 * ajoute aux autres réponses acceptées de l'extrait (une modification ordinaire, avec sa
 * version : un conflit 409 n'écrase rien) ou les écarte.
 */
import { reviewApi, type ReviewItem } from '@/api'
import { QuestionService } from '@/services/questionService'
import { ALIASES_MAX } from '@/lib/questionAliases'
import type { Question } from '@/types'

export type { ReviewItem }

export async function loadReview(): Promise<ReviewItem[]> {
  return reviewApi.list()
}

/** L'extrait visé par une proposition, s'il existe encore */
export function questionOfReview(item: ReviewItem, questions: Question[]): Question | undefined {
  return questions.find(
    (q) => (q.id ?? q.mediaUrl) === item.questionId || q.mediaUrl === item.questionId
  )
}

/**
 * Ajoute l'écriture aux réponses acceptées de l'extrait, puis retire la proposition.
 * Renvoie la question enregistrée.
 */
export async function acceptReviewItem(item: ReviewItem, question: Question): Promise<Question> {
  const aliases = question.aliases ?? []
  const known = [question.answer, ...aliases].some(
    (text) => text.trim().toLowerCase() === item.text.trim().toLowerCase()
  )
  if (!known && aliases.length >= ALIASES_MAX) {
    throw new Error(`Cet extrait a déjà ${ALIASES_MAX} réponses acceptées`)
  }
  const updated = known ? question : { ...question, aliases: [...aliases, item.text] }
  const saved = known
    ? question
    : await QuestionService.updateQuestion(question.id || question.mediaUrl, updated)
  await reviewApi.remove(item.id)
  return saved
}

/** Écarte la proposition sans toucher à l'extrait */
export async function dismissReviewItem(item: ReviewItem): Promise<void> {
  await reviewApi.remove(item.id)
}
