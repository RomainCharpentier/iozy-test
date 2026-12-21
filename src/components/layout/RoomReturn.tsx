import { Link, useLocation } from 'react-router-dom'
import { DoorOpen, LogOut } from 'lucide-react'
import { useGameState } from '@/lib/game/GameContext'
import { clearResume } from '@/lib/game/resume'
import styles from '@/components/layout/RoomReturn.module.scss'

/**
 * Hors de son salon (Réglages, Profil…), le salon reste ouvert : une pastille y ramène,
 * en partie comme avant. Le quitter se fait ici ou dans le salon.
 */
export default function RoomReturn() {
  const { pathname } = useLocation()
  const { gameState, clearGameState } = useGameState()
  const code = gameState?.roomCode
  if (!code || pathname.startsWith('/salon/') || pathname.startsWith('/rejoindre/')) return null
  const inGame = gameState.stage === 'game'
  return (
    <div className={styles.pill} role="region" aria-label="Ton salon" data-testid="room-return">
      <Link to={`/salon/${code}`} className={styles.back}>
        <DoorOpen size={16} aria-hidden="true" />
        <span>{inGame ? 'Revenir à la partie' : 'Revenir au salon'}</span>
        <span className={styles.code}>{code}</span>
      </Link>
      <button
        type="button"
        className={styles.leave}
        aria-label="Quitter le salon"
        title="Quitter le salon"
        onClick={() => {
          clearResume()
          clearGameState()
        }}
      >
        <LogOut size={15} aria-hidden="true" />
      </button>
    </div>
  )
}
