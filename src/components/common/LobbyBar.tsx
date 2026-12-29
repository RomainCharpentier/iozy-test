import type { ReactNode } from 'react'
import styles from '@/components/common/LobbyBar.module.scss'

/** La barre du salon, toujours à l'écran : l'état ou les réglages à gauche, l'action à droite */
export default function LobbyBar({
  children,
  note,
  action,
}: {
  children: ReactNode
  /** Ce qui empêche de lancer */
  note?: string | null
  action: ReactNode
}) {
  return (
    <div className={styles.bar} data-testid="lobby-bar">
      {note && (
        <p className={styles.note} role="status">
          {note}
        </p>
      )}
      <div className={styles.left}>{children}</div>
      <div className={styles.action}>{action}</div>
    </div>
  )
}
