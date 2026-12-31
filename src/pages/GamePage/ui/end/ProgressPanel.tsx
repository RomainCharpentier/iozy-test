import styles from '@/pages/GamePage/ui/end/EndOfGame.module.scss'
import { useEffect, useState } from 'react'
import { Package, Trophy, UserPlus } from 'lucide-react'
import { toast } from 'sonner'
import { useAccount, useAccountActions, useAccountRefresh } from '@/lib/account/GameAccount'
import { soundManager } from '@/utils/sounds'
import PackOpening from '@/pages/ProfilePage/ui/PackOpening'
import {
  accountErrorOf,
  loadProgress,
  lookOfPiece,
  openPack,
  type AccountProgress,
  type PackPiece,
  type ProgressGain,
} from '@/services/accountService'

// Un nouvel onglet : le salon reste ouvert pour la partie suivante
const PROFILE_URL = `${import.meta.env.BASE_URL}profil`

/**
 * Ce que la partie a rapporté : expérience, niveau, succès, paquets gagnés.
 * Sans compte, une invitation à en créer un (les parties ne comptent pas sans).
 */
export default function ProgressPanel({ gain }: { gain: ProgressGain | null }) {
  const account = useAccount()
  const refresh = useAccountRefresh()

  // Niveau et paquets changent l'en-tête et le Profil : on relit le compte
  const [progress, setProgress] = useState<AccountProgress | null>(null)
  useEffect(() => {
    if (!gain) return
    void refresh()
    // Sans réponse, la barre reste vide : le niveau et les points gagnés sont déjà écrits
    loadProgress().then(setProgress, () => {})
  }, [gain, refresh])

  // Après la fanfare du podium, pas dessus
  useEffect(() => {
    if (!gain) return
    if (gain.level > gain.levelBefore) soundManager.play('level', 1.8)
    else if (gain.achievements.length > 0) soundManager.play('achievement', 1.8)
  }, [gain])

  if (!account) {
    return (
      <section className={`iozy-verre ${styles.panel}`} data-testid="progress-invite">
        <header className={styles.panelHeader}>
          <h3 className={styles.panelTitle}>Ta progression</h3>
        </header>
        <a href={PROFILE_URL} target="_blank" rel="noreferrer" className={styles.progressLink}>
          <UserPlus size={16} aria-hidden="true" />
          Créer mon compte
        </a>
      </section>
    )
  }

  if (!gain) {
    return (
      <section className={`iozy-verre ${styles.panel}`} aria-busy="true">
        <header className={styles.panelHeader}>
          <h3 className={styles.panelTitle}>Ta progression</h3>
        </header>
        <p className={styles.progressText}>On fait les comptes…</p>
      </section>
    )
  }

  const levelUp = gain.level > gain.levelBefore
  return (
    <section
      className={`iozy-verre ${styles.panel}`}
      aria-labelledby="progress-title"
      data-testid="progress-gain"
    >
      <header className={styles.panelHeader}>
        <h3 id="progress-title" className={styles.panelTitle}>
          Niveau {gain.level}
          {levelUp && ' !'}
        </h3>
        <span className={styles.progressXp}>+{gain.xp} XP</span>
      </header>
      {levelUp && (
        <span className="iozy-sr-only" role="status">
          Niveau {gain.level} atteint
        </span>
      )}
      <span className={styles.progressBar} aria-hidden="true">
        <span
          style={{
            width: `${progress ? (100 * (progress.xp - progress.from)) / (progress.to - progress.from) : 0}%`,
          }}
        />
      </span>
      {(gain.achievements.length > 0 || gain.packs > 0) && (
        <ul className={styles.moments}>
          {gain.achievements.map((a) => (
            <li key={a.id} className={styles.moment} data-kind="achievement" title={a.description}>
              <span className={styles.momentIcon} aria-hidden="true">
                <Trophy size={18} />
              </span>
              <span className={styles.momentText}>
                <strong>{a.name}</strong>
                <span>Succès débloqué</span>
              </span>
            </li>
          ))}
          <Packs won={gain.packs} progress={progress} onProgress={setProgress} />
        </ul>
      )}
    </section>
  )
}

/** Les paquets s'ouvrent ici même, sans quitter le salon */
function Packs({
  won,
  progress,
  onProgress,
}: {
  won: number
  progress: AccountProgress | null
  onProgress: (progress: AccountProgress) => void
}) {
  const account = useAccount()
  const { update } = useAccountActions()
  const [pieces, setPieces] = useState<PackPiece[] | null>(null)
  const [busy, setBusy] = useState(false)
  const left = progress?.packs?.available ?? won

  const open = async () => {
    setBusy(true)
    try {
      const opened = await openPack()
      onProgress(opened.progress)
      setPieces(opened.pieces)
    } catch (caught) {
      toast.error(accountErrorOf(caught).message)
    } finally {
      setBusy(false)
    }
  }

  const wear = (piece: PackPiece) => {
    soundManager.play('wear')
    setPieces(null)
    update({ look: lookOfPiece(piece) }).catch((caught) =>
      toast.error(accountErrorOf(caught).message)
    )
  }

  return (
    <>
      {left > 0 && (
        <li className={styles.moment} data-kind="pack" data-testid="progress-packs">
          <span className={styles.momentIcon} aria-hidden="true">
            <Package size={18} />
          </span>
          <span className={styles.momentText}>
            <strong>
              {left} paquet{left > 1 ? 's' : ''} à ouvrir
            </strong>
          </span>
          <button
            type="button"
            className={styles.open}
            aria-label="Ouvrir un paquet"
            disabled={busy}
            onClick={() => void open()}
          >
            Ouvrir
          </button>
        </li>
      )}
      <PackOpening
        pieces={pieces}
        chibi={account?.look?.chibi ?? { avatar: 'orbit-7', palette: 'origin' }}
        remaining={left}
        opening={busy}
        onOpenNext={() => void open()}
        onWear={wear}
        onClose={() => setPieces(null)}
      />
    </>
  )
}
