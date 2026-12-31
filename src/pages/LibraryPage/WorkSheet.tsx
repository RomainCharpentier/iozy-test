import styles from '@/pages/LibraryPage/LibraryPage.module.scss'
import { useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { Link } from 'react-router-dom'
import { Pencil, Play, Volume2, X } from 'lucide-react'
import { ExtractPlayer } from '@/components/editor/ExtractPreview'
import { useReturnFocus } from '@/hooks/useReturnFocus'
import { describeSound, oneOf, type Sound, type Work } from '@/services/libraryService'
import type { CategoryInfo } from '@/types'
import { formatTimecode } from '@/utils/timecode'

/** Une œuvre et ses sons : un seul lecteur, qui passe de l'un à l'autre et s'arrête à la fermeture. */
export default function WorkSheet({
  work,
  infos,
  canEdit,
  onClose,
}: {
  work: Work
  infos: CategoryInfo[]
  /** Un crayon par son, vers sa fiche dans l'éditeur */
  canEdit: boolean
  onClose: () => void
}) {
  const returnFocus = useReturnFocus()
  const [playing, setPlaying] = useState(0)
  const sound = work.sounds[playing]
  const only = work.sounds.length === 1 ? describeSound(sound) : null
  const subtitle =
    work.artist ??
    ((only && [only.name, only.detail].filter(Boolean).join(' · ')) ||
      [oneOf(work.categories[0], infos), work.year].filter(Boolean).join(' · '))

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
            {canEdit && work.sounds.length === 1 && <EditLink sound={sound} name={work.title} />}
            <Dialog.Close className={styles.close} aria-label="Fermer">
              <X size={20} aria-hidden="true" />
            </Dialog.Close>
          </header>
          <ExtractPlayer
            key={playing}
            videoId={sound.video}
            draft={{
              startText: formatTimecode(sound.start),
              endText: sound.end ? formatTimecode(sound.end) : '',
              loudness: sound.loudness,
              volume: sound.volume,
            }}
          />
          {work.sounds.length > 1 && (
            <ul className={styles.sounds} aria-label="Sons">
              {work.sounds.map((item, i) => {
                const { name, detail } = describeSound(item) ?? { name: work.title, detail: '' }
                const Icon = i === playing ? Volume2 : Play
                return (
                  <li key={i}>
                    <button
                      type="button"
                      className={styles.sound}
                      aria-current={i === playing || undefined}
                      onClick={() => setPlaying(i)}
                    >
                      <Icon size={18} aria-hidden="true" />
                      <span>
                        <b>{name}</b>
                        {detail && <small>{detail}</small>}
                      </span>
                    </button>
                    {canEdit && <EditLink sound={item} name={name} />}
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

/** La bibliothèque n'a pas l'identifiant de l'extrait : sa vidéo et son début le désignent */
const EditLink = ({ sound, name }: { sound: Sound; name: string }) => (
  <Link
    to={`/editeur?video=${sound.video}&debut=${sound.start}`}
    className={styles.edit}
    aria-label={`Modifier « ${name} »`}
    title="Modifier"
  >
    <Pencil size={18} aria-hidden="true" />
  </Link>
)
