import styles from '@/pages/HomePage/PlayerStrip.module.scss'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Gift } from 'lucide-react'
import PlayerAvatar from '@/components/common/PlayerAvatar'
import { useAccount } from '@/lib/account/GameAccount'
import { loadProgress, type AccountProgress } from '@/services/accountService'

/**
 * Le joueur en haut de l'accueil : niveau, barre d'expérience jusqu'au suivant, paquets à
 * ouvrir. Sans compte, l'« Invité » et l'entrée vers le Profil.
 */
export default function PlayerStrip() {
  const account = useAccount()
  const [progress, setProgress] = useState<AccountProgress | null>(null)

  useEffect(() => {
    if (!account) return
    let alive = true
    loadProgress()
      .then((p) => alive && setProgress(p))
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [account])

  if (!account) {
    return (
      <Link to="/profil" className={`iozy-verre ${styles.strip}`} data-testid="player-strip">
        <PlayerAvatar className={styles.avatar} look={null} />
        <span className={styles.info}>
          <span className={styles.name}>Invité</span>
          <span className={styles.meta}>Créer un compte</span>
        </span>
      </Link>
    )
  }

  const level = progress?.level ?? account.level
  const ratio = progress
    ? Math.min(1, (progress.xp - progress.from) / Math.max(1, progress.to - progress.from))
    : 0
  const packs = progress?.packs.available ?? 0

  return (
    <Link to="/profil" className={`iozy-verre ${styles.strip}`} data-testid="player-strip">
      <PlayerAvatar className={styles.avatar} look={account.look} />
      <span className={styles.info}>
        <span className={styles.name}>{account.pseudo}</span>
        <span className={styles.meta}>Niveau {level}</span>
        <span
          className={styles.bar}
          role="progressbar"
          aria-label={`Vers le niveau ${level + 1}`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(ratio * 100)}
        >
          <span className={styles.fill} style={{ width: `${ratio * 100}%` }} />
        </span>
      </span>
      {packs > 0 && (
        <span
          className={styles.packs}
          aria-label={`${packs} paquet${packs > 1 ? 's' : ''} à ouvrir`}
        >
          <Gift size={16} aria-hidden="true" />
          {packs}
        </span>
      )}
    </Link>
  )
}
