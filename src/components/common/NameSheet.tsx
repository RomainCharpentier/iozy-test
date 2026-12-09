import styles from '@/components/common/NameSheet.module.scss'
import { useCallback, useRef, useState, type ReactNode, type RefObject } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import { Link } from 'react-router-dom'
import { settingsService } from '@/services/settingsService'
import { useAccount } from '@/lib/account/GameAccount'
import ChibiView from '@/components/avatar/ChibiView'
import { GUEST_CHIBI } from '@/lib/avatar/player'

export const NAME_MIN = 2
export const NAME_MAX = 20

/** Un nom de joueur valable, ou le message qui dit pourquoi pas */
export function checkPlayerName(name: string): string | null {
  const trimmed = name.trim()
  if (trimmed.length < NAME_MIN) return `Au moins ${NAME_MIN} caractères.`
  if (trimmed.length > NAME_MAX) return `${NAME_MAX} caractères au plus.`
  return null
}

/** Le nom déjà connu sur cet appareil (compte ou réglages), ou '' */
export function knownPlayerName(accountPseudo?: string | null): string {
  return (accountPseudo || settingsService.getSetting('username') || '').trim()
}

interface NameSheetProps {
  open: boolean
  /** Ce que le nom va permettre : « pour créer le salon », « pour entrer dans le salon » */
  purpose: string
  onSubmit: (name: string) => void
  onCancel: () => void
  /** Le bouton qui a ouvert la feuille : il reprend le focus à la fermeture (P2-3) */
  returnFocusRef?: RefObject<HTMLElement | null>
}

/**
 * La feuille « Ton nom » (UX-01, E3) : demandée au premier geste qui en a besoin
 * (créer, rejoindre), jamais avant. Remplace l'ancienne porte `/username`.
 */
export default function NameSheet({
  open,
  purpose,
  onSubmit,
  onCancel,
  returnFocusRef,
}: NameSheetProps) {
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)

  const submit = () => {
    const problem = checkPlayerName(name)
    if (problem) {
      setError(problem)
      return
    }
    settingsService.saveSettings({ username: name.trim() })
    onSubmit(name.trim())
  }

  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && onCancel()}>
      <Dialog.Portal>
        <Dialog.Overlay className={styles.overlay} />
        <Dialog.Content
          className={`iozy-verre--fort ${styles.sheet}`}
          aria-describedby="name-sheet-desc"
          onCloseAutoFocus={(e) => {
            // Sans Dialog.Trigger, Radix rendrait le focus à <body>
            const trigger = returnFocusRef?.current
            if (trigger?.isConnected) {
              e.preventDefault()
              trigger.focus()
            }
          }}
        >
          <div className={styles.header}>
            <Dialog.Title className={styles.title}>Ton nom de joueur</Dialog.Title>
            <Dialog.Close asChild>
              <button type="button" className={styles.close} aria-label="Fermer">
                <X size={18} aria-hidden="true" />
              </button>
            </Dialog.Close>
          </div>
          <Dialog.Description id="name-sheet-desc" className={styles.description}>
            Il s’affiche aux autres joueurs, {purpose}. Il reste sur cet appareil.{' '}
            <Link to="/profil" className={styles.accountLink} onClick={onCancel}>
              J’ai un compte
            </Link>
          </Dialog.Description>
          <form
            className={styles.form}
            onSubmit={(e) => {
              e.preventDefault()
              submit()
            }}
          >
            <input
              className={`iozy-field ${styles.input}`}
              value={name}
              onChange={(e) => {
                setName(e.target.value)
                setError(null)
              }}
              placeholder="Ton nom"
              maxLength={NAME_MAX}
              autoFocus
              autoComplete="nickname"
              aria-label="Ton nom de joueur"
              aria-invalid={!!error}
              aria-describedby={error ? 'name-sheet-error' : undefined}
            />
            {error && (
              <p id="name-sheet-error" className={styles.error} role="alert">
                {error}
              </p>
            )}
            <div className={styles.character}>
              <ChibiView
                look={GUEST_CHIBI}
                crop="head"
                motion={null}
                label=""
                className={styles.characterArt}
              />
              <div className={styles.characterText}>
                <span className={styles.avatarLabel}>Avatar « Invité »</span>
                <span className={styles.characterHint}>
                  Le même pour tous les joueurs sans compte. Avec un compte, tu choisis ton avatar
                  et tu débloques des pièces en jouant.
                </span>
                <Link to="/profil" className={styles.accountLink} onClick={onCancel}>
                  Créer un compte
                </Link>
              </div>
            </div>
            <button type="submit" className="iozy-btn iozy-btn--primary">
              C’est parti
            </button>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

/**
 * `ensureName(purpose, then)` : appelle `then(nom)` tout de suite si le nom est connu
 * (compte, réglages), sinon ouvre la feuille et l'appelle à la validation.
 * Rendre `sheet` dans la page.
 */
export function useEnsureName(): {
  ensureName: (purpose: string, then: (name: string) => void) => void
  sheet: ReactNode
} {
  const account = useAccount()
  const [purpose, setPurpose] = useState<string | null>(null)
  const pendingRef = useRef<((name: string) => void) | null>(null)
  const triggerRef = useRef<HTMLElement | null>(null)

  const ensureName = useCallback(
    (nextPurpose: string, then: (name: string) => void) => {
      const known = knownPlayerName(account?.pseudo)
      if (known && !checkPlayerName(known)) {
        then(known)
        return
      }
      pendingRef.current = then
      triggerRef.current = document.activeElement as HTMLElement | null
      setPurpose(nextPurpose)
    },
    [account]
  )

  const sheet = (
    <NameSheet
      open={purpose !== null}
      purpose={purpose ?? ''}
      returnFocusRef={triggerRef}
      onSubmit={(name) => {
        setPurpose(null)
        const then = pendingRef.current
        pendingRef.current = null
        then?.(name)
      }}
      onCancel={() => {
        setPurpose(null)
        pendingRef.current = null
      }}
    />
  )

  return { ensureName, sheet }
}
