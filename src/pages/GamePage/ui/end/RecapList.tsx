import styles from '@/pages/GamePage/ui/end/EndOfGame.module.scss'
import { Fragment, useState, type CSSProperties, type ReactNode } from 'react'
import { Check, Flag, Minus, Pause, Play, X } from 'lucide-react'
import {
  describeFields,
  fastestOf,
  selfResultOf,
  type GameRecap,
  type RecapRound,
} from '@/lib/game/recap'
import { formatFoundAt, formatScore } from '@/lib/game/rules'
import type { PlayerLook } from '@/lib/game/types'
import ThemeIcon from '@/components/common/ThemeIcon'
import { themeLookOf } from '@/lib/game/themeLook'
import PlayerAvatar from '@/components/common/PlayerAvatar'

/** Les têtes sur une ligne ; les autres en « +N » */
const FINDERS_SHOWN = 4

const VERDICTS = { found: 'trouvé', missed: 'raté', silent: 'pas répondu' }

interface PlayerLike {
  id: string
  name: string
  look?: PlayerLook | null
}

/**
 * « Les N extraits » (A-04) : pour chaque extrait joué, la réponse et ses champs, qui l'a
 * trouvé, le plus rapide, ce que le joueur local a fait, et « Réécouter » au même départ.
 */
