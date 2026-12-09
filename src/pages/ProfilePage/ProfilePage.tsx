import styles from '@/pages/ProfilePage/Profile.module.scss'
import ds from '@/styles/shared/DesignSystem.module.scss'
import { useEffect, useState } from 'react'
import type { FormEvent, KeyboardEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Gem, LogIn, LogOut, Undo2, UserPlus } from 'lucide-react'
import { toast } from 'sonner'
import SectionHeader from '@/components/common/SectionHeader'
import EveningsPage from '@/pages/EveningsPage/EveningsPage'
import { useAccount, useAccountActions } from '@/lib/account/GameAccount'
import { settingsService } from '@/services/settingsService'
import {
  accountErrorOf,
  buyPiece,
  checkSignup,
  loadProgress,
  openPack,
  PASSWORD_MIN,
  PSEUDO_MAX,
  type AccountError,
  type AccountProgress,
  type ChibiChoice,
  type PackPiece,
} from '@/services/accountService'
import { getLocalPlayerAvatar } from '@/utils/playerAvatar'
import Achievements from '@/pages/ProfilePage/ui/Achievements'
import PlayerCard from '@/pages/ProfilePage/ui/PlayerCard'
import PackOpening from '@/pages/ProfilePage/ui/PackOpening'
import Wardrobe, { type Trial } from '@/pages/ProfilePage/ui/Wardrobe'

type Mode = 'login' | 'signup'

type Tab = 'cabine' | 'succes' | 'parties' | 'compte'
const TAB_NAMES: Record<Tab, string> = {
  cabine: 'Personnaliser',
  succes: 'Succès',
  parties: 'Mes parties',
  compte: 'Compte',
}
const ACCOUNT_TABS: Tab[] = ['cabine', 'succes', 'parties']
const GUEST_TABS: Tab[] = ['compte', 'parties']

/** Les erreurs du formulaire, chacune sous son champ ; `form` : celles sans champ */
type FormErrors = Partial<Record<'pseudo' | 'password' | 'form', string>>

/** Toutes les erreurs d'une inscription d'un coup (`checkSignup` s'arrête à la première) */
function signupErrors(pseudo: string, password: string): FormErrors {
  const first = checkSignup(pseudo, password)
  if (!first) return {}
  const errors: FormErrors = { [first.field ?? 'form']: first.message }
  if (first.field === 'pseudo' && password.length < PASSWORD_MIN) {
    errors.password = `Ton mot de passe fait au moins ${PASSWORD_MIN} caractères.`
  }
  return errors
}

/** Une erreur du serveur, rangée sous son champ */
function errorsOf(error: AccountError): FormErrors {
  const field = error.field === 'pseudo' || error.field === 'password' ? error.field : 'form'
  return { [field]: error.message }
}

