import styles from '@/pages/ProfilePage/ui/CharacterWorkshop.module.scss'
import ds from '@/styles/shared/DesignSystem.module.scss'
import { useEffect, useMemo, useState } from 'react'
import { Dices, Lock, Undo2 } from 'lucide-react'
import Character from '@/components/character/Character'
import {
  CLOTH,
  DEFAULT_CHARACTER,
  HAIR,
  IRIS,
  SKIN,
  type CharacterSlot,
  type CharacterSpec,
  type Crop,
  type Expression,
} from '@/components/character/parts'
import type { AccountProgress, CatalogItem } from '@/services/accountService'

type RowKind = 'tile' | 'swatch'

interface Row {
  slot: CharacterSlot
  label: string
  kind: RowKind
  crop?: Crop
}

const TABS: { id: string; label: string; rows: Row[] }[] = [
  { id: 'peau', label: 'Peau', rows: [{ slot: 'skin', label: 'Teint', kind: 'swatch' }] },
  {
    id: 'cheveux',
    label: 'Cheveux',
    rows: [
      { slot: 'hair', label: 'Coiffure', kind: 'tile' },
      { slot: 'hairColor', label: 'Couleur', kind: 'swatch' },
    ],
  },
  {
    id: 'yeux',
    label: 'Yeux',
    rows: [
      { slot: 'eyes', label: 'Forme', kind: 'tile' },
      { slot: 'iris', label: 'Couleur', kind: 'swatch' },
    ],
  },
  {
    id: 'tenue',
    label: 'Tenue',
    rows: [
      { slot: 'outfit', label: 'Tenue', kind: 'tile', crop: 'buste' },
      { slot: 'cloth', label: 'Couleur', kind: 'swatch' },
    ],
  },
  {
    id: 'accessoires',
    label: 'Accessoires',
    rows: [
      { slot: 'headwear', label: 'Sur la tête', kind: 'tile' },
      { slot: 'glasses', label: 'Lunettes', kind: 'tile' },
    ],
  },
]

/** La couleur d'une pastille de teinte (couleurs du personnage, pas de l'interface) */
const SWATCH: Partial<Record<CharacterSlot, Record<string, string>>> = {
  skin: SKIN,
  hairColor: HAIR,
  iris: IRIS,
  cloth: CLOTH,
}

const EXPRESSIONS: { id: Expression; label: string }[] = [
  { id: 'neutre', label: 'Neutre' },
  { id: 'joie', label: 'Joie' },
  { id: 'surpris', label: 'Surprise' },
  { id: 'triste', label: 'Raté' },
  { id: 'malice', label: 'Malice' },
]

const sameSpec = (a: CharacterSpec | null, b: CharacterSpec | null) =>
  JSON.stringify(a) === JSON.stringify(b)

/** Le prochain palier de niveau qui débloque une pièce du personnage */
export function nextCharacterUnlock(progress: AccountProgress): { level: number; labels: string[] } | null {
  let best: { level: number; labels: string[] } | null = null
  for (const items of Object.values(progress.character)) {
    for (const item of items) {
      const level = Number(/^Niveau (\d+)$/.exec(item.hint ?? '')?.[1])
      if (item.unlocked || !level || level <= progress.level) continue
      if (!best || level < best.level) best = { level, labels: [item.label] }
      else if (level === best.level) best.labels.push(item.label)
    }
  }
  return best
}

interface CharacterWorkshopProps {
  progress: AccountProgress
  /** Le personnage enregistré ; null = le compte montre encore son emoji */
  current: CharacterSpec | null
  onSave: (spec: CharacterSpec | null) => Promise<boolean>
}

/**
 * L'atelier du personnage 2D (Profil, avec un compte) : un aperçu vivant, une catégorie à
 * la fois. Les pièces verrouillées restent visibles avec ce qui les débloque ; seul
 * « Enregistrer » envoie le personnage au serveur, qui revérifie chaque pièce.
 */
