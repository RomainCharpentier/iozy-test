import page from '@/pages/ProfilePage/ui/PlayerPage.module.scss'
import ds from '@/styles/shared/DesignSystem.module.scss'
import { useEffect, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { CloudOff, Gem, Package, Pencil, Undo2 } from 'lucide-react'
import { toast } from 'sonner'
import { soundManager } from '@/utils/sounds'
import Arrival from '@/components/account/Arrival'
import EmptyState from '@/components/common/EmptyState'
import EveningsPage from '@/pages/EveningsPage/EveningsPage'
import { useAccount, useAccountActions } from '@/lib/account/GameAccount'
import { gameToResume, type ProfileLinkState } from '@/lib/account/profileLink'
import {
  accountErrorOf,
  buyPiece,
  loadProgress,
  openPack,
  type AccountProgress,
  type ChibiChoice,
  type PackPiece,
} from '@/services/accountService'
import AccountForm from '@/pages/ProfilePage/ui/AccountForm'
import { playerNameOf } from '@/pages/ProfilePage/ui/MyCard'
import Overview from '@/pages/ProfilePage/ui/Overview'
import PlayerCard from '@/pages/ProfilePage/ui/PlayerCard'
import PackOpening from '@/pages/ProfilePage/ui/PackOpening'
import Wardrobe, { type Trial } from '@/pages/ProfilePage/ui/Wardrobe'

/** Ce que montre la droite du Profil (`?onglet=`) : la carte par défaut, l'inventaire, toutes les parties */
type View = 'carte' | 'cabine' | 'parties'

/** Ce qui n'est pas encore à soi dans un chibi : le personnage (sa première palette), son skin, son chroma */
const missingOf = (progress: AccountProgress, { avatar, palette, chroma }: ChibiChoice) =>
  (progress.chibi.find((a) => a.id === avatar)?.palettes ?? []).filter(
    (p, i) => (i === 0 || p.id === palette || p.id === chroma) && !p.unlocked
  )

/** Ce que la pièce à l'essai coûte : à soi (prix null), ou son prix en éclats */
function trialInfo(progress: AccountProgress, trial: Trial) {
  if (trial.slot === 'chibi') {
    const missing = missingOf(progress, trial.chibi)
    return {
      owned: !missing.length,
      price: missing.length ? missing.reduce((sum, p) => sum + (p.price ?? 0), 0) : null,
    }
  }
  const item = progress.catalog[trial.slot].find((i) => i.id === trial.id)
  return { owned: item?.unlocked ?? false, price: item?.price ?? null }
}

/**
 * `/profil` (maquettes du 2026-12-29) : la carte du joueur à gauche ; à droite ses chiffres,
 * univers, succès et dernières soirées, ou toutes ses soirées (`?onglet=parties`).
 * « Personnaliser » (`?onglet=cabine`) prend toute la page. Sans compte, la carte pour en créer un ;
 * sitôt créé, le choix du personnage, puis jouer (ou retourner au salon d'où l'on vient).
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
  const [arriving, setArriving] = useState(false)
  const navigate = useNavigate()
  const linkState = useLocation().state as ProfileLinkState | null
  const game = gameToResume(linkState)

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
  // La scène montre ce qui est porté, la pièce à l'essai par-dessus
  const shown = {
    ...worn,
    ...(trial?.slot === 'chibi' ? { chibi: trial.chibi } : trial ? { [trial.slot]: trial.id } : {}),
  }
  const titleLabel =
    worn.title === 'aucun'
      ? null
      : (progress?.catalog.title.find((t) => t.id === worn.title)?.label ?? null)

  /**
   * Porte une pièce à soi tout de suite : la carte et l'inventaire changent avant la réponse du
   * serveur ; en cas de refus, la progression est relue.
   */
  const wear = async (next: Trial) => {
    soundManager.playIfQuiet('wear')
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
    if (next.slot === 'title' || !progress) return
    setBusy(true)
    try {
      if (next.slot === 'chibi')
        // un skin et son chroma à l'essai ensemble : deux pièces, l'une après l'autre
        for (const p of missingOf(progress, next.chibi))
          setProgress(await buyPiece('palette', `${next.chibi.avatar}:${p.id}`))
      else setProgress(await buyPiece(next.slot, next.id))
      soundManager.play('buy')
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

  const packs = progress?.packs.available ?? 0

  if (!account && view === 'carte') {
    const login = linkState?.login === true
    return (
      <AccountForm
        key={String(login)}
        startWithLogin={login}
        onSignup={() => setArriving(true)}
        onLogin={() => game && navigate(game)}
      />
    )
  }

  if (account && arriving) {
    return <Arrival account={account} onPlay={() => navigate(game ?? '/')} />
  }

  return (
    <>
      {view === 'cabine' && progress && wornChibi ? (
        <Wardrobe
          progress={progress}
          chibi={wornChibi}
          shown={{ ...shown, chibi: shown.chibi ?? wornChibi }}
          trial={trial}
          trialBar={
            trial && (
              <TrialActions
                price={trialInfo(progress, trial).price ?? 0}
                shards={progress.shards}
                busy={busy}
                onBuy={() => void buy(trial)}
                onBack={() => setTrial(null)}
              />
            )
          }
          onPick={pick}
          onOpenPack={() => void open()}
          opening={busy}
          onDone={() => showView('carte')}
        />
      ) : (
        <div className={`${page.page} ${view === 'parties' ? page.fit : ''}`}>
          <PlayerCard
            name={playerNameOf(account)}
            look={{ bg: worn.bg, effect: worn.effect, title: titleLabel, chibi: worn.chibi }}
            progress={progress}
            actions={
              progress && (
                <>
                  {packs > 0 && (
                    <button
                      type="button"
                      className={`${page.pill} ${page.amber}`}
                      disabled={busy}
                      onClick={() => void open()}
                    >
                      <Package size={18} aria-hidden="true" />
                      Paquets <span className={page.count}>{packs}</span>
                    </button>
                  )}
                  <button type="button" className={page.pill} onClick={() => showView('cabine')}>
                    <Pencil size={18} aria-hidden="true" />
                    Personnaliser
                  </button>
                </>
              )
            }
          />
          <div className={page.main}>
            {view === 'parties' ? (
              <EveningsPage />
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
            ) : !progress ? (
              <Loading />
            ) : (
              <Overview progress={progress} />
            )}
          </div>
        </div>
      )}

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
    </>
  )
}

/** Pour une pièce pas encore tirée : l'avoir contre des éclats (ou ce qu'il manque), ou revenir */
function TrialActions({
  price,
  shards,
  busy,
  onBuy,
  onBack,
}: {
  price: number
  shards: number
  busy: boolean
  onBuy: () => void
  onBack: () => void
}) {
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
        <span>Il te manque {price - shards} éclats</span>
      )}
      <button type="button" className={`${ds.btn} ${ds.btnTertiary}`} onClick={onBack}>
        <Undo2 size={16} aria-hidden="true" />
        Revenir
      </button>
    </>
  )
}

function Loading() {
  return <p role="status">Chargement…</p>
}
