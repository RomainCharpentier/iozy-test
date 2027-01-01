import styles from '@/pages/LibraryPage/LibraryPage.module.scss'
import type { CSSProperties, ReactNode } from 'react'
import { Pause, Pencil, Play, Shuffle, SkipBack, SkipForward, X } from 'lucide-react'
import type { Block, Row } from '@/lib/bank/rows'
import { themeLookOf } from '@/lib/game/themeLook'
import { Progress, type SoundPlayer } from '@/pages/LibraryPage/player'
import { describeRow, shortRow } from '@/pages/LibraryPage/SoundTable'
import { sons } from '@/pages/LibraryPage/useLibrary'
import { getYouTubeThumbnailUrl } from '@/utils/youtube'

const NEXT = 3

interface BannerProps {
  title: string
  /** Le thème dont il prend le décor ; aucun : toute la bibliothèque */
  theme?: string
  count: number | null
  /** Bas : une fiche est ouverte, ou une liste est à traiter */
  mini: boolean
  /** Les œuvres et les artistes qui ont le plus de sons */
  covers: Block[]
  player: SoundPlayer
  onPlayAll?: () => void
  onShuffle?: () => void
  onPlayBlock: (block: Block) => void
  /** Le son qui joue, pour un éditeur */
  onEdit?: (row: Row) => void
  /** Modifier ce thème */
  onEditTheme?: () => void
  children?: ReactNode
}

/** Le décor d'un thème ; sans thème, celui de toute la bibliothèque */
export function decorOf(theme?: string): CSSProperties {
  const look = theme ? themeLookOf(theme) : { decor: 'aurore', focus: '50% 45%' }
  return {
    backgroundImage: `url(${import.meta.env.BASE_URL}decors/grand/${look.decor}.webp)`,
    backgroundPosition: look.focus,
  }
}

/** Le thème où l'on est ; dès qu'un son joue, le lecteur */
export default function Banner({
  title,
  theme,
  count,
  mini,
  covers,
  player,
  onPlayAll,
  onShuffle,
  onPlayBlock,
  onEdit,
  onEditTheme,
  children,
}: BannerProps) {
  const { now } = player
  const decor = decorOf(theme)

  if (now && !mini) {
    const next = player.queue.slice(player.at + 1, player.at + 1 + NEXT)
    const alone = player.queue.length < 2
    return (
      <section className={styles.banner} data-playing style={decor} aria-label="Lecteur">
        {/* La vidéo de la page se pose ici */}
        <div className={styles.slot} />
        <div className={styles.now}>
          <div className={styles.nowText}>
            <h2>{now.title || now.videoTitle}</h2>
            <small>{describeRow(now)}</small>
          </div>
          <div className={styles.controls}>
            <button type="button" onClick={player.prev} disabled={alone} aria-label="Précédent">
              <SkipBack size={20} fill="currentColor" aria-hidden="true" />
            </button>
            <button
              type="button"
              data-main
              onClick={player.toggle}
              aria-label={player.on ? 'Pause' : 'Lecture'}
            >
              {player.on ? (
                <Pause size={22} fill="currentColor" aria-hidden="true" />
              ) : (
                <Play size={22} fill="currentColor" aria-hidden="true" />
              )}
            </button>
            <button type="button" onClick={player.next} disabled={alone} aria-label="Suivant">
              <SkipForward size={20} fill="currentColor" aria-hidden="true" />
            </button>
            {onEdit && (
              <button
                type="button"
                className={styles.editNow}
                onClick={() => onEdit(now)}
                aria-label="Modifier ce son"
                title="Modifier"
              >
                <Pencil size={18} aria-hidden="true" />
              </button>
            )}
          </div>
          <Progress player={player} />
        </div>
        {next.length > 0 && (
          <ol className={styles.upNext} aria-label="À suivre">
            {next.map((row, i) => (
              <li key={row.id}>
                <button type="button" onClick={() => player.goTo(player.at + 1 + i)}>
                  <img src={getYouTubeThumbnailUrl(row.video)} alt="" />
                  <span>
                    <b>{row.title}</b>
                    <small>{shortRow(row)}</small>
                  </span>
                </button>
              </li>
            ))}
          </ol>
        )}
        <button
          type="button"
          className={styles.stop}
          onClick={player.stop}
          aria-label="Arrêter"
          title="Arrêter"
        >
          <X size={20} aria-hidden="true" />
        </button>
      </section>
    )
  }

  return (
    <header className={styles.banner} data-mini={mini || undefined} style={decor}>
      <div className={styles.idle}>
        <h1>
          {title}
          {onEditTheme && (
            <button
              type="button"
              onClick={onEditTheme}
              aria-label="Modifier le thème"
              title="Modifier le thème"
            >
              <Pencil size={19} aria-hidden="true" />
            </button>
          )}
        </h1>
        <div className={styles.controls}>
          {onPlayAll && (
            <button
              type="button"
              data-main
              onClick={onPlayAll}
              aria-label="Tout écouter"
              title="Tout écouter"
            >
              <Play size={22} fill="currentColor" aria-hidden="true" />
            </button>
          )}
          {onShuffle && (
            <button type="button" onClick={onShuffle} aria-label="Au hasard" title="Au hasard">
              <Shuffle size={20} aria-hidden="true" />
            </button>
          )}
          {count !== null && <small role="status">{sons(count)}</small>}
        </div>
      </div>
      {children}
      {!mini && covers.length > 2 && (
        <div className={styles.covers}>
          {covers.map((block) => (
            <button
              key={block.key}
              type="button"
              onClick={() => onPlayBlock(block)}
              aria-label={`Écouter ${block.title}`}
              title={block.title}
            >
              <img src={getYouTubeThumbnailUrl(block.rows[0].video)} alt="" />
              <i>
                <Play size={20} fill="currentColor" aria-hidden="true" />
              </i>
            </button>
          ))}
        </div>
      )}
    </header>
  )
}
