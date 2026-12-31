import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Flame, PanelRightClose, SendHorizontal, X } from 'lucide-react'
import styles from '@/pages/GamePage/ui/ChatPanel.module.scss'
import { CHAT_MAX_LENGTH } from '@/lib/game/liveFeel'
import type { ChatMessage } from '@/pages/GamePage/useLiveFeel'

interface ChatPanelProps {
  messages: ChatMessage[]
  /** Nom affiché d'un joueur (« Toi » pour soi) */
  nameOf: (playerId: string) => string
  selfId?: string
  /** Envoie un message ; false s'il n'est pas parti */
  onSend: (text: string) => boolean
  /** Fermé pendant qu'on devine : sinon on souffle la réponse */
  open: boolean
  /** En partie : le tiroir s'ouvre dans son champ. Au salon, le chat est posé dans la page */
  drawer?: boolean
  /** Juste après un message : le bouton attend un instant */
  coolingDown?: boolean
  /** L'annonce des séries de l'extrait (« Léa : 3 d’affilée, en feu ! ») */
  news?: string | null
  /** Replie la colonne, ferme le tiroir */
  onClose?: () => void
}

/**
 * Le petit chat de la partie, dans son tiroir : le fil des messages et un champ.
 * Chaque message se pose aussi sur la place de son auteur.
 */
export default function ChatPanel({
  messages,
  nameOf,
  selfId,
  onSend,
  open,
  drawer = false,
  coolingDown = false,
  news,
  onClose,
}: ChatPanelProps) {
  const [draft, setDraft] = useState('')
  const logRef = useRef<HTMLDivElement>(null)

  const inputRef = useRef<HTMLInputElement>(null)

  // Au clavier, le tiroir s'ouvre dans son champ et rend le focus en se fermant. Pas au
  // doigt : le clavier du téléphone couvrirait le fil
  useEffect(() => {
    const opener = document.activeElement
    if (!drawer || window.matchMedia?.('(pointer: coarse)').matches) return
    inputRef.current?.focus({ preventScroll: true })
    const input = inputRef.current
    return () => {
      const lost = document.activeElement === input || document.activeElement === document.body
      if (lost && opener instanceof HTMLElement) opener.focus()
    }
  }, [drawer])

  // Le dernier message reste en vue
  useEffect(() => {
    const log = logRef.current
    if (log) log.scrollTop = log.scrollHeight
  }, [messages.length, news])

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (onSend(draft)) setDraft('')
  }

  return (
    <section className={styles.chat} aria-labelledby="game-chat-title" data-testid="game-chat">
      <header className={styles.header}>
        <h2 id="game-chat-title" className={styles.title}>
          Chat
        </h2>
        {onClose && (
          <button
            type="button"
            className={styles.close}
            onClick={onClose}
            aria-label="Fermer le chat"
            title="Fermer le chat"
          >
            {drawer ? (
              <X size={20} aria-hidden="true" />
            ) : (
              <PanelRightClose size={20} aria-hidden="true" />
            )}
          </button>
        )}
      </header>
      <div ref={logRef} className={styles.log} role="log" aria-label="Messages">
        {news && (
          <div className={styles.news} data-testid="streak-news">
            <Flame size={14} strokeWidth={2.5} aria-hidden="true" />
            {news}
          </div>
        )}
        {messages.map((m) => (
          <div
            key={m.seq}
            className={styles.message}
            data-self={m.playerId === selfId ? 'true' : undefined}
          >
            <span className={styles.author}>{nameOf(m.playerId)}</span> {m.text}
          </div>
        ))}
        {messages.length === 0 && !news && (
          <div className={styles.empty}>Personne n’a encore écrit.</div>
        )}
      </div>
      <form className={styles.form} onSubmit={submit}>
        <input
          ref={inputRef}
          className={styles.input}
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          maxLength={CHAT_MAX_LENGTH}
          disabled={!open}
          placeholder={open ? 'Ton message…' : 'Chat fermé'}
          aria-label="Ton message"
          autoComplete="off"
          enterKeyHint="send"
          data-testid="chat-input"
        />
        <button
          type="submit"
          data-sound="send"
          className={styles.send}
          disabled={!open || coolingDown || !draft.trim()}
          aria-label="Envoyer"
          title="Envoyer"
        >
          <SendHorizontal size={16} aria-hidden="true" />
        </button>
      </form>
    </section>
  )
}
