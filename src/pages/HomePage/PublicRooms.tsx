import styles from '@/pages/HomePage/Shelf.module.scss'
import { useEffect, useState, type CSSProperties } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, Users } from 'lucide-react'
import PlayerAvatar from '@/components/common/PlayerAvatar'
import ThemeIcon from '@/components/common/ThemeIcon'
import { useKept } from '@/hooks/useKept'
import { describeThemes } from '@/lib/game/universes'
import { categoriesWithQuestions, type BankSummary } from '@/services/bankService'
import { loadPublicRooms, PUBLIC_ROOMS_REFRESH_MS, type PublicRoom } from '@/services/roomService'
import type { CategoryInfo } from '@/types'
import { soundManager } from '@/utils/sounds'

/** « Rapidité · 2 équipes », ou où en est la partie */
export function describePublicRoom(room: PublicRoom): string {
  if (room.phase === 'playing') {
    if (room.questionIndex === null || !room.totalQuestions) return 'En partie'
    return `En partie · ${room.questionIndex + 1}/${room.totalQuestions}`
  }
  const { survival, mode, teams } = room.settings
  return [
    survival ? 'Survie' : mode === 'speed' ? 'Rapidité' : 'Classique',
    teams > 0 ? `${teams} équipes` : null,
  ]
    .filter(Boolean)
    .join(' · ')
}

interface PublicRoomsProps {
  summary: BankSummary | null | undefined
  infos: CategoryInfo[]
  /** Les cartes visibles avant « Voir les N » */
  columns: number
  disabled: boolean
  /** Ouvrir un salon public à soi, quand il n'y en a aucun */
  onOpen: () => void
}

/**
 * « Salons publics » : ceux que leur hôte a ouverts à tous. Entrer passe par la page
 * d'invitation, comme un lien reçu (nom, puis le salon). Serveur muet : rien.
 */
export default function PublicRooms({
  summary,
  infos,
  columns,
  disabled,
  onOpen,
}: PublicRoomsProps) {
  const navigate = useNavigate()
  // undefined : premier chargement ; null : serveur muet
  const [rooms, setRooms] = useKept<PublicRoom[] | null | undefined>('public-rooms', undefined)
  const [all, setAll] = useState(false)

  useEffect(() => {
    let alive = true
    const read = () =>
      loadPublicRooms().then((list) => {
        if (alive) setRooms(list)
      })
    read()
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') read()
    }, PUBLIC_ROOMS_REFRESH_MS)
    return () => {
      alive = false
      window.clearInterval(id)
    }
  }, [setRooms])

  if (rooms === null) return null

  const themes = summary ? categoriesWithQuestions(summary) : []
  return (
    <section className={styles.section} aria-labelledby="public-rooms-title" data-public>
      <header className={styles.header}>
        <h2 id="public-rooms-title" className={styles.title}>
          Salons publics
        </h2>
        {rooms && rooms.length > columns && (
          <button
            type="button"
            className={styles.pill}
            aria-expanded={all}
            onClick={() => setAll(!all)}
          >
            {all ? 'Réduire' : `Voir les ${rooms.length}`}
          </button>
        )}
      </header>
      {!rooms && <div className={`iozy-skeleton ${styles.card}`} aria-hidden="true" />}
      {rooms?.length === 0 && (
        <div className={`${styles.card} ${styles.empty}`}>
          Aucun salon ouvert
          <button type="button" className={styles.pill} disabled={disabled} onClick={onOpen}>
            <Plus size={17} aria-hidden="true" />
            Ouvrir le mien
          </button>
        </div>
      )}
      {!!rooms?.length && (
        <ul
          className={styles.rooms}
          style={{ '--columns': columns } as CSSProperties}
          data-all={all || undefined}
          data-testid="public-rooms"
        >
          {(all ? rooms : rooms.slice(0, columns)).map((room) => {
            const hostName = room.host?.name ?? 'Quelqu’un'
            const { categories } = room.settings
            return (
              <li key={room.code}>
                <article className={styles.card} data-testid="public-room">
                  <div className={styles.heads}>
                    {room.looks.map((look, i) => (
                      <PlayerAvatar key={i} className={styles.head} look={look} />
                    ))}
                    <span className={styles.count} title="Joueurs dans le salon">
                      <Users size={18} aria-hidden="true" />
                      <span>
                        <strong>{room.players}</strong> /{room.maxPlayers}
                      </span>
                    </span>
                  </div>
                  <strong className={styles.name}>Salon de {hostName}</strong>
                  <span className={styles.meta}>
                    {categories.length === 1 && <ThemeIcon categoryId={categories[0]} size={18} />}
                    <span>{describeThemes(categories, themes, infos)}</span>
                  </span>
                  <div className={styles.foot}>
                    <span>{describePublicRoom(room)}</span>
                    <button
                      type="button"
                      className={styles.pill}
                      disabled={room.full}
                      onClick={() => {
                        soundManager.play('enter')
                        navigate(`/rejoindre/${room.code}`)
                      }}
                      aria-label={
                        room.full
                          ? `Salon de ${hostName} complet`
                          : `Entrer dans le salon de ${hostName}`
                      }
                    >
                      {room.full ? 'Complet' : 'Entrer'}
                    </button>
                  </div>
                </article>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
