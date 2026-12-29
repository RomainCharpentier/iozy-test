import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { DoorOpen } from 'lucide-react'
import { useGameState } from '@/lib/game/GameContext'
import { clearResume, loadResume, type ResumeInfo } from '@/lib/game/resume'
import { loadRoomPreview } from '@/services/roomService'
import RoomBar from '@/components/layout/RoomBar'
import styles from '@/components/layout/RoomBar.module.scss'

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
 * Hors de son salon (Réglages, Profil…), le salon reste ouvert : sa barre
 * y ramène, en partie comme avant. Le quitter se fait ici ou dans le salon.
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
    <RoomBar
      onQuit={() => {
        forget()
        clearResume()
        clearGameState()
      }}
      actions={
        <Link to={`/salon/${code}`} className={styles.button} data-tone="main" onClick={forget}>
          <DoorOpen size={18} aria-hidden="true" />
          Revenir {inGame ? 'à la partie' : 'au salon'}
        </Link>
      }
    >
      <span className={styles.name}>{inGame ? 'Partie en cours' : 'Ton salon'}</span>
    </RoomBar>
  )
}
