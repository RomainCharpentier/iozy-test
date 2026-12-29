import type { ReactNode } from 'react'
import styles from '@/components/common/LobbyBar.module.scss'

/** La barre du salon : la durée et les réglages, ou la partie qui attend, puis l'action à droite */
export default function LobbyBar({
  children,
  note,
  action,
  chat,
}: {
  children: ReactNode
  /** Ce qui empêche de lancer */
  note?: string | null
  action: ReactNode
  /** Le chat replié, au bout */
  chat?: ReactNode
}) {
  return (
    <div className={styles.bar} data-testid="lobby-bar">
      <div className={styles.left}>{children}</div>
      {action && (
        <div className={styles.action}>
          {note && (
            <p className={styles.note} role="status">
              {note}
            </p>
          )}
          {action}
        </div>
      )}
      {chat}
    </div>
  )
}
