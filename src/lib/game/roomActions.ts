import { getSocket, clearCurrentRoom } from '@/utils/socket'

/**
 * Actions du joueur sur le salon en cours de partie (game:answer, room:leave).
 * Le serveur valide les réponses et tient les scores : le client ne fait qu'envoyer.
 */

/** Contenu du champ de réponse (une seule réponse par question, la dernière remplace) */
export function submitAnswer(roomCode: string | null, answer: string): void {
  if (!roomCode) return
  getSocket()?.emit('game:answer', { roomCode, answer: answer.trim() })
}

/** Champs à deviner en plus du titre (artiste…) */
export function submitFields(roomCode: string | null, fields: Record<string, string>): void {
  if (!roomCode) return
  getSocket()?.emit('game:answer', { roomCode, fields })
}

/** Quitter le salon côté serveur, puis oublier la room (plus de room:rejoin automatique) */
export function leaveRoom(roomCode: string | null): void {
  if (!roomCode) return
  const socket = getSocket()
  if (socket?.connected) {
    socket.emit('room:leave', { roomCode })
  }
  clearCurrentRoom(roomCode)
}
