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
  type LookSlot,
} from '@/services/accountService'
import { DEFAULT_AVATAR, isAvatarChoice } from '@/utils/playerAvatar'
import AvatarPicker from '@/components/common/AvatarPicker'
import PlayerAvatar from '@/components/common/PlayerAvatar'
import ProgressSection from '@/pages/ProfilePage/ui/ProgressSection'
import AvatarWorkshop from '@/pages/ProfilePage/ui/AvatarWorkshop'
import CharacterWorkshop from '@/pages/ProfilePage/ui/CharacterWorkshop'
import type { CharacterSpec } from '@/components/character/parts'

type Mode = 'login' | 'signup'

/** Se connecter ou créer un compte : pseudo et mot de passe, rien d'autre */
function AccountForm({ avatar }: { avatar: string }) {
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
        mode === 'signup' ? await signup(pseudo, password, avatar) : await login(pseudo, password)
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
        subtitle="Facultatif : ton pseudo, ton avatar et tes parties te suivent sur tous tes appareils."
      />
      <p className={styles.pitch} data-testid="account-pitch">
        Avec un compte, chaque partie rapporte de l’expérience : monte de niveau, décroche des
        succès et débloque de quoi habiller ton personnage : coiffures, couleurs, tenues, accessoires, titres.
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
            {mode === 'signup' ? `Au moins ${PASSWORD_MIN} caractères.` : ' '}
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
 * `/profil` : qui tu es dans le jeu. Ton nom et ton avatar (avec ou sans compte),
 * le compte (créer, se connecter, se déconnecter) et « Mes parties ».
 */
export default function ProfilePage() {
  const account = useAccount()
  const { update, logout } = useAccountActions()
  const [name, setName] = useState(() => account?.pseudo ?? settingsService.getSetting('username'))
  const [avatar, setAvatar] = useState(() => {
    const current = account?.avatar ?? settingsService.getSetting('avatar')
    return isAvatarChoice(current) ? current : DEFAULT_AVATAR
  })
  const [nameError, setNameError] = useState<string | null>(null)
  const [progress, setProgress] = useState<AccountProgress | null>(null)

  // La progression du compte : relue à chaque changement du compte (look, avatar, partie)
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

  // Connexion ou déconnexion : la page reprend le nom et l'avatar qui valent
  useEffect(() => {
    setName(account?.pseudo ?? settingsService.getSetting('username'))
    const current = account?.avatar ?? settingsService.getSetting('avatar')
    setAvatar(isAvatarChoice(current) ? current : DEFAULT_AVATAR)
    setNameError(null)
  }, [account])

  const pickAvatar = async (emoji: string) => {
    const previous = avatar
    setAvatar(emoji)
    if (!account) {
      settingsService.updateSetting('avatar', emoji)
      return
    }
    try {
      await update({ avatar: emoji })
    } catch (caught) {
      setAvatar(previous)
      toast.error(accountErrorOf(caught).message)
    }
  }

  const pickLook = async (slot: LookSlot, id: string) => {
    try {
      await update({ look: { [slot]: id } })
    } catch (caught) {
      toast.error(accountErrorOf(caught).message)
    }
  }

  const saveCharacter = async (spec: CharacterSpec | null) => {
    try {
      await update({ look: { character: spec } })
      toast.success(spec ? 'Personnage enregistré.' : 'Ton emoji est de retour.')
      return true
    } catch (caught) {
      toast.error(accountErrorOf(caught).message)
      return false
    }
  }

  const saveName = async () => {
    const trimmed = name.trim()
    if (!account) {
      settingsService.updateSetting('username', trimmed)
      return
    }
    if (trimmed === account.pseudo) return
    try {
      await update({ pseudo: trimmed })
      setNameError(null)
      toast.success('Pseudo enregistré.')
    } catch (caught) {
      setNameError(accountErrorOf(caught).message)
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

  return (
    <div className={styles.page}>
      <header className={styles.identity}>
        <PlayerAvatar
          className={styles.bigAvatar}
          avatar={avatar}
          name={account?.pseudo || name}
          look={account?.look}
        />
        <div>
          <h1 className={styles.name}>{account?.pseudo || name.trim() || 'Joueur sans nom'}</h1>
          {account?.look?.title && <p className={styles.lookTitle}>{account.look.title}</p>}
          <p className={styles.status} data-testid="profile-status">
            {account
              ? 'Connecté à ton compte IozyTest'
              : 'Sans compte : tout reste sur cet appareil'}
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

      {account && progress?.character && (
        <section className={`${ds.card} ${styles.card}`} aria-labelledby="profile-character">
          <SectionHeader
            title={<span id="profile-character">Ton personnage</span>}
            subtitle={
              account.look?.character
                ? 'Il te représente en partie : dans la liste, sur scène et sur le podium.'
                : 'Habille-le, puis adopte-le : il remplacera ton emoji en partie.'
            }
          />
          <CharacterWorkshop
            progress={progress}
            current={account.look?.character ?? null}
            onSave={saveCharacter}
          />
        </section>
      )}

      <section className={`${ds.card} ${styles.card}`} aria-labelledby="profile-me">
        <SectionHeader
          title={<span id="profile-me">Ton nom et ton avatar</span>}
          subtitle={
            account
              ? 'Ce que les autres voient en partie, enregistré sur ton compte.'
              : 'Ce que les autres voient en partie, gardé sur cet appareil.'
          }
        />
        <form
          className={styles.field}
          onSubmit={(e) => {
            e.preventDefault()
            void saveName()
          }}
        >
          <label className={styles.label} htmlFor="profile-name">
            {account ? 'Pseudo' : 'Nom de joueur'}
          </label>
          <div className={styles.inline}>
            <input
              id="profile-name"
              className={ds.input}
              value={name}
              maxLength={PSEUDO_MAX}
              onChange={(e) => setName(e.target.value)}
              onBlur={() => {
                if (!account) void saveName()
              }}
              placeholder="Ton nom"
              aria-invalid={nameError ? true : undefined}
            />
            {account && (
              <button
                type="submit"
                className={`${ds.btn} ${ds.btnSecondary}`}
                disabled={name.trim() === account.pseudo}
              >
                Enregistrer
              </button>
            )}
          </div>
          {nameError && (
            <p className={styles.error} role="alert">
              {nameError}
            </p>
          )}
        </form>
        {account && progress ? (
          <AvatarWorkshop
            progress={progress}
            avatar={avatar}
            hasCharacter={Boolean(account.look?.character)}
            onPickAvatar={(emoji) => void pickAvatar(emoji)}
            onPickLook={(slot, id) => void pickLook(slot, id)}
          />
        ) : (
          <div className={styles.field}>
            <span id="profile-avatar" className={styles.label}>
              Avatar
            </span>
            <AvatarPicker
              value={avatar}
              labelledBy="profile-avatar"
              onPick={(emoji) => void pickAvatar(emoji)}
            />
          </div>
        )}
      </section>

      {account && progress && <ProgressSection progress={progress} />}

      {!account && <AccountForm avatar={avatar} />}

      <EveningsPage embedded />
    </div>
  )
}
