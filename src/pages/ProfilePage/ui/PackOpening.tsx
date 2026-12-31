import styles from '@/pages/ProfilePage/ui/PackOpening.module.scss'
import ds from '@/styles/shared/DesignSystem.module.scss'
import * as Dialog from '@radix-ui/react-dialog'
import { Check, Gem, Sparkles, X } from 'lucide-react'
import { useEffect, useRef, useState, type CSSProperties, type MutableRefObject } from 'react'
import { EffectPreview } from '@/components/avatar/ChibiEffect'
import ChibiView from '@/components/avatar/ChibiView'
import PlayerAvatar from '@/components/common/PlayerAvatar'
import { useReturnFocus } from '@/hooks/useReturnFocus'
import { sceneOf } from '@/lib/avatar/player'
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

/** Le paquet tremble, puis éclate (ms) : la durée des deux animations du module */
const BURST_MS = 900
const SPARKS = 12

const reducedMotion = () =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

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
 * L'ouverture d'un paquet, en trois temps : le paquet flotte (sa lueur dit la meilleure rareté
 * qu'il cache), un toucher le fait trembler puis éclater, et trois cartes arrivent face cachée,
 * à retourner une à une (la plus rare en dernier). Sous mouvement réduit, tout est déjà ouvert.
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
        <Dialog.Overlay className={styles.overlay} />
        <Dialog.Content className={styles.dialog} data-testid="pack-opening" {...returnFocus}>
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
  const [phase, setPhase] = useState<'sealed' | 'burst' | 'cards'>(calm ? 'cards' : 'sealed')
  const [flipped, setFlipped] = useState<boolean[]>(() => pieces.map(() => calm))
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])

  const best = pieces.reduce<Rarity>(
    (top, p) => (RANK[p.rarity] > RANK[top] ? p.rarity : top),
    'commune'
  )
  const done = flipped.every(Boolean)
  // La nouvelle pièce la plus rare (le serveur range la plus rare en dernier)
  const firstNew = [...pieces].reverse().find((p) => p.isNew) ?? null
  const shards = pieces.reduce((sum, p) => sum + p.shards, 0)

  const burst = () => {
    if (phase !== 'sealed') return
    setPhase('burst')
    timer.current = window.setTimeout(() => setPhase('cards'), BURST_MS)
  }
  const flip = (i: number) => setFlipped((f) => f.map((v, j) => v || j === i))
  const revealAll = () => {
    window.clearTimeout(timer.current)
    setPhase('cards')
    setFlipped(pieces.map(() => true))
  }
  // Fermer avant d'avoir tout vu : les pièces se montrent d'abord (elles sont déjà à toi)
  revealOnClose.current = () => {
    if (done) return false
    revealAll()
    return true
  }

  return (
    <div className={styles.stage} data-best={best} data-phase={phase}>
      {/* La ligne garde sa place avant le résultat : les cartes ne bougent pas */}
      <Dialog.Description className={styles.lead} aria-live="polite">
        {done &&
          (shards > 0
            ? `Les doublons sont rendus en éclats : +${shards} pour toi.`
            : 'Tout est nouveau !')}
      </Dialog.Description>

      {phase !== 'cards' ? (
        <div className={styles.packZone}>
          <span className={styles.halo} aria-hidden="true" />
          <button
            type="button"
            className={styles.pack}
            onClick={burst}
            aria-label="Ouvrir le paquet"
            data-testid="pack-seal"
          >
            <span className={styles.packFace} aria-hidden="true">
              <PackMotif />
            </span>
          </button>
          {phase === 'burst' && (
            <span className={styles.burst} aria-hidden="true">
              <span className={styles.flash} />
              {Array.from({ length: SPARKS }, (_, i) => (
                <i key={i} style={{ '--angle': `${(360 / SPARKS) * i}deg` } as CSSProperties} />
              ))}
            </span>
          )}
        </div>
      ) : (
        <ul className={styles.cards}>
          {pieces.map((piece, i) => (
            <li
              key={`${piece.slot}:${piece.id}`}
              className={styles.slot}
              style={{ '--i': i } as CSSProperties}
            >
              <Card piece={piece} chibi={chibi} flipped={flipped[i]} onFlip={() => flip(i)} />
            </li>
          ))}
        </ul>
      )}

      <footer className={styles.actions}>
        {phase === 'cards' && !done && (
          <button type="button" className={`${ds.btn} ${ds.btnSecondary}`} onClick={revealAll}>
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

/** La tuile de la marque : quatre barres d'égaliseur */
function PackMotif() {
  return (
    <span className={styles.bars}>
      <i style={{ height: '40%' }} />
      <i style={{ height: '100%' }} />
      <i style={{ height: '65%' }} />
      <i style={{ height: '85%' }} />
    </span>
  )
}

/** Une carte : face cachée (sa lueur annonce une rare ou une légendaire), puis la pièce */
function Card({
  piece,
  chibi,
  flipped,
  onFlip,
}: {
  piece: PackPiece
  chibi: ChibiChoice
  flipped: boolean
  onFlip: () => void
}) {
  return (
    <div className={styles.card} data-rarity={piece.rarity} data-flipped={flipped || undefined}>
      {/* Derrière une rare (ou mieux) retournée : un halo de sa couleur, qui tourne */}
      {flipped && piece.rarity !== 'commune' && (
        <span className={styles.shine} aria-hidden="true" />
      )}
      <div className={styles.flipper}>
        <button
          type="button"
          className={`${styles.face} ${styles.back}`}
          onClick={onFlip}
          disabled={flipped}
          aria-label="Retourner la carte"
          aria-hidden={flipped || undefined}
        >
          <PackMotif />
        </button>
        <div className={`${styles.face} ${styles.front}`} aria-hidden={!flipped}>
          <span className={styles.art} aria-hidden="true">
            <PieceArt piece={piece} chibi={chibi} />
          </span>
          <span className={styles.body}>
            <span className={styles.kind}>
              {piece.character ? 'Personnage' : SLOT_NAMES[piece.slot]}
              {piece.avatarName ? ` ${ofName(piece.avatarName)}` : ''}
            </span>
            <span className={styles.name}>{piece.label}</span>
            <span className={styles.rarity}>{RARITY_NAMES[piece.rarity]}</span>
            {piece.isNew ? (
              <span className={styles.isNew}>Nouveau</span>
            ) : (
              <span className={styles.dup}>
                <Gem size={12} aria-hidden="true" /> +{piece.shards} éclats
              </span>
            )}
          </span>
        </div>
      </div>
    </div>
  )
}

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
  if (piece.slot === 'effect') return <EffectPreview effect={piece.id} look={chibi} />
  const [avatar, palette] = piece.id.split(':')
  return <ChibiView look={{ avatar, palette }} motion={null} label="" className={styles.figure} />
}
