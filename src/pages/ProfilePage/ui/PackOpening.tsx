import styles from '@/pages/ProfilePage/ui/PackOpening.module.scss'
import ds from '@/styles/shared/DesignSystem.module.scss'
import * as Dialog from '@radix-ui/react-dialog'
import { Eye, Gem, Sparkles, X } from 'lucide-react'
import ChibiView from '@/components/avatar/ChibiView'
import PlayerAvatar from '@/components/common/PlayerAvatar'
import { sceneOf } from '@/lib/avatar/player'
import { RARITY_NAMES, type ChibiChoice, type PackPiece } from '@/services/accountService'

const SLOT_NAMES: Record<PackPiece['slot'], string> = {
  bg: 'Fond',
  frame: 'Cadre',
  palette: 'Palette',
}

interface PackOpeningProps {
  /** Les pièces du paquet ouvert ; null : fenêtre fermée */
  pieces: PackPiece[] | null
  /** Le chibi porté, pour montrer un cadre sur sa tête */
  chibi: ChibiChoice
  /** Paquets qui restent à ouvrir */
  remaining: number
  opening: boolean
  onOpenNext: () => void
  /** Essayer une pièce sur la scène (et fermer) */
  onTry: (piece: PackPiece) => void
  onClose: () => void
}

/**
 * Le paquet ouvert : trois cartes retournées l'une après l'autre, la plus rare en dernier.
 * Une pièce nouvelle s'essaie tout de suite ; un doublon dit ce qu'il rapporte en éclats.
 */
export default function PackOpening({
  pieces,
  chibi,
  remaining,
  opening,
  onOpenNext,
  onTry,
  onClose,
}: PackOpeningProps) {
  const firstNew = pieces?.find((p) => p.isNew) ?? null
  const shards = pieces?.reduce((sum, p) => sum + p.shards, 0) ?? 0
  return (
    <Dialog.Root open={pieces !== null} onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className={styles.overlay} />
        <Dialog.Content className={styles.dialog} data-testid="pack-opening">
          <header className={styles.top}>
            <Dialog.Title className={styles.title}>Ton paquet</Dialog.Title>
            <Dialog.Close asChild>
              <button type="button" className={styles.close} aria-label="Fermer">
                <X size={18} aria-hidden="true" />
              </button>
            </Dialog.Close>
          </header>
          <Dialog.Description className={styles.lead}>
            {shards > 0
              ? `Les doublons sont rendus en éclats : +${shards} pour toi.`
              : 'Trois pièces, la plus rare en dernier.'}
          </Dialog.Description>

          {/* La clé change à chaque paquet : les cartes rejouent leur arrivée */}
          <ul className={styles.cards} key={pieces?.map((p) => p.id).join()}>
            {pieces?.map((piece, i) => (
              <li
                key={`${piece.slot}:${piece.id}`}
                className={styles.card}
                data-rarity={piece.rarity}
                style={{ animationDelay: `${i * 0.35}s` }}
              >
                <span className={styles.art} aria-hidden="true">
                  <PieceArt piece={piece} chibi={chibi} />
                </span>
                <span className={styles.body}>
                  <span className={styles.slot}>
                    {SLOT_NAMES[piece.slot]}
                    {piece.avatarName ? ` ${ofName(piece.avatarName)}` : ''}
                  </span>
                  <span className={styles.name}>{piece.label}</span>
                  <span className={styles.rarity} data-rarity={piece.rarity}>
                    {RARITY_NAMES[piece.rarity]}
                  </span>
                  {piece.isNew ? (
                    <span className={styles.isNew}>Nouveau</span>
                  ) : (
                    <span className={styles.dup}>
                      Déjà à toi · <Gem size={12} aria-hidden="true" /> +{piece.shards} éclats
                    </span>
                  )}
                </span>
              </li>
            ))}
          </ul>

          <footer className={styles.actions}>
            {firstNew && (
              <button
                type="button"
                className={`${ds.btn} ${ds.btnPrimary}`}
                onClick={() => onTry(firstNew)}
              >
                <Eye size={16} aria-hidden="true" />
                Essayer {firstNew.label}
              </button>
            )}
            {remaining > 0 && (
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
            <Dialog.Close asChild>
              <button type="button" className={`${ds.btn} ${ds.btnTertiary}`}>
                Plus tard
              </button>
            </Dialog.Close>
          </footer>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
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
        look={{ bg: 'aucun', frame: piece.id, accessory: null, title: null, chibi }}
      />
    )
  }
  const [avatar, palette] = piece.id.split(':')
  return <ChibiView look={{ avatar, palette }} motion={null} label="" className={styles.figure} />
}
