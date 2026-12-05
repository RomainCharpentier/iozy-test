import styles from '@/pages/ProfilePage/ui/CharacterWorkshop.module.scss'
import ds from '@/styles/shared/DesignSystem.module.scss'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Dices, Lock, PartyPopper, Undo2 } from 'lucide-react'
import Character from '@/components/character/Character'
import {
  CLOTH,
  HAIR,
  catchphraseOf,
  IRIS,
  SKIN,
  type CharacterSlot,
  type CharacterSpec,
  type Crop,
  type Expression,
} from '@/components/character/parts'
import type { CatalogItem } from '@/services/accountService'

type RowKind = 'tile' | 'swatch' | 'phrase'

interface Row {
  slot: CharacterSlot
  label: string
  kind: RowKind
  crop?: Crop
  /** La tuile joue la trouvaille en boucle */
  demo?: boolean
}

const TABS: { id: string; label: string; rows: Row[] }[] = [
  {
    id: 'style',
    label: 'Style',
    rows: [
      { slot: 'eyes', label: 'Coup de crayon', kind: 'tile' },
      { slot: 'personality', label: 'Caractère', kind: 'tile', crop: 'buste' },
      { slot: 'stance', label: 'Posture', kind: 'tile', crop: 'corps' },
      { slot: 'catchphrase', label: 'Son cri quand il trouve', kind: 'phrase' },
    ],
  },
  {
    id: 'visage',
    label: 'Visage',
    rows: [
      { slot: 'skin', label: 'Teint', kind: 'swatch' },
      { slot: 'iris', label: 'Couleur des yeux', kind: 'swatch' },
      { slot: 'brows', label: 'Sourcils', kind: 'tile' },
      { slot: 'mouth', label: 'Bouche', kind: 'tile' },
      { slot: 'marks', label: 'Signe particulier', kind: 'tile' },
    ],
  },
  {
    id: 'cheveux',
    label: 'Cheveux',
    rows: [
      { slot: 'hair', label: 'Coiffure', kind: 'tile' },
      { slot: 'hairColor', label: 'Couleur', kind: 'swatch' },
    ],
  },
  {
    id: 'tenue',
    label: 'Tenue',
    rows: [
      { slot: 'outfit', label: 'Tenue', kind: 'tile', crop: 'buste' },
      { slot: 'cloth', label: 'Couleur (tenues classiques)', kind: 'swatch' },
    ],
  },
  {
    id: 'accessoires',
    label: 'Accessoires',
    rows: [
      { slot: 'headwear', label: 'Sur la tête', kind: 'tile' },
      { slot: 'glasses', label: 'Sur les yeux', kind: 'tile' },
      { slot: 'neck', label: 'Autour du cou', kind: 'tile', crop: 'buste' },
    ],
  },
  {
    id: 'compagnon',
    label: 'Compagnon',
    rows: [{ slot: 'companion', label: 'À ses pieds', kind: 'tile', crop: 'corps' }],
  },
  {
    id: 'animations',
    label: 'Animations',
    rows: [
      { slot: 'idle', label: 'Au repos', kind: 'tile', crop: 'corps' },
      { slot: 'cheer', label: 'Quand il trouve', kind: 'tile', crop: 'corps', demo: true },
      { slot: 'aura', label: 'Effet autour de lui', kind: 'tile', crop: 'buste' },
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

/** L'indice court d'une tuile : « Niveau 3 », ou le seul nom du succès (le titre dit tout) */
const shortHint = (hint?: string) => (hint ?? 'à débloquer').replace(/^Succès « (.*) »$/, '$1')

const sameSpec = (a: CharacterSpec | null, b: CharacterSpec | null) =>
  JSON.stringify(a) === JSON.stringify(b)

/** Le prochain palier de niveau qui débloque une pièce du personnage */
export function nextCharacterUnlock(
  catalog: Partial<Record<CharacterSlot, CatalogItem[]>>,
  level: number
): { level: number; labels: string[] } | null {
  let best: { level: number; labels: string[] } | null = null
  for (const items of Object.values(catalog)) {
    for (const item of items ?? []) {
      const at = Number(/^Niveau (\d+)$/.exec(item.hint ?? '')?.[1])
      if (item.unlocked || !at || at <= level) continue
      if (!best || at < best.level) best = { level: at, labels: [item.label] }
      else if (at === best.level) best.labels.push(item.label)
    }
  }
  return best
}

interface CharacterWorkshopProps {
  /** Le catalogue : chaque pièce, libre ou à débloquer (avec ce qu'il faut pour l'avoir) */
  catalog: Partial<Record<CharacterSlot, CatalogItem[]>>
  /** Niveau du compte, pour annoncer le prochain palier ; absent sans compte */
  level?: number
  /** Le personnage enregistré ; null = pas encore composé */
  current: CharacterSpec | null
  /** Le point de départ sans personnage enregistré (celui qu'on voit déjà en partie) */
  fallback: CharacterSpec
  onSave: (spec: CharacterSpec) => Promise<boolean>
  /** Onglet « Décor » (fond, cadre, titre gagnés en jouant), avec un compte */
  decor?: ReactNode
}

/**
 * L'atelier du personnage 2D (Profil) : un aperçu vivant, une catégorie à la fois. Les
 * pièces verrouillées restent visibles avec ce qui les débloque ; seul « Enregistrer »
 * garde le personnage (le serveur revérifie chaque pièce). `fallback` doit être stable.
 */
export default function CharacterWorkshop({
  catalog,
  level,
  current,
  fallback,
  onSave,
  decor,
}: CharacterWorkshopProps) {
  const [draft, setDraft] = useState<CharacterSpec>(current ?? fallback)
  const [tab, setTab] = useState(TABS[0].id)
  const [expression, setExpression] = useState<Expression>('neutre')
  const [busy, setBusy] = useState(false)
  // « Trouvé ! » rejoue l'animation de trouvaille sur l'aperçu
  const [hopKey, setHopKey] = useState(0)

  // Le compte change (enregistrement, autre appareil) : l'atelier repart de lui
  useEffect(() => {
    setDraft(current ?? fallback)
  }, [current, fallback])

  const dirty = !sameSpec(draft, current)
  const next = useMemo(
    () => (typeof level === 'number' ? nextCharacterUnlock(catalog, level) : null),
    [catalog, level]
  )
  const tabs = decor ? [...TABS, { id: 'decor', label: 'Décor', rows: [] }] : TABS
  const activeTab = tabs.find((t) => t.id === tab) ?? TABS[0]

  const randomize = () => {
    const spec = { ...draft }
    for (const slot of Object.keys(catalog) as CharacterSlot[]) {
      const free = (catalog[slot] ?? []).filter((item) => item.unlocked)
      if (free.length > 0) spec[slot] = free[Math.floor(Math.random() * free.length)].id
    }
    setDraft(spec)
  }

  const save = async (spec: CharacterSpec) => {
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
    if (row.kind === 'phrase') {
      return (
        <button
          key={choice.id}
          type="button"
          role="radio"
          aria-checked={selected}
          aria-disabled={blocked || undefined}
          aria-label={label}
          title={label}
          className={`${ds.chip} ${selected ? ds.chipActive : ''} ${styles.phrase}`}
          data-locked={blocked ? 'true' : undefined}
          onClick={pick}
        >
          {blocked && <Lock size={11} aria-hidden="true" />}
          {blocked ? `${choice.label} · ${choice.hint}` : choice.label}
        </button>
      )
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
          demo={row.demo}
          className={styles.tileArt}
        />
        <span className={styles.tileLabel}>
          {blocked && <Lock size={11} aria-hidden="true" />}
          {blocked ? shortHint(choice.hint) : choice.label}
        </span>
      </button>
    )
  }

  return (
    <div className={styles.workshop} data-testid="character-workshop">
      <div className={styles.stage}>
        <div className={styles.preview} data-testid="character-preview">
          <span className={styles.previewBubble} data-testid="character-catchphrase">
            {catchphraseOf(draft)}
          </span>
          <Character
            key={hopKey}
            spec={draft}
            expression={expression}
            pose={expression === 'joie' ? 'victoire' : 'repos'}
            hop={hopKey > 0}
            className={styles.previewArt}
          />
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
          <button
            type="button"
            className={ds.chip}
            onClick={() => {
              setExpression('joie')
              setHopKey((k) => k + 1)
            }}
            data-testid="character-cheer"
          >
            <PartyPopper size={14} aria-hidden="true" />
            Trouvé !
          </button>
        </div>
        <div className={styles.actions}>
          <button
            type="button"
            className={`${ds.btn} ${ds.btnPrimary}`}
            disabled={busy || (!dirty && current !== null)}
            onClick={() => void save(draft)}
          >
            Enregistrer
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
      </div>

      <div className={styles.panel}>
        <div className={styles.tabs} role="tablist" aria-label="Parties du personnage">
          {tabs.map((t) => (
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
          {activeTab.id === 'decor' && decor}
          {activeTab.rows.map((row) => (
            <div key={row.slot} className={styles.row}>
              <span id={`character-${row.slot}`} className={styles.rowLabel}>
                {row.label}
              </span>
              <div
                role="radiogroup"
                aria-labelledby={`character-${row.slot}`}
                className={row.kind === 'tile' ? styles.tiles : styles.swatches}
              >
                {(catalog[row.slot] ?? []).map((choice) => item(row, choice))}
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
