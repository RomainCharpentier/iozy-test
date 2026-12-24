import { useState, useEffect, useCallback, useRef, type MutableRefObject } from 'react'
import { connectSocket, getSocket, setCurrentRoom, clearCurrentRoom } from '@/utils/socket'
import { getPlayerId } from '@/utils/playerId'
import { getDeviceSecret } from '@/utils/deviceSecret'
import { getSessionToken, setSessionToken } from '@/utils/sessionToken'
import { getLocalPlayerAvatar } from '@/utils/playerAvatar'
import type { Player } from '@/lib/game/types'
import type { GameRules } from '@/lib/game/rules'
import { TIMING } from '@/services/gameService'
import { inviteLink } from '@/services/roomService'

export interface UseRoomSocketJoinParams {
  mode: 'join'
  roomCode: string
  playerName: string
  enabled: boolean
  onJoined: (roomCode: string) => void
  onJoinedSuccess?: () => void
  onGameStart?: () => void
  onError?: (code: string, message: string) => void
}

/** Réglages du salon diffusés par le serveur (room:joined / room:state) */
export interface RoomSettings {
  categories: string[]
  defaultTimeLimit?: number
  /** Réglés par l'hôte dans le salon (room:settings) ; null avant */
  questionCount?: number | null
  rules?: GameRules | null
  /** L'hôte joue (défaut) ou anime (DR-10) */
  hostPlays?: boolean
  /** Niveau de la partie (D-02) */
  difficulty?: 'mixed' | 'easy' | 'expert'
  /** Nombre d'équipes (N-04) ; 0 = chacun pour soi */
  teams?: number
  /** Salon public : listé sur l'accueil, plafonné à `maxPlayers` */
  isPublic?: boolean
  maxPlayers?: number | null
  /** Places choisies par l'hôte (null = par défaut) */
  chosenMaxPlayers?: number | null
  /** Arrivées en pleine partie acceptées */
  lateJoin?: boolean
}

export interface UseRoomSocketJoinResult {
  players: Player[]
  isHost: boolean
  /** Null tant que le serveur ne les a pas envoyés */
  settings: RoomSettings | null
  gameStarted: boolean
  leaveRoom: () => void
}

export interface UseRoomSocketCreateParams {
  mode: 'create'
  categories: string[]
  playerName: string
  timeLimit: number
  enabled: boolean
  /** Appelé quand le salon est créé (son, sync playerName, etc.) */
  onRoomCreated?: (roomCode: string, room: { players?: Player[]; settings?: RoomSettings }) => void
  onError?: (code: string, message: string) => void
  /**
   * Rechargement du salon (phase 4) : l'hôte se raccroche à ce salon avec son jeton
   * (room:join) au lieu d'en créer un autre.
   */
  existingRoomCode?: string | null
  /** Le salon raccroché est déjà en partie : la page passe à la partie */
  onGameInProgress?: (roomCode: string) => void
  /** Le rôle d'hôte est passé à un autre pendant une absence */
  onHostLost?: () => void
}

export interface UseRoomSocketCreateResult {
  roomCode: string | null
  players: Player[]
  shareLink: string
  currentPlayerName: string
  isConnecting: boolean
  error: string | null
  /** Le salon n'existe plus : réessayer ne sert à rien */
  roomGone: boolean
  leaveRoom: () => void
}

export type UseRoomSocketParams = UseRoomSocketJoinParams | UseRoomSocketCreateParams
export type UseRoomSocketResult = UseRoomSocketJoinResult | UseRoomSocketCreateResult

/**
 * Garde dans une ref la dernière version des callbacks, pour ne pas relancer les effets
 * quand le parent passe des fonctions inline.
 */
function useLatestRef<T>(value: T): MutableRefObject<T> {
  const ref = useRef(value)
  useEffect(() => {
    ref.current = value
  })
  return ref
}

