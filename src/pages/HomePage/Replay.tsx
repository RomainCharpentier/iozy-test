import styles from '@/pages/HomePage/Shelf.module.scss'
import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, RotateCcw, Trash2 } from 'lucide-react'
import ThemeIcon from '@/components/common/ThemeIcon'
import { usePrefs } from '@/lib/account/usePrefs'
import { modeOfGame, recentBeside, type RecentGame } from '@/lib/game/recentGames'
import { describeThemes } from '@/lib/game/universes'
import { categoriesWithQuestions, type BankSummary } from '@/services/bankService'
import type { CategoryInfo } from '@/types'
import { soundManager } from '@/utils/sounds'

interface ReplayProps {
  summary: BankSummary | null | undefined
  infos: CategoryInfo[]
  disabled: boolean
  onPlay: (game: RecentGame) => void
}

/** « Rejouer » : la dernière partie de l'appareil, puis les précédentes et celles enregistrées */
export default function Replay({ summary, infos, disabled, onPlay }: ReplayProps) {
  const { prefs, removeGameType } = usePrefs()
  const [index, setIndex] = useState(0)
  const games = useMemo(
    () => [
      ...recentBeside(prefs.gameTypes).map((game) => ({
        game,
        id: null,
        name: modeOfGame(game).name,
      })),
      ...prefs.gameTypes.map((type) => ({
        game: type as RecentGame,
        id: type.id,
        name: type.name,
      })),
    ],
    [prefs.gameTypes]
  )
  if (games.length === 0) return null

  // Une partie enregistrée supprimée : on reste sur la dernière
  const at = Math.min(index, games.length - 1)
  const { game, id, name } = games[at]
  const mode = modeOfGame(game)
  const themes = describeThemes(
    game.categories,
    summary ? categoriesWithQuestions(summary) : [],
    infos
  )
  const details = [
    // En survie, la partie dure tant qu'il reste des vies
    mode.id === 'survival' ? null : `${game.questionCount} extraits`,
    game.solo ? 'En solo' : null,
    id ? mode.name : null,
    game.teams ? `${game.teams} équipes` : null,
  ]
    .filter(Boolean)
    .join(' · ')

  return (
    <section className={styles.section} aria-labelledby="home-replay-title">
      <header className={styles.header}>
        <h2 id="home-replay-title" className={styles.title}>
          Rejouer
        </h2>
        {games.length > 1 && (
          <span className={styles.steps}>
            <button
              type="button"
              className={`${styles.pill} ${styles.icon}`}
              disabled={at === 0}
              onClick={() => setIndex(at - 1)}
              aria-label="Partie plus récente"
            >
              <ChevronLeft size={18} aria-hidden="true" />
            </button>
            <button
              type="button"
              className={`${styles.pill} ${styles.icon}`}
              disabled={at === games.length - 1}
              onClick={() => setIndex(at + 1)}
              aria-label="Partie plus ancienne"
            >
              <ChevronRight size={18} aria-hidden="true" />
            </button>
          </span>
        )}
      </header>
      <article className={styles.card} data-testid="replay">
        <strong className={styles.name}>{name}</strong>
        <span className={styles.meta}>
          {game.categories.length === 1 && <ThemeIcon categoryId={game.categories[0]} size={18} />}
          <span>{themes}</span>
        </span>
        {details && (
          <span className={styles.meta}>
            <span>{details}</span>
          </span>
        )}
        <div className={styles.foot}>
          <button
            type="button"
            className={styles.pill}
            disabled={disabled}
            onClick={() => {
              soundManager.play('enter')
              onPlay(game)
            }}
            aria-label={`Rejouer : ${[name, themes, details].filter(Boolean).join(', ')}`}
          >
            <RotateCcw size={17} aria-hidden="true" />
            Rejouer
          </button>
          {id && (
            <button
              type="button"
              className={`${styles.pill} ${styles.icon}`}
              onClick={() => removeGameType(id)}
              aria-label={`Supprimer : ${name}`}
              title="Supprimer"
            >
              <Trash2 size={16} aria-hidden="true" />
            </button>
          )}
        </div>
      </article>
    </section>
  )
}
