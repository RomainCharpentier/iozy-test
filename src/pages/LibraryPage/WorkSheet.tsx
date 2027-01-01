import styles from '@/pages/LibraryPage/LibraryPage.module.scss'
import { useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { Pencil, Play, Volume2, X } from 'lucide-react'
import ExtractPreview, { ExtractPlayer } from '@/components/editor/ExtractPreview'
import { useReturnFocus } from '@/hooks/useReturnFocus'
import { describeSound, oneOf, soundKey, type Sound, type Work } from '@/services/libraryService'
import type { CategoryInfo } from '@/types'
import { formatTimecode } from '@/utils/timecode'

/**
 * Une œuvre et ses sons : un seul lecteur, qui passe de l'un à l'autre et s'arrête à la fermeture.
 * Pour un éditeur, le symbole d'un son l'écoute et son titre le corrige.
 */
export default function WorkSheet({
  work,
  infos,
  at,
  silent,
  canEdit,
  onEdit,
  onClose,
}: {
  work: Work
  infos: CategoryInfo[]
  /** Le son par lequel reprendre (`soundKey`), au retour de sa fiche */
  at?: string | null
  /** Ouverte pour corriger : rien ne se lance tout seul */
  silent: boolean
  /** Un crayon sur les sons qu'on peut corriger */
  canEdit: (sound: Sound) => boolean
  onEdit: (sound: Sound) => void
  onClose: () => void
}) {
  const returnFocus = useReturnFocus()
  const [playing, setPlaying] = useState(() =>
    Math.max(
      0,
      work.sounds.findIndex((item) => soundKey(item) === at)
    )
  )
  const [started, setStarted] = useState(!silent)
  const play = (index: number) => {
    setPlaying(index)
    setStarted(true)
  }
  const sound = work.sounds[playing]
  const extract = {
    categories: work.categories,
    startText: formatTimecode(sound.start),
    endText: sound.end ? formatTimecode(sound.end) : '',
    loudness: sound.loudness,
    volume: sound.volume,
  }
  const only = work.sounds.length === 1 ? describeSound(sound) : null
  const subtitle =
    (only && [only.name, only.detail].filter(Boolean).join(' · ')) ||
    [oneOf(work.categories[0], infos), work.year].filter(Boolean).join(' · ')

  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className={styles.overlay} />
        <Dialog.Content
          className={styles.sheet}
          aria-describedby={undefined}
          data-testid="work"
          {...returnFocus}
        >
          <header className={styles.sheetHead}>
            <Dialog.Title>
              {work.title}
              {work.sounds.length === 1 && <small>{subtitle}</small>}
            </Dialog.Title>
            {work.sounds.length === 1 && canEdit(sound) && (
              <button
                type="button"
                className={styles.edit}
                onClick={() => onEdit(sound)}
                aria-label={`Modifier « ${work.title} »`}
                title="Modifier"
              >
                <Pencil size={18} aria-hidden="true" />
              </button>
            )}
            <Dialog.Close className={styles.close} aria-label="Fermer">
              <X size={20} aria-hidden="true" />
            </Dialog.Close>
          </header>
          {started ? (
            <ExtractPlayer key={playing} videoId={sound.video} draft={extract} />
          ) : (
            <ExtractPreview videoId={sound.video} draft={extract} onPlay={() => setStarted(true)} />
          )}
          {work.sounds.length > 1 && (
            <ul className={styles.sounds} aria-label="Sons">
              {work.sounds.map((item, i) => {
                const { name, detail } = describeSound(item) ?? { name: work.title, detail: '' }
                const isPlaying = started && i === playing
                const Icon = isPlaying ? Volume2 : Play
                const text = (
                  <span>
                    <b>{name}</b>
                    {detail && <small>{detail}</small>}
                  </span>
                )
                return (
                  <li key={i} aria-current={i === playing || undefined}>
                    {canEdit(item) ? (
                      <>
                        <button
                          type="button"
                          className={styles.listen}
                          onClick={() => play(i)}
                          aria-label={`Écouter « ${name} »`}
                          title="Écouter"
                        >
                          <Icon size={18} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          className={styles.sound}
                          onClick={() => onEdit(item)}
                          title="Modifier"
                        >
                          {text}
                          <Pencil size={18} aria-hidden="true" />
                        </button>
                      </>
                    ) : (
                      <button type="button" className={styles.sound} onClick={() => play(i)}>
                        <Icon size={18} aria-hidden="true" />
                        {text}
                      </button>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
