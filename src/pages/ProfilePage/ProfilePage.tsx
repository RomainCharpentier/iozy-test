import styles from '@/pages/ProfilePage/Profile.module.scss'
import ds from '@/styles/shared/DesignSystem.module.scss'
import { useEffect, useMemo, useState } from 'react'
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
  loadCharacterCatalog,
  loadProgress,
  PASSWORD_MIN,
  PSEUDO_MAX,
  type AccountError,
  type AccountProgress,
  type CatalogItem,
  type LookSlot,
} from '@/services/accountService'
import { getLocalPlayerAvatar } from '@/utils/playerAvatar'
import { getLocalCharacter, saveLocalCharacter } from '@/utils/playerCharacter'
import { getPlayerId } from '@/utils/playerId'
import PlayerAvatar from '@/components/common/PlayerAvatar'
import ProgressSection from '@/pages/ProfilePage/ui/ProgressSection'
import DecorWorkshop from '@/pages/ProfilePage/ui/DecorWorkshop'
import CharacterWorkshop from '@/pages/ProfilePage/ui/CharacterWorkshop'
import {
  characterFromSeed,
  type CharacterSlot,
  type CharacterSpec,
} from '@/components/character/parts'

type Mode = 'login' | 'signup'

/** Se connecter ou créer un compte : pseudo et mot de passe, rien d'autre */
function AccountForm() {
  const { login, signup, update } = useAccountActions()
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
      // Un nouveau compte part du personnage composé sur l'appareil (pièces libres)
      const character = getLocalCharacter()
      if (mode === 'signup' && character) {
        await update({ look: { character } }).catch(() => undefined)
      }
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
        Avec un compte, chaque partie rapporte de l’expérience : monte de niveau, décroche des
        succès et débloque de quoi habiller ton personnage : coiffures, tenues, accessoires,
        compagnons, cris de victoire, titres.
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
 * `/profil` : qui tu es dans le jeu. Ton personnage 2D (avec ou sans compte), ton nom,
 * le compte (créer, se connecter, se déconnecter) et « Mes parties ».
 */
export default function ProfilePage() {
  const account = useAccount()
  const { update, logout } = useAccountActions()
  const [name, setName] = useState(() => account?.pseudo ?? settingsService.getSetting('username'))
  const [nameError, setNameError] = useState<string | null>(null)
  const [progress, setProgress] = useState<AccountProgress | null>(null)
  // Sans compte : le catalogue (pièces libres) et le personnage gardé sur l'appareil
  const [guestCatalog, setGuestCatalog] = useState<Record<CharacterSlot, CatalogItem[]> | null>(
    null
  )
  const [localCharacter, setLocalCharacter] = useState<CharacterSpec | null>(
    () => getLocalCharacter() ?? null
  )
  // Le personnage qu'on voit déjà en partie tant qu'on n'en a pas composé (tiré de l'id)
  const fallback = useMemo(() => characterFromSeed(getPlayerId() || 'invite'), [])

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
    if (account || guestCatalog) return
    let alive = true
    loadCharacterCatalog()
      .then((catalog) => {
        if (alive) setGuestCatalog(catalog)
      })
      .catch(() => undefined)
    return () => {
      alive = false
    }
  }, [account, guestCatalog])

  useEffect(() => {
    document.title = 'Profil · IozyTest'
  }, [])

  // Connexion ou déconnexion : la page reprend le nom qui vaut
  useEffect(() => {
    setName(account?.pseudo ?? settingsService.getSetting('username'))
    setNameError(null)
  }, [account])

  const pickLook = async (slot: LookSlot, id: string) => {
    try {
      await update({ look: { [slot]: id } })
    } catch (caught) {
      toast.error(accountErrorOf(caught).message)
    }
  }

  const saveCharacter = async (spec: CharacterSpec) => {
    if (!account) {
      saveLocalCharacter(spec)
      setLocalCharacter(spec)
      toast.success('Personnage enregistré sur cet appareil.')
      return true
    }
    try {
      await update({ look: { character: spec } })
      toast.success('Personnage enregistré.')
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

  const myCharacter = (account ? account.look?.character : localCharacter) ?? fallback
  const catalog = account ? progress?.character : guestCatalog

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
          }}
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

      {catalog && (
        <section className={`${ds.card} ${styles.card}`} aria-labelledby="profile-character">
          <SectionHeader
            title={<span id="profile-character">Ton personnage</span>}
            subtitle={
              account
                ? 'Il te représente en partie : dans la liste, sur scène et sur le podium. Joue pour débloquer le reste.'
                : 'Il te représente en partie. Sans compte, les pièces libres ; un compte débloque le reste en jouant.'
            }
          />
          <CharacterWorkshop
            catalog={catalog}
            level={progress?.level}
            current={account ? (account.look?.character ?? null) : localCharacter}
            fallback={fallback}
            onSave={saveCharacter}
            decor={
              account && progress ? (
                <DecorWorkshop
                  progress={progress}
                  character={myCharacter}
                  onPickLook={(slot, id) => void pickLook(slot, id)}
                />
              ) : undefined
            }
          />
        </section>
      )}

      <section className={`${ds.card} ${styles.card}`} aria-labelledby="profile-me">
        <SectionHeader
          title={<span id="profile-me">Ton nom</span>}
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
      </section>

      {account && progress && <ProgressSection progress={progress} />}

      {!account && <AccountForm />}

      <EveningsPage embedded />
    </div>
  )
}
