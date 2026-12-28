import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { DoorOpen, LogOut } from 'lucide-react'
import { useGameState } from '@/lib/game/GameContext'
import { clearResume, loadResume, type ResumeInfo } from '@/lib/game/resume'
import { loadRoomPreview } from '@/services/roomService'
import styles from '@/components/layout/RoomReturn.module.scss'

/** Page rechargée hors du salon : ce que l'onglet a retenu, une seule fois (`/salon/…` reprend seul) */
let atLoad = window.location.pathname.includes('/salon/') ? null : loadResume()

/** Le salon d'avant le rechargement, s'il existe encore */
function useRoomBeforeReload(inRoom: boolean) {
  const [room, setRoom] = useState<ResumeInfo | null>(null)
  useEffect(() => {
    if (inRoom) atLoad = null
    const resume = atLoad
    if (!resume) return setRoom(null)
    let cancelled = false
    void loadRoomPreview(resume.roomCode).then((result) => {
      if (!cancelled && result.status === 'ok') setRoom(resume)
    })
    return () => {
      cancelled = true
    }
  }, [inRoom])
  const forget = () => {
    atLoad = null
    setRoom(null)
  }
  return { room, forget }
}

/**
 * Hors de son salon (Réglages, Profil…), le salon reste ouvert : une pastille y ramène,
 * en partie comme avant. Le quitter se fait ici ou dans le salon.
 */
export default function RoomReturn() {
  const { pathname } = useLocation()
  const { gameState, clearGameState } = useGameState()
  const { room, forget } = useRoomBeforeReload(Boolean(gameState))
  const current = gameState ?? room
  const code = current?.roomCode
  if (!code || pathname.startsWith('/salon/') || pathname.startsWith('/rejoindre/')) return null
  const inGame = current.stage === 'game'
  return (
    <div className={styles.pill} role="region" aria-label="Ton salon" data-testid="room-return">
      <Link to={`/salon/${code}`} className={styles.back} onClick={forget}>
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
          forget()
          clearResume()
          clearGameState()
        }}
      >
        <LogOut size={15} aria-hidden="true" />
      </button>
    </div>
  )
}
