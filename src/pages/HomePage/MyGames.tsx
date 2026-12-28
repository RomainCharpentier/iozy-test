import styles from '@/pages/HomePage/WaysToPlay.module.scss'
import { Trash2 } from 'lucide-react'
import SceneRow, { sceneRowStyles as row } from '@/components/common/SceneRow'
import { usePrefs } from '@/lib/account/usePrefs'
import { themeLookOf } from '@/lib/game/themeLook'
import { readRules, rulesBrief, rulesWithTeams } from '@/lib/game/rules'
import type { GameType } from '@/services/prefsService'
import { soundManager } from '@/utils/sounds'

interface MyGamesProps {
  disabled: boolean
  /** Ouvre un salon réglé comme ce type de partie */
  onPlay: (type: GameType) => void
}

/** « Tes parties » : les salons que le joueur a enregistrés, à relancer d'un geste */
export default function MyGames({ disabled, onPlay }: MyGamesProps) {
  const { prefs, removeGameType } = usePrefs()
  if (prefs.gameTypes.length === 0) return null

  return (
    <section className={styles.shelf} aria-labelledby="home-mygames-title">
      <h2 id="home-mygames-title" className={styles.title}>
        Tes parties
      </h2>
      <ul className={styles.grid}>
        {prefs.gameTypes.map((type) => {
          const look = themeLookOf(type.categories[0] ?? '')
          const rules = rulesWithTeams(readRules(type.rules), type.teams)
          const meta = [
            `${rules.survival ? 'Survie' : `${type.questionCount} extraits`} · ${type.timeLimit} s`,
            type.teams ? `${type.teams} équipes` : null,
            rulesBrief(rules).split(',')[0],
          ]
            .filter(Boolean)
            .join(' · ')
          return (
            <li key={type.id}>
              <SceneRow
                bg={look.decor}
                icon={<look.Icon size={26} color={look.tone} aria-hidden="true" />}
                testId={`mygame-${type.id}`}
                title={type.name}
                meta={meta}
                action={
                  <span className={styles.actions}>
                    <button
                      type="button"
                      className={styles.remove}
                      onClick={() => removeGameType(type.id)}
                      aria-label={`Supprimer : ${type.name}`}
                      title="Supprimer"
                    >
                      <Trash2 size={16} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className={row.pill}
                      disabled={disabled}
                      onClick={() => {
                        soundManager.playStart()
                        onPlay(type)
                      }}
                      aria-label={`Jouer : ${type.name}`}
                    >
                      Jouer
                    </button>
                  </span>
                }
              />
            </li>
          )
        })}
      </ul>
    </section>
  )
}
