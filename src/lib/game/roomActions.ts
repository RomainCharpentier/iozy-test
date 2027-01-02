import { getSocket, clearCurrentRoom } from '@/utils/socket'

/**
 * Actions du joueur sur le salon en cours de partie (game:answer, room:leave).
 * Le serveur valide les réponses et tient les scores : le client ne fait qu'envoyer.
 */

/**
 * Contenu du champ de réponse (une seule réponse par question, la dernière remplace).
 * `questionIndex` et `extract` (sa clé) : renvoyée après une coupure, elle ne compte ni pour
 * l'extrait suivant ni pour celui de même rang d'une autre partie.
 */
export function submitAnswer(
  roomCode: string | null,
  questionIndex: number,
  extract: string | undefined,
  answer: string
): void {
  if (!roomCode) return
  getSocket()?.emit('game:answer', { roomCode, questionIndex, extract, answer: answer.trim() })
}

/** Champs à deviner en plus du titre (artiste…) */
export function submitFields(
  roomCode: string | null,
  questionIndex: number,
  extract: string | undefined,
  fields: Record<string, string>
): void {
  if (!roomCode) return
  getSocket()?.emit('game:answer', { roomCode, questionIndex, extract, fields })
}

/** L'extrait courant ne se lit pas chez ce joueur : « À vérifier » le saura (A-08) */
export function reportMediaError(roomCode: string | null, questionIndex: number): void {
  if (!roomCode) return
  getSocket()?.emit('game:media-error', { roomCode, questionIndex })
}

/**
 * « Signaler » (éditeurs et admins) : l'extrait ira aux « Signalés » de la Bibliothèque, avec ce
 * qui est faux (`answer`, `sound` ou un champ) et sa correction
 */
export function flagExtract(
  roomCode: string,
  questionIndex: number,
  fault?: string,
  value?: string
): void {
  getSocket()?.emit('game:flag-extract', { roomCode, questionIndex, fault, value })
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
