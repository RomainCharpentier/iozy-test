import styles from '@/pages/ScreenPage/ScreenPage.module.scss'
import { useEffect, useState, type CSSProperties } from 'react'
import { Pause, TvMinimal } from 'lucide-react'
import { useHeardSeconds } from '@/hooks/useHeardSeconds'
import MediaPlayer from '@/components/media/MediaPlayer'
import { LogoMark } from '@/components/common/Logo'
import ThemeIcon from '@/components/common/ThemeIcon'
import ChibiView from '@/components/avatar/ChibiView'
import DancingChibi from '@/components/avatar/DancingChibi'
import { RoundClockContext } from '@/components/media/RoundClock'
import { useRoomDances } from '@/hooks/useRoomDances'
import { categoryLabel } from '@/lib/game/categoryLabel'
import { themeLookOf } from '@/lib/game/themeLook'
import StageLabels from '@/pages/GamePage/question/StageLabels'
import { loadCategories } from '@/services/categoryService'
import { DEFAULT_CATEGORIES, type CategoryInfo } from '@/types'
import { chibiOf, stageOf } from '@/lib/avatar/player'
import Seats from '@/pages/GamePage/ui/Seats'
import { getQuestionPlayableEnd, getQuestionStartTime, playSecondsOf } from '@/utils/timecode'
import { TIMING } from '@/services/gameService'
import { imageBlur, secondsUntilHint, stepState, formatScore } from '@/lib/game/rules'
import { secondsLeft, useScreenSession } from '@/pages/ScreenPage/useScreenSession'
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

/** Les joueurs au salon, en pied : « Danser » sur un téléphone les fait bouger ici */
function Troupe({ players, dances }: { players: ScreenPlayer[]; dances: Record<string, number> }) {
  return (
    // Au-delà de six, sur deux rangs
    <ul
      className={styles.troupe}
      data-crowd={players.length > 6 || undefined}
      style={
        {
          '--nombre': players.length > 6 ? Math.ceil(players.length / 2) : players.length,
        } as CSSProperties
      }
    >
      {players.map((p) => {
        const team = teamById(p.team)
        return (
          <li key={p.id} data-away={p.connected === false ? 'true' : undefined}>
            <DancingChibi
              look={chibiOf(p.look)}
              dances={dances[p.id] ?? 0}
              className={styles.troupeFigure}
            />
            <span className={styles.troupeName}>
              {team && (
                <span
                  className={styles.teamDot}
                  style={{ '--team-tone': team.tone } as CSSProperties}
                  role="img"
                  aria-label={`équipe ${team.name}`}
                />
              )}
              {p.name}
            </span>
          </li>
        )
      })}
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
          style={{ '--team-tone': s.team.tone } as CSSProperties}
        >
          <span className={styles.teamRank}>{s.rank}</span>
          <span className={styles.teamName}>{s.team.name}</span>
          <span className={styles.playerScore}>{formatScore(s.score)}</span>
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
    rules,
    round,
    choosingId,
    paused,
    error,
    notice,
    mediaReady,
  } = useScreenSession()
  const isSpeed = rules.mode === 'speed'
  const { dances } = useRoomDances(roomCode)
  const [categories, setCategories] = useState<CategoryInfo[]>(DEFAULT_CATEGORIES)
  useEffect(() => {
    loadCategories().then((found) => found.length > 0 && setCategories(found))
  }, [])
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
        <ChibiView look={chibiOf(null)} label="" className={styles.waitingChibi} />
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
              } as CSSProperties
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
                  <span className={styles.playerScore}>{formatScore(p.score)}</span>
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
          <p className={styles.lead}>
            {playing.length === 0
              ? 'En attente des joueurs…'
              : `${playing.length} joueur${playing.length > 1 ? 's' : ''} dans le salon`}
          </p>
          <Troupe players={playing} dances={dances} />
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
  const categoryId = [question.category].flat()[0]
  const theme = themeLookOf(categoryId)
  // Le cadran d'écoute porte le chrono ; sans lui (image, révélation), il s'écrit en haut
  const remaining = Math.max(0, total - elapsed)
  const dial = guessing && veil === undefined && question.type !== 'image'
  const clock = {
    secondsRemaining: remaining,
    totalSeconds: total,
    ...(question.variant === 'steps' ? { step: stepState(elapsed, total, heard).step } : {}),
    tempo: question.variant === 'tempo',
  }
  const credits = ['song', 'artist'].filter((key) => round.correctFields[key])
  return (
    <main className={`dark-theme ${styles.screen} ${styles.game}`} data-testid="screen-page">
      <header className={styles.gameHeader}>
        <div>
          <p className={styles.progress}>
            Extrait {round.questionIndex + (choosingId ? 2 : 1)}
            {!isSurvival(players) && ` sur ${round.total}`}
          </p>
          {round.isReveal && live.news?.questionIndex === round.questionIndex ? (
            <p className={styles.count} data-testid="screen-streak-news">
              {live.news.text}
            </p>
          ) : (
            <p className={styles.count}>
              {doneCount} sur {expected} {doneCount > 1 ? 'ont' : 'a'}{' '}
              {isSpeed || round.isReveal ? 'trouvé' : 'répondu'}
            </p>
          )}
        </div>
        <TeamBoard standings={standings} />
        <span
          className={styles.timer}
          data-testid="screen-timer"
          data-urgent={(guessing && left !== null && left <= 5) || undefined}
        >
          {!dial && !round.waitingForGo && !choosingId && left !== null ? left : ''}
        </span>
      </header>

      <div
        className={styles.stage}
        data-reveal={round.isReveal ? 'true' : undefined}
        style={
          {
            '--decor': `url(${stageOf(theme.decor)})`,
            '--decor-focus': theme.focus,
          } as CSSProperties
        }
      >
        <RoundClockContext.Provider value={dial ? clock : null}>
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
            volume={question.volume}
            veil={veil}
            preroll
            onMediaReady={mediaReady}
            onMediaStart={markSound}
            startSeconds={getQuestionStartTime(question)}
            startFraction={question.startFraction}
            mediaDuration={getQuestionPlayableEnd(question)}
          />
        </RoundClockContext.Provider>
        <StageLabels
          visible={!round.isReveal && !choosingId}
          icon={<ThemeIcon categoryId={categoryId} colored={false} />}
          label={categoryLabel(categoryId, categories)}
          spread={veil !== undefined}
          rate={question.rate}
          hint={
            question.hint && question.variant !== 'flash' && guessing
              ? {
                  text: question.hint,
                  secondsLeft: secondsUntilHint(rules, remaining, total, question.variant),
                }
              : undefined
          }
        />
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
        dances={dances}
      />

      {paused && (
        <div className={styles.pause} role="status" data-testid="screen-paused">
          <Pause size={72} aria-hidden="true" />
          <p className={styles.lead}>{paused === 'screen-lost' ? 'L’écran revient…' : 'Pause'}</p>
        </div>
      )}
    </main>
  )
}
