import styles from '@/pages/ProfilePage/ui/PackOpening.module.scss'
import ds from '@/styles/shared/DesignSystem.module.scss'
import * as Dialog from '@radix-ui/react-dialog'
import { Check, ChevronRight, Gem, Sparkles, X } from 'lucide-react'
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type MutableRefObject,
  type PointerEvent,
  type ReactNode,
} from 'react'
import { EffectPreview } from '@/components/avatar/ChibiEffect'
import ChibiView from '@/components/avatar/ChibiView'
import { LogoMark } from '@/components/common/Logo'
import PlayerAvatar from '@/components/common/PlayerAvatar'
import { useReturnFocus } from '@/hooks/useReturnFocus'
import { soundManager } from '@/utils/sounds'
import { sceneOf, STARTER_CHIBIS } from '@/lib/avatar/player'
import { settingsService } from '@/services/settingsService'
import {
  RARITY_NAMES,
  type ChibiChoice,
  type PackPiece,
  type Rarity,
} from '@/services/accountService'

const SLOT_NAMES: Record<PackPiece['slot'], string> = {
  bg: 'Fond',
  frame: 'Cadre',
  effect: 'Effet',
  palette: 'Skin',
}
const RANK: Record<Rarity, number> = { commune: 0, rare: 1, legendaire: 2, mythique: 3 }

/** La bande du sachet se déchire et les cartes en sortent (ms) : la durée des animations du module */
const TEAR_MS = 1250
/** Le suspense avant de retourner la carte, et les étincelles qu'elle lance */
const CHARGE_MS: Record<Rarity, number> = {
  commune: 0,
  rare: 450,
  legendaire: 1100,
  mythique: 1500,
}
const SPARKS: Record<Rarity, number> = { commune: 0, rare: 22, legendaire: 54, mythique: 80 }
const TONES = ['var(--tone-pink)', 'var(--tone-violet)', 'var(--tone-cyan)', 'var(--tone-amber)']

/** Un bord en dents de scie, de gauche à droite, à `y` % de la hauteur du sachet */
const teeth = (y: number, depth: number, count: number) =>
  Array.from(
    { length: count + 1 },
    (_, i) => `${(100 * i) / count}% calc(${y}% + ${i % 2 ? depth : 0}px)`
  )
const TEAR_LINE = teeth(15, 5, 22)
const STRIP_CLIP = `polygon(${[...teeth(0, 5, 34), ...[...TEAR_LINE].reverse()].join()})`
const POUCH_CLIP = `polygon(${[...TEAR_LINE, ...teeth(100, -5, 34).reverse()].join()})`

const reducedMotion = () =>
  !settingsService.getSetting('animations') ||
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true

interface PackOpeningProps {
  /** Les pièces du paquet ouvert ; null : fenêtre fermée */
  pieces: PackPiece[] | null
  /** Le chibi porté, pour montrer un cadre sur sa tête */
  chibi: ChibiChoice
  /** Paquets qui restent à ouvrir */
  remaining: number
  opening: boolean
  onOpenNext: () => void
  /** Porter une pièce nouvelle (et fermer) */
  onWear: (piece: PackPiece) => void
  onClose: () => void
}

/**
 * L'ouverture d'un paquet : le sachet se déchire, puis ses cartes se retournent une à une, en
 * grand, la plus rare en dernier ; la pièce prend la couleur de leur rareté, et les trois se
 * posent côte à côte. Sous mouvement réduit, tout est déjà ouvert.
 * Le paquet est déjà tiré par le serveur : fermer avant d'avoir tout vu retourne d'abord les
 * cartes (P1-2), la fenêtre ne se ferme qu'une fois les pièces montrées.
 */