export function useRoomSocketJoin(
  params: Omit<UseRoomSocketJoinParams, 'mode'> & { mode?: 'join' }
): UseRoomSocketJoinResult {
  const { roomCode, playerName, enabled, onJoined, onJoinedSuccess, onGameStart, onError } = params
  const callbacksRef = useLatestRef({ onJoined, onJoinedSuccess, onGameStart, onError })
  const trimmedName = playerName.trim()
  const [players, setPlayers] = useState<Player[]>([])
  const [isHost, setIsHost] = useState(false)
  const [settings, setSettings] = useState<RoomSettings | null>(null)
  const [gameStarted, setGameStarted] = useState(false)
  const gameStartedRef = useRef(false)
  // Vrai quand on bascule vers /game : le démontage du lobby ne doit alors PAS quitter le salon
  // (sinon le serveur retire le joueur, et /game le recrée sans son nom ni son score)
  const navigatingToGameRef = useRef(false)

  const leaveRoom = useCallback(() => {
    const socket = getSocket()
    if (socket?.connected) {
      socket.emit('room:leave', { roomCode })
    }
    clearCurrentRoom(roomCode)
  }, [roomCode])

  useEffect(() => {
    if (!enabled) return

    const socket = connectSocket()
    const playerId = getPlayerId()
    const joinTimeoutsRef: number[] = []

    const goToGame = () => {
      navigatingToGameRef.current = true
      callbacksRef.current.onJoined(roomCode)
    }

    const handleRoomJoined = ({
      room,
      sessionToken,
    }: {
      room: { players?: Player[]; phase?: string; settings?: RoomSettings }
      sessionToken?: string
    }) => {
      joined = true
      if (room.settings) setSettings(room.settings)
      setSessionToken(roomCode, sessionToken)
      // Room active : sera réintégrée automatiquement après une reconnexion
      setCurrentRoom(roomCode)
      setPlayers(room.players || [])
      const myPlayer = room.players?.find((p) => p.id === playerId)
      setIsHost(myPlayer?.isHost ?? false)

      if (room.phase === 'playing') {
        setGameStarted(true)
        gameStartedRef.current = true
        const timeoutId = window.setTimeout(goToGame, TIMING.ROOM_JOIN_DELAY)
        joinTimeoutsRef.push(timeoutId)
      } else {
        callbacksRef.current.onJoinedSuccess?.()
      }
    }

    const handleRoomState = (state: {
      players?: Player[]
      phase?: string
      settings?: RoomSettings
    }) => {
      if (state.settings) setSettings(state.settings)
      const updatedPlayers = state.players || []
      if (Array.isArray(updatedPlayers) && updatedPlayers.length > 0) {
        setPlayers(updatedPlayers)
        const myPlayer = updatedPlayers.find((p) => p.id === playerId)
        setIsHost(myPlayer?.isHost ?? false)
      }
      if (state.phase === 'playing' && !gameStartedRef.current) {
        setGameStarted(true)
        gameStartedRef.current = true
        const timeoutId = window.setTimeout(goToGame, TIMING.ROOM_JOIN_DELAY)
        joinTimeoutsRef.push(timeoutId)
      }
    }

    const handleGameStarted = () => {
      callbacksRef.current.onGameStart?.()
      setGameStarted(true)
      gameStartedRef.current = true
      const timeoutId = window.setTimeout(goToGame, TIMING.ROOM_JOIN_DELAY)
      joinTimeoutsRef.push(timeoutId)
    }

    // Une jonction a abouti : un refus de session qui arrive ensuite vient d'un doublon
    let joined = false
    const handleError = ({ code, message }: { code: string; message: string }) => {
      if (code === 'GAME_ALREADY_STARTED') return
      if (code === 'INVALID_SESSION' && joined) return
      // Retiré pendant une longue absence (téléphone verrouillé) : reprendre une place
      if (code === 'PLAYER_NOT_FOUND') return join()
      callbacksRef.current.onError?.(code, message)
    }

    socket.on('room:joined', handleRoomJoined)
    socket.on('room:rejoined', handleRoomJoined)
    socket.on('room:state', handleRoomState)
    socket.on('game:start', handleGameStarted)
    socket.on('error', handleError)

    // La reconnexion (room:rejoin) est gérée de façon centralisée dans utils/socket.ts
    const join = () => {
      socket.emit('room:join', {
        roomCode,
        playerId,
        playerName: trimmedName,
        playerAvatar: getLocalPlayerAvatar(),
        sessionToken: getSessionToken(roomCode),
        deviceSecret: getDeviceSecret(),
      })
    }
    // Pas encore connecté : attendre la connexion plutôt que mettre l'envoi en file. Un
    // envoi en file survit au nettoyage de l'effet (double effet de StrictMode, nom changé) :
    // les deux room:join partaient ensemble, le second sans jeton, d'où un faux INVALID_SESSION.
    if (socket.connected) join()
    else socket.once('connect', join)

    return () => {
      socket.off('connect', join)
      joinTimeoutsRef.forEach((id) => clearTimeout(id))
      socket.off('room:joined', handleRoomJoined)
      socket.off('room:rejoined', handleRoomJoined)
      socket.off('room:state', handleRoomState)
      socket.off('game:start', handleGameStarted)
      socket.off('error', handleError)
      // Changer de page ne quitte pas le salon : on y revient par la pastille de
      // l'en-tête (`RoomReturn`). Seul « Quitter » le quitte (`leaveRoom`).
    }
  }, [roomCode, trimmedName, enabled, callbacksRef])

  return { players, isHost, settings, gameStarted, leaveRoom }
}

