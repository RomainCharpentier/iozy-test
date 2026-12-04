import styles from '@/pages/HomePage/PublicRooms.module.scss'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Globe, RefreshCw, Users } from 'lucide-react'
import PlayerAvatar from '@/components/common/PlayerAvatar'
import { soundManager } from '@/utils/sounds'
import { loadPublicRooms, type PublicRoom } from '@/services/roomService'

/** La liste se relit toutes les 10 s tant que l'accueil est ouvert et visible */
export const PUBLIC_ROOMS_REFRESH_MS = 10_000

/** « Rapidité · 10 extraits · Films, Animes » : ce qui attend dans le salon */
export function describePublicRoom(room: PublicRoom): string {
  const parts = [room.settings.mode === 'speed' ? 'Rapidité' : 'Classique']
  if (room.settings.questionCount) parts.push(`${room.settings.questionCount} extraits`)
  if (room.settings.packs.length > 0) parts.push(room.settings.packs.join(', '))
  else if (room.settings.categories.length > 0) {
    const n = room.settings.categories.length
    parts.push(`${n} thème${n > 1 ? 's' : ''}`)
  }
  if (room.settings.teams > 0) parts.push(`${room.settings.teams} équipes`)
  return parts.join(' · ')
}

function statusOf(room: PublicRoom): string {
  if (room.phase === 'playing') {
    return room.questionIndex !== null && room.totalQuestions
      ? `En partie · extrait ${room.questionIndex + 1} sur ${room.totalQuestions}`
      : 'En partie'
  }
  if (room.phase === 'finished') return 'Entre deux parties'
  return 'Attend des joueurs'
}

/**
 * Les parties publiques (accueil) : les salons que leur hôte a ouverts à tous. Rejoindre
 * passe par la page d'invitation, comme un lien reçu (nom, puis le salon).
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

  const subtitle =
    rooms === undefined
      ? 'Chargement…'
      : rooms === null
        ? 'La liste ne répond pas pour l’instant.'
        : rooms.length === 0
          ? 'Aucun salon public pour l’instant. Ouvre le tien : « Public » dans les réglages du salon.'
          : `${rooms.length} salon${rooms.length > 1 ? 's' : ''} ouvert${rooms.length > 1 ? 's' : ''} à tous.`

  return (
    <section
      className={`iozy-verre ${styles.panel}`}
      aria-labelledby="public-rooms-title"
      data-testid="public-rooms"
    >
      <header className={styles.header}>
        <div>
          <h2 id="public-rooms-title" className={styles.title}>
            <Globe size={18} aria-hidden="true" />
            Parties publiques
          </h2>
          <p className={styles.subtitle} role="status">
            {subtitle}
          </p>
        </div>
        <button
          type="button"
          className={styles.refresh}
          onClick={() => setTick((t) => t + 1)}
          aria-label="Actualiser la liste"
          title="Actualiser"
        >
          <RefreshCw size={16} aria-hidden="true" />
        </button>
      </header>

      {rooms && rooms.length > 0 && (
        <ul className={styles.list}>
          {rooms.map((room) => {
            const hostName = room.host?.name ?? 'Quelqu’un'
            return (
              <li key={room.code} className={styles.row} data-testid="public-room">
                <PlayerAvatar
                  className={styles.avatar}
                  avatar={room.host?.avatar}
                  name={hostName}
                  look={room.host?.look}
                />
                <div className={styles.info}>
                  <span className={styles.name}>Salon de {hostName}</span>
                  <span className={styles.meta}>
                    {statusOf(room)} · {describePublicRoom(room)}
                  </span>
                </div>
                <span className={styles.count} title="Joueurs dans le salon">
                  <Users size={14} aria-hidden="true" />
                  {room.players}/{room.maxPlayers}
                </span>
                <button
                  type="button"
                  className={styles.join}
                  disabled={room.full}
                  onClick={() => {
                    soundManager.playClick()
                    navigate(`/rejoindre/${room.code}`)
                  }}
                  aria-label={
                    room.full ? `Salon de ${hostName} complet` : `Rejoindre le salon de ${hostName}`
                  }
                >
                  {room.full ? 'Complet' : 'Rejoindre'}
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
