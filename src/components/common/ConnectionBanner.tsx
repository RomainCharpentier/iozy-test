import { useEffect, useState } from 'react'
import { connectSocket } from '@/utils/socket'
import styles from '@/components/common/ConnectionBanner.module.scss'

/** Coupure réseau, dans le salon comme en partie : se pose par-dessus, ne décale rien */
export default function ConnectionBanner() {
  const [lost, setLost] = useState(false)
  useEffect(() => {
    const socket = connectSocket()
    const onLost = () => setLost(true)
    const onBack = () => setLost(false)
    socket.on('disconnect', onLost)
    socket.on('connect', onBack)
    return () => {
      socket.off('disconnect', onLost)
      socket.off('connect', onBack)
    }
  }, [])
  if (!lost) return null
  return (
    <div className={styles.banner} role="status" data-testid="connection-lost">
      Connexion perdue · reconnexion…
    </div>
  )
}
