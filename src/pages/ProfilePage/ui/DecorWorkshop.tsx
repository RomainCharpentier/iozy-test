import styles from '@/pages/ProfilePage/ui/Progress.module.scss'
import ds from '@/styles/shared/DesignSystem.module.scss'
import { Lock } from 'lucide-react'
import type { ReactNode } from 'react'
import PlayerAvatar from '@/components/common/PlayerAvatar'
import type { CharacterSpec } from '@/components/character/parts'
import type { AccountProgress, CatalogItem, LookSlot } from '@/services/accountService'

const SLOTS: { slot: LookSlot; label: string }[] = [
  { slot: 'bg', label: 'Fond' },
  { slot: 'frame', label: 'Cadre' },
  { slot: 'title', label: 'Titre' },
]

interface DecorWorkshopProps {
  progress: AccountProgress
  /** Le personnage montré dans les aperçus */
  character: CharacterSpec
  onPickLook: (slot: LookSlot, id: string) => void
}

/** Une case du catalogue : choisie, libre, ou verrouillée avec ce qu'il faut pour l'avoir */
function Choice({
  item,
  selected,
  onPick,
  wide,
  preview,
}: {
  item: CatalogItem
  selected: boolean
  onPick: () => void
  wide?: boolean
  /** Un aperçu à la place du libellé (fond, cadre) */
  preview?: ReactNode
}) {
  const locked = !item.unlocked
  const label = locked ? `${item.label} — ${item.hint ?? 'à débloquer'}` : item.label
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      aria-disabled={locked || undefined}
      aria-label={label}
      title={label}
      className={`${ds.chip} ${selected ? ds.chipActive : ''} ${styles.choice} ${wide ? styles.choiceWide : ''}`}
      data-locked={locked ? 'true' : undefined}
      onClick={() => {
        if (!locked && !selected) onPick()
      }}
    >
      {preview}
      <span aria-hidden="true">{item.label}</span>
      {locked && <Lock size={11} className={styles.lock} aria-hidden="true" />}
    </button>
  )
}

/**
 * Le décor du personnage (avec un compte) : le fond et le cadre de sa pastille, son titre.
 * Les pièces verrouillées restent visibles, avec le niveau ou le succès qui les débloque.
 * Il s'affiche dans l'onglet « Décor » de l'atelier du personnage.
 */
export default function DecorWorkshop({ progress, character, onPickLook }: DecorWorkshopProps) {
  return (
    <div className={styles.workshop} data-testid="decor-workshop">
      {SLOTS.map(({ slot, label }) => (
        <div key={slot} className={styles.row}>
          <span id={`decor-${slot}`} className={styles.rowLabel}>
            {label}
          </span>
          <div role="radiogroup" aria-labelledby={`decor-${slot}`} className={styles.grid}>
            {progress.catalog[slot].map((item) => (
              <Choice
                key={item.id}
                item={item}
                selected={item.id === progress.look[slot]}
                onPick={() => onPickLook(slot, item.id)}
                wide
                preview={
                  (slot === 'bg' || slot === 'frame') && item.id !== 'aucun' ? (
                    <PlayerAvatar
                      className={styles.preview}
                      look={{
                        bg: slot === 'bg' ? item.id : 'aucun',
                        frame: slot === 'frame' ? item.id : 'aucun',
                        accessory: null,
                        title: null,
                        character,
                      }}
                    />
                  ) : undefined
                }
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
