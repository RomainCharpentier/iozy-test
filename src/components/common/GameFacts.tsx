import { useEffect, useState } from 'react'
import { EyeOff, ListPlus, LightbulbOff, Timer, Tag, Users } from 'lucide-react'
import ThemeIcon from '@/components/common/ThemeIcon'
import { ModeSymbol } from '@/components/common/LobbyStage'
import { loadCategories } from '@/services/categoryService'
import { loadBankSummary } from '@/services/bankService'
import { TIMING } from '@/services/gameService'
import { modeOf } from '@/lib/game/modes'
import { estimateMinutes, readRules, rulesWithTeams, type GameRules } from '@/lib/game/rules'
import { themeNameOf } from '@/lib/game/subThemes'
import { universesOf } from '@/lib/game/universes'
import type { Category, CategoryInfo } from '@/types'
import styles from '@/components/common/GameFacts.module.scss'

/** Au-delà, un nombre : la carte garde sa hauteur */
const THEMES_MAX = 4

/** La partie qui attend, en pastilles : le jeu, la durée, les thèmes, ce que l'hôte a changé */
export default function GameFacts({
  settings,
  rule = false,
  children,
}: {
  settings: {
    categories: Category[]
    questionCount?: number | null
    defaultTimeLimit?: number
    teams?: number
    rules?: GameRules | null
  }
  /** Le nom du jeu est déjà écrit au-dessus : sa pastille dit sa règle */
  rule?: boolean
  children?: React.ReactNode
}) {
  const [infos, setInfos] = useState<CategoryInfo[]>([])
  const [playable, setPlayable] = useState<Category[]>([])
  useEffect(() => {
    let cancelled = false
    void Promise.all([loadCategories(), loadBankSummary()]).then(([cats, summary]) => {
      if (cancelled) return
      setInfos(cats)
      setPlayable(
        cats.map((c) => c.id).filter((id) => !summary || (summary.categories[id] ?? 0) > 0)
      )
    })
    return () => {
      cancelled = true
    }
  }, [])

  const rules = rulesWithTeams(readRules(settings.rules), settings.teams)
  const mode = modeOf(rules)
  const seconds = settings.defaultTimeLimit ?? TIMING.DEFAULT_TIME_LIMIT
  const count = settings.questionCount
  const chosen = settings.categories

  // Un univers entier tient en une pastille ; sinon ses thèmes un par un
  const themes =
    playable.length > 1 && playable.every((id) => chosen.includes(id))
      ? [{ id: '', name: 'Tous les thèmes' }]
      : universesOf([...new Set([...playable, ...chosen])], infos).flatMap((u) =>
          u.categories.length > 1 && u.categories.every((id) => chosen.includes(id))
            ? [{ id: u.categories[0], name: u.name }]
            : u.categories
                .filter((id) => chosen.includes(id))
                .map((id) => ({ id, name: themeNameOf(id, infos) }))
        )

  return (
    <ul className={styles.facts}>
      <li>
        <ModeSymbol id={mode.id} size={16} />
        {rule ? mode.rule : mode.name}
      </li>
      {rules.survival ? (
        <li>
          <Timer size={18} aria-hidden="true" />
          {seconds} s par extrait
        </li>
      ) : (
        !!count && (
          <li>
            <Timer size={18} aria-hidden="true" />
            {count} extrait{count > 1 ? 's' : ''}, {estimateMinutes(count, seconds)} min
          </li>
        )
      )}
      {infos.length > 0 &&
        (themes.length > THEMES_MAX ? (
          <li>
            <Tag size={18} aria-hidden="true" />
            {themes.length} thèmes
          </li>
        ) : (
          themes.map((t) => (
            <li key={t.id}>
              {t.id && <ThemeIcon categoryId={t.id} size={18} colored={false} />}
              {t.name}
            </li>
          ))
        ))}
      {!!settings.teams && (
        <li>
          <Users size={18} aria-hidden="true" />
          {settings.teams} équipes
        </li>
      )}
      {rules.lastPicks && (
        <li>
          <ListPlus size={18} aria-hidden="true" />
          Le dernier choisit
        </li>
      )}
      {mode.id !== 'frenzy' && rules.specials !== 'never' && rules.variants.length > 0 && (
        <li>
          <EyeOff size={18} aria-hidden="true" />
          Manches spéciales
        </li>
      )}
      {rules.hints === false && (
        <li>
          <LightbulbOff size={18} aria-hidden="true" />
          Sans indice
        </li>
      )}
      {children}
    </ul>
  )
}
