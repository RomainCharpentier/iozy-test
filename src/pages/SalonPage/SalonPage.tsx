import { useEffect, useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { useGameState } from '@/lib/game/GameContext'
import { clearResume, loadResume, saveResume } from '@/lib/game/resume'
import { connectSocket, clearCurrentRoom } from '@/utils/socket'
import { normalizeRoomCode } from '@/services/roomService'
import ConnectionBanner from '@/components/common/ConnectionBanner'
import RoomCreator from '@/pages/RoomCreatorPage/RoomCreator'
import RoomJoiner from '@/pages/RoomJoinerPage/RoomJoiner'
import Game from '@/pages/GamePage/Game'

/**
 * Le salon qu'on vient de quitter (bouton, retrait, autre onglet) : sans lui, la page, encore
 * sur `/salon/CODE` sans partie, renverrait vers l'invitation d'un salon disparu.
 * Oublié dès qu'une partie reprend un état.
 */
let leftRoom: string | null = null

/**
 * Une partie a une adresse (phase 4) : `/salon/:code` porte le salon, la manche et la
 * fin. `/salon/nouveau` ouvre un salon (l'hôte) puis prend son code sans recharger.
 * Après un rechargement, la reprise de l'onglet (`lib/game/resume`) dit qui l'on était
 * (hôte ou invité) et où (salon ou partie) ; sans elle, l'adresse mène à l'invitation.
 */
export default function SalonPage() {
  const { code: param = '' } = useParams()
  const isNew = param === 'nouveau'
  const code = isNew ? null : normalizeRoomCode(param)
  const navigate = useNavigate()
  const { gameState, setGameState, updateGameState, clearGameState } = useGameState()
  // Salon ouvert par un rechargement de cette adresse : l'hôte s'y raccroche au lieu
  // d'en créer un autre. Calculé une fois : `/salon/nouveau` → `/salon/K7QF2M` garde la page.
  // Revenir dans son salon (pastille de l'en-tête, fin de partie) s'y raccroche aussi.
  const [attachCode, setAttachCode] = useState<string | null>(() => (isNew || !code ? null : code))

  // Rechargement : reconstruire le contexte depuis la reprise de l'onglet
  const resume = !gameState && code ? loadResume() : null
  const resumable = resume && resume.roomCode === code ? resume : null
  useEffect(() => {
    if (gameState || !resumable || !code) return
    setGameState({
      categories: [],
      questions: [],
      gameMode: 'online',
      players: [],
      playerName: resumable.playerName,
      roomCode: code,
      role: resumable.role,
      stage: resumable.stage,
    })
  }, [gameState, resumable, code, setGameState])

  // Le salon retenu pour une reprise, dès le salon (et plus seulement en partie)
  const role = gameState?.role ?? 'guest'
  const stage = gameState?.stage ?? 'lobby'
  const roomCode = gameState?.roomCode ?? null
  useEffect(() => {
    if (roomCode && stage === 'lobby') saveResume(roomCode, gameState?.playerName, { role, stage })
  }, [roomCode, stage, role, gameState?.playerName])

  // Retiré par l'hôte (UX-02) : un message neutre, retour à l'accueil
  useEffect(() => {
    const socket = connectSocket()
    const handleKicked = ({
      roomCode: kickedFrom,
      message,
    }: {
      roomCode: string
      /** Compte banni : dit à la place du texte habituel */
      message?: string
    }) => {
      clearCurrentRoom(kickedFrom)
      clearResume()
      leftRoom = kickedFrom
      clearGameState()
      toast(message ?? 'L’hôte t’a retiré du salon.')
      navigate('/', { replace: true })
    }
    // Le même joueur a repris la partie dans un autre onglet : celui-ci s'efface. La reprise
    // (partagée entre onglets) reste à l'autre, qui joue.
    const handleTakenOver = ({ roomCode: takenFrom }: { roomCode?: string } = {}) => {
      leftRoom = takenFrom ?? code
      clearGameState()
      toast('Cette partie continue dans un autre onglet.')
      navigate('/', { replace: true })
    }
    // Retiré pendant une coupure : seul le refus au retour le dit
    const handleError = ({ code: reason, message }: { code?: string; message?: string } = {}) => {
      if (reason === 'KICKED' && code) handleKicked({ roomCode: code })
      // Compte banni, à la création comme à l'arrivée
      if (reason === 'ACCOUNT_BANNED') handleKicked({ roomCode: code ?? '', message })
    }
    socket.on('room:kicked', handleKicked)
    socket.on('error', handleError)
    socket.on('room:taken-over', handleTakenOver)
    return () => {
      socket.off('room:kicked', handleKicked)
      socket.off('error', handleError)
      socket.off('room:taken-over', handleTakenOver)
    }
  }, [clearGameState, navigate, code])

  useEffect(() => {
    if (gameState) leftRoom = null
  }, [gameState])

  if (!gameState) {
    if (code && leftRoom === code) return <Navigate to="/" replace />
    if (resumable) return null
    // Pas de contexte ni de reprise : l'adresse d'un salon mène à son invitation
    return <Navigate to={code ? `/rejoindre/${code}` : '/'} replace />
  }

  // Une autre partie en mémoire que celle de cette adresse : l'invitation de celle-ci
  if (!isNew && code && roomCode && roomCode !== code) {
    return <Navigate to={`/rejoindre/${code}`} replace />
  }

  const leave = () => {
    clearResume()
    leftRoom = roomCode ?? code
    clearGameState()
    navigate('/')
  }

  if (stage === 'game' && roomCode) {
    return (
      <Game
        players={gameState.players || []}
        roomCode={roomCode}
        playerName={gameState.playerName}
        onEndGame={leave}
        // Bouton de l'hôte du moment, peut-être promu pendant la partie
        onBackToLobby={() => {
          setAttachCode(roomCode)
          updateGameState({ role: 'host', stage: 'lobby' })
        }}
      />
    )
  }

  if (role === 'host') {
    // `/salon/nouveau` sans partie préparée (lien direct) : rien à créer
    if (isNew && gameState.categories.length === 0) return <Navigate to="/" replace />
    return (
      <>
        <ConnectionBanner />
        <RoomCreator
          categories={gameState.categories}
          playerName={gameState.playerName}
          initialQuestionCount={gameState.questionCount}
          initialTimeLimit={gameState.timeLimit}
          // Seulement à l'ouverture : ensuite, les réglages du salon font foi
          preset={attachCode ? undefined : gameState.preset}
          existingRoomCode={attachCode}
          onRoomReady={(readyCode) => {
            updateGameState({ roomCode: readyCode })
            if (readyCode !== code) navigate(`/salon/${readyCode}`, { replace: true })
          }}
          onRoomCreated={(startedCode) => updateGameState({ roomCode: startedCode, stage: 'game' })}
          onHostLost={() => updateGameState({ role: 'guest' })}
          onCategoriesChange={(next) => updateGameState({ categories: next })}
          onBack={leave}
        />
      </>
    )
  }

  if (!code) return <Navigate to="/" replace />
  return (
    <>
      <ConnectionBanner />
      <RoomJoiner
        roomCode={code}
        playerName={gameState.playerName}
        onJoined={(joinedCode, playerName) =>
          updateGameState({ roomCode: joinedCode, playerName, stage: 'game' })
        }
        onBack={leave}
      />
    </>
  )
}
