import styles from '@/pages/GamePage/ui/end/EndOfGame.module.scss'
import { useEffect } from 'react'
import { Sparkles, Trophy, UserPlus } from 'lucide-react'
import { useAccount, useAccountRefresh } from '@/lib/account/GameAccount'
import type { ProgressGain } from '@/services/accountService'

// Un nouvel onglet : le salon reste ouvert pour la partie suivante
const PROFILE_URL = `${import.meta.env.BASE_URL}profil`

const SLOT_NAMES: Record<ProgressGain['unlocked'][number]['slot'], string> = {
  base: 'Personnage',
  bg: 'Fond',
  frame: 'Cadre',
  accessory: 'Accessoire',
  title: 'Titre',
  skin: 'Peau',
  hair: 'Coiffure',
  hairColor: 'Couleur de cheveux',
  eyes: 'Yeux',
  iris: 'Couleur des yeux',
  outfit: 'Tenue',
  cloth: 'Couleur de tenue',
  headwear: 'Accessoire de tête',
  glasses: 'Lunettes',
  marks: 'Visage',
  companion: 'Compagnon',
  personality: 'Caractère',
  catchphrase: 'Cri de victoire',
  brows: 'Sourcils',
  neck: 'Autour du cou',
  stance: 'Posture',
  mouth: 'Bouche',
  idle: 'Animation au repos',
  cheer: 'Animation de trouvaille',
  aura: 'Effet',
}

/**
 * Ce que la partie a rapporté : expérience, niveau, succès, pièces d'avatar débloquées.
 * Sans compte, une invitation à en créer un (les parties ne comptent pas sans).
 */
export default function ProgressPanel({ gain }: { gain: ProgressGain | null }) {
  const account = useAccount()
  const refresh = useAccountRefresh()

  // Niveau et pièces changent l'en-tête et le Profil : on relit le compte
  useEffect(() => {
    if (gain) void refresh()
  }, [gain, refresh])

  if (!account) {
    return (
      <section className={`iozy-verre ${styles.panel}`} data-testid="progress-invite">
        <header className={styles.panelHeader}>
          <h3 className={styles.panelTitle}>Ta progression</h3>
        </header>
        <p className={styles.progressText}>
          Avec un compte, cette partie t’aurait rapporté de l’expérience et peut-être un succès.
        </p>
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
          Ta progression
        </h3>
        <span className={styles.progressXp}>+{gain.xp} XP</span>
      </header>
      {levelUp ? (
        <p className={styles.progressLevel} role="status">
          <Sparkles size={16} aria-hidden="true" /> Niveau {gain.level} !
        </p>
      ) : (
        <p className={styles.progressText}>Niveau {gain.level}</p>
      )}
      {gain.achievements.length > 0 && (
        <ul className={styles.moments}>
          {gain.achievements.map((a) => (
            <li key={a.id} className={styles.moment}>
              <span className={styles.momentIcon} aria-hidden="true">
                <Trophy size={18} />
              </span>
              <span className={styles.momentText}>
                <strong>Succès : {a.name}</strong>
                <span>{a.description}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
      {gain.unlocked.length > 0 && (
        <p className={styles.progressText}>
          Débloqué :{' '}
          {gain.unlocked
            .map((u) => `${SLOT_NAMES[u.slot]} ${u.emoji ?? `« ${u.label} »`}`)
            .join(', ')}
          .{' '}
          <a href={PROFILE_URL} target="_blank" rel="noreferrer" className={styles.progressInline}>
            Habiller mon avatar
          </a>
        </p>
      )}
    </section>
  )
}
