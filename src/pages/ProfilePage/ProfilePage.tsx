import styles from '@/pages/ProfilePage/Profile.module.scss'
import ds from '@/styles/shared/DesignSystem.module.scss'
import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { LogIn, LogOut, UserPlus } from 'lucide-react'
import { toast } from 'sonner'
import SectionHeader from '@/components/common/SectionHeader'
import EveningsPage from '@/pages/EveningsPage/EveningsPage'
import { useAccount, useAccountActions } from '@/lib/account/GameAccount'
import { settingsService } from '@/services/settingsService'
import {
  accountErrorOf,
  checkSignup,
  loadProgress,
  PASSWORD_MIN,
  PSEUDO_MAX,
  type AccountError,
  type AccountProgress,
  type ChibiChoice,
  type LookSlot,
} from '@/services/accountService'
import { getLocalPlayerAvatar } from '@/utils/playerAvatar'
import PlayerAvatar from '@/components/common/PlayerAvatar'
import ProgressSection from '@/pages/ProfilePage/ui/ProgressSection'
import DecorWorkshop from '@/pages/ProfilePage/ui/DecorWorkshop'
import ChibiPicker from '@/pages/ProfilePage/ui/ChibiPicker'
import CharacterWorkshop from '@/pages/ProfilePage/ui/CharacterWorkshop'
import {
  DEFAULT_CHARACTER,
  GUEST_CHARACTER,
  type CharacterSpec,
} from '@/components/character/parts'

type Mode = 'login' | 'signup'

/** Se connecter ou créer un compte : pseudo et mot de passe, rien d'autre */
function AccountForm() {
  const { login, signup } = useAccountActions()
  const [mode, setMode] = useState<Mode>('signup')
  const [pseudo, setPseudo] = useState(() => settingsService.getSetting('username') || '')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<AccountError | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const local = mode === 'signup' ? checkSignup(pseudo, password) : null
    if (local) {
      setError(local)
      return
    }
    setBusy(true)
    setError(null)
    try {
      const account =
        mode === 'signup'
          ? await signup(pseudo, password, getLocalPlayerAvatar())
          : await login(pseudo, password)
      toast.success(
        mode === 'signup'
          ? `Compte créé. Bienvenue ${account.pseudo} !`
          : `Content de te revoir, ${account.pseudo}.`
      )
    } catch (caught) {
      setError(accountErrorOf(caught))
      setPassword('')
    } finally {
      setBusy(false)
    }
  }

  const switchTo = (next: Mode) => {
    setMode(next)
    setError(null)
  }

  return (
    <section className={`${ds.card} ${styles.card}`} aria-labelledby="profile-account">
      <SectionHeader
        title={<span id="profile-account">Ton compte</span>}
        subtitle="Facultatif : ton pseudo, ton personnage et tes parties te suivent sur tous tes appareils."
      />
      <p className={styles.pitch} data-testid="account-pitch">
        Sans compte, tu joues avec l’avatar « Invité », le même pour tous. Avec un compte, tu
        composes ton personnage et chaque partie rapporte de l’expérience : monte de niveau,
        décroche des succès et débloque coiffures, tenues, accessoires, compagnons, cris de victoire
        et titres.
      </p>
      <div className={styles.modes} role="tablist" aria-label="Compte">
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'signup'}
          className={`${ds.chip} ${mode === 'signup' ? ds.chipActive : ''}`}
          onClick={() => switchTo('signup')}
        >
          Créer un compte
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'login'}
          className={`${ds.chip} ${mode === 'login' ? ds.chipActive : ''}`}
          onClick={() => switchTo('login')}
        >
          J’ai déjà un compte
        </button>
      </div>
      <form className={styles.form} onSubmit={submit} noValidate data-testid="account-form">
        <label className={styles.field}>
          <span className={styles.label}>Pseudo</span>
          <input
            className={ds.input}
            value={pseudo}
            onChange={(e) => setPseudo(e.target.value)}
            maxLength={PSEUDO_MAX}
            autoComplete="username"
            aria-invalid={error?.field === 'pseudo' || undefined}
            required
          />
        </label>
        <label className={styles.field}>
          <span className={styles.label}>Mot de passe</span>
          <input
            className={ds.input}
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
            aria-invalid={error?.field === 'password' || undefined}
            aria-describedby="profile-password-hint"
            required
          />
          <span id="profile-password-hint" className={styles.hint}>
            {mode === 'signup' ? `Au moins ${PASSWORD_MIN} caractères.` : ' '}
          </span>
        </label>
        {error && (
          <p className={styles.error} role="alert" data-testid="account-error">
            {error.message}
          </p>
        )}
        <button type="submit" className={`${ds.btn} ${ds.btnPrimary}`} disabled={busy}>
          {mode === 'signup' ? (
            <UserPlus size={16} aria-hidden="true" />
          ) : (
            <LogIn size={16} aria-hidden="true" />
          )}
          {mode === 'signup' ? 'Créer mon compte' : 'Me connecter'}
        </button>
      </form>
    </section>
  )
}

