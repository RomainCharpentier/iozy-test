import styles from '@/pages/HomePage/ForYou.module.scss'
import { useEffect, useState } from 'react'
import { CalendarClock, Compass, Heart, Shuffle, Star } from 'lucide-react'
import SceneRow, { sceneRowStyles as row } from '@/components/common/SceneRow'
import { DEFAULT_CATEGORIES, type Category, type CategoryInfo } from '@/types'
import { loadCategories } from '@/services/categoryService'
import {
  categoriesWithQuestions,
  countForCategories,
  type BankSummary,
} from '@/services/bankService'
import { loadProgress } from '@/services/accountService'
import { useAccount } from '@/lib/account/GameAccount'
import { usePrefs } from '@/lib/account/usePrefs'
import ThemeIcon from '@/components/common/ThemeIcon'
import ds from '@/styles/shared/DesignSystem.module.scss'
import { themeNameOf } from '@/lib/game/subThemes'
import { themeLookOf } from '@/lib/game/themeLook'
import { recommendRooms, type Recommendation } from '@/pages/HomePage/recommendations'
import { soundManager } from '@/utils/sounds'

/** Le décor d'une époque */
const ERA_DECOR: Record<string, string> = {
  'Avant 1980': 'ambre',
  'Années 80': 'rose',
  'Années 90': 'cyan',
  'Années 2000': 'violet',
  'Années 2010': 'aurore',
  'Années 2020': 'vert',
}

const BADGE: Record<Recommendation['kind'], string> = {
  daily: 'Thème du jour',
  mine: 'Tes thèmes',
  favorite: 'Ton thème fort',
  favorites: 'Tes favoris',
  discover: 'À découvrir',
  era: 'Une époque',
  theme: 'Pour commencer',
}

/** « A », « A et B », « A, B et C » */
const listNames = (names: string[]) =>
  names.length < 2 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} et ${names.at(-1)}`

interface ForYouProps {
  summary: BankSummary | null | undefined
  disabled: boolean
  /** Ouvre un salon sur ces thèmes */
  onPlay: (categories: Category[]) => void
}

/**
 * « Pour toi » : des salons tout prêts, choisis selon ce que le joueur réussit (ses trouvailles
 * par thème, avec un compte) et, pour tous, le thème du jour et une époque.
 */
export default function ForYou({ summary, disabled, onPlay }: ForYouProps) {
  const account = useAccount()
  const [infos, setInfos] = useState<CategoryInfo[]>(DEFAULT_CATEGORIES)
  const [byTheme, setByTheme] = useState<Record<string, number> | null>(null)
  const { prefs, toggleFavorite } = usePrefs()
  const [picking, setPicking] = useState(false)

  useEffect(() => {
    let alive = true
    loadCategories().then((list) => {
      if (alive && list.length > 0) setInfos(list)
    })
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => {
    setByTheme(null)
    if (!account) return
    let alive = true
    loadProgress()
      .then((p) => alive && setByTheme(p.stats?.byTheme ?? null))
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [account])

  if (!summary || summary.total === 0) return null
  const recs = recommendRooms(summary, byTheme, undefined, prefs.favoriteThemes)
  if (recs.length === 0) return null

  const play = (categories: Category[]) => {
    soundManager.playStart()
    onPlay(categories)
  }

  const describe = (r: Recommendation) => {
    const lead = r.categories[0]
    const count = countForCategories(summary, r.categories)
    if (r.kind === 'era') {
      const era = r.era ?? ''
      return {
        title: era.startsWith('Années') ? `Les ${era.toLowerCase()}` : era,
        meta: `${r.categories.length} thèmes · ${count} extraits`,
        decor: ERA_DECOR[era] ?? 'violet',
        Icon: CalendarClock,
        tone: 'var(--tone-violet)',
      }
    }
    const look = themeLookOf(lead)
    return {
      title: listNames(r.categories.map((id) => themeNameOf(id, infos))),
      meta: r.found ? `${r.found} trouvés · ${count} extraits` : `${count} extraits`,
      decor: look.decor,
      Icon:
        r.kind === 'mine'
          ? Heart
          : r.kind === 'favorites'
            ? Shuffle
            : r.kind === 'discover'
              ? Compass
              : look.Icon,
      tone: look.tone,
    }
  }

  return (
    <section className={styles.shelf} aria-labelledby="home-foryou-title">
      <div className={styles.head}>
        <h2 id="home-foryou-title" className={styles.title}>
          Pour toi
        </h2>
        <button
          type="button"
          className={styles.pick}
          aria-expanded={picking}
          aria-controls="home-foryou-themes"
          onClick={() => setPicking((open) => !open)}
        >
          <Star size={15} aria-hidden="true" />
          Tes thèmes
          {prefs.favoriteThemes.length > 0 && (
            <span className={styles.pickCount}>{prefs.favoriteThemes.length}</span>
          )}
        </button>
      </div>
      {picking && (
        <div id="home-foryou-themes" className={styles.themes} role="group" aria-label="Tes thèmes">
          {categoriesWithQuestions(summary).map((id) => {
            const on = prefs.favoriteThemes.includes(id)
            return (
              <button
                key={id}
                type="button"
                className={`${ds.chip} ${on ? ds.chipActive : ''} ${styles.theme}`}
                aria-pressed={on}
                onClick={() => toggleFavorite(id)}
              >
                <ThemeIcon categoryId={id} />
                {themeNameOf(id, infos)}
                {on && <Star size={13} className={styles.star} aria-hidden="true" />}
              </button>
            )
          })}
        </div>
      )}
      <ul className={styles.grid}>
        {recs.map((r) => {
          const { title, meta, decor, Icon, tone } = describe(r)
          return (
            <li key={`${r.kind}-${r.categories.join('|')}`}>
              <SceneRow
                bg={decor}
                icon={<Icon size={26} color={tone} aria-hidden="true" />}
                tone={r.kind === 'daily' ? 'daily' : undefined}
                testId={`foryou-${r.kind}`}
                title={title}
                meta={
                  <>
                    <span className={styles.badge} data-kind={r.kind}>
                      {BADGE[r.kind]}
                    </span>
                    {meta}
                  </>
                }
                action={
                  <button
                    type="button"
                    className={row.pill}
                    disabled={disabled}
                    onClick={() => play(r.categories)}
                    aria-label={`Jouer : ${title}`}
                  >
                    Jouer
                  </button>
                }
              />
            </li>
          )
        })}
      </ul>
    </section>
  )
}
