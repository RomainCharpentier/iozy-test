import styles from '@/pages/GamePage/question/RevealResult.module.scss'
import type { ReactNode } from 'react'
import { motion } from 'motion/react'
import { Check, Music, Timer, X } from 'lucide-react'
import { formatFoundAt, formatScore } from '@/lib/game/rules'
import { SOUND_FAULT, type Flagging } from '@/pages/GamePage/question/useFlagging'

type Result = 'correct' | 'incorrect' | 'none'

/** Une ligne du résultat quand la question a plusieurs champs (titre, artiste, année…) */
export interface RevealRow {
  key: string
  label: string
  /** La bonne valeur */
  correct: string
  /** Ce que le joueur avait répondu (vide : rien) */
  mine?: string
  /** Juste (même à moitié : `half`) ou faux ; null : champ affiché seulement, sans point */
  ok: boolean | null
  /** Un artiste sur les deux d'un duo */
  half?: boolean
  /** Règle « rapidité » : points gagnés sur cette ligne (sinon 1 par ligne juste) */
  points?: number
}

const RESULTS: Record<Result, { icon: ReactNode; title: string }> = {
  correct: { icon: <Check size={24} strokeWidth={3} />, title: 'Bien joué !' },
  incorrect: { icon: <X size={24} strokeWidth={3} />, title: 'Raté !' },
  none: { icon: <Timer size={24} strokeWidth={2.5} />, title: 'Pas de réponse' },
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
  /** « Survie » : pas de points, et ce que coûte un extrait manqué */
  survival?: { lostLife: boolean; out: boolean }
  /** Temps restant avant la question suivante, et durée totale de la révélation */
  secondsRemaining?: number
  durationSeconds?: number
  /** Un éditeur montre ce qui est faux */
  flagging?: Flagging
}

/** Un texte de la réponse : touchable quand on cherche le fautif, barré une fois signalé */
function Part({ fault, text, flagging }: { fault: string; text: string; flagging?: Flagging }) {
  const isFaulty = flagging?.faults.includes(fault)
  if (!flagging?.pointing) return isFaulty ? <s className={styles.faulty}>{text}</s> : text
  return (
    <button
      type="button"
      className={`${styles.part} ${isFaulty ? styles.faulty : ''}`}
      aria-label={`Signaler ${text}`}
      onClick={() => flagging.pick(fault, text)}
    >
      {text}
    </button>
  )
}

/** Le total d'une question à plusieurs champs : « 2 sur 3 » */
function summaryOf(rows: RevealRow[]) {
  const scored = rows.filter((row) => row.ok !== null)
  const won = scored.filter((row) => row.ok).length
  const withPoints = scored.some((row) => typeof row.points === 'number')
  const total = scored.reduce((sum, row) => sum + (row.ok ? (row.points ?? 1) : 0), 0)
  const title =
    won === scored.length && !scored.some((row) => row.half)
      ? 'Bien joué !'
      : won === 0
        ? 'Raté !'
        : `${won} sur ${scored.length}`
  return { title, total: withPoints ? total : won }
}

/**
 * La bonne réponse et le résultat du joueur, en bandeau sur le bas de la vidéo, comme un titre
 * d'émission. Toujours aux couleurs sombres : il est posé sur l'image, pas sur la page.
 */
export default function RevealResult({
  mine,
  isCorrect,
  correctAnswer,
  acceptedAnswers = [],
  rows,
  points,
  survival,
  secondsRemaining,
  durationSeconds,
  flagging,
}: RevealResultProps) {
  // Le style suit le résultat : un bandeau vert quand on s'est trompé laissait croire qu'on
  // avait gagné. Plusieurs champs : un seul de juste suffit au vert. Tout vide = pas de réponse.
  const answered = [mine, ...(rows ?? []).map((row) => row.mine ?? '')].some((text) => text.trim())
  const won = rows ? rows.some((row) => row.ok) : isCorrect === true
  const result: Result = !answered ? 'none' : won ? 'correct' : 'incorrect'
  const summary = rows && summaryOf(rows)
  // Un seul champ compte : la pastille et le total à droite le disent déjà
  const detailed = (rows ?? []).filter((row) => row.ok !== null).length > 1
  const gained = survival ? 0 : (points?.points ?? summary?.total ?? 0)
  const soundFaulty = flagging?.faults.includes(SOUND_FAULT)
  return (
    <>
      {flagging && (flagging.pointing || soundFaulty) && (
        <button
          type="button"
          className={`${styles.part} ${styles.sound}`}
          data-faulty={soundFaulty || undefined}
          disabled={!flagging.pointing}
          aria-label={soundFaulty ? 'Son signalé' : 'Signaler le son'}
          title="Le son"
          onClick={() => flagging.pick(SOUND_FAULT)}
        >
          <Music size={30} aria-hidden="true" />
        </button>
      )}
      <motion.div
        className={`dark-theme ${styles.result} ${styles[result]}`}
        data-testid="reveal-result"
        data-result={result}
        data-pointing={flagging?.pointing || undefined}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.25, ease: 'easeOut' }}
      >
        <span className={styles.icon} aria-hidden="true">
          {RESULTS[result].icon}
        </span>
        <div className={styles.content}>
          {rows ? (
            <div className={styles.rows} data-testid="reveal-rows">
              {rows.map((row, index) => (
                <div className={styles.row} key={row.key}>
                  <span className={styles.label}>
                    {/* Le grand titre se passe de « Titre » */}
                    <span className={index === 0 ? styles.titleHidden : undefined}>
                      {row.label}
                    </span>
                    {detailed && row.ok !== null && (
                      <span className={`${styles.points} ${row.ok ? styles.ok : styles.ko}`}>
                        {row.ok ? (
                          <>
                            <Check
                              size={14}
                              strokeWidth={3}
                              role="img"
                              aria-label={row.half ? 'À moitié' : 'Juste'}
                            />
                            {!survival && `+${formatScore(row.points ?? 1)}`}
                          </>
                        ) : (
                          <X size={14} strokeWidth={3} role="img" aria-label="Faux" />
                        )}
                      </span>
                    )}
                  </span>
                  <span className={index === 0 ? styles.answer : styles.value}>
                    {row.ok === false && (row.mine ?? '').trim() !== '' && (
                      <s className={styles.wrong}>{row.mine}</s>
                    )}
                    <Part fault={row.key} text={row.correct} flagging={flagging} />
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className={styles.answer}>
              <Part fault="answer" text={correctAnswer} flagging={flagging} />
            </p>
          )}
          {acceptedAnswers.length > 0 && (
            <p className={styles.accepted} data-testid="reveal-accepted">
              Aussi accepté : {acceptedAnswers.join(' · ')}
            </p>
          )}
        </div>
        <div className={styles.verdict}>
          {/* Les points le disent déjà : le mot reste pour les lecteurs d'écran */}
          <span
            className={
              gained
                ? styles.titleHidden
                : `${styles.title} ${survival?.lostLife ? styles.lostLife : ''}`
            }
          >
            {survival?.lostLife
              ? survival.out
                ? 'Éliminé'
                : 'Une vie en moins'
              : (answered && summary?.title) || RESULTS[result].title}
          </span>
          {gained > 0 && (
            <span className={styles.total} data-testid={summary ? 'reveal-total' : 'reveal-points'}>
              <b>+{formatScore(gained)}</b> point{gained >= 2 ? 's' : ''}
              {!summary && typeof points?.atMs === 'number'
                ? ` en ${formatFoundAt(points.atMs)}`
                : ''}
            </span>
          )}
        </div>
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
    </>
  )
}
