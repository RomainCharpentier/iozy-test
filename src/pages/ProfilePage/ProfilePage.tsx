import styles from '@/pages/ProfilePage/Profile.module.scss'
import ds from '@/styles/shared/DesignSystem.module.scss'
import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { CloudOff, Gem, LogIn, Pencil, Sparkles, Undo2, UserPlus } from 'lucide-react'
import { toast } from 'sonner'
import BackLink from '@/components/common/BackLink'
import EmptyState from '@/components/common/EmptyState'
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
import Overview, { RecentGames } from '@/pages/ProfilePage/ui/Overview'
import PlayerCard from '@/pages/ProfilePage/ui/PlayerCard'
import PackOpening from '@/pages/ProfilePage/ui/PackOpening'
import Wardrobe, { type Trial } from '@/pages/ProfilePage/ui/Wardrobe'

type Mode = 'login' | 'signup'

/** Ce que montre la droite du Profil (`?onglet=`) : la carte par défaut, l'inventaire, toutes les parties */
type View = 'carte' | 'cabine' | 'parties'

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
    <section className={`${ds.card} ${styles.card}`} aria-label="Compte">
      {/* L'état choisi est neutre, 44 px de haut */}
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
 * `/profil` (profil-simple, 2026-12-13) : à gauche la carte du joueur, à droite ses chiffres,
 * thèmes, succès et dernières parties. « Personnaliser » remplace la droite par l'inventaire
 * (paquets, éclats, pièces à essayer puis porter) ; la carte reste en aperçu. Sans compte,
 * l'« Invité » et de quoi créer un compte.
 */
export default function ProfilePage() {
  const account = useAccount()
  const { update } = useAccountActions()
  const [progress, setProgress] = useState<AccountProgress | null>(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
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
    setFailed(false)
    loadProgress()
      .then((next) => {
        if (alive) setProgress(next)
      })
      .catch(() => {
        if (!alive) return
        setProgress(null)
        setFailed(true)
      })
    return () => {
      alive = false
    }
  }, [account, attempt])

  useEffect(() => {
    document.title = 'Profil · IozyTest'
  }, [])

  // Un compte a toujours un chibi (le serveur en tire un de son id) ; un invité, l'« Invité »
  const wornChibi: ChibiChoice | null = progress?.look.chibi ?? account?.look?.chibi ?? null
  const worn = {
    bg: progress?.look.bg ?? account?.look?.bg ?? 'aucun',
    frame: progress?.look.frame ?? account?.look?.frame ?? 'aucun',
    // l'effet ne se montre que sur la carte du Profil : le look public ne le porte pas
    effect: progress?.look.effect ?? 'aucun',
    title: progress?.look.title ?? account?.look?.title ?? 'aucun',
    chibi: wornChibi,
  }
  // La carte montre ce qui est porté, la pièce à l'essai par-dessus
  const shown = {
    ...worn,
    ...(trial?.slot === 'chibi' ? { chibi: trial.chibi } : trial ? { [trial.slot]: trial.id } : {}),
  }
  const titleLabel =
    shown.title === 'aucun'
      ? null
      : (progress?.catalog.title.find((t) => t.id === shown.title)?.label ?? null)

  /**
   * Porte une pièce à soi tout de suite : la carte et l'inventaire changent avant la réponse du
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

  /** Un clic dans l'inventaire : une pièce à soi se porte, une autre s'essaie sur la carte */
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

  // La vue vit dans l'URL (`?onglet=cabine`, `?onglet=parties`) : un lien y mène, le retour y revient
  const [params, setParams] = useSearchParams()
  const asked = params.get('onglet')
  const view: View = asked === 'parties' || (asked === 'cabine' && account) ? asked : 'carte'
  const showView = (next: View) => {
    setTrial(null)
    setParams(next === 'carte' ? {} : { onglet: next }, { replace: true })
  }

  const name = account?.pseudo || settingsService.getSetting('username').trim() || 'Invité'
  const packs = progress?.packs.available ?? 0

  return (
    <div className={styles.page}>
      <div className={styles.locker}>
        <PlayerCard
          name={name}
          look={{
            bg: shown.bg,
            frame: shown.frame,
            effect: shown.effect,
            title: titleLabel,
            chibi: shown.chibi,
          }}
          progress={progress}
          actions={
            progress && view !== 'cabine' ? (
              <>
                {packs > 0 && (
                  <button
                    type="button"
                    className={`${styles.glassBtn} ${styles.glassAmber}`}
                    disabled={busy}
                    onClick={() => void open()}
                  >
                    <Sparkles size={16} aria-hidden="true" />
                    Paquets <span className={styles.glassCount}>{packs}</span>
                  </button>
                )}
                <button
                  type="button"
                  className={styles.glassBtn}
                  onClick={() => showView('cabine')}
                >
                  <Pencil size={16} aria-hidden="true" />
                  Personnaliser
                </button>
              </>
            ) : null
          }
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
          {view === 'parties' ? (
            <section className={styles.panel} aria-labelledby="profile-all-games">
              <BackLink to="/profil" label="Profil" />
              <h2 id="profile-all-games" className={styles.panelTitle}>
                Mes parties
              </h2>
              <EveningsPage embedded />
            </section>
          ) : !account ? (
            <>
              <AccountForm />
              <RecentGames />
            </>
          ) : failed ? (
            <EmptyState
              icon={CloudOff}
              title="Ta progression ne répond pas"
              action={
                <button
                  type="button"
                  className={`${ds.btn} ${ds.btnSecondary}`}
                  onClick={() => setAttempt((n) => n + 1)}
                >
                  Réessayer
                </button>
              }
            />
          ) : !progress || !wornChibi ? (
            <Loading />
          ) : view === 'cabine' ? (
            <Wardrobe
              progress={progress}
              chibi={wornChibi}
              trial={trial}
              onPick={pick}
              onOpenPack={() => void open()}
              opening={busy}
              onDone={() => showView('carte')}
            />
          ) : (
            <Overview progress={progress} />
          )}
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
