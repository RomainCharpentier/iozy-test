import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Flame, SendHorizontal } from 'lucide-react'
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
  /** Juste après un message : le bouton attend un instant */
  coolingDown?: boolean
  /** L'annonce des séries de l'extrait (« Léa : 3 d’affilée, en feu ! ») */
  news?: string | null
}

/**
 * Le petit chat de la partie, sous le classement : le fil des messages et un champ.
 * Chaque message s'affiche aussi en bulle au-dessus du chibi de son auteur.
 */
export default function ChatPanel({
  messages,
  nameOf,
  selfId,
  onSend,
  open,
  coolingDown = false,
  news,
}: ChatPanelProps) {
  const [draft, setDraft] = useState('')
  const logRef = useRef<HTMLOListElement>(null)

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
      <h2 id="game-chat-title" className={styles.title}>
        Chat
      </h2>
      <ol ref={logRef} className={styles.log} role="log" aria-label="Messages">
        {news && (
          <li className={styles.news} data-testid="streak-news">
            <Flame size={14} strokeWidth={2.5} aria-hidden="true" />
            {news}
          </li>
        )}
        {messages.map((m) => (
          <li
            key={m.seq}
            className={styles.message}
            data-self={m.playerId === selfId ? 'true' : undefined}
          >
            <span className={styles.author}>{nameOf(m.playerId)}</span> {m.text}
          </li>
        ))}
        {messages.length === 0 && !news && (
          <li className={styles.empty}>Personne n’a encore écrit.</li>
        )}
      </ol>
      <form className={styles.form} onSubmit={submit}>
        <input
          className={styles.input}
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          maxLength={CHAT_MAX_LENGTH}
          disabled={!open}
          placeholder={open ? 'Écris un message…' : 'Le chat rouvre à la réponse'}
          aria-label="Ton message"
          autoComplete="off"
          enterKeyHint="send"
          data-testid="chat-input"
        />
        <button
          type="submit"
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