export default function CharacterWorkshop({ progress, current, onSave }: CharacterWorkshopProps) {
  const [draft, setDraft] = useState<CharacterSpec>(current ?? DEFAULT_CHARACTER)
  const [tab, setTab] = useState(TABS[1].id)
  const [expression, setExpression] = useState<Expression>('neutre')
  const [busy, setBusy] = useState(false)

  // Le compte change (enregistrement, autre appareil) : l'atelier repart de lui
  useEffect(() => {
    setDraft(current ?? DEFAULT_CHARACTER)
  }, [current])

  const dirty = !sameSpec(draft, current)
  const next = useMemo(() => nextCharacterUnlock(progress), [progress])
  const activeTab = TABS.find((t) => t.id === tab) ?? TABS[0]

  const randomize = () => {
    const spec = { ...draft }
    for (const slot of Object.keys(progress.character) as CharacterSlot[]) {
      const free = progress.character[slot].filter((item) => item.unlocked)
      if (free.length > 0) spec[slot] = free[Math.floor(Math.random() * free.length)].id
    }
    setDraft(spec)
  }

  const save = async (spec: CharacterSpec | null) => {
    setBusy(true)
    try {
      await onSave(spec)
    } finally {
      setBusy(false)
    }
  }

  const item = (row: Row, choice: CatalogItem) => {
    const locked = !choice.unlocked
    // Une pièce déjà portée reste à soi, même si elle n'est plus débloquée
    const owned = current?.[row.slot] === choice.id
    const blocked = locked && !owned
    const selected = draft[row.slot] === choice.id
    const label = blocked ? `${choice.label} — ${choice.hint ?? 'à débloquer'}` : choice.label
    const pick = () => {
      if (!blocked && !selected) setDraft({ ...draft, [row.slot]: choice.id })
    }
    if (row.kind === 'swatch') {
      return (
        <button
          key={choice.id}
          type="button"
          role="radio"
          aria-checked={selected}
          aria-disabled={blocked || undefined}
          aria-label={label}
          title={label}
          className={styles.swatch}
          data-locked={blocked ? 'true' : undefined}
          style={{ background: SWATCH[row.slot]?.[choice.id] }}
          onClick={pick}
        >
          {blocked && <Lock size={12} aria-hidden="true" />}
        </button>
      )
    }
    return (
      <button
        key={choice.id}
        type="button"
        role="radio"
        aria-checked={selected}
        aria-disabled={blocked || undefined}
        aria-label={label}
        title={label}
        className={styles.tile}
        data-locked={blocked ? 'true' : undefined}
        onClick={pick}
      >
        <Character
          spec={{ ...draft, [row.slot]: choice.id }}
          crop={row.crop ?? 'tete'}
          className={styles.tileArt}
        />
        <span className={styles.tileLabel}>
          {blocked && <Lock size={11} aria-hidden="true" />}
          {blocked ? choice.hint : choice.label}
        </span>
      </button>
    )
  }

  return (
    <div className={styles.workshop} data-testid="character-workshop">
      <div className={styles.stage}>
        <div className={styles.preview} data-testid="character-preview">
          <Character spec={draft} expression={expression} pose="salut" className={styles.previewArt} />
        </div>
        <div className={styles.expressions} role="group" aria-label="Essayer une expression">
          {EXPRESSIONS.map((e) => (
            <button
              key={e.id}
              type="button"
              className={`${ds.chip} ${expression === e.id ? ds.chipActive : ''}`}
              aria-pressed={expression === e.id}
              onClick={() => setExpression(e.id)}
            >
              {e.label}
            </button>
          ))}
        </div>
        <div className={styles.actions}>
          <button
            type="button"
            className={`${ds.btn} ${ds.btnPrimary}`}
            disabled={busy || !dirty}
            onClick={() => void save(draft)}
          >
            {current ? 'Enregistrer' : 'Adopter ce personnage'}
          </button>
          <button type="button" className={`${ds.btn} ${ds.btnSecondary}`} onClick={randomize}>
            <Dices size={16} aria-hidden="true" />
            Au hasard
          </button>
          {dirty && current && (
            <button
              type="button"
              className={`${ds.btn} ${ds.btnTertiary}`}
              onClick={() => setDraft(current)}
            >
              <Undo2 size={16} aria-hidden="true" />
              Annuler
            </button>
          )}
        </div>
        {current && (
          <button
            type="button"
            className={styles.backToEmoji}
            disabled={busy}
            onClick={() => void save(null)}
          >
            Revenir à mon emoji
          </button>
        )}
      </div>

      <div className={styles.panel}>
        <div className={styles.tabs} role="tablist" aria-label="Parties du personnage">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              id={`character-tab-${t.id}`}
              aria-selected={t.id === tab}
              aria-controls="character-tabpanel"
              className={`${ds.chip} ${t.id === tab ? ds.chipActive : ''}`}
              onClick={() => setTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div
          id="character-tabpanel"
          role="tabpanel"
          aria-labelledby={`character-tab-${activeTab.id}`}
          className={styles.rows}
        >
          {activeTab.rows.map((row) => (
            <div key={row.slot} className={styles.row}>
              <span id={`character-${row.slot}`} className={styles.rowLabel}>
                {row.label}
              </span>
              <div
                role="radiogroup"
                aria-labelledby={`character-${row.slot}`}
                className={row.kind === 'swatch' ? styles.swatches : styles.tiles}
              >
                {(progress.character[row.slot] ?? []).map((choice) => item(row, choice))}
              </div>
            </div>
          ))}
        </div>
        {next && (
          <p className={styles.next} data-testid="character-next">
            <b>Au niveau {next.level}</b> : {next.labels.join(', ')}.
          </p>
        )}
      </div>
    </div>
  )
}
