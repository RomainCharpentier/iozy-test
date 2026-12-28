import styles from '@/pages/HomePage/PublicRooms.module.scss'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { RefreshCw, Users } from 'lucide-react'
import SceneRow, { sceneRowStyles as row } from '@/components/common/SceneRow'
import { soundManager } from '@/utils/sounds'
import { loadPublicRooms, type PublicRoom } from '@/services/roomService'

/** La liste se relit toutes les 10 s tant que l'accueil est ouvert et visible */
export const PUBLIC_ROOMS_REFRESH_MS = 10_000

/** « Rapidité · 10 extraits · Films, Animes » : ce qui attend dans le salon */
export function describePublicRoom(room: PublicRoom): string {
  const parts = [room.settings.mode === 'speed' ? 'Rapidité' : 'Classique']
  if (room.settings.survival) parts.push('Survie')
  if (room.settings.questionCount) parts.push(`${room.settings.questionCount} extraits`)
  if (room.settings.categories.length > 0) {
    const n = room.settings.categories.length
    parts.push(`${n} thème${n > 1 ? 's' : ''}`)
  }
  if (room.settings.teams > 0) parts.push(`${room.settings.teams} équipes`)
  return parts.join(' · ')
}

function statusOf(room: PublicRoom): string {
  if (room.phase === 'playing') {
    if (room.questionIndex === null) return 'En partie'
    return `En partie · extrait ${room.questionIndex + 1}${room.totalQuestions ? ` sur ${room.totalQuestions}` : ''}`
  }
  if (room.phase === 'finished') return 'Entre deux parties'
  return 'Attend des joueurs'
}

/**
 * « En ce moment » (accueil 4b) : les salons que leur hôte a ouverts à tous, une ligne par
 * salon (décor et chibi de l'hôte). Rejoindre passe par la page d'invitation, comme un lien
 * reçu (nom, puis le salon). Sans salon, une pastille le dit et les thèmes prennent la place.
 */
export default function PublicRooms() {
  const navigate = useNavigate()
  // undefined : premier chargement ; null : serveur muet
  const [rooms, setRooms] = useState<PublicRoom[] | null | undefined>(undefined)
  const [tick, setTick] = useState(0)

  useEffect(() => {
    let alive = true
    loadPublicRooms().then((list) => {
      if (alive) setRooms(list)
    })
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        loadPublicRooms().then((list) => {
          if (alive) setRooms(list)
        })
      }
    }, PUBLIC_ROOMS_REFRESH_MS)
    return () => {
      alive = false
      window.clearInterval(id)
    }
  }, [tick])

  const status =
    rooms === undefined
      ? 'Chargement…'
      : rooms === null
        ? 'La liste ne répond pas pour l’instant.'
        : rooms.length === 0
          ? 'Aucun salon ouvert'
          : `${rooms.length} salon${rooms.length > 1 ? 's' : ''} ouvert${rooms.length > 1 ? 's' : ''} à tous.`

  return (
    <section
      className={styles.panel}
      aria-labelledby="public-rooms-title"
      data-testid="public-rooms"
    >
      <header className={styles.header}>
        <h2 id="public-rooms-title" className={styles.title}>
          En ce moment
        </h2>
        <p className={styles.status} role="status" data-empty={!rooms || rooms.length === 0}>
          {status}
        </p>
        <button
          type="button"
          className={styles.refresh}
          onClick={() => setTick((t) => t + 1)}
          aria-label="Actualiser la liste"
          title="Actualiser"
        >
          <RefreshCw size={15} aria-hidden="true" />
        </button>
      </header>

      {rooms && rooms.length > 0 && (
        <ul className={styles.list}>
          {rooms.map((room) => {
            const hostName = room.host?.name ?? 'Quelqu’un'
            return (
              <li key={room.code}>
                <SceneRow
                  testId="public-room"
                  look={room.host?.look}
                  title={`Le salon de ${hostName}`}
                  meta={describePublicRoom(room)}
                  extra={
                    <>
                      <span className={styles.count} title="Joueurs dans le salon">
                        <Users size={14} aria-hidden="true" />
                        {room.players} / {room.maxPlayers}
                      </span>
                      <span
                        className={row.dot}
                        data-state={room.phase === 'playing' ? 'playing' : 'waiting'}
                      >
                        {statusOf(room)}
                      </span>
                    </>
                  }
                  action={
                    <button
                      type="button"
                      className={row.pill}
                      disabled={room.full}
                      onClick={() => {
                        soundManager.playClick()
                        navigate(`/rejoindre/${room.code}`)
                      }}
                      aria-label={
                        room.full
                          ? `Salon de ${hostName} complet`
                          : `Rejoindre le salon de ${hostName}`
                      }
                    >
                      {room.full ? 'Complet' : 'Rejoindre'}
                    </button>
                  }
                />
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
