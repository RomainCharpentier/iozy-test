import styles from '@/pages/PacksPage/PackPage.module.scss'
import ds from '@/styles/shared/DesignSystem.module.scss'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { Check, RefreshCw, ShieldCheck, Trash2 } from 'lucide-react'
import SectionHeader from '@/components/common/SectionHeader'
import EmptyState from '@/components/common/EmptyState'
import ReviewQueue from '@/components/editor/ReviewQueue'
import {
  checkLinksNow,
  describeLinkIssue,
  dismissLinkIssue,
  loadLinkIssues,
  questionKey,
  restoreFromTrash,
  type LinkIssue,
} from '@/services/packService'
import { QuestionService } from '@/services/questionService'
import { describeFlags, loadDifficulty, type ExtractDifficulty } from '@/services/eveningService'
import type { Question } from '@/types'

/**
 * « À vérifier » (A-08) : la santé de la banque. Trois sources : le contrôle des liens
 * (chaque nuit), l'échec de lecture pendant une partie, les réponses contestées (A-02).
 * Chaque cas propose l'action qui le règle.
 */
export default function HealthPanel() {
  const [issues, setIssues] = useState<LinkIssue[] | null>(null)
  const [questions, setQuestions] = useState<Question[]>([])
  const [checking, setChecking] = useState(false)
  // Ce que les parties disent des extraits (D-02) : trop faciles, introuvables
  const [difficulty, setDifficulty] = useState<Record<string, ExtractDifficulty>>({})

  useEffect(() => {
    loadLinkIssues()
      .then(setIssues)
      .catch(() => setIssues([]))
    QuestionService.getAllQuestions()
      .then(setQuestions)
      .catch(() => setQuestions([]))
    loadDifficulty().then(setDifficulty)
  }, [])

  const flagged = questions
    .map((q) => ({ question: q, flags: describeFlags(difficulty[questionKey(q)]) }))
    .filter((entry) => entry.flags.length > 0)

  const drop = (key: string) => setIssues((list) => (list ?? []).filter((i) => i.key !== key))

  const checkNow = async () => {
    setChecking(true)
    try {
      const { checked, dead } = await checkLinksNow()
      toast.success(
        `${checked} vidéo${checked > 1 ? 's' : ''} contrôlée${checked > 1 ? 's' : ''} : ${
          dead === 0
            ? 'aucun lien mort'
            : `${dead} lien${dead > 1 ? 's' : ''} mort${dead > 1 ? 's' : ''}`
        }.`
      )
      setIssues(await loadLinkIssues())
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Contrôle impossible')
    } finally {
      setChecking(false)
    }
  }

  const fixed = async (issue: LinkIssue) => {
    try {
      await dismissLinkIssue(issue.key)
      drop(issue.key)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Impossible de retirer ce signalement')
    }
  }

  const trash = async (issue: LinkIssue) => {
    const key = questionKey(issue.question)
    try {
      await QuestionService.deleteQuestion(key)
      await dismissLinkIssue(issue.key).catch(() => {})
      drop(issue.key)
      toast(`« ${issue.question.answer} » est dans la corbeille (30 jours).`, {
        action: {
          label: 'Annuler',
          onClick: () => {
            restoreFromTrash(key).catch(() => toast.error('Impossible de le remettre.'))
          },
        },
      })
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Suppression impossible')
    }
  }

  return (
    <>
      <SectionHeader
        level={1}
        title="À vérifier"
        subtitle="Les liens sont contrôlés chaque nuit ; un joueur dont l’extrait ne se lit pas le signale tout seul."
        action={
          <button
            type="button"
            className={`${ds.btn} ${ds.btnSecondary}`}
            onClick={checkNow}
            disabled={checking}
          >
            <RefreshCw
              size={16}
              aria-hidden="true"
              className={checking ? styles.spin : undefined}
            />
            {checking ? 'Contrôle en cours…' : 'Contrôler maintenant'}
          </button>
        }
      />

      <ReviewQueue
        questions={questions}
        onQuestionSaved={(saved) =>
          setQuestions((list) =>
            list.map((q) => (questionKey(q) === questionKey(saved) ? saved : q))
          )
        }
      />

      {flagged.length > 0 && (
        <ul className={styles.list} aria-label="Extraits à revoir d’après les parties">
          {flagged.map(({ question, flags }) => (
            <li key={questionKey(question)} className={styles.row}>
              <span className={styles.rowText}>
                <span className={styles.rowAnswer}>{question.answer}</span>
                <span className={styles.stateWarn}>{flags.join(' · ')}</span>
              </span>
              <Link
                to={`/packs/importer?edit=${encodeURIComponent(questionKey(question))}`}
                className={`${ds.btn} ${ds.btnTertiary}`}
              >
                Ouvrir
              </Link>
            </li>
          ))}
        </ul>
      )}

      {issues === null ? (
        <p role="status" className={styles.loading}>
          Chargement…
        </p>
      ) : issues.length === 0 ? (
        <EmptyState
          icon={ShieldCheck}
          title="Aucun lien à réparer"
          detail="Tous les extraits contrôlés se lisent."
        />
      ) : (
        <ul className={styles.list} aria-label="Liens à réparer">
          {issues.map((issue) => (
            <li key={issue.key} className={styles.row}>
              <span className={styles.rowText}>
                <span className={styles.rowAnswer}>{issue.question.answer}</span>
                <span className={issue.status === 'dead' ? styles.stateDead : styles.stateWarn}>
                  {describeLinkIssue(issue)}
                </span>
              </span>
              <Link
                to={`/packs/importer?edit=${encodeURIComponent(questionKey(issue.question))}`}
                className={`${ds.btn} ${ds.btnTertiary}`}
              >
                Ouvrir
              </Link>
              <button
                type="button"
                className={`${ds.btn} ${ds.btnTertiary}`}
                onClick={() => fixed(issue)}
                aria-label={`« ${issue.question.answer} » se lit : retirer le signalement`}
              >
                <Check size={16} aria-hidden="true" />
                Ça se lit
              </button>
              <button
                type="button"
                className={`${ds.btn} ${ds.btnTertiary}`}
                onClick={() => trash(issue)}
                aria-label={`Mettre « ${issue.question.answer} » à la corbeille`}
              >
                <Trash2 size={16} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