/** Se connecter ou créer un compte : pseudo et mot de passe, rien d'autre */
function AccountForm() {
  const { login, signup } = useAccountActions()
  const [mode, setMode] = useState<Mode>('signup')
  const [pseudo, setPseudo] = useState(() => settingsService.getSetting('username') || '')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<FormErrors>({})
  const [busy, setBusy] = useState(false)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const local = mode === 'signup' ? signupErrors(pseudo, password) : {}
    if (Object.keys(local).length > 0) {
      setErrors(local)
      return
    }
    setBusy(true)
    setErrors({})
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
      const error = accountErrorOf(caught)
      setErrors(errorsOf(error))
      // Un pseudo pris ne rend pas le mot de passe faux : on ne le vide pas
      if (error.field === 'password' || (mode === 'login' && error.field !== 'pseudo')) {
        setPassword('')
      }
    } finally {
      setBusy(false)
    }
  }

  const switchTo = (next: Mode) => {
    setMode(next)
    setErrors({})
  }

  return (
    <section className={`${ds.card} ${styles.card}`} aria-labelledby="profile-account">
      <SectionHeader
        title={<span id="profile-account">Ton compte</span>}
        subtitle="Facultatif : ton pseudo, ton avatar et tes parties te suivent sur tous tes appareils."
      />
      <p className={styles.pitch} data-testid="account-pitch">
        Sans compte, tu joues avec l’avatar « Invité », le même pour tous. Avec un compte, tu
        choisis ton avatar et chaque partie rapporte de l’expérience : monte de niveau, décroche des
        succès et ouvre des paquets de fonds, de cadres et de skins.
      </p>
      {/* Même dessin que les onglets du Profil : l'état choisi est neutre, 44 px de haut */}
      <div className={styles.tabs} role="tablist" aria-label="Compte">
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'signup'}
          className={styles.tab}
          onClick={() => switchTo('signup')}
        >
          Créer un compte
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'login'}
          className={styles.tab}
          onClick={() => switchTo('login')}
        >
          J’ai déjà un compte
        </button>
      </div>
      <form className={styles.form} onSubmit={submit} noValidate data-testid="account-form">
        <div className={styles.field}>
          <label htmlFor="profile-pseudo" className={styles.label}>
            Pseudo
          </label>
          <input
            id="profile-pseudo"
            className={ds.input}
            value={pseudo}
            onChange={(e) => setPseudo(e.target.value)}
            maxLength={PSEUDO_MAX}
            autoComplete="username"
            aria-invalid={errors.pseudo ? true : undefined}
            aria-describedby={errors.pseudo ? 'profile-pseudo-error' : undefined}
            required
          />
          {errors.pseudo && (
            <span
              id="profile-pseudo-error"
              className={styles.error}
              role="alert"
              data-testid="account-error-pseudo"
            >
              {errors.pseudo}
            </span>
          )}
        </div>
        <div className={styles.field}>
          <label htmlFor="profile-password" className={styles.label}>
            Mot de passe
          </label>
          <input
            id="profile-password"
            className={ds.input}
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
            aria-invalid={errors.password ? true : undefined}
            aria-describedby={
              errors.password
                ? 'profile-password-error profile-password-hint'
                : 'profile-password-hint'
            }
            required
          />
          {errors.password && (
            <span
              id="profile-password-error"
              className={styles.error}
              role="alert"
              data-testid="account-error-password"
            >
              {errors.password}
            </span>
          )}
          <span id="profile-password-hint" className={styles.hint}>
            {mode === 'signup' ? `Au moins ${PASSWORD_MIN} caractères.` : ' '}
          </span>
        </div>
        {errors.form && (
          <p className={styles.error} role="alert" data-testid="account-error">
            {errors.form}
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

/** Ce que la pièce à l'essai coûte : à soi (prix null), ou son prix en éclats */
function trialInfo(progress: AccountProgress, trial: Trial) {
  if (trial.slot === 'chibi') {
    const avatar = progress.chibi.find((a) => a.id === trial.chibi.avatar)
    const palette = avatar?.palettes.find((p) => p.id === trial.chibi.palette)
    return {
      label: `${avatar?.name ?? ''} ${palette?.name ?? ''}`.trim(),
      owned: palette?.unlocked ?? false,
      price: palette?.price ?? null,
    }
  }
  const item = progress.catalog[trial.slot].find((i) => i.id === trial.id)
  return {
    label: item?.label ?? trial.id,
    owned: item?.unlocked ?? false,
    price: item?.price ?? null,
  }
}

/**
 * `/profil` : la cabine du joueur. Avec un compte, sa scène (chibi en pied devant son fond)
 * et son inventaire : paquets à ouvrir, éclats, pièces à essayer puis porter. Sans compte,
 * l'« Invité » et de quoi créer un compte. Puis « Succès » et « Mes parties ».
 */
export default function ProfilePage() {
  const account = useAccount()
  const { update, logout } = useAccountActions()
  const [progress, setProgress] = useState<AccountProgress | null>(null)
  const [trial, setTrial] = useState<Trial | null>(null)
  const [pack, setPack] = useState<PackPiece[] | null>(null)
  const [busy, setBusy] = useState(false)

  // La progression du compte : relue à chaque changement du compte (look, partie)
  useEffect(() => {
    if (!account) {
      setProgress(null)
      setTrial(null)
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

  // Un compte a toujours un chibi (le serveur en tire un de son id) ; un invité, l'« Invité »
  const wornChibi: ChibiChoice | null = progress?.look.chibi ?? account?.look?.chibi ?? null
  const worn = {
    bg: progress?.look.bg ?? account?.look?.bg ?? 'aucun',
    frame: progress?.look.frame ?? account?.look?.frame ?? 'aucun',
    // l'effet ne se montre que sur la scène du Profil : le look public ne le porte pas
    effect: progress?.look.effect ?? 'aucun',
    title: progress?.look.title ?? account?.look?.title ?? 'aucun',
    chibi: wornChibi,
  }
  // La scène montre ce qui est porté, la pièce à l'essai par-dessus
  const shown = {
    ...worn,
    ...(trial?.slot === 'chibi' ? { chibi: trial.chibi } : trial ? { [trial.slot]: trial.id } : {}),
  }
  const titleLabel =
    shown.title === 'aucun'
      ? null
      : (progress?.catalog.title.find((t) => t.id === shown.title)?.label ?? null)

  /**
   * Porte une pièce à soi tout de suite : la scène et l'inventaire changent avant la réponse du
   * serveur ; en cas de refus, la progression est relue.
   */
  const wear = async (next: Trial) => {
    setTrial(null)
    setProgress((p) =>
      p
        ? {
            ...p,
            look:
              next.slot === 'chibi'
                ? { ...p.look, chibi: next.chibi }
                : { ...p.look, [next.slot]: next.id },
          }
        : p
    )
    try {
      await update({
        look: next.slot === 'chibi' ? { chibi: next.chibi } : { [next.slot]: next.id },
      })
    } catch (caught) {
      toast.error(accountErrorOf(caught).message)
      loadProgress().then(setProgress, () => undefined)
    }
  }

  /** Un clic dans l'inventaire : une pièce à soi se porte, une autre s'essaie sur la scène */
  const pick = (next: Trial | null) => {
    if (!next || !progress) return setTrial(null)
    if (trialInfo(progress, next).owned) void wear(next)
    else setTrial(next)
  }

  /** Échange des éclats contre la pièce à l'essai, puis la porte */
  const buy = async (next: Trial) => {
    if (next.slot === 'title') return
    setBusy(true)
    try {
      const after =
        next.slot === 'chibi'
          ? await buyPiece('palette', `${next.chibi.avatar}:${next.chibi.palette}`)
          : await buyPiece(next.slot, next.id)
      setProgress(after)
      toast.success('Elle est à toi.')
    } catch (caught) {
      toast.error(accountErrorOf(caught).message)
      return
    } finally {
      setBusy(false)
    }
    await wear(next)
  }

  const open = async () => {
    setBusy(true)
    try {
      const { pieces, progress: after } = await openPack()
      setProgress(after)
      setPack(pieces)
    } catch (caught) {
      toast.error(accountErrorOf(caught).message)
    } finally {
      setBusy(false)
    }
  }

  /** Porte une pièce sortie du paquet */
  const wearFromPack = (piece: PackPiece) => {
    setPack(null)
    if (piece.slot === 'palette') {
      const [avatar, palette] = piece.id.split(':')
      void wear({ slot: 'chibi', chibi: { avatar, palette } })
    } else {
      void wear({ slot: piece.slot, id: piece.id })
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

  // L'onglet ouvert vit dans l'URL (`?onglet=parties`) : un lien peut y mener, le retour y revient
  const [params, setParams] = useSearchParams()
  const tabs = account ? ACCOUNT_TABS : GUEST_TABS
  const asked = params.get('onglet') as Tab | null
  const tab = asked && tabs.includes(asked) ? asked : tabs[0]
  const showTab = (next: Tab) => {
    setParams(next === tabs[0] ? {} : { onglet: next }, { replace: true })
    document.getElementById(`profile-tab-${next}`)?.focus()
  }
  // Flèches, Début, Fin : le motif d'onglets de l'ARIA APG (activation automatique)
  const moveTab = (event: KeyboardEvent) => {
    const at = tabs.indexOf(tab)
    const next = {
      ArrowRight: tabs[(at + 1) % tabs.length],
      ArrowLeft: tabs[(at - 1 + tabs.length) % tabs.length],
      Home: tabs[0],
      End: tabs[tabs.length - 1],
    }[event.key]
    if (!next) return
    event.preventDefault()
    showTab(next)
  }

  const name = account?.pseudo || settingsService.getSetting('username').trim() || 'Invité'

  return (
    <div className={styles.page}>
      <div className={styles.locker}>
        <PlayerCard
          name={name}
          status={account ? undefined : 'Sans compte : avatar « Invité », le même pour tous'}
          look={{
            bg: shown.bg,
            frame: shown.frame,
            effect: shown.effect,
            title: titleLabel,
            chibi: shown.chibi,
          }}
          progress={progress}
          trial={
            trial && progress
              ? {
                  label: trialInfo(progress, trial).label,
                  actions: (
                    <TrialActions
                      info={trialInfo(progress, trial)}
                      shards={progress.shards}
                      busy={busy}
                      onBuy={() => void buy(trial)}
                      onBack={() => setTrial(null)}
                    />
                  ),
                }
              : null
          }
        />

        <div className={styles.choices}>
          <div className={styles.tabsRow}>
            <div className={styles.tabs} role="tablist" aria-label="Profil" onKeyDown={moveTab}>
              {tabs.map((t) => (
                <button
                  key={t}
                  type="button"
                  role="tab"
                  id={`profile-tab-${t}`}
                  aria-selected={t === tab}
                  aria-controls="profile-panel"
                  tabIndex={t === tab ? 0 : -1}
                  className={styles.tab}
                  onClick={() => showTab(t)}
                >
                  {TAB_NAMES[t]}
                </button>
              ))}
            </div>
            {account && (
              <button type="button" className={`${ds.btn} ${ds.btnTertiary}`} onClick={signOut}>
                <LogOut size={16} aria-hidden="true" />
                Se déconnecter
              </button>
            )}
          </div>

          <div
            id="profile-panel"
            role="tabpanel"
            aria-labelledby={`profile-tab-${tab}`}
            className={styles.panel}
          >
            {tab === 'compte' && <AccountForm />}
            {tab === 'parties' && <EveningsPage embedded />}
            {tab === 'cabine' &&
              (progress && wornChibi ? (
                <Wardrobe
                  progress={progress}
                  chibi={wornChibi}
                  trial={trial}
                  onPick={pick}
                  onOpenPack={() => void open()}
                  opening={busy}
                />
              ) : (
                <Loading />
              ))}
            {tab === 'succes' && (progress ? <Achievements progress={progress} /> : <Loading />)}
          </div>
        </div>
      </div>

      {wornChibi && (
        <PackOpening
          pieces={pack}
          chibi={wornChibi}
          remaining={progress?.packs.available ?? 0}
          opening={busy}
          onOpenNext={() => void open()}
          onWear={wearFromPack}
          onClose={() => setPack(null)}
        />
      )}
    </div>
  )
}

/** Sous la scène, pour une pièce pas encore tirée : l'avoir contre des éclats, ou revenir */
function TrialActions({
  info,
  shards,
  busy,
  onBuy,
  onBack,
}: {
  info: { label: string; price: number | null }
  shards: number
  busy: boolean
  onBuy: () => void
  onBack: () => void
}) {
  const price = info.price ?? 0
  return (
    <>
      {shards >= price ? (
        <button
          type="button"
          className={`${ds.btn} ${ds.btnPrimary}`}
          disabled={busy}
          onClick={onBuy}
        >
          <Gem size={16} aria-hidden="true" />
          L’avoir pour {price} éclats
        </button>
      ) : (
        <p className={styles.lead}>
          {info.label} : pas encore tirée. Il te manque {price - shards} éclats pour l’avoir.
        </p>
      )}
      <button type="button" className={`${ds.btn} ${ds.btnTertiary}`} onClick={onBack}>
        <Undo2 size={16} aria-hidden="true" />
        Revenir
      </button>
    </>
  )
}

function Loading() {
  return (
    <p className={styles.lead} role="status">
      Chargement…
    </p>
  )
}
