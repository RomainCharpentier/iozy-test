import styles from '@/pages/LibraryPage/LibraryPage.module.scss'
import ds from '@/styles/shared/DesignSystem.module.scss'
import { useEffect, useState, type FormEvent } from 'react'
import { Check } from 'lucide-react'
import ExtractForm from '@/components/editor/ExtractForm'
import { emptyDraft, videoIdOf } from '@/components/editor/extractDraft'
import VideoLinkField from '@/components/editor/VideoLinkField'
import type { Row } from '@/lib/bank/rows'
import { Screen, WindowBody } from '@/pages/LibraryPage/SoundWindow'
import { isPlaylist } from '@/pages/LibraryPage/useLibrary'
import type { Category, CategoryInfo } from '@/types'

/** Le temps de finir de taper un lien ; collé, il est déjà entier */
const TYPING_MS = 300

interface AddFormProps {
  infos: CategoryInfo[]
  rows: Row[]
  /** Le thème où on était : celui des vidéos chargées */
  theme?: Category
  busy: boolean
  onLoad: (url: string) => void
  onHear: (row: Row) => void
}

/** Ajouter un son : un lien, et sa fiche s'ouvre à la place */
export default function AddForm({ infos, rows, theme, busy, onLoad, onHear }: AddFormProps) {
  const [url, setUrl] = useState('')
  const link = url.trim()
  const videoId = videoIdOf(link)
  const twin = rows.find((row) => row.video === videoId)
  const ready = isPlaylist(link) || (!!videoId && !twin)

  useEffect(() => {
    if (!ready) return
    const timer = window.setTimeout(() => onLoad(link), TYPING_MS)
    return () => window.clearTimeout(timer)
  }, [link])

  return (
    <WindowBody
      title="Ajouter"
      theme={theme}
      onSubmit={(event: FormEvent) => {
        event.preventDefault()
        if (ready && !busy) onLoad(link)
      }}
      left={
        <>
          <Screen videoId={videoId} />
          <VideoLinkField
            label="Lien YouTube, vidéo ou playlist"
            value={url}
            onChange={setUrl}
            valid={isPlaylist(link)}
            twin={twin}
            onHear={onHear}
            busy={busy}
            autoFocus
          />
        </>
      }
      right={
        <fieldset className={styles.fields} disabled>
          <ExtractForm
            part="answer"
            draft={{ ...emptyDraft(), categories: theme ? [theme] : [] }}
            onChange={() => undefined}
            categories={infos}
          />
        </fieldset>
      }
      foot={
        <button type="submit" className={`${ds.btn} ${ds.btnPrimary}`} disabled={!ready || busy}>
          <Check size={18} strokeWidth={3} aria-hidden="true" />
          C’est bon
        </button>
      }
    />
  )
}