/**
 * `/profil` : qui tu es dans le jeu. Avec un compte, ton personnage 2D à composer et ta
 * progression ; sans compte, l'avatar « Invité » (fixe) et de quoi créer un compte. Puis « Mes parties ».
 */
export default function ProfilePage() {
  const account = useAccount()
  const { update, logout } = useAccountActions()
  const [progress, setProgress] = useState<AccountProgress | null>(null)

  // La progression du compte : relue à chaque changement du compte (look, partie)
  useEffect(() => {
    if (!account) {
      setProgress(null)
      return
    }
    let alive = true
    loadProgress()
      .then((next) => {
        if (alive) setProgress(next)
      })
      .catch(() => {
        if (alive) setProgress(null)
      })
    return () => {
      alive = false
    }
  }, [account])

  useEffect(() => {
    document.title = 'Profil · IozyTest'
  }, [])

  const pickLook = async (slot: LookSlot, id: string) => {
    try {
      await update({ look: { [slot]: id } })
    } catch (caught) {
      toast.error(accountErrorOf(caught).message)
    }
  }

  const saveCharacter = async (spec: CharacterSpec) => {
    try {
      await update({ look: { character: spec } })
      toast.success('Personnage enregistré.')
      return true
    } catch (caught) {
      toast.error(accountErrorOf(caught).message)
      return false
    }
  }

  const pickChibi = async (chibi: ChibiChoice | null) => {
    try {
      await update({ look: { chibi } })
    } catch (caught) {
      toast.error(accountErrorOf(caught).message)
    }
  }

  const signOut = async () => {
    try {
      await logout()
      toast.success('Tu es déconnecté. Tes parties restent sur ton compte.')
    } catch {
      toast.error('Impossible de te déconnecter pour l’instant.')
    }
  }

  // Un compte a toujours un personnage (le serveur en tire un de son id) ; un invité, l'avatar « Invité »
  const myCharacter = account ? (account.look?.character ?? DEFAULT_CHARACTER) : GUEST_CHARACTER

  return (
    <div className={styles.page}>
      <header className={styles.identity}>
        <PlayerAvatar
          className={styles.bigAvatar}
          look={{
            bg: account?.look?.bg ?? 'aucun',
            frame: account?.look?.frame ?? 'aucun',
            accessory: null,
            title: null,
            character: myCharacter,
            chibi: account?.look?.chibi ?? null,
          }}
        />
        <div>
          <h1 className={styles.name}>
            {account?.pseudo || settingsService.getSetting('username').trim() || 'Joueur sans nom'}
          </h1>
          {account?.look?.title && <p className={styles.lookTitle}>{account.look.title}</p>}
          <p className={styles.status} data-testid="profile-status">
            {account
              ? 'Connecté à ton compte IozyTest'
              : 'Sans compte : avatar « Invité », le même pour tous'}
          </p>
        </div>
        {account && (
          <button
            type="button"
            className={`${ds.btn} ${ds.btnSecondary} ${styles.signOut}`}
            onClick={signOut}
          >
            <LogOut size={16} aria-hidden="true" />
            Se déconnecter
          </button>
        )}
      </header>

      {account && progress?.chibi && (
        <section className={`${ds.card} ${styles.card}`} aria-labelledby="profile-chibi">
          <SectionHeader
            title={<span id="profile-chibi">Ton avatar chibi</span>}
            subtitle="En test : il remplace ton personnage partout où tu t’affiches. Images de travail, pas les illustrations finales."
          />
          <ChibiPicker
            catalog={progress.chibi}
            current={account.look?.chibi ?? null}
            onPick={pickChibi}
          />
        </section>
      )}

      {account && progress?.character && (
        <section className={`${ds.card} ${styles.card}`} aria-labelledby="profile-character">
          <SectionHeader
            title={<span id="profile-character">Ton personnage</span>}
            subtitle="Il te représente en partie : dans la liste, sur scène et sur le podium. Joue pour débloquer le reste."
          />
          <CharacterWorkshop
            catalog={progress.character}
            level={progress.level}
            current={account.look?.character ?? null}
            fallback={myCharacter}
            onSave={saveCharacter}
            decor={
              <DecorWorkshop
                progress={progress}
                character={myCharacter}
                onPickLook={(slot, id) => void pickLook(slot, id)}
              />
            }
          />
        </section>
      )}

      {account && progress && <ProgressSection progress={progress} />}

      {!account && <AccountForm />}

      <EveningsPage embedded />
    </div>
  )
}
