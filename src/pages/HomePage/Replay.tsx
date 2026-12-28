import styles from '@/pages/HomePage/Replay.module.scss'
import { useMemo } from 'react'
import { Bookmark, Play, Trash2 } from 'lucide-react'
import { ModeSymbol } from '@/components/common/LobbyStage'
import { usePrefs } from '@/lib/account/usePrefs'
import { modeOfGame, recentBeside, type RecentGame } from '@/lib/game/recentGames'
import { themeNameOf } from '@/lib/game/subThemes'
import { categoriesWithQuestions, type BankSummary } from '@/services/bankService'
import type { CategoryInfo } from '@/types'
import { soundManager } from '@/utils/sounds'

interface ReplayProps {
  summary: BankSummary | null | undefined
  infos: CategoryInfo[]
  disabled: boolean
  onPlay: (game: RecentGame) => void
}

/** « Rejouer » : les dernières parties de l'appareil, puis celles que le joueur a enregistrées */
export default function Replay({ summary, infos, disabled, onPlay }: ReplayProps) {
  const { prefs, removeGameType } = usePrefs()
  const recent = useMemo(() => recentBeside(prefs.gameTypes), [prefs.gameTypes])
  if (recent.length === 0 && prefs.gameTypes.length === 0) return null

  const themesOf = (ids: string[]) => {
    const all = summary ? categoriesWithQuestions(summary) : []
    if (all.length > 1 && all.every((id) => ids.includes(id))) return 'Tous les thèmes'
    if (ids.length > 2) return `${ids.length} thèmes`
    return ids.map((id) => themeNameOf(id, infos)).join(', ')
  }

  const cards = [
    ...recent.map((game) => ({ game, id: null, name: modeOfGame(game).name })),
    ...prefs.gameTypes.map((type) => ({ game: type as RecentGame, id: type.id, name: type.name })),
  ]

  return (
    <section className={styles.shelf} aria-labelledby="home-replay-title">
      <h2 id="home-replay-title" className={styles.title}>
        Rejouer
      </h2>
      <ul className={styles.row}>
        {cards.map(({ game, id, name }, i) => {
          const mode = modeOfGame(game)
          const meta = [
            game.solo ? 'En solo' : null,
            id ? mode.name : null,
            // En survie, la partie dure tant qu'il reste des vies
            mode.id === 'survival' ? null : `${game.questionCount} extraits`,
            themesOf(game.categories),
            game.teams ? `${game.teams} équipes` : null,
          ]
            .filter(Boolean)
            .join(' · ')
          return (
            <li key={id ?? `r${i}`} className={styles.card} data-testid="replay">
              <button
                type="button"
                className={styles.play}
                disabled={disabled}
                onClick={() => {
                  soundManager.playStart()
                  onPlay(game)
                }}
                aria-label={`Rejouer : ${name}, ${meta}`}
              >
                <span className={styles.symbol}>
                  {id ? (
                    <Bookmark size={20} aria-hidden="true" />
                  ) : (
                    <ModeSymbol
                      id={mode.id}
                      size={mode.id === 'survival' || mode.id === 'frenzy' ? 13 : 20}
                    />
                  )}
                </span>
                <span className={styles.text}>
                  <span className={styles.name}>{name}</span>
                  <span className={styles.meta}>{meta}</span>
                </span>
                <Play size={18} fill="currentColor" className={styles.go} aria-hidden="true" />
              </button>
              {id && (
                <button
                  type="button"
                  className={styles.remove}
                  onClick={() => removeGameType(id)}
                  aria-label={`Supprimer : ${name}`}
                  title="Supprimer"
                >
                  <Trash2 size={16} aria-hidden="true" />
                </button>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