export function useRoomSocketCreate(
  params: Omit<UseRoomSocketCreateParams, 'mode'> & { mode?: 'create' }
): UseRoomSocketCreateResult {
  const {
    categories,
    playerName,
    timeLimit,
    enabled,
    onRoomCreated,
    onError,
    existingRoomCode = null,
    onGameInProgress,
    onHostLost,
  } = params
  const callbacksRef = useLatestRef({ onRoomCreated, onError, onGameInProgress, onHostLost })
  const [roomCode, setRoomCode] = useState<string | null>(null)
  const [shareLink, setShareLink] = useState('')
  const [players, setPlayers] = useState<Player[]>([])
  const [currentPlayerName, setCurrentPlayerName] = useState('')
  const [isConnecting, setIsConnecting] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [roomGone, setRoomGone] = useState(false)
  const roomCodeRef = useRef<string | null>(null)

  const leaveRoom = useCallback(() => {
    const socket = getSocket()
    const code = roomCodeRef.current
    if (socket?.connected && code) {
      socket.emit('room:leave', { roomCode: code })
    }
    clearCurrentRoom(code)
  }, [])

  useEffect(() => {
    if (!enabled) return

    let timeoutId: number | null = null
    const playerId = getPlayerId()

    try {
      const socket = connectSocket()

      const joinExisting = (code: string) => {
        socket.emit('room:join', {
          roomCode: code,
          playerId,
          playerName: playerName || 'Hôte',
          playerAvatar: getLocalPlayerAvatar(),
          sessionToken: getSessionToken(code),
          deviceSecret: getDeviceSecret(),
        })
      }

      const handleConnect = () => {
        // Ne créer qu'un seul salon : si on a déjà un code (création précédente ou effect re-run), ne pas re-émettre
        if (roomCodeRef.current) return
        setIsConnecting(false)
        setError(null)
        if (existingRoomCode) {
          joinExisting(existingRoomCode)
          return
        }
        socket.emit('room:create', {
          playerId,
          playerName: playerName || 'Hôte',
          playerAvatar: getLocalPlayerAvatar(),
          categories,
          defaultTimeLimit: timeLimit,
          deviceSecret: getDeviceSecret(),
        })
      }

      const handleConnectError = () => {
        setIsConnecting(false)
        setError('Impossible de joindre le jeu. Vérifie ta connexion.')
      }

      const handleRoomCreated = ({
        roomCode: code,
        room,
        sessionToken,
      }: {
        roomCode: string
        room: { players?: Player[]; settings?: RoomSettings }
        sessionToken?: string
      }) => {
        setSessionToken(code, sessionToken)
        setRoomCode(code)
        roomCodeRef.current = code
        // Room active : sera réintégrée automatiquement après une reconnexion
        setCurrentRoom(code)
        setPlayers(room.players || [])
        const hostPlayer = room.players?.find((p) => p.isHost)
        if (hostPlayer) {
          setCurrentPlayerName(hostPlayer.name)
        } else {
          const defaultName = playerName || 'Hôte'
          setCurrentPlayerName(defaultName)
        }
        // L'app peut vivre sous un préfixe (/test, à côté d'IozyCore) : le lien
        // le porte, sinon l'invité tombe sur la page d'accueil du site.
        setShareLink(inviteLink(code))
        setIsConnecting(false)
        setError(null)
        callbacksRef.current.onRoomCreated?.(code, room)
      }

      const checkHost = (list?: Player[]) => {
        const me = list?.find((p) => p.id === playerId)
        if (me?.isHost === false) callbacksRef.current.onHostLost?.()
      }

      // Raccroché à un salon existant (rechargement) : même traitement qu'une création
      const handleRoomJoined = ({
        room,
        sessionToken,
      }: {
        room: { players?: Player[]; phase?: string; code?: string; settings?: RoomSettings }
        sessionToken?: string
      }) => {
        const code = existingRoomCode ?? roomCodeRef.current
        if (!code) return
        // Rentré après une longue absence : les réglages affichés ici restent les bons
        if (roomCodeRef.current) setSessionToken(code, sessionToken)
        else handleRoomCreated({ roomCode: code, room, sessionToken })
        checkHost(room.players)
        if (room.phase === 'playing') callbacksRef.current.onGameInProgress?.(code)
      }

      const handleRoomState = (state: { players?: Player[] }) => {
        const updatedPlayers = state.players || []
        if (Array.isArray(updatedPlayers) && updatedPlayers.length > 0) {
          setPlayers(updatedPlayers)
          const myPlayer = updatedPlayers.find((p) => p.id === playerId)
          if (myPlayer) setCurrentPlayerName(myPlayer.name)
          checkHost(updatedPlayers)
        }
      }

      const handleError = ({ code, message }: { code: string; message: string }) => {
        if (code === 'PLAYER_NOT_FOUND' && roomCodeRef.current) {
          joinExisting(roomCodeRef.current)
          return
        }
        // En mode création : ROOM_NOT_FOUND peut arriver après une reconnexion (ex: serveur redémarré)
        if (code === 'ROOM_NOT_FOUND' && existingRoomCode && !roomCodeRef.current) {
          setError('Ce salon n’existe plus. Retourne à l’accueil pour en ouvrir un autre.')
          setRoomGone(true)
        } else if (code === 'ROOM_NOT_FOUND' && roomCodeRef.current) {
          setError(
            'Le salon a été perdu (connexion coupée). Reviens à l’accueil pour en ouvrir un autre.'
          )
          clearCurrentRoom(roomCodeRef.current)
          roomCodeRef.current = null
          setRoomCode(null)
          setRoomGone(true)
        } else {
          setError(message || 'Impossible de joindre le jeu. Vérifie ta connexion.')
        }
        setIsConnecting(false)
        callbacksRef.current.onError?.(code, message)
      }

      socket.on('connect', handleConnect)
      socket.on('connect_error', handleConnectError)
      socket.on('room:created', handleRoomCreated)
      socket.on('room:joined', handleRoomJoined)
      socket.on('room:state', handleRoomState)
      socket.on('error', handleError)

      // La reconnexion (room:rejoin) est gérée de façon centralisée dans utils/socket.ts

      // Si le socket est déjà connecté (ex: navigation depuis une autre page), émettre room:create une seule fois
      if (socket.connected) {
        handleConnect()
      }

      timeoutId = window.setTimeout(() => {
        if (!roomCodeRef.current) {
          // Mise à jour fonctionnelle : ne pas écraser une erreur déjà affichée
          setError((prev) => prev ?? 'Le jeu ne répond pas. Vérifie ta connexion, puis réessaie.')
          setIsConnecting(false)
        }
      }, TIMING.CONNECTION_TIMEOUT)

      return () => {
        if (timeoutId) clearTimeout(timeoutId)
        socket.off('connect', handleConnect)
        socket.off('connect_error', handleConnectError)
        socket.off('room:created', handleRoomCreated)
        socket.off('room:joined', handleRoomJoined)
        socket.off('room:state', handleRoomState)
        socket.off('error', handleError)
        // Ne pas quitter ici : l'effet se ré-exécute quand playerName/categories/etc. changent.
        // On quitte uniquement au démontage (voir effet ci-dessous).
      }
    } catch {
      setError('Impossible de joindre le jeu. Vérifie ta connexion.')
      setIsConnecting(false)
    }
  }, [enabled, categories, playerName, timeLimit, callbacksRef, existingRoomCode])

  // Changer de page ne quitte plus le salon (on y revient par `RoomReturn`) : seul
  // « Quitter » appelle `leaveRoom`.

  return {
    roomCode,
    players,
    shareLink,
    currentPlayerName,
    isConnecting,
    error,
    roomGone,
    leaveRoom,
  }
}
