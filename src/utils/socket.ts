import { io, Socket } from 'socket.io-client'
import { getPlayerId } from '@/utils/playerId'
import { getDeviceSecret } from '@/utils/deviceSecret'
import { getSessionToken } from '@/utils/sessionToken'

/**
 * Où joindre le serveur Socket.IO. Trois cas : une URL explicite (Vercel +
 * serveur hébergé ailleurs), le serveur de dev sur :3001, ou la même origine
 * que la page quand le serveur Node sert aussi le front, sous le même
 * préfixe (ex. /test/socket.io, voir server/index.js).
 */
const getSocketTarget = (): { url: string; path: string } => {
  if (import.meta.env.VITE_SOCKET_URL) {
    return { url: import.meta.env.VITE_SOCKET_URL, path: '/socket.io' }
  }
  if (import.meta.env.DEV) {
    return { url: 'http://localhost:3001', path: '/socket.io' }
  }
  return { url: window.location.origin, path: `${import.meta.env.BASE_URL}socket.io` }
}

let socket: Socket | null = null

// Vrai dès que le socket courant a été connecté au moins une fois :
// tout `connect` suivant est une reconnexion
let hasConnectedOnce = false

// Room active côté client (création, jonction ou partie en cours).
// Sert à émettre `room:rejoin` automatiquement après une reconnexion.
let currentRoomCode: string | null = null

/**
 * Définit la room active. Appelé à la création, à la jonction et au chargement d'une partie.
 */
export const setCurrentRoom = (roomCode: string | null): void => {
  currentRoomCode = roomCode
}

/**
 * Oublie la room active. Si `roomCode` est fourni, n'efface que si c'est bien la room courante
 * (évite qu'un démontage tardif efface la room d'un écran plus récent).
 */
export const clearCurrentRoom = (roomCode?: string | null): void => {
  if (roomCode === undefined || roomCode === null || roomCode === currentRoomCode) {
    currentRoomCode = null
  }
}

export const getCurrentRoom = (): string | null => currentRoomCode

/**
 * Reconnexion : toujours réintégrer la room, même si le socket.id est conservé
 * (connectionStateRecovery), car le serveur a mis socketId = null sur le joueur. En tête du
 * tampon : ce que le joueur a fait pendant la coupure (réglages, chat, pause…) part tout seul
 * avant l'événement `connect`, et serait refusé à qui n'est pas encore revenu.
 */
const rejoinFirst = (s: Socket) => {
  // Reste d'une tentative qui n'a pas abouti
  s.sendBuffer = s.sendBuffer.filter((packet) => packet.data[0] !== 'room:rejoin')
  if (!hasConnectedOnce || !currentRoomCode) return
  s.emit('room:rejoin', {
    roomCode: currentRoomCode,
    playerId: getPlayerId(),
    sessionToken: getSessionToken(currentRoomCode),
    deviceSecret: getDeviceSecret(),
  })
  const rejoin = s.sendBuffer.pop()
  if (rejoin) s.sendBuffer.unshift(rejoin)
}

/**
 * Retourne le socket singleton, en le créant si nécessaire. Idempotent : une instance existante
 * (connectée ou en cours de connexion) est toujours réutilisée.
 */
export const connectSocket = (): Socket => {
  if (socket) {
    // Socket déconnecté manuellement (disconnect()) : il ne se reconnecte pas tout seul
    if (!socket.connected && !socket.active) {
      socket.connect()
    }
    return socket
  }

  hasConnectedOnce = false
  const { url: socketUrl, path: socketPath } = getSocketTarget()
  const s = io(socketUrl, {
    path: socketPath,
    transports: ['websocket', 'polling'],
    // Le cookie de session du compte accompagne la poignée de main (voir lib/account)
    withCredentials: true,
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 5000,
    randomizationFactor: 0.5,
    timeout: 20000,
    auth: {},
  })
  socket = s

  s.io.on('open', () => rejoinFirst(s))

  s.on('connect', () => {
    console.log('[Socket] Connecté au serveur:', s.id, hasConnectedOnce ? '(reconnexion)' : '')
    hasConnectedOnce = true
  })

  s.on('disconnect', (reason) => {
    console.log('[Socket] Déconnecté du serveur:', reason)

    if (reason === 'io server disconnect') {
      s.connect()
    }
  })

  s.on('error', (error) => {
    console.error('[Socket] Erreur:', error)
  })

  // Les événements de reconnexion sont émis par le Manager, pas par le Socket
  s.io.on('reconnect_attempt', (attemptNumber) => {
    console.log(`[Socket] Tentative de reconnexion #${attemptNumber}`)
  })

  s.io.on('reconnect_error', (error) => {
    console.error('[Socket] Erreur de reconnexion:', error)
  })

  s.io.on('reconnect_failed', () => {
    console.error('[Socket] Échec de la reconnexion après toutes les tentatives')
  })

  return s
}

/**
 * Renoue la connexion ouverte : le serveur lit le cookie du compte à la poignée de main, il
 * faut donc la refaire après une connexion ou une déconnexion. Le salon reprend tout seul.
 */
export const reconnectSocket = (): void => {
  socket?.disconnect().connect()
}

export const getSocket = (): Socket | null => {
  return socket
}
