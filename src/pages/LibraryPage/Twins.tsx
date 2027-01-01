import styles from '@/pages/LibraryPage/LibraryPage.module.scss'
import { Check, Play } from 'lucide-react'
import { artistsLabel, isDouble, pieceOf, type Row } from '@/lib/bank/rows'
import { sons } from '@/pages/LibraryPage/useLibrary'
import { getYouTubeThumbnailUrl } from '@/utils/youtube'

type Sought = Parameters<typeof isDouble>[0]

export const twinsLabel = (row: Sought, twins: Row[]) =>
  twins.some((twin) => isDouble(row, twin))
    ? 'Déjà dans la bibliothèque'
    : `${sons(twins.length)} dans la bibliothèque`

interface TwinsProps {
  /** Le son à ajouter, tel qu'il est saisi */
  row: Sought
  twins: Row[]
  heard?: Row
  onPlay: (twin: Row) => void
}

/** Un nouveau son est-il déjà là ? Ceux qui lui ressemblent, par leur nom, à écouter */
export default function Twins({ row, twins, heard, onPlay }: TwinsProps) {
  if (twins.length === 0) {
    return row.title && row.themes.length > 0 ? (
      <p className={styles.fresh} role="status">
        <Check size={18} strokeWidth={3} aria-hidden="true" />
        Pas encore dans la bibliothèque
      </p>
    ) : null
  }
  return (
    <div className={styles.twins}>
      <b role="status" data-double={twins.some((twin) => isDouble(row, twin)) || undefined}>
        {twinsLabel(row, twins)}
      </b>
      <ul>
        {twins.map((twin) => {
          const detail = [pieceOf(twin), artistsLabel(twin)].filter(Boolean).join(' · ')
          return (
            <li key={twin.id}>
              <button
                type="button"
                onClick={() => onPlay(twin)}
                aria-pressed={heard === twin}
                aria-label={`Écouter ${[twin.title, pieceOf(twin)].filter(Boolean).join(' ')}`}
                data-double={isDouble(row, twin) || undefined}
              >
                <img src={getYouTubeThumbnailUrl(twin.video)} alt="" loading="lazy" />
                <span>
                  <b>{twin.title}</b>
                  {(detail || twin.year) && <small>{detail || twin.year}</small>}
                </span>
                <Play size={16} fill="currentColor" aria-hidden="true" />
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
