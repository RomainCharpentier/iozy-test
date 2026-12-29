import { MessageCircle } from 'lucide-react'
import styles from '@/components/layout/ChatButton.module.scss'

export interface ChatToggle {
  open: boolean
  unread: number
  onToggle: () => void
  /** L'identifiant du chat qu'il ouvre */
  controls: string
  /** Le dernier message, sur la ligne du téléphone */
  last?: { author: string; text: string }
}

/**
 * Le chat replié et ses messages non lus : un bouton rond au bout de la ligne de réponse, et au
 * téléphone (`strip`) une ligne en bas. L'écran pose les deux, sa largeur en montre un.
 */
export default function ChatButton({
  open,
  unread,
  onToggle,
  controls,
  last,
  strip = false,
}: ChatToggle & { strip?: boolean }) {
  const label = unread > 0 ? `Chat, ${unread} non lu${unread > 1 ? 's' : ''}` : 'Chat'
  return (
    <button
      type="button"
      className={strip ? styles.strip : styles.button}
      aria-label={label}
      title={label}
      aria-expanded={open}
      aria-controls={open ? controls : undefined}
      onClick={onToggle}
      data-testid={strip ? 'chat-strip' : 'chat-button'}
    >
      <MessageCircle size={strip ? 20 : 24} aria-hidden="true" />
      {strip && (
        <span className={styles.last}>
          {last ? (
            <>
              <b>{last.author}</b> {last.text}
            </>
          ) : (
            'Chat'
          )}
        </span>
      )}
      {unread > 0 && (
        <span className={styles.unread} aria-hidden="true">
          {Math.min(unread, 99)}
        </span>
      )}
    </button>
  )
}
