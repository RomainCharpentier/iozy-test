import styles from '@/pages/GamePage/ui/end/EndOfGame.module.scss'
import { Fragment, useState, type ReactNode } from 'react'
import { Pause, Play } from 'lucide-react'
import {
  describeFields,
  fastestOf,
  selfResultOf,
  type Contest,
  type GameRecap,
  type RecapRound,
} from '@/lib/game/recap'
import { formatFoundAt } from '@/lib/game/rules'
import type { PlayerLook } from '@/lib/game/types'
import PlayerAvatar from '@/components/common/PlayerAvatar'
import { getYouTubeThumbnailFromUrl } from '@/utils/youtube'

interface PlayerLike {
  id: string
  name: string
  look?: PlayerLook | null
}

const CONTEST_STATUS: Record<Contest['status'], string> = {
  pending: 'proposé à l’hôte',
  accepted: 'accepté pour la soirée',
  rejected: 'refusé par l’hôte',
}

/**
 * « Les N extraits » (A-04) : pour chaque extrait joué, la réponse et ses champs, qui l'a
 * trouvé, le plus rapide, ce que le joueur local a fait, et « Réécouter » au même départ.
 * Un extrait raté avec une réponse écrite se conteste (A-02).
 */
export default function RecapList({
  recap,
  players,
  selfId,
  contests,
  replayingIndex,
  replayPlayer,
  onReplay,
  onContest,
}: {
  recap: GameRecap
  players: PlayerLike[]
  selfId: string
  contests: Contest[]
  replayingIndex: number | null
  /** Le lecteur « Réécouter », déplié sous l'extrait en cours de réécoute */
  replayPlayer?: ReactNode
  onReplay: (round: RecapRound | null) => void
  onContest: (questionIndex: number) => void
}) {
  const [onlyMissed, setOnlyMissed] = useState(false)
  const speed = recap.mode === 'speed'
  const missedCount = recap.rounds.filter((r) => !r.found.includes(selfId)).length
  const rounds = onlyMissed ? recap.rounds.filter((r) => !r.found.includes(selfId)) : recap.rounds
  const playerOf = (id: string): PlayerLike => players.find((p) => p.id === id) ?? { id, name: '?' }
  const myContest = (index: number) =>
    contests.find((c) => c.questionIndex === index && c.playerId === selfId)
  const notPlayed = recap.totalQuestions - recap.rounds.length

  return (
    <section className={styles.recap} aria-labelledby="recap-title" data-testid="recap" id="recap">
      <header className={styles.recapHeader}>
        <h3 id="recap-title" className={styles.recapTitle}>
          Les {recap.rounds.length} extrait{recap.rounds.length > 1 ? 's' : ''}
        </h3>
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
            Ceux que j’ai ratés {missedCount}
          </button>
        </div>
      </header>

      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col">
                <span className="iozy-sr-only">Vignette</span>
              </th>
              <th scope="col">#</th>
              <th scope="col">Réponse</th>
              <th scope="col">Qui a trouvé</th>
              {speed && <th scope="col">Le plus rapide</th>}
              <th scope="col">Toi</th>
              <th scope="col">
                <span className="iozy-sr-only">Réécouter</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rounds.map((round) => {
              const thumbnail = getYouTubeThumbnailFromUrl(round.mediaUrl)
              const fastest = fastestOf(round)
              const self = selfResultOf(round, selfId)
              const contest = myContest(round.index)
              const details = describeFields(round.fields)
              const playing = replayingIndex === round.index
              return (
                <Fragment key={round.index}>
                  <tr
                    className={self.kind === 'missed' ? styles.rowMissed : undefined}
                    data-testid="recap-row"
                  >
                    <td className={styles.thumbCell}>
                      {thumbnail ? (
                        <img className={styles.thumb} src={thumbnail} alt="" loading="lazy" />
                      ) : (
                        <span className={styles.thumb} aria-hidden="true" />
                      )}
                    </td>
                    <td className={styles.indexCell}>{round.index + 1}</td>
                    <td>
                      <span className={styles.answer}>{round.answer}</span>
                      {details && <span className={styles.details}>{details}</span>}
                      {round.aliases && round.aliases.length > 0 && (
                        <span className={styles.details}>
                          aussi accepté : {round.aliases.join(', ')}
                        </span>
                      )}
                    </td>
                    <td>
                      {round.found.length === 0 ? (
                        <span className={styles.muted}>personne</span>
                      ) : (
                        <span
                          className={styles.finders}
                          aria-label={round.found.map((id) => playerOf(id).name).join(', ')}
                        >
                          {round.found.map((id) => (
                            <span key={id} title={playerOf(id).name} aria-hidden="true">
                              <PlayerAvatar
                                className={styles.finder}
                                seed={id}
                                look={playerOf(id).look}
                              />
                            </span>
                          ))}
                        </span>
                      )}
                    </td>
                    {speed && (
                      <td className={styles.fastest}>
                        {fastest
                          ? `${playerOf(fastest.playerId).name} · ${formatFoundAt(fastest.atMs)}`
                          : '—'}
                      </td>
                    )}
                    <td>
                      {self.kind === 'found' && (
                        <span className={`${styles.pill} ${styles.pillFound}`}>
                          {speed && typeof self.atMs === 'number'
                            ? `${formatFoundAt(self.atMs)} · +${self.points ?? 0}`
                            : 'trouvé'}
                        </span>
                      )}
                      {self.kind === 'silent' && <span className={styles.pill}>passé</span>}
                      {self.kind === 'missed' && (
                        <span className={styles.missed}>
                          <span className={`${styles.pill} ${styles.pillMissed}`}>
                            raté · « {self.text} »
                          </span>
                          {contest ? (
                            <span className={styles.contestStatus} data-status={contest.status}>
                              {CONTEST_STATUS[contest.status]}
                            </span>
                          ) : (
                            <button
                              type="button"
                              className={styles.linkButton}
                              onClick={() => onContest(round.index)}
                              title="L’hôte reçoit ta demande ; s’il l’accepte, ton écriture compte pour le reste de la soirée. Les points de cette partie ne changent pas."
                            >
                              Ma réponse aurait dû compter
                            </button>
                          )}
                        </span>
                      )}
                    </td>
                    <td className={styles.actionCell}>
                      <button
                        type="button"
                        className={`iozy-verre ${styles.replayButton}`}
                        onClick={() => onReplay(playing ? null : round)}
                        aria-pressed={playing}
                      >
                        {playing ? (
                          <Pause size={14} aria-hidden="true" />
                        ) : (
                          <Play size={14} aria-hidden="true" />
                        )}
                        {playing ? 'Arrêter' : 'Réécouter'}
                      </button>
                    </td>
                  </tr>
                  {playing && replayPlayer && (
                    <tr className={styles.replayRow}>
                      <td colSpan={speed ? 7 : 6}>{replayPlayer}</td>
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
