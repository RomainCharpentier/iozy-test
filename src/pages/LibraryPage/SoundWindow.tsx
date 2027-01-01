import styles from '@/pages/LibraryPage/LibraryPage.module.scss'
import editor from '@/components/editor/Editor.module.scss'
import { useEffect, useRef, type FormEventHandler, type KeyboardEvent, type ReactNode } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { Link2, Play, X } from 'lucide-react'
import { useReturnFocus } from '@/hooks/useReturnFocus'
import { decorOf } from '@/pages/LibraryPage/Banner'
import type { Category } from '@/types'
import { getYouTubeThumbnailUrl } from '@/utils/youtube'

/** Le clic est pour la vidéo, posée par-dessus la fenêtre, ou pour un toast (« Annuler ») */
const isOver = (target: EventTarget | null) =>
  target instanceof Element && !!target.closest(`.${styles.video}, [data-sonner-toaster]`)

interface SoundWindowProps {
  onClose: () => void
  /** Une touche qu'aucun champ n'a prise */
  onKeyDown?: (event: KeyboardEvent) => void
  children: ReactNode
}

/**
 * La fenêtre d'un son, la même pour le modifier, l'ajouter et le proposer. Sans portail : la vidéo
 * de la page se pose dessus en CSS, et ne le peut que dans le même calque qu'elle (`#root`).
 */
export default function SoundWindow({ onClose, onKeyDown, children }: SoundWindowProps) {
  const returnFocus = useReturnFocus()
  const contentRef = useRef<HTMLDivElement>(null)
  // Un clic dans la vidéo donne le clavier à YouTube : Échap et Entrée n'arriveraient plus ici
  useEffect(() => {
    const takeBack = () =>
      window.setTimeout(() => {
        if (document.activeElement?.closest(`.${styles.video}`)) contentRef.current?.focus()
      })
    window.addEventListener('blur', takeBack)
    return () => window.removeEventListener('blur', takeBack)
  }, [])
  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Overlay className={styles.overlay} data-window>
        <Dialog.Content
          ref={contentRef}
          className={styles.window}
          data-testid="sheet"
          aria-describedby={undefined}
          {...returnFocus}
          onKeyDown={(event) => {
            const root = event.currentTarget
            // Une fenêtre ouverte par-dessus a ses propres touches
            if (event.defaultPrevented || !root.contains(event.target as Node)) return
            if (event.key === 'Enter' && event.target === root) {
              root.querySelector('form')?.requestSubmit()
            } else onKeyDown?.(event)
          }}
          onInteractOutside={(event) => {
            if (isOver(event.target)) event.preventDefault()
          }}
          // Radix lit la touche avant le champ : elle y ferme d'abord la liste de suggestions
          onEscapeKeyDown={(event) => {
            if (document.activeElement?.getAttribute('aria-expanded') === 'true') {
              event.preventDefault()
            }
          }}
        >
          {children}
        </Dialog.Content>
      </Dialog.Overlay>
    </Dialog.Root>
  )
}

interface WindowBodyProps {
  title: string
  /** À côté du titre : pourquoi ce son est là */
  why?: ReactNode
  /** Le thème dont elle prend le décor */
  theme?: Category
  /** La vidéo, ou sa place, et ce qui va dessous */
  left: ReactNode
  /** Les champs */
  right: ReactNode
  below?: ReactNode
  foot: ReactNode
  onSubmit?: FormEventHandler
  onBlur?: () => void
}

/** Ce qu'elle montre : le décor du thème, la vidéo à gauche, les champs à droite, les boutons */
export function WindowBody({
  title,
  why,
  theme,
  left,
  right,
  below,
  foot,
  onSubmit,
  onBlur,
}: WindowBodyProps) {
  return (
    <form className={styles.windowForm} onSubmit={onSubmit} onBlur={onBlur} noValidate>
      <div className={styles.hero} style={decorOf(theme)} data-theme="dark">
        <header>
          <Dialog.Title>{title}</Dialog.Title>
          {why && <small>{why}</small>}
          <Dialog.Close className={editor.iconButton} aria-label="Fermer">
            <X size={20} aria-hidden="true" />
          </Dialog.Close>
        </header>
        <div className={styles.halves}>
          <div className={styles.left}>{left}</div>
          <div className={styles.right}>{right}</div>
        </div>
      </div>
      {below}
      <footer>{foot}</footer>
    </form>
  )
}

/** L'image de la vidéo, à écouter si `onPlay` ; celle de la page vient s'y poser */
export function Screen({ videoId, onPlay }: { videoId: string | null; onPlay?: () => void }) {
  const image = videoId && <img src={getYouTubeThumbnailUrl(videoId)} alt="" />
  if (!onPlay) {
    return (
      <span className={styles.screen} data-empty={!videoId || undefined}>
        {image || <Link2 size={34} aria-hidden="true" />}
      </span>
    )
  }
  return (
    <button type="button" className={styles.screen} onClick={onPlay} aria-label="Écouter l’extrait">
      {image}
      <i>
        <Play size={28} fill="currentColor" aria-hidden="true" />
      </i>
    </button>
  )
}
