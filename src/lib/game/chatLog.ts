/**
 * Le fil du chat d'un salon, gardé hors des écrans : il commence au salon et continue
 * en partie (le salon puis la partie sont deux composants, l'historique ne doit pas
 * repartir de zéro au lancement). Un seul écouteur socket, posé par `followRoomChat`.
 */
import { useSyncExternalStore } from 'react'
import { getSocket } from '@/utils/socket'
import { CHAT_LOG_MAX } from '@/lib/game/liveFeel'

export interface ChatMessage {
  seq: number
  playerId: string
  text: string
}

const EMPTY: ChatMessage[] = []
let followed: string | null = null
let log: ChatMessage[] = EMPTY
let seq = 0
const listeners = new Set<() => void>()
let detach: (() => void) | null = null

function emit() {
  listeners.forEach((listener) => listener())
}

/** Ajoute un message au fil du salon suivi (exporté pour les tests) */
export function pushChatMessage(playerId: unknown, text: unknown): ChatMessage | null {
  if (typeof playerId !== 'string' || typeof text !== 'string' || !text) return null
  seq += 1
  const message = { seq, playerId, text }
  log = [...log, message].slice(-CHAT_LOG_MAX)
  emit()
  return message
}

/** Écoute le chat de ce salon ; un autre salon repart d'un fil vide */
export function followRoomChat(roomCode: string | null): void {
  if (!roomCode || roomCode === followed) return
  const socket = getSocket()
  if (!socket) return // pas encore connecté : le prochain appel posera l'écouteur
  detach?.()
  followed = roomCode
  log = EMPTY
  emit()
  const onChat = ({ playerId, text }: { playerId: string; text: string }) =>
    pushChatMessage(playerId, text)
  socket.on('game:chat', onChat)
  detach = () => socket.off('game:chat', onChat)
}

/** Oublie le salon (départ volontaire) */
export function forgetRoomChat(): void {
  detach?.()
  detach = null
  followed = null
  log = EMPTY
  emit()
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
const read = () => log

/** Le fil du salon suivi */
export function useChatLog(): ChatMessage[] {
  return useSyncExternalStore(subscribe, read, read)
}
