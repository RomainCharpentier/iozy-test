import styles from '@/pages/ProfilePage/ui/Progress.module.scss'
import ds from '@/styles/shared/DesignSystem.module.scss'
import { Lock } from 'lucide-react'
import type { ReactNode } from 'react'
import PlayerAvatar from '@/components/common/PlayerAvatar'
import type { AccountProgress, CatalogItem, LookSlot } from '@/services/accountService'

const SLOTS: { slot: LookSlot; label: string }[] = [
  { slot: 'bg', label: 'Fond' },
  { slot: 'frame', label: 'Cadre' },
  { slot: 'accessory', label: 'Accessoire' },
  { slot: 'title', label: 'Titre' },
]

interface AvatarWorkshopProps {
  progress: AccountProgress
  avatar: string
  /** Avec un personnage 2D, l'emoji et son accessoire ne se voient plus : on les cache */
  hasCharacter?: boolean
  onPickAvatar: (emoji: string) => void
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
  /** Un aperçu à la place de l'emoji (fond, cadre) */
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
      <span aria-hidden="true">{item.emoji ?? item.label}</span>
      {locked && <Lock size={11} className={styles.lock} aria-hidden="true" />}
    </button>
  )
}

/**
 * L'atelier de l'avatar (avec un compte) : personnage, fond, cadre, accessoire, titre.
 * Les pièces verrouillées restent visibles, avec le niveau ou le succès qui les débloque.
 */
export default function AvatarWorkshop({
  progress,
  avatar,
  hasCharacter = false,
  onPickAvatar,
  onPickLook,
}: AvatarWorkshopProps) {
  const rows: {
    key: string
    label: string
    items: CatalogItem[]
    current: string
    pick: (id: string) => void
    wide?: boolean
  }[] = [
    {
      key: 'base',
      label: 'Personnage',
      items: progress.catalog.base,
      current: avatar,
      pick: onPickAvatar,
    },
    ...SLOTS.map(({ slot, label }) => ({
      key: slot,
      label,
      items: progress.catalog[slot],
      current: progress.look[slot],
      pick: (id: string) => onPickLook(slot, id),
      wide: slot !== 'accessory',
    })),
  ]
  const shown = hasCharacter ? rows.filter((r) => r.key !== 'base' && r.key !== 'accessory') : rows
  return (
    <div className={styles.workshop} data-testid="avatar-workshop">
      {shown.map((row) => (
        <div key={row.key} className={styles.row}>
          <span id={`workshop-${row.key}`} className={styles.rowLabel}>
            {row.label}
          </span>
          <div role="radiogroup" aria-labelledby={`workshop-${row.key}`} className={styles.grid}>
            {row.items.map((item) => (
              <Choice
                key={item.id}
                item={item}
                selected={item.id === row.current}
                onPick={() => row.pick(item.id)}
                wide={row.wide || (row.key === 'accessory' && !item.emoji)}
                preview={
                  (row.key === 'bg' || row.key === 'frame') && item.id !== 'aucun' ? (
                    <PlayerAvatar
                      className={styles.preview}
                      avatar={avatar}
                      look={{
                        bg: row.key === 'bg' ? item.id : 'aucun',
                        frame: row.key === 'frame' ? item.id : 'aucun',
                        accessory: null,
                        title: null,
                        character: progress.look.character,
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
