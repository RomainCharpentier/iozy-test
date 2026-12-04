import ds from '@/styles/shared/DesignSystem.module.scss'
import styles from '@/components/common/AvatarPicker.module.scss'
import { AVATAR_CHOICES } from '@/utils/playerAvatar'

interface AvatarPickerProps {
  value: string
  onPick: (emoji: string) => void
  /** L'id du libellé qui nomme le groupe */
  labelledBy: string
  /** Plus serré (la feuille « Ton nom ») */
  compact?: boolean
}

/** La grille d'avatars : Profil (avec ou sans compte) et feuille « Ton nom » */
export default function AvatarPicker({
  value,
  onPick,
  labelledBy,
  compact = false,
}: AvatarPickerProps) {
  return (
    <div
      role="radiogroup"
      aria-labelledby={labelledBy}
      className={`${styles.grid} ${compact ? styles.compact : ''}`}
      data-testid="avatar-picker"
    >
      {AVATAR_CHOICES.map(({ emoji, label }) => {
        const selected = emoji === value
        return (
          <button
            key={emoji}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={label}
            title={label}
            className={`${ds.chip} ${selected ? ds.chipActive : ''} ${styles.choice}`}
            onClick={() => onPick(emoji)}
          >
            <span aria-hidden="true">{emoji}</span>
          </button>
        )
      })}
    </div>
  )
}
