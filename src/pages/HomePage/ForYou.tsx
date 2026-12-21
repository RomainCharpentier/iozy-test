import styles from '@/pages/HomePage/ForYou.module.scss'
import { useEffect, useState } from 'react'
import {
  CalendarClock,
  Castle,
  Clapperboard,
  Compass,
  Disc3,
  Gamepad2,
  Moon,
  Music,
  Palette,
  Shuffle,
  Sparkles,
  Tv,
  type LucideIcon,
} from 'lucide-react'
import SceneRow, { sceneRowStyles as row } from '@/components/common/SceneRow'
import { DEFAULT_CATEGORIES, type Category, type CategoryInfo } from '@/types'
import { loadCategories } from '@/services/categoryService'
import { countForCategories, type BankSummary } from '@/services/bankService'
import { loadProgress } from '@/services/accountService'
import { useAccount } from '@/lib/account/GameAccount'
import { parentOf, themeNameOf } from '@/lib/game/subThemes'
import { recommendRooms, type Recommendation } from '@/pages/HomePage/recommendations'
import { soundManager } from '@/utils/sounds'

/** L'image d'un thème : un décor peint et une icône à son ton (jamais d'emoji, charte) */
const THEME_LOOK: Record<string, { decor: string; Icon: LucideIcon; tone: string }> = {
  chansons: { decor: 'violet', Icon: Music, tone: 'var(--tone-violet)' },
  series: { decor: 'vert', Icon: Tv, tone: 'var(--tone-green)' },
  animes: { decor: 'aurore', Icon: Disc3, tone: 'var(--tone-pink)' },
  'animes-openings': { decor: 'rose', Icon: Sparkles, tone: 'var(--tone-pink)' },
  'animes-endings': { decor: 'cyan', Icon: Moon, tone: 'var(--tone-cyan)' },
  films: { decor: 'ambre', Icon: Clapperboard, tone: 'var(--tone-amber)' },
  jeux: { decor: 'cyan', Icon: Gamepad2, tone: 'var(--tone-cyan)' },
  disney: { decor: 'rose', Icon: Castle, tone: 'var(--tone-violet)' },
  'dessins-animes': { decor: 'ambre', Icon: Palette, tone: 'var(--tone-amber)' },
}
const lookOf = (id: Category) => THEME_LOOK[parentOf(id)] ?? THEME_LOOK.chansons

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
  const recs = recommendRooms(summary, byTheme)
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
    const look = lookOf(lead)
    return {
      title: listNames(r.categories.map((id) => themeNameOf(id, infos))),
      meta: r.found ? `${r.found} trouvés · ${count} extraits` : `${count} extraits`,
      decor: look.decor,
      Icon: r.kind === 'favorites' ? Shuffle : r.kind === 'discover' ? Compass : look.Icon,
      tone: look.tone,
    }
  }

  return (
    <section className={styles.shelf} aria-labelledby="home-foryou-title">
      <h2 id="home-foryou-title" className={styles.title}>
        Pour toi
      </h2>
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
