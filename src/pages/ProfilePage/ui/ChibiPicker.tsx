import { useState } from 'react'
import { Check } from 'lucide-react'
import styles from '@/pages/ProfilePage/ui/ChibiPicker.module.scss'
import ChibiView from '@/components/avatar/ChibiView'
import type { ChibiCatalogEntry, ChibiChoice } from '@/services/accountService'

/**
 * Choisir son avatar chibi : un avatar, puis une de ses palettes. Chaque clic enregistre ;
 * « Personnage 2D » revient au personnage composé plus bas. Pas de teint (décision du 2026-12-07).
 */
export default function ChibiPicker({
  catalog,
  current,
  onPick,
}: {
  catalog: ChibiCatalogEntry[]
  current: ChibiChoice | null
  onPick: (choice: ChibiChoice | null) => Promise<unknown>
}) {
  const [busy, setBusy] = useState(false)
  const pick = async (choice: ChibiChoice | null) => {
    if (busy) return
    setBusy(true)
    try {
      await onPick(choice)
    } finally {
      setBusy(false)
    }
  }
  const avatar = catalog.find((a) => a.id === current?.avatar)

  return (
    <div className={styles.picker} aria-busy={busy}>
      <div>
        <h3 className={styles.label}>Avatar</h3>
        <div className={styles.tiles} role="group" aria-label="Avatar">
          <button
            type="button"
            className={`${styles.tile} ${styles.none}`}
            aria-pressed={!current}
            onClick={() => void pick(null)}
          >
            <span className={styles.noneText}>Personnage 2D</span>
            <span className={styles.tileMeta}>celui que tu composes plus bas</span>
          </button>
          {catalog.map((a) => (
            <button
              key={a.id}
              type="button"
              className={styles.tile}
              aria-pressed={current?.avatar === a.id}
              onClick={() =>
                current?.avatar !== a.id && void pick({ avatar: a.id, palette: a.palettes[0].id })
              }
            >
              <ChibiView look={{ avatar: a.id }} motion={null} height={120} label="" />
              <span className={styles.tileName}>
                {current?.avatar === a.id && <Check size={14} aria-hidden="true" />}
                {a.name}
              </span>
            </button>
          ))}
        </div>
      </div>
      {avatar && current && (
        <div>
          <h3 className={styles.label}>Palette</h3>
          <div className={styles.tiles} role="group" aria-label="Palette">
            {avatar.palettes.map((p) => (
              <button
                key={p.id}
                type="button"
                className={styles.tile}
                aria-pressed={current.palette === p.id}
                onClick={() =>
                  current.palette !== p.id && void pick({ avatar: avatar.id, palette: p.id })
                }
              >
                <ChibiView
                  look={{ avatar: avatar.id, palette: p.id }}
                  motion={null}
                  height={120}
                  label=""
                />
                <span className={styles.tileName}>
                  {current.palette === p.id && <Check size={14} aria-hidden="true" />}
                  {p.name}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
