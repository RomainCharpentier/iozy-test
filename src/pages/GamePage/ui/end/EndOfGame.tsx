import type { PlayerLook } from '@/lib/game/types'
import styles from '@/pages/GamePage/ui/end/EndOfGame.module.scss'
import { useMemo, useState, type ComponentProps } from 'react'
import { CalendarHeart, ChevronDown } from 'lucide-react'
import Podium from '@/pages/GamePage/ui/Podium'
import EveningPanel from '@/pages/GamePage/ui/end/EveningPanel'
import MomentsPanel from '@/pages/GamePage/ui/end/MomentsPanel'
import ProgressPanel from '@/pages/GamePage/ui/end/ProgressPanel'
import RecapList from '@/pages/GamePage/ui/end/RecapList'
import ContestsPanel from '@/pages/GamePage/ui/end/ContestsPanel'
import ReplayPlayer from '@/pages/GamePage/ui/end/ReplayPlayer'
import { momentsOf, replayStartOf, type RecapRound } from '@/lib/game/recap'
import type { EndOfGame as EndOfGameData } from '@/pages/GamePage/useEndOfGame'
import TeamStandings from '@/pages/GamePage/ui/TeamStandings'
import type { TeamStanding } from '@/lib/game/teams'

type PodiumProps = ComponentProps<typeof Podium>

/**
 * Fin de partie en ligne (UX-04) : le podium d'abord, la soirée et les moments à côté,
 * dessous le récapitulatif de chaque extrait avec « Réécouter » au même départ.
 */
export default function EndOfGame({
  end,
  defaultTimeLimit,
  teamStandings,
  ...podium
}: PodiumProps & {
  end?: EndOfGameData
  defaultTimeLimit?: number
  teamStandings?: TeamStanding[]
}) {
  const selfTeam = podium.players.find((p) => p.id === podium.selfId)?.team ?? null
  const recap = end?.recap ?? null
  const evening = end?.evening ?? null
  const contests = end?.contests ?? []
  const [replaying, setReplaying] = useState<RecapRound | null>(null)

  // Les joueurs partis restent nommés grâce au classement de la soirée
  const people = useMemo(() => {
    const list: { id: string; name: string; look?: PlayerLook | null }[] = podium.players.map(
      (p) => ({ id: p.id, name: p.name, look: p.look })
    )
    for (const entry of evening?.players ?? []) {
      if (!list.some((p) => p.id === entry.id)) list.push({ id: entry.id, name: entry.name })
    }
    return list
  }, [podium.players, evening])
  const moments = useMemo(() => (recap ? momentsOf(recap, people) : []), [recap, people])
  // Une seule partie : la soirée répète le podium
  const showEvening = !!evening && evening.games >= 2
  // La progression n'a de sens que pour un joueur classé (pas l'animateur, pas un écran)
  const self = podium.players.find((p) => p.id === podium.selfId)
  const showProgress = !!end && !!self && !self.isAnimator
  const showAside = showEvening || moments.length > 0 || showProgress

  return (
    <div className={styles.layout} data-testid="end-of-game">
      {teamStandings && teamStandings.length > 0 && (
        <TeamStandings standings={teamStandings} final selfTeam={selfTeam} />
      )}
      <div className={`${styles.top} ${showAside ? styles.topWithAside : ''}`}>
        <Podium {...podium} gameNumber={evening?.games} />
        {showAside && (
          <div className={styles.aside}>
            {showProgress && <ProgressPanel gain={end?.gain ?? null} />}
            {showEvening && (
              <EveningPanel evening={evening} selfId={podium.selfId} players={people} />
            )}
            {moments.length > 0 && <MomentsPanel moments={moments} />}
          </div>
        )}
      </div>

      {evening?.id && (
        // Un nouvel onglet : le salon reste ouvert pour la partie suivante
        <a
          href={`${import.meta.env.BASE_URL}soirees/${evening.id}`}
          target="_blank"
          rel="noreferrer"
          className={styles.eveningLink}
          data-testid="evening-link"
        >
          <CalendarHeart size={16} aria-hidden="true" />
          Gardée dans « Soirées » : la fiche de la soirée
        </a>
      )}

      {recap && recap.rounds.length > 0 && (
        <button
          type="button"
          className={styles.scrollHint}
          onClick={() => document.getElementById('recap')?.scrollIntoView({ block: 'start' })}
        >
          <ChevronDown size={16} aria-hidden="true" />
          Les {recap.rounds.length} extraits, en dessous
        </button>
      )}

      {podium.isHost && end && <ContestsPanel contests={contests} onResolve={end.resolve} />}

      {recap && recap.rounds.length > 0 && (
        <RecapList
          recap={recap}
          players={people}
          selfId={podium.selfId}
          contests={contests}
          replayingIndex={replaying?.index ?? null}
          replayPlayer={
            replaying && (
              <ReplayPlayer
                key={replaying.index}
                round={replaying}
                start={replayStartOf(replaying, defaultTimeLimit)}
                onClose={() => setReplaying(null)}
              />
            )
          }
          onReplay={setReplaying}
          onContest={end?.contest ?? (() => {})}
        />
      )}
    </div>
  )
}
