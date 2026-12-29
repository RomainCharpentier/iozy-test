import styles from '@/pages/ScreenPage/ScreenPage.module.scss'
import { useEffect, useState } from 'react'
import { Pause, TvMinimal } from 'lucide-react'
import { useHeardSeconds } from '@/hooks/useHeardSeconds'
import MediaPlayer from '@/components/media/MediaPlayer'
import { LogoMark } from '@/components/common/Logo'
import PlayerAvatar from '@/components/common/PlayerAvatar'
import ChibiView from '@/components/avatar/ChibiView'
import { chibiOf, stageOf } from '@/lib/avatar/player'
import Seats from '@/pages/GamePage/ui/Seats'
import { getQuestionPlayableEnd, getQuestionStartTime, playSecondsOf } from '@/utils/timecode'
import { TIMING } from '@/services/gameService'
import { imageBlur, stepState, tempoLabel } from '@/lib/game/rules'
import { rankPlayers, secondsLeft, useScreenSession } from '@/pages/ScreenPage/useScreenSession'
import { isSurvival } from '@/lib/game/survival'
import { useLiveFeel } from '@/pages/GamePage/useLiveFeel'
import type { ScreenPlayer } from '@/pages/ScreenPage/useScreenSession'
import { buildPodium, podiumTitle } from '@/lib/game/podium'
import { fieldLabel } from '@/lib/questionFields'
import { teamById, teamStandings, type TeamStanding } from '@/lib/game/teams'

/** Horloge de l'écran : un rendu par quart de seconde suffit à un chrono en secondes */
function useNow(active: boolean) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!active) return
    const id = window.setInterval(() => setNow(Date.now()), 250)
    return () => window.clearInterval(id)
  }, [active])
  return now
}

function PlayerChips({ players, foundIds }: { players: ScreenPlayer[]; foundIds?: string[] }) {
  return (
    <ul className={styles.players}>
      {rankPlayers(players).map((p) => (
        <li
          key={p.id}
          className={styles.player}
          data-found={foundIds?.includes(p.id) ? 'true' : undefined}
          data-away={p.connected === false ? 'true' : undefined}
        >
          <PlayerAvatar className={styles.avatar} look={p.look} />
          {teamById(p.team) && (
            <span
              className={styles.teamDot}
              style={{ '--team-tone': teamById(p.team)!.tone } as React.CSSProperties}
              aria-label={`équipe ${teamById(p.team)!.name}`}
            />
          )}
          <span className={styles.playerName}>{p.name}</span>
          <span className={styles.playerScore}>{p.score}</span>
        </li>
      ))}
    </ul>
  )
}

/** Les équipes (N-04) à l'échelle télé : une ligne par équipe, son ton en repère */
function TeamBoard({ standings }: { standings: TeamStanding[] }) {
  if (standings.length === 0) return null
  return (
    <ol className={styles.teams} data-testid="screen-teams">
      {standings.map((s) => (
        <li
          key={s.team.id}
          className={styles.team}
          style={{ '--team-tone': s.team.tone } as React.CSSProperties}
        >
          <span className={styles.teamRank}>{s.rank}</span>
          <span className={styles.teamName}>{s.team.name}</span>
          <span className={styles.playerScore}>{s.score}</span>
        </li>
      ))}
    </ol>
  )
}

/**
 * `/ecran` : la télé du salon (N-03). Hors coquille, sombre, lisible à 3 mètres :
 * le code à saisir, puis les joueurs, l'extrait (le son est ici), qui a trouvé,
 * la réponse, le podium.
 */
