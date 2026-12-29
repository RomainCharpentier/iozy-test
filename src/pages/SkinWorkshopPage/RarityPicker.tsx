import type { CSSProperties } from 'react'
import styles from '@/pages/SkinWorkshopPage/SkinWorkshop.module.scss'
import { radioGroupKeys } from '@/lib/radioGroupKeys'
import { RARITY_NAMES, type Rarity } from '@/services/accountService'

const TONES: Record<Rarity, string> = {
  commune: 'var(--iozy-text-dim)',
  rare: 'var(--tone-cyan)',
  legendaire: 'var(--tone-amber)',
  mythique: 'var(--tone-violet)',
}
const toneOf = (rarity: Rarity) => ({ '--rarity': TONES[rarity] }) as CSSProperties

/** Le losange et le nom d'une rareté */
export function RarityTag({ rarity }: { rarity: Rarity }) {
  return (
    <small className={styles.rarity} style={toneOf(rarity)}>
      {RARITY_NAMES[rarity]}
    </small>
  )
}

export default function RarityPicker({
  value,
  onChange,
}: {
  value: Rarity
  onChange: (rarity: Rarity) => void
}) {
  return (
    <div className={styles.field}>
      <span className={styles.label}>Rareté</span>
      <div
        className={styles.rarities}
        role="radiogroup"
        aria-label="Rareté"
        onKeyDown={radioGroupKeys}
      >
        {(Object.keys(TONES) as Rarity[]).map((r) => (
          <button
            key={r}
            type="button"
            role="radio"
            aria-checked={value === r}
            tabIndex={value === r ? 0 : -1}
            style={toneOf(r)}
            onClick={() => onChange(r)}
          >
            {RARITY_NAMES[r]}
          </button>
        ))}
      </div>
    </div>
  )
}
