import { useCallback, useEffect, useState } from 'react'
import { getSocket } from '@/utils/socket'

/** Les danses du salon : combien chaque joueur en a lancé, et de quoi lancer la sienne */
export function useRoomDances(roomCode: string | null) {
  const [dances, setDances] = useState<Record<string, number>>({})

  useEffect(() => {
    const socket = roomCode ? getSocket() : null
    if (!socket) return
    const onDance = ({ playerId, count }: { playerId: string; count: number }) =>
      setDances((prev) => ({ ...prev, [playerId]: count }))
    socket.on('room:dance', onDance)
    return () => {
      socket.off('room:dance', onDance)
    }
  }, [roomCode])

  const dance = useCallback(() => {
    if (roomCode) getSocket()?.emit('room:dance', { roomCode })
  }, [roomCode])

  return { dances, dance }
}
