import styles from '@/pages/GamePage/question/RevealResult.module.scss'
import type { ReactNode } from 'react'
import { motion } from 'motion/react'
import { Check, Timer, X } from 'lucide-react'
import { formatFoundAt } from '@/lib/game/rules'

type Result = 'correct' | 'incorrect' | 'none'

/** Une ligne du résultat quand la question a plusieurs champs (titre, artiste, année…) */
export interface RevealRow {
  key: string
  label: string
  /** La bonne valeur */
  correct: string
  /** Ce que le joueur avait répondu (vide : rien) */
  mine?: string
  /** Juste ou faux ; null : champ affiché seulement, sans point */
  ok: boolean | null
  /** Règle « rapidité » : points gagnés sur cette ligne (sinon 1 par ligne juste) */
  points?: number
}

const RESULTS: Record<Result, { icon: ReactNode; title: string }> = {
  correct: { icon: <Check size={16} strokeWidth={3} />, title: 'Bien joué !' },
  incorrect: { icon: <X size={16} strokeWidth={3} />, title: 'Raté !' },
  none: { icon: <Timer size={16} strokeWidth={2.5} />, title: 'Pas de réponse' },
}

interface RevealResultProps {
  /** Ce que le joueur avait répondu au titre (vide : rien) */
  mine: string
  isCorrect?: boolean
  correctAnswer: string
  /** Autres noms et sigles acceptés, sous la réponse */
  acceptedAnswers?: string[]
  /** Résultat par champ, à la place de la seule bonne réponse */
  rows?: RevealRow[]
  /** Points de la manche et instant de la bonne réponse (rapidité, manches spéciales) */
  points?: { points: number; atMs?: number }
  /** Temps restant avant la question suivante, et durée totale de la révélation */
  secondsRemaining?: number
  durationSeconds?: number
}

const plural = (points: number) => `+${points} point${points > 1 ? 's' : ''}`

/** Le total d'une question à plusieurs champs : « 2 sur 3 » */
function summaryOf(rows: RevealRow[]) {
  const scored = rows.filter((row) => row.ok !== null)
  const won = scored.filter((row) => row.ok).length
  const withPoints = scored.some((row) => typeof row.points === 'number')
  const total = scored.reduce((sum, row) => sum + (row.ok ? (row.points ?? 1) : 0), 0)
  const title =
    won === scored.length ? 'Bien joué !' : won === 0 ? 'Raté !' : `${won} sur ${scored.length}`
  return { title, total: withPoints ? total : won }
}

/**
 * Le résultat du joueur et la bonne réponse, écrite ici seulement. Dans le panneau de l'extrait,
 * à droite de la vidéo et de sa hauteur : la place y est déjà, rien ne bouge à la révélation
 * (sous le champ sur téléphone).
 */
export default function RevealResult({
  mine,
  isCorrect,
  correctAnswer,
  acceptedAnswers = [],
  rows,
  points,
  secondsRemaining,
  durationSeconds,
}: RevealResultProps) {
  // Le style suit le résultat : un bandeau vert quand on s'est trompé laissait croire qu'on
  // avait gagné. Plusieurs champs : un seul de juste suffit au vert. Tout vide = pas de réponse.
  const answered = [mine, ...(rows ?? []).map((row) => row.mine ?? '')].some((text) => text.trim())
  const won = rows ? rows.some((row) => row.ok) : isCorrect === true
  const result: Result = !answered ? 'none' : won ? 'correct' : 'incorrect'
  const summary = rows && summaryOf(rows)
  return (
    <motion.div
      className={`${styles.result} ${styles[result]}`}
      data-testid="reveal-result"
      data-result={result}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.25, ease: 'easeOut' }}
    >
      <div className={styles.head}>
        <span className={styles.icon} aria-hidden="true">
          {RESULTS[result].icon}
        </span>
        <span className={styles.title}>
          {(answered && summary?.title) || RESULTS[result].title}
        </span>
      </div>
      <div className={styles.content}>
        {!rows && <p className={styles.answer}>{correctAnswer}</p>}
        {rows && (
          <div className={styles.rows} data-testid="reveal-rows">
            {rows.map((row, index) => (
              <div className={styles.row} key={row.key}>
                <span className={styles.label}>{row.label}</span>
                <span className={index === 0 ? styles.answer : styles.value}>
                  {row.ok === false && (row.mine ?? '').trim() !== '' && (
                    <s className={styles.wrong}>{row.mine}</s>
                  )}
                  {row.correct}
                  {/* Sous le titre, la première ligne : ce sont ses autres noms */}
                  {index === 0 && <Accepted answers={acceptedAnswers} />}
                </span>
                <span
                  className={`${styles.points} ${
                    row.ok === null ? styles.note : row.ok ? styles.ok : styles.ko
                  }`}
                >
                  {row.ok === null ? (
                    'pas noté'
                  ) : row.ok ? (
                    <>
                      <Check size={14} strokeWidth={3} role="img" aria-label="Juste" />+
                      {row.points ?? 1}
                    </>
                  ) : (
                    <X size={14} strokeWidth={3} role="img" aria-label="Faux" />
                  )}
                </span>
              </div>
            ))}
          </div>
        )}
        {!rows && <Accepted answers={acceptedAnswers} />}
      </div>
      {summary
        ? summary.total > 0 && (
            <p className={styles.total} data-testid="reveal-total">
              {plural(summary.total)}
            </p>
          )
        : points &&
          points.points > 0 && (
            <p className={styles.total} data-testid="reveal-points">
              {plural(points.points)}
              {typeof points.atMs === 'number' && (
                <span className={styles.foundAt}> en {formatFoundAt(points.atMs)}</span>
              )}
            </p>
          )}
      {typeof secondsRemaining === 'number' && !!durationSeconds && (
        <div
          className={styles.progressTrack}
          role="progressbar"
          aria-label="Temps restant avant la question suivante"
          aria-valuemin={0}
          aria-valuemax={durationSeconds}
          aria-valuenow={Math.max(0, Math.round(secondsRemaining))}
        >
          <div
            className={styles.progressFill}
            style={{
              width: `${Math.max(0, Math.min(100, (secondsRemaining / durationSeconds) * 100))}%`,
            }}
          />
        </div>
      )}
    </motion.div>
  )
}

function Accepted({ answers }: { answers: string[] }) {
  if (answers.length === 0) return null
  return (
    <span className={styles.accepted} data-testid="reveal-accepted">
      Aussi accepté : {answers.join(' · ')}
    </span>
  )
}
