import styles from '@/pages/GamePage/question/ChoiceGrid.module.scss'
import { useEffect, useRef, type ReactNode } from 'react'
import { Check, X } from 'lucide-react'

interface ChoiceGridProps {
  choices: string[]
  /** Avant le « go », les tuiles gardent leur place, sans leur titre */
  hidden: boolean
  /** Titre choisi, vide tant qu'on hésite */
  picked: string
  /** Un seul essai : plus rien à choisir */
  locked: boolean
  onPick: (title: string) => void
  /** Rapidité : l'essai est jugé tout de suite */
  verdict?: boolean
  /** À la révélation : la bonne réponse */
  correct?: string
  status: { tone: string; text: string }
  /** « Passer » / « Suivant » */
  skip?: ReactNode
}

/** « Quatre choix » : les titres à la place du champ, aux touches 1 à 4 ou d'un clic */
export default function ChoiceGrid({
  choices,
  hidden,
  picked,
  locked,
  onPick,
  verdict,
  correct,
  status,
  skip,
}: ChoiceGridProps) {
  const gridRef = useRef<HTMLDivElement>(null)
  const active = !hidden && !locked && correct === undefined
  const pickRef = useRef(onPick)
  pickRef.current = onPick

  useEffect(() => {
    if (!active) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return
      if (document.activeElement?.closest('input, textarea, select, [role="dialog"]')) return
      // La touche, pas le caractère : en AZERTY, « 1 » sans Maj écrit « & »
      const place = /^(?:Digit|Numpad)([1-9])$/.exec(event.code)?.[1]
      const title = place && choices[Number(place) - 1]
      if (title) pickRef.current(title)
    }
    // Le lecteur YouTube prend parfois le focus en démarrant : les touches seraient perdues
    const onWindowBlur = () => {
      window.setTimeout(() => {
        if (document.activeElement instanceof HTMLIFrameElement) gridRef.current?.focus()
      }, 0)
    }
    document.addEventListener('keydown', onKeyDown)
    window.addEventListener('blur', onWindowBlur)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('blur', onWindowBlur)
    }
  }, [active, choices])

  const stateOf = (title: string) => {
    if (correct !== undefined) {
      if (title === correct.trim()) return 'good'
      return title === picked ? 'bad' : 'off'
    }
    if (title !== picked) return locked ? 'off' : undefined
    return verdict === undefined ? 'picked' : verdict ? 'good' : 'bad'
  }

  return (
    <div className={styles.wrapper}>
      <div className={styles.row}>
        <div
          ref={gridRef}
          className={styles.grid}
          role="group"
          aria-label="Ta réponse"
          tabIndex={-1}
          data-testid="choice-grid"
        >
          {choices.map((title, index) => {
            const state = hidden ? undefined : stateOf(title)
            return (
              <button
                key={title}
                type="button"
                className={styles.choice}
                data-state={state}
                data-testid={`choice-${index + 1}`}
                aria-pressed={title === picked}
                // Figé sans `disabled` : le focus clavier reste où il est
                aria-disabled={!active || undefined}
                onClick={() => active && onPick(title)}
              >
                <kbd className={styles.key} aria-hidden="true">
                  {index + 1}
                </kbd>
                <span className={styles.title}>{hidden ? '' : title}</span>
                {(state === 'good' || state === 'picked') && <Check size={20} aria-hidden="true" />}
                {state === 'bad' && <X size={20} aria-hidden="true" />}
                {correct !== undefined && state === 'good' && (
                  <span className="iozy-sr-only">Bonne réponse</span>
                )}
              </button>
            )
          })}
        </div>
        {skip}
      </div>
      <p
        className={styles.status}
        aria-live="polite"
        data-testid="answer-status"
        data-tone={status.tone}
      >
        {status.text}
      </p>
    </div>
  )
}
