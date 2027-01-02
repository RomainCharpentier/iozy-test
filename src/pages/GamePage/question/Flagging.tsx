import { ArrowRight, Flag } from 'lucide-react'
import type { Flagging } from '@/pages/GamePage/question/useFlagging'
import styles from '@/pages/GamePage/question/Flagging.module.scss'

/** Le drapeau, à côté de « Suivant » ; `waiting` garde sa place avant la révélation */
export function FlagButton({ flagging, waiting }: { flagging: Flagging; waiting?: boolean }) {
  const flagged = flagging.faults.length > 0
  return (
    <button
      type="button"
      className={styles.flag}
      aria-expanded={flagging.pointing}
      data-flagged={flagged || undefined}
      data-waiting={waiting || undefined}
      aria-label={flagged ? 'Signalé' : 'Signaler'}
      title={flagged ? 'Signalé' : 'Signaler'}
      onClick={flagging.toggle}
      data-testid="flag-button"
    >
      <Flag size={18} fill={flagged ? 'currentColor' : 'none'} aria-hidden="true" />
    </button>
  )
}

/** Dans la barre de réponse : ce qui est faux, et le bon à la place */
export function FixField({ flagging }: { flagging: Flagging }) {
  const { fix } = flagging
  if (!fix) return null
  return (
    <div className={styles.fix}>
      <s>{fix.was}</s>
      <ArrowRight size={18} aria-hidden="true" />
      <input
        type="text"
        autoFocus
        autoComplete="off"
        maxLength={120}
        value={fix.text}
        aria-label={`Corriger ${fix.was}`}
        onChange={(e) => flagging.write(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') flagging.sendFix()
          if (e.key === 'Escape') flagging.dropFix()
        }}
      />
    </div>
  )
}