export default function RecapList({
  recap,
  players,
  selfId,
  played,
  replayingIndex,
  replayPlayer,
  onReplay,
  onFlag,
}: {
  recap: GameRecap
  players: PlayerLike[]
  selfId: string
  /** Faux pour l'hôte qui animait : rien à dire de ses réponses */
  played: boolean
  replayingIndex: number | null
  /** Le lecteur « Réécouter », déplié sous l'extrait en cours de réécoute */
  replayPlayer?: ReactNode
  onReplay: (round: RecapRound | null) => void
  onFlag?: (round: RecapRound) => void
}) {
  const [onlyMissed, setOnlyMissed] = useState(false)
  const [flagged, setFlagged] = useState<number[]>([])
  const speed = recap.mode === 'speed'
  const missedCount = recap.rounds.filter((r) => !r.found.includes(selfId)).length
  const rounds = onlyMissed ? recap.rounds.filter((r) => !r.found.includes(selfId)) : recap.rounds
  const playerOf = (id: string): PlayerLike => players.find((p) => p.id === id) ?? { id, name: '?' }
  const notPlayed = recap.totalQuestions - recap.rounds.length

  return (
    <section className={styles.recap} aria-labelledby="recap-title" data-testid="recap" id="recap">
      <header className={styles.recapHeader}>
        <h3 id="recap-title" className={styles.recapTitle}>
          Les {recap.rounds.length} extrait{recap.rounds.length > 1 ? 's' : ''}
        </h3>
        {played && (
          <div className={styles.segmented} role="radiogroup" aria-label="Extraits affichés">
            <button
              type="button"
              role="radio"
              aria-checked={!onlyMissed}
              className={`${styles.segment} ${!onlyMissed ? styles.segmentSelected : ''}`}
              onClick={() => setOnlyMissed(false)}
            >
              Tous
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={onlyMissed}
              className={`${styles.segment} ${onlyMissed ? styles.segmentSelected : ''}`}
              onClick={() => setOnlyMissed(true)}
              disabled={missedCount === 0}
            >
              Ratés {missedCount}
            </button>
          </div>
        )}
      </header>

      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead className="iozy-sr-only">
            <tr>
              <th scope="col">#</th>
              <th scope="col">Thème</th>
              <th scope="col">Réponse</th>
              <th scope="col">Qui a trouvé</th>
              {played && <th scope="col">Toi</th>}
              {onFlag && <th scope="col">Signaler</th>}
              <th scope="col">Réécouter</th>
            </tr>
          </thead>
          <tbody>
            {rounds.map((round) => {
              const category = [round.category ?? ''].flat()[0]
              const fastest = fastestOf(round)
              const self = selfResultOf(round, selfId)
              const details = describeFields(round.fields)
              const playing = replayingIndex === round.index
              return (
                <Fragment key={round.index}>
                  <tr
                    className={`${styles.row} ${played && self.kind === 'missed' ? styles.rowMissed : ''}`}
                    data-testid="recap-row"
                  >
                    <td className={styles.indexCell}>{round.index + 1}</td>
                    <td className={styles.themeCell}>
                      <span
                        className={styles.theme}
                        style={{ '--theme': themeLookOf(category).tone } as CSSProperties}
                      >
                        <ThemeIcon categoryId={category} size={18} />
                      </span>
                    </td>
                    <td className={styles.answerCell}>
                      <span className={styles.answer}>{round.answer}</span>
                      {details && <span className={styles.details}>{details}</span>}
                      {round.aliases && round.aliases.length > 0 && (
                        <span className={styles.details}>
                          aussi accepté : {round.aliases.join(', ')}
                        </span>
                      )}
                      {speed && self.kind === 'found' && typeof self.atMs === 'number' && (
                        <span className={styles.details}>
                          Toi : {formatFoundAt(self.atMs)} · +{formatScore(self.points ?? 0)}
                        </span>
                      )}
                      {self.kind === 'missed' && (
                        <span className={styles.wrong}>
                          <span className="iozy-sr-only">raté · </span>« {self.text} »
                        </span>
                      )}
                    </td>
                    <td className={styles.findersCell}>
                      {round.found.length === 0 ? (
                        <span className={styles.muted}>personne</span>
                      ) : (
                        <span
                          className={styles.finders}
                          aria-label={round.found.map((id) => playerOf(id).name).join(', ')}
                        >
                          {round.found.slice(0, FINDERS_SHOWN).map((id) => (
                            <span key={id} title={playerOf(id).name} aria-hidden="true">
                              <PlayerAvatar className={styles.finder} look={playerOf(id).look} />
                            </span>
                          ))}
                          {round.found.length > FINDERS_SHOWN && (
                            <span
                              className={styles.findersMore}
                              title={round.found
                                .slice(FINDERS_SHOWN)
                                .map((id) => playerOf(id).name)
                                .join(', ')}
                              aria-hidden="true"
                            >
                              +{round.found.length - FINDERS_SHOWN}
                            </span>
                          )}
                        </span>
                      )}
                      {fastest && (
                        <span className={styles.fastest}>
                          {playerOf(fastest.playerId).name} · {formatFoundAt(fastest.atMs)}
                        </span>
                      )}
                    </td>
                    {played && (
                      <td className={styles.selfCell}>
                        <span
                          className={styles.verdict}
                          data-kind={self.kind}
                          title={VERDICTS[self.kind]}
                        >
                          {self.kind === 'found' ? (
                            <Check size={16} strokeWidth={3} aria-hidden="true" />
                          ) : self.kind === 'missed' ? (
                            <X size={16} strokeWidth={3} aria-hidden="true" />
                          ) : (
                            <Minus size={16} strokeWidth={3} aria-hidden="true" />
                          )}
                          <span className="iozy-sr-only">{VERDICTS[self.kind]}</span>
                        </span>
                      </td>
                    )}
                    {onFlag && (
                      <td className={`${styles.actionCell} ${styles.flagCell}`}>
                        <button
                          type="button"
                          className={styles.replayButton}
                          aria-pressed={flagged.includes(round.index)}
                          aria-label={`Signaler ${round.answer}`}
                          title={flagged.includes(round.index) ? 'Signalé' : 'Signaler'}
                          onClick={() => {
                            if (flagged.includes(round.index)) return
                            setFlagged([...flagged, round.index])
                            onFlag(round)
                          }}
                        >
                          <Flag
                            size={17}
                            fill={flagged.includes(round.index) ? 'currentColor' : 'none'}
                            aria-hidden="true"
                          />
                        </button>
                      </td>
                    )}
                    <td className={styles.actionCell}>
                      <button
                        type="button"
                        className={styles.replayButton}
                        onClick={() => onReplay(playing ? null : round)}
                        aria-label={playing ? 'Arrêter' : `Réécouter ${round.answer}`}
                        title={playing ? 'Arrêter' : 'Réécouter'}
                      >
                        {playing ? (
                          <Pause size={18} aria-hidden="true" />
                        ) : (
                          <Play size={18} aria-hidden="true" />
                        )}
                      </button>
                    </td>
                  </tr>
                  {playing && replayPlayer && (
                    <tr className={styles.replayRow}>
                      <td colSpan={5 + Number(played) + Number(!!onFlag)}>{replayPlayer}</td>
                    </tr>
                  )}
                </Fragment>
              )
            })}
          </tbody>
        </table>
      </div>
      {notPlayed > 0 && (
        <p className={styles.muted}>
          Partie arrêtée avant la fin : {notPlayed} extrait{notPlayed > 1 ? 's' : ''} non joué
          {notPlayed > 1 ? 's' : ''}.
        </p>
      )}
    </section>
  )
}
