import * as Popover from '@radix-ui/react-popover'
import { useState, type FormEvent } from 'react'
import { Bookmark } from 'lucide-react'
import ds from '@/styles/shared/DesignSystem.module.scss'
import codeStyles from '@/pages/RoomCreatorPage/ui/RoomCode.module.scss'
import styles from '@/pages/RoomCreatorPage/ui/SaveGameType.module.scss'

/** Même borne que le serveur (`GAME_TYPE_NAME_MAX`) */
const NAME_MAX = 30

interface SaveGameTypeProps {
  disabled?: boolean
  /** Enregistre les réglages du salon sous ce nom */
  onSave: (name: string) => void
}

/** « Enregistrer » le salon tel qu'il est réglé, pour le relancer depuis l'accueil */
export default function SaveGameType({ disabled, onSave }: SaveGameTypeProps) {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const clean = name.trim()
    if (!clean) return
    onSave(clean)
    setOpen(false)
    setName('')
  }

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <button
          type="button"
          className={`${codeStyles.button} ${styles.trigger}`}
          aria-label="Enregistrer"
          title="Enregistrer"
          disabled={disabled}
          data-testid="save-game-type"
        >
          <Bookmark size={18} aria-hidden="true" />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          className={styles.panel}
          side="bottom"
          align="end"
          sideOffset={6}
          collisionPadding={8}
          aria-label="Enregistrer ce type de partie"
        >
          <form className={styles.form} onSubmit={submit}>
            <input
              className={ds.input}
              value={name}
              maxLength={NAME_MAX}
              placeholder="Nom de la partie"
              aria-label="Nom de la partie"
              autoFocus
              onChange={(e) => setName(e.target.value)}
            />
            <button type="submit" className={`${ds.btn} ${ds.btnPrimary}`} disabled={!name.trim()}>
              Enregistrer
            </button>
          </form>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
