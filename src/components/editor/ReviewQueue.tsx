import styles from '@/components/editor/ReviewQueue.module.scss'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Check, X } from 'lucide-react'
import {
  acceptReviewItem,
  dismissReviewItem,
  loadReview,
  questionOfReview,
  type ReviewItem,
} from '@/services/reviewService'
import { QuestionService } from '@/services/questionService'
import type { Question } from '@/types'

/**
 * « À vérifier » (A-02) : les écritures qu'un hôte a acceptées en soirée. L'éditeur les
 * ajoute aux réponses acceptées de l'extrait, ou les écarte. Rien ne s'affiche s'il n'y a
 * rien à vérifier (ou si la file n'est pas lisible).
 */
export default function ReviewQueue({
  questions,
  onQuestionSaved,
}: {
  questions: Question[]
  onQuestionSaved: (question: Question) => void
}) {
  const [items, setItems] = useState<ReviewItem[]>([])
  const [busy, setBusy] = useState<string | null>(null)

  useEffect(() => {
    loadReview()
      .then(setItems)
      .catch(() => setItems([]))
  }, [])

  if (items.length === 0) return null

  const done = (id: string) => setItems((list) => list.filter((item) => item.id !== id))

  const accept = async (item: ReviewItem, question: Question) => {
    setBusy(item.id)
    try {
      const saved = await acceptReviewItem(item, question)
      onQuestionSaved(saved)
      done(item.id)
      toast.success(`« ${item.text} » accepté pour ${question.answer}`)
    } catch (error) {
      toast.error(
        QuestionService.isConflict(error)
          ? 'Cet extrait a été modifié ailleurs : recharge la page puis réessaie.'
          : error instanceof Error
            ? error.message
            : 'Impossible d’ajouter cette réponse'
      )
    } finally {
      setBusy(null)
    }
  }

  const dismiss = async (item: ReviewItem) => {
    setBusy(item.id)
    try {
      await dismissReviewItem(item)
      done(item.id)
    } catch {
      toast.error('Impossible d’écarter cette proposition')
    } finally {
      setBusy(null)
    }
  }

  return (
    <section className={styles.queue} aria-labelledby="review-title" data-testid="review-queue">
      <header className={styles.header}>
        <h3 id="review-title" className={styles.title}>
          À vérifier
        </h3>
        <span className={styles.badge}>{items.length}</span>
      </header>
      <p className={styles.hint}>
        Des réponses qu’un hôte a acceptées en soirée. Ajoutées, elles comptent dans toutes les
        parties.
      </p>
      <ul className={styles.list}>
        {items.map((item) => {
          const question = questionOfReview(item, questions)
          return (
            <li key={item.id} className={styles.row}>
              <span className={styles.text}>
                <strong>« {item.text} »</strong> pour {question?.answer ?? item.answer}
                {!question && <span className={styles.muted}> · extrait supprimé</span>}
              </span>
              {question && (
                <button
                  type="button"
                  className={`${styles.button} ${styles.accept}`}
                  disabled={busy === item.id}
                  onClick={() => accept(item, question)}
                >
                  <Check size={14} aria-hidden="true" />
                  Ajouter aux réponses acceptées
                </button>
              )}
              <button
                type="button"
                className={styles.button}
                disabled={busy === item.id}
                onClick={() => dismiss(item)}
              >
                <X size={14} aria-hidden="true" />
                Écarter
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