export default function PackOpening({ pieces, ...rest }: PackOpeningProps) {
  const returnFocus = useReturnFocus()
  // Rend vrai si la fermeture a servi à montrer les pièces encore cachées
  const revealOnClose = useRef<() => boolean>(() => false)
  return (
    <Dialog.Root
      open={pieces !== null}
      onOpenChange={(open) => !open && !revealOnClose.current() && rest.onClose()}
    >
      <Dialog.Portal>
        <Dialog.Overlay className={styles.overlay} data-theme="dark" />
        {/* Une scène de nuit, quel que soit le thème */}
        <Dialog.Content
          className={styles.dialog}
          data-theme="dark"
          data-testid="pack-opening"
          {...returnFocus}
        >
          <Dialog.Title className={styles.title}>Ton paquet</Dialog.Title>
          <Dialog.Close asChild>
            <button type="button" className={styles.close} aria-label="Fermer">
              <X size={20} aria-hidden="true" />
            </button>
          </Dialog.Close>
          {/* Une clé par paquet : le suivant repart du paquet fermé */}
          {pieces && (
            <Opening
              key={pieces.map((p) => p.id).join()}
              pieces={pieces}
              revealOnClose={revealOnClose}
              {...rest}
            />
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

function Opening({
  pieces,
  chibi,
  remaining,
  opening,
  onOpenNext,
  onWear,
  revealOnClose,
}: Omit<PackOpeningProps, 'pieces' | 'onClose'> & {
  pieces: PackPiece[]
  revealOnClose: MutableRefObject<() => boolean>
}) {
  const calm = reducedMotion()
  const [phase, setPhase] = useState<'sealed' | 'tear' | 'reveal' | 'all'>(calm ? 'all' : 'sealed')
  const [index, setIndex] = useState(0)
  const [side, setSide] = useState<'back' | 'charge' | 'front'>('back')
  const timer = useRef<number | undefined>(undefined)
  const allRef = useRef<HTMLUListElement>(null)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  // Sous mouvement réduit, le paquet arrive ouvert
  useEffect(() => {
    if (calm) soundManager.play(`flip-${best}`)
  }, [])
  // Le bouton de la carte a disparu : le focus suit
  useEffect(() => {
    if (phase === 'all') allRef.current?.focus()
  }, [phase])

  const best = pieces.reduce<Rarity>(
    (top, p) => (RANK[p.rarity] > RANK[top] ? p.rarity : top),
    'commune'
  )
  const done = phase === 'all'
  const piece = pieces[index]
  // La nouvelle pièce la plus rare (le serveur range la plus rare en dernier)
  const firstNew = [...pieces].reverse().find((p) => p.isNew) ?? null
  const shards = pieces.reduce((sum, p) => sum + p.shards, 0)

  const later = (ms: number, then: () => void) => {
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(then, ms)
  }
  const revealAll = () => {
    window.clearTimeout(timer.current)
    // La dernière carte retournée, tout a déjà été entendu
    if (phase !== 'reveal' || side !== 'front' || index < pieces.length - 1)
      soundManager.play(`flip-${best}`)
    setPhase('all')
  }
  const next = () => {
    soundManager.play('next')
    if (index === pieces.length - 1) return revealAll()
    setIndex(index + 1)
    setSide('back')
  }
  /** Un seul geste : toucher le sachet, puis la carte (la retourner, passer à la suivante) */
  const touch = () => {
    if (phase === 'sealed') {
      setPhase('tear')
      soundManager.play('tear')
      later(TEAR_MS, () => setPhase('reveal'))
    } else if (phase === 'reveal' && side === 'front') next()
    else if (phase === 'reveal' && side === 'back') {
      setSide('charge')
      if (piece.rarity !== 'commune') soundManager.play(`charge-${piece.rarity}`)
      later(CHARGE_MS[piece.rarity], () => {
        setSide('front')
        soundManager.play(`flip-${piece.rarity}`)
        if (piece.shards > 0) soundManager.play('shards', 0.4)
      })
    }
  }
  // Fermer avant d'avoir tout vu : les pièces se montrent d'abord (elles sont déjà à toi)
  revealOnClose.current = () => {
    if (done) return false
    revealAll()
    return true
  }

  const light = phase === 'reveal' ? piece.rarity : best
  const grand = RANK[light] >= RANK.legendaire
  return (
    <div className={styles.stage} data-rarity={light} data-phase={phase} data-side={side}>
      <div className={styles.room} aria-hidden="true">
        <span className={styles.glow} />
        {grand && <span className={styles.rays} />}
        {phase === 'reveal' && grand && side !== 'back' && (
          <span className={styles.word}>{RARITY_NAMES[light]}</span>
        )}
        <Dust />
      </div>

      {/* La ligne garde sa place avant le résultat : rien ne bouge */}
      <Dialog.Description className={styles.lead} aria-live="polite">
        {done &&
          (shards > 0
            ? `Les doublons sont rendus en éclats : +${shards} pour toi.`
            : 'Tout est nouveau !')}
        {phase === 'reveal' && side === 'front' && (
          <span className="iozy-sr-only">
            {kindOf(piece)} {piece.label}, {RARITY_NAMES[piece.rarity]},{' '}
            {piece.isNew ? 'nouveau' : `doublon, ${piece.shards} éclats`}
          </span>
        )}
      </Dialog.Description>

      {done ? (
        <ul className={styles.all} ref={allRef} tabIndex={-1} aria-label="Les pièces du paquet">
          {pieces.map((p, i) => (
            <li key={`${p.slot}:${p.id}`} style={{ '--i': i } as CSSProperties}>
              <Tilt className={styles.spot}>
                <Card piece={p} chibi={chibi} flipped />
              </Tilt>
              <Caption piece={p} />
            </li>
          ))}
        </ul>
      ) : (
        <>
          <Tilt className={styles.spot}>
            {phase !== 'sealed' &&
              pieces.slice(index + 1).map((p, i) => (
                <span
                  key={p.id}
                  className={styles.under}
                  style={{ '--i': i + 1 } as CSSProperties}
                  aria-hidden="true"
                >
                  <CardBack />
                </span>
              ))}
            {phase !== 'sealed' && (
              <Card key={index} piece={piece} chibi={chibi} flipped={side === 'front'} />
            )}
            {phase !== 'reveal' && <Sachet />}
            {/* Un seul bouton, du sachet à la dernière carte : le focus ne se perd pas */}
            <button
              type="button"
              className={styles.hit}
              data-ui-silent=""
              onClick={touch}
              aria-label={
                phase !== 'reveal'
                  ? 'Ouvrir le paquet'
                  : side === 'front'
                    ? 'Continuer'
                    : 'Retourner la carte'
              }
              data-testid={phase === 'reveal' ? 'pack-card' : 'pack-seal'}
            />
          </Tilt>
          <Caption piece={phase === 'reveal' && side === 'front' ? piece : null} />
          <span className={styles.thumbs} data-on={phase === 'reveal' || undefined} aria-hidden>
            {pieces.map((p, i) => {
              const seen = phase === 'reveal' && (i < index || (i === index && side === 'front'))
              return (
                <span
                  key={p.id}
                  className={styles.thumb}
                  data-rarity={p.rarity}
                  data-seen={seen || undefined}
                >
                  {seen && <PieceArt piece={p} chibi={chibi} />}
                </span>
              )
            })}
          </span>
        </>
      )}

      <footer className={styles.actions}>
        {phase === 'reveal' && side === 'front' && (
          <button type="button" className={`${ds.btn} ${ds.btnSecondary}`} onClick={next}>
            Continuer
            <ChevronRight size={16} aria-hidden="true" />
          </button>
        )}
        {(phase === 'tear' ||
          (phase === 'reveal' && (side !== 'front' || index < pieces.length - 1))) && (
          <button type="button" className={`${ds.btn} ${ds.btnTertiary}`} onClick={revealAll}>
            Tout retourner
          </button>
        )}
        {done && firstNew && (
          <button
            type="button"
            className={`${ds.btn} ${ds.btnPrimary}`}
            onClick={() => onWear(firstNew)}
          >
            <Check size={16} aria-hidden="true" />
            {firstNew.character ? 'Choisir' : 'Porter'} {firstNew.label}
          </button>
        )}
        {done && remaining > 0 && (
          <button
            type="button"
            className={`${ds.btn} ${firstNew ? ds.btnSecondary : ds.btnPrimary}`}
            disabled={opening}
            onClick={onOpenNext}
          >
            <Sparkles size={16} aria-hidden="true" />
            {opening ? 'Ouverture…' : `Ouvrir le suivant (${remaining})`}
          </button>
        )}
        {done && (
          <Dialog.Close asChild>
            <button type="button" className={`${ds.btn} ${ds.btnTertiary}`}>
              Plus tard
            </button>
          </Dialog.Close>
        )}
      </footer>
    </div>
  )
}

/** Ce qu'il porte s'incline vers la souris ; `--px` et `--py` (0 à 1) placent aussi les reflets */
function Tilt({ className, children }: { className: string; children: ReactNode }) {
  const follow = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return
    const box = e.currentTarget.getBoundingClientRect()
    e.currentTarget.style.setProperty('--px', `${(e.clientX - box.left) / box.width}`)
    e.currentTarget.style.setProperty('--py', `${(e.clientY - box.top) / box.height}`)
  }
  const rest = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.style.removeProperty('--px')
    e.currentTarget.style.removeProperty('--py')
  }
  return (
    <div className={className} onPointerMove={follow} onPointerLeave={rest}>
      {children}
    </div>
  )
}

/** Le sachet : la même image deux fois, la bande du haut et le corps, coupés sur la même ligne */
function Sachet() {
  return (
    <span className={styles.sachet} aria-hidden="true">
      <span className={styles.pouch} style={{ clipPath: POUCH_CLIP }}>
        <SachetFace />
        <span className={styles.trio}>
          {STARTER_CHIBIS.map(({ id }) => (
            <ChibiView
              key={id}
              look={{ avatar: id, palette: 'origin' }}
              label=""
              className={styles.star}
            />
          ))}
        </span>
        <span className={styles.brand}>
          <LogoMark size={32} />
          IozyTest
        </span>
        <span className={styles.foil} />
      </span>
      <span className={styles.beam} />
      <span className={styles.strip} style={{ clipPath: STRIP_CLIP }}>
        <SachetFace />
        <span className={styles.foil} />
      </span>
    </span>
  )
}

const SachetFace = () => (
  <span className={styles.print} style={{ backgroundImage: `url(${sceneOf('aurore')})` }} />
)

/** Le dos : un disque et la marque */
const CardBack = () => (
  <span className={styles.vinyl}>
    <LogoMark size={64} />
  </span>
)

/** Quelques poussières dans la lumière */
function Dust() {
  const [motes] = useState(() =>
    Array.from({ length: 16 }, () => ({
      left: `${Math.random() * 100}%`,
      top: `${20 + Math.random() * 80}%`,
      '--d': `${6 + Math.random() * 7}s`,
      '--wait': `${-Math.random() * 12}s`,
    }))
  )
  return (
    <span className={styles.dust}>
      {motes.map((style, i) => (
        <i key={i} style={style as CSSProperties} />
      ))}
    </span>
  )
}

/** Les étincelles d'une carte qui se retourne ; une mythique en a de toutes les couleurs */
function Burst({ rarity }: { rarity: Rarity }) {
  const [sparks] = useState(() =>
    Array.from({ length: SPARKS[rarity] }, (_, i) => ({
      '--a': `${Math.random() * 360}deg`,
      '--far': `${11 + Math.random() * 17}rem`,
      '--d': `${1 + Math.random() * 1.1}s`,
      '--h': `${0.35 + Math.random() * 0.9}rem`,
      '--c': rarity === 'mythique' ? TONES[i % TONES.length] : 'var(--rarity)',
    }))
  )
  return (
    <span className={styles.burst}>
      {sparks.map((style, i) => (
        <i key={i} style={style as CSSProperties} />
      ))}
    </span>
  )
}

/** Sous la carte : sa rareté ; la ligne garde sa place tant qu'elle est cachée */
function Caption({ piece }: { piece: PackPiece | null }) {
  return (
    <p className={styles.caption} data-rarity={piece?.rarity}>
      {piece && <span key={piece.id}>{RARITY_NAMES[piece.rarity]}</span>}
    </p>
  )
}

/** Une carte : le dos (son liseré annonce une rare ou mieux), puis la pièce */
function Card({
  piece,
  chibi,
  flipped,
}: {
  piece: PackPiece
  chibi: ChibiChoice
  flipped: boolean
}) {
  return (
    <div className={styles.card} data-rarity={piece.rarity} data-flipped={flipped || undefined}>
      {flipped && <Burst rarity={piece.rarity} />}
      <div className={styles.flipper}>
        <span className={`${styles.face} ${styles.back}`} aria-hidden="true">
          <CardBack />
        </span>
        <div className={`${styles.face} ${styles.front}`} aria-hidden={!flipped}>
          <span className={styles.inner}>
            <span className={styles.art} aria-hidden="true">
              <span className={styles.holo} />
              <PieceArt piece={piece} chibi={chibi} />
            </span>
            {/* Une à quatre barres d'égaliseur : la rareté d'un coup d'œil */}
            <span className={styles.rank} aria-hidden="true">
              {Object.keys(RANK).map((rarity, i) => (
                <i key={rarity} data-on={i <= RANK[piece.rarity] || undefined} />
              ))}
            </span>
            <span className={styles.plate}>
              <span className={styles.kind}>{kindOf(piece)}</span>
              <span className={styles.name}>{piece.label}</span>
            </span>
            <span className={styles.gloss} aria-hidden="true" />
          </span>
        </div>
      </div>
      {flipped && (
        <span className={styles.tag} data-new={piece.isNew || undefined}>
          {piece.isNew ? (
            'Nouveau'
          ) : (
            <>
              <Gem size={12} aria-hidden="true" /> +{piece.shards}
              <span className="iozy-sr-only"> éclats</span>
            </>
          )}
        </span>
      )}
    </div>
  )
}

const kindOf = (piece: PackPiece) =>
  (piece.character ? 'Personnage' : SLOT_NAMES[piece.slot]) +
  (piece.avatarName ? ` ${ofName(piece.avatarName)}` : '')

/** « de Pulsar », « d’Orbit-7 » */
const ofName = (name: string) => (/^[aeiouyàâéèêîôû]/i.test(name) ? `d’${name}` : `de ${name}`)

function PieceArt({ piece, chibi }: { piece: PackPiece; chibi: ChibiChoice }) {
  if (piece.slot === 'bg') {
    const scene = sceneOf(piece.id)
    return (
      <span
        className={styles.scene}
        style={scene ? { backgroundImage: `url(${scene})` } : undefined}
      />
    )
  }
  if (piece.slot === 'frame') {
    return (
      <PlayerAvatar
        className={styles.frameHead}
        look={{ bg: 'aucun', frame: piece.id, title: null, chibi }}
      />
    )
  }
  if (piece.slot === 'effect') {
    return (
      <span className={styles.effect}>
        <EffectPreview effect={piece.id} look={chibi} />
      </span>
    )
  }
  const [avatar, palette] = piece.id.split(':')
  return <ChibiView look={{ avatar, palette }} motion={null} label="" className={styles.figure} />
}