export default function ScreenPage() {
  const {
    code,
    roomCode,
    stage,
    players,
    teams,
    teamScores,
    isSpeed,
    round,
    choosingId,
    paused,
    error,
    notice,
    mediaReady,
  } = useScreenSession()
  const standings = teamStandings(players, teams, teamScores)
  const now = useNow(stage === 'game' || stage === 'code')
  // Quand l'extrait s'est vraiment fait entendre (paliers)
  const { heard, markSound } = useHeardSeconds(
    `${round.questionIndex}-${round.question?.mediaUrl}`,
    paused !== null
  )
  // Messages des joueurs et annonces de séries, posées sur les places
  const live = useLiveFeel({
    roomCode,
    nameOf: (id) => players.find((p) => p.id === id)?.name ?? 'Quelqu’un',
  })

  useEffect(() => {
    document.title = 'Écran du salon · IozyTest'
  }, [])

  if (stage === 'code') {
    const minutes = code ? Math.max(1, Math.round((code.expiresAt - now) / 60000)) : null
    return (
      <main
        className={`dark-theme ${styles.screen} ${styles.waiting}`}
        data-theme="dark"
        data-testid="screen-page"
      >
        {/* La scène de l'accueil, en plein écran : le studio, le code à gauche, l'Invité à droite */}
        <img className={styles.waitingDecor} src={stageOf(null)} alt="" aria-hidden="true" />
        <span className={styles.waitingVeil} aria-hidden="true" />
        <ChibiView look={chibiOf(null)} pose="happy" label="" className={styles.waitingChibi} />
        <div className={styles.brand}>
          <LogoMark size={40} />
          <span>
            iozy<span className={styles.brandAccent}>test</span>
          </span>
        </div>
        <div className={styles.waitingContent}>
          {notice && (
            <p className={styles.notice} role="status" data-testid="screen-notice">
              {notice}
            </p>
          )}
          <p className={styles.waitingLead}>
            <TvMinimal size={44} aria-hidden="true" className={styles.icon} />
            Relier une télé
          </p>
          <p className={styles.code} data-testid="screen-code" aria-live="polite">
            {code ? code.code.split('').join(' ') : '· · · ·'}
          </p>
          {minutes !== null && <p className={styles.detail}>Valable {minutes} min</p>}
          {error && <p className={styles.detail}>{error}</p>}
        </div>
      </main>
    )
  }

  if (stage === 'end') {
    const { steps, leaders } = buildPodium(players.filter((p) => !p.isAnimator))
    return (
      <main className={`dark-theme ${styles.screen}`} data-testid="screen-page">
        <div className={styles.center}>
          <p className={styles.kicker}>Fin de la partie</p>
          {standings.length === 0 ? (
            <p className={styles.lead}>{podiumTitle(leaders)}</p>
          ) : (
            <>
              <p className={styles.lead} data-testid="screen-team-winner">
                {standings.filter((s) => s.rank === 1).length === 1 && standings[0].score > 0
                  ? `L’équipe ${standings[0].team.name} gagne`
                  : 'Égalité entre les équipes'}
              </p>
              <TeamBoard standings={standings} />
            </>
          )}
          <ol
            className={styles.podium}
            style={
              {
                '--cartes': steps.reduce((n, step) => n + step.players.length, 0),
              } as React.CSSProperties
            }
          >
            {steps.flatMap(({ rank, players: tied }) =>
              tied.map((p) => (
                <li key={p.id} className={styles.podiumStep} data-rank={rank}>
                  <span className={styles.podiumRank}>{rank}</span>
                  <ChibiView
                    look={chibiOf(p.look)}
                    pose={rank <= 2 ? 'happy' : 'neutral'}
                    motion={rank === 1 ? 'cheer' : null}
                    label=""
                    className={styles.podiumFigure}
                  />
                  <span className={styles.podiumName}>{p.name}</span>
                  <span className={styles.playerScore}>{p.score}</span>
                </li>
              ))
            )}
          </ol>
          <p className={styles.detail}>Salon {roomCode} · l’hôte relance quand il veut.</p>
        </div>
      </main>
    )
  }

  if (stage === 'lobby' || !round.question) {
    const playing = players.filter((p) => !p.isAnimator)
    return (
      <main className={`dark-theme ${styles.screen}`} data-testid="screen-page">
        <div className={styles.brand}>
          <LogoMark size={40} />
          <span>Salon {roomCode}</span>
        </div>
        <div className={styles.center}>
          <p className={styles.kicker}>Écran relié</p>
          <p className={styles.lead}>
            {playing.length === 0
              ? 'En attente des joueurs…'
              : `${playing.length} joueur${playing.length > 1 ? 's' : ''} dans le salon`}
          </p>
          <PlayerChips players={players} />
          <p className={styles.detail}>Le son de la partie sortira ici.</p>
        </div>
      </main>
    )
  }

  const left = secondsLeft(round, now)
  const question = round.question
  // Manche spéciale : la télé joue l'extrait, donc les paliers et le flou aussi
  const total = question.timeLimit || TIMING.DEFAULT_TIME_LIMIT
  const guessing = !round.waitingForGo && !round.isReveal && round.deadline !== null
  const elapsed = guessing ? Math.max(0, total - (round.deadline! - now) / 1000) : 0
  const silent =
    question.variant === 'steps' && guessing && !stepState(elapsed, total, heard).playing
  const veil = question.variant === 'image' && guessing ? imageBlur(elapsed, total) : undefined
  const doneIds = isSpeed ? round.foundIds : round.answeredIds
  // Un absent ne compte que s'il avait déjà répondu
  const expected = players.filter(
    (p) => !p.isAnimator && (p.connected !== false || doneIds.includes(p.id))
  ).length
  // À la révélation, on sait qui a trouvé, dans les deux règles
  const doneCount = round.isReveal
    ? players.filter((p) => round.validatedAnswers[p.id]).length
    : players.filter((p) => doneIds.includes(p.id)).length
  const chooser = players.find((p) => p.id === choosingId)
  const credits = ['song', 'artist'].filter((key) => round.correctFields[key])
  return (
    <main className={`dark-theme ${styles.screen} ${styles.game}`} data-testid="screen-page">
      <header className={styles.gameHeader}>
        <span>
          Extrait {round.questionIndex + (choosingId ? 2 : 1)}
          {!isSurvival(players) && ` sur ${round.total}`}
        </span>
        <TeamBoard standings={standings} />
        <span className={styles.timer} data-testid="screen-timer">
          {round.waitingForGo || choosingId ? '…' : left !== null ? `${left} s` : ''}
        </span>
      </header>

      <div className={styles.stage} data-reveal={round.isReveal ? 'true' : undefined}>
        <MediaPlayer
          key={`${round.questionIndex}-${question.mediaUrl}`}
          type={question.type}
          mediaUrl={question.mediaUrl}
          autoPlay={!round.waitingForGo}
          showVideo={round.isReveal}
          restartVideo={false}
          timeLimit={playSecondsOf(total, question.rate)}
          rate={round.isReveal ? 1 : question.rate}
          shouldPause={round.waitingForGo || paused !== null || silent || !!choosingId}
          muted={veil !== undefined}
          loudness={question.loudness}
          veil={veil}
          onMediaReady={mediaReady}
          onMediaStart={markSound}
          startSeconds={getQuestionStartTime(question)}
          startFraction={question.startFraction}
          mediaDuration={getQuestionPlayableEnd(question)}
        />
        {question.rate && !round.isReveal ? (
          <p
            className={`${styles.overlayText} ${styles.tempo}`}
            data-playing={round.waitingForGo ? undefined : 'true'}
          >
            {tempoLabel(question.rate).name} {tempoLabel(question.rate).factor}
          </p>
        ) : (
          round.waitingForGo && <p className={styles.overlayText}>Ça commence…</p>
        )}
        {choosingId && (
          <div className={styles.choosing} role="status" data-testid="screen-choosing">
            <ChibiView look={chibiOf(chooser?.look)} label="" className={styles.choosingChibi} />
            <p className={styles.answer}>{chooser?.name ?? 'Le dernier'} choisit le thème</p>
          </div>
        )}
        {/* En bandeau sur la vidéo, comme en partie : rien ne bouge à la révélation */}
        {!choosingId && round.isReveal && round.revealedAnswer && (
          <div className={styles.result}>
            <p className={styles.answer} data-testid="screen-answer">
              {round.revealedAnswer}
            </p>
            {credits.length > 0 && (
              <p className={styles.credits} data-testid="screen-credits">
                {credits.map((key) => (
                  <span key={key}>
                    <span className={styles.creditLabel}>{fieldLabel(key)}</span>{' '}
                    {round.correctFields[key]}
                  </span>
                ))}
              </p>
            )}
            {round.acceptedAnswers.length > 0 && (
              <p className={styles.accepted} data-testid="screen-accepted">
                Aussi accepté : {round.acceptedAnswers.join(' · ')}
              </p>
            )}
          </div>
        )}
      </div>

      <footer className={styles.gameFooter}>
        {round.isReveal && live.news?.questionIndex === round.questionIndex ? (
          <p className={styles.lead} data-testid="screen-streak-news">
            {live.news.text}
          </p>
        ) : (
          <p className={styles.lead}>
            {doneCount} sur {expected} {doneCount > 1 ? 'ont' : 'a'}{' '}
            {isSpeed || round.isReveal ? 'trouvé' : 'répondu'}
          </p>
        )}
        {/* Les places des joueurs, en grand sur la télé */}
        <Seats
          players={players}
          tv
          questionIndex={round.questionIndex}
          isRevealPhase={round.isReveal && !choosingId}
          foundPlayerIds={choosingId ? [] : round.foundIds}
          answeredPlayers={new Set(choosingId ? [] : round.answeredIds)}
          playerAnswers={round.playerAnswers}
          validatedAnswers={round.validatedAnswers}
          roundPoints={round.roundPoints}
          foundAt={round.foundAt}
          choosingId={choosingId}
          searching={!round.waitingForGo && !choosingId}
          bubbles={live.bubbles}
        />
      </footer>

      {paused && (
        <div className={styles.pause} role="status" data-testid="screen-paused">
          <Pause size={72} aria-hidden="true" />
          <p className={styles.lead}>{paused === 'screen-lost' ? 'L’écran revient…' : 'Pause'}</p>
        </div>
      )}
    </main>
  )
}
