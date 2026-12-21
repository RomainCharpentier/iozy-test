import ds from '@/styles/shared/DesignSystem.module.scss'
import styles from '@/pages/RoomCreatorPage/ui/RoomConnectingState.module.scss'
import { ArrowLeft, Play, PlugZap, RefreshCw } from 'lucide-react'
import EmptyState from '@/components/common/EmptyState'

interface RoomConnectingStateProps {
  isConnecting: boolean
  error: string | null
  /** Salon disparu : on renvoie jouer, réessayer rouvrirait la même erreur */
  roomGone?: boolean
  onBack: () => void
}

export default function RoomConnectingState({
  isConnecting,
  error,
  roomGone = false,
  onBack,
}: RoomConnectingStateProps) {
  if (error) {
    return (
      <div className={styles.container}>
        <EmptyState
          icon={PlugZap}
          title="Le salon n’a pas pu s’ouvrir"
          detail={
            <>
              {error}
              {/* Aide de développeur : jamais montrée à un joueur */}
              {import.meta.env.DEV && (
                <>
                  <br />
                  Pour le démarrer en local : <code>npm run dev:server</code>
                </>
              )}
            </>
          }
          action={
            roomGone ? (
              <button type="button" className={`${ds.btn} ${ds.btnPrimary}`} onClick={onBack}>
                <Play size={15} aria-hidden="true" />
                Jouer
              </button>
            ) : (
              <>
                <button
                  type="button"
                  className={`${ds.btn} ${ds.btnPrimary}`}
                  onClick={() => window.location.reload()}
                >
                  <RefreshCw size={15} aria-hidden="true" />
                  Réessayer
                </button>
                <button type="button" className={`${ds.btn} ${ds.btnTertiary}`} onClick={onBack}>
                  <ArrowLeft size={15} aria-hidden="true" />
                  Jouer
                </button>
              </>
            )
          }
        />
      </div>
    )
  }

  return (
    <div className={styles.container} role="status">
      <div className={styles.spinner} aria-hidden="true" />
      <p className={styles.title}>Création du salon…</p>
      {isConnecting && <p className={ds.textSecondary}>Connexion au serveur</p>}
    </div>
  )
}
