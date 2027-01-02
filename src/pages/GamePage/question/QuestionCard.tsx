import { stageOf } from '@/lib/avatar/player'
import { themeLookOf } from '@/lib/game/themeLook'
import { categoryLabel } from '@/lib/game/categoryLabel'
import gameStyles from '@/pages/GamePage/Game.module.scss'
import { useState, useEffect, useRef, useCallback, type CSSProperties, type ReactNode } from 'react'
import type { FieldVerdict, Question } from '@/types'
import type { Player } from '@/lib/game/types'
import MediaPlayer from '@/components/media/MediaPlayer'
import { RoundClockContext } from '@/components/media/RoundClock'
import { isYouTubeUrl } from '@/utils/youtube'
import AnswerInput, { guessStatus } from '@/pages/GamePage/question/AnswerInput'
import { FixField, FlagButton } from '@/pages/GamePage/question/Flagging'
import { useFlagging, type OnFlag } from '@/pages/GamePage/question/useFlagging'
import ChoiceGrid from '@/pages/GamePage/question/ChoiceGrid'
import choiceStyles from '@/pages/GamePage/question/ChoiceGrid.module.scss'
import SkipVoteButton from '@/pages/GamePage/question/SkipVoteButton'
import RevealResult, { type RevealRow } from '@/pages/GamePage/question/RevealResult'
import ExtraAnswerField from '@/pages/GamePage/question/ExtraAnswerField'
import {
  PUBLIC_FIELD_KEYS,
  fieldKindFor,
  fieldLabel,
  formatSongType,
  guessFieldsOf,
  type FieldKind,
} from '@/lib/questionFields'
import MediaSyncOverlay from '@/pages/GamePage/question/MediaSyncOverlay'
import StageLabels from '@/pages/GamePage/question/StageLabels'
import { getReadyStatus } from '@/pages/GamePage/question/readyStatus'
import { TIMING } from '@/services/gameService'
import { getPlayerId } from '@/utils/playerId'
import { getQuestionPlayableEnd, getQuestionStartTime, playSecondsOf } from '@/utils/timecode'
import ThemeIcon from '@/components/common/ThemeIcon'
import type { CategoryInfo } from '@/types'
import { DEFAULT_CATEGORIES } from '@/types'
import { loadCategories } from '@/services/categoryService'
import {
  useAnswerAutoSend,
  AUTO_SEND_DELAY_MS,
  AUTO_SEND_IMMEDIATE_THRESHOLD_S,
} from '@/pages/GamePage/question/useAnswerAutoSend'
import type { AnswerSaveStatus } from '@/pages/GamePage/question/AnswerInput'
import type { SpeedRound } from '@/pages/GamePage/useSpeedRound'
import { CLASSIC_RULES, imageBlur, secondsUntilHint, stepState } from '@/lib/game/rules'
import { useHeardSeconds } from '@/hooks/useHeardSeconds'
import { useTypeToAnswer } from '@/pages/GamePage/question/useTypeToAnswer'

/** Marge avant la fin de la devinette (serveur) pour proposer un texte resté dans un champ */
const LAST_CALL_LEAD_MS = 1500
// Constante : un `[]` neuf à chaque rendu relancerait l'effet des suggestions
const NO_SUGGESTIONS: string[] = []

/** Ce qu'il faut taper, selon le thème (UX-7) ; thème inconnu : « Ta réponse… » */
const ANSWER_PLACEHOLDERS: Partial<Record<FieldKind, string>> = {
  song: 'Titre de la chanson',
  anime: 'Nom de l’anime',
  series: 'Nom de la série',
  film: 'Titre du film',
  game: 'Nom du jeu',
}

interface QuestionCardProps {
  question: Question
  onAnswer: (answer: string, timeRemaining: number, playerId?: string) => void // Contenu du champ (envoi automatique)
  onSkipVote?: () => void // Fonction pour voter skip
  players?: Player[]
  shouldPause?: boolean
  onMediaReady?: () => void
  onMediaStart?: () => void // Appelé quand le média commence vraiment à jouer
  onMediaError?: () => void // L'extrait ne se lit pas : signalé au serveur (A-08)
  /**
   * Un écran de salon joue l'extrait (N-03) : ce téléphone est une manette, sans lecteur.
   * Il est prêt tout de suite et son chrono part au « go ».
   */
  mediaOnScreen?: boolean
  waitingForGo?: boolean
  gameStep?: string // loading, ready, starting, playing
  externalTimeRemaining?: number // Temps restant, calculé par Game
  externalIsRevealPhase?: boolean
  skipVotes?: Set<string> // Joueurs qui ont voté skip
  startTime?: number // Timestamp serveur pour synchroniser le démarrage (pour mode multijoueur)
  isGameEnded?: boolean // Indique si la partie est terminée
  isMediaReady?: boolean // Indique si le média est prêt et lancé
  answerSuggestions?: string[] // Réponses proposées en autocomplétion
  artistSuggestions?: string[] // Les mêmes pour le champ « Artiste »
  revealedAnswer?: string // Bonne réponse reçue du serveur au reveal (mode multijoueur)
  acceptedAnswers?: string[] // Autres noms et sigles acceptés, reçus avec elle
  validatedAnswers?: Record<string, boolean> // Réponses validées par le serveur (mode multijoueur)
  myRevealedAnswer?: string // En ligne : sa propre réponse telle que validée (rechargement pendant le reveal)
  muted?: boolean // Son du média coupé localement (bouton « Son » de la barre du haut)
  restoredAnswer?: RestoredAnswer | null // En ligne : sa réponse en cours, rendue après un rechargement
  answerAckPending?: boolean // En ligne : une réponse envoyée attend l'accusé du serveur
  questionNumber?: number // Pour l'écran de transition entre questions
  totalQuestions?: number
  readyPlayerIds?: string[] // En ligne : joueurs prêts pour cette question (room:state)
  selfId?: string // Joueur local, compté prêt dès que son média l'est
  onFieldAnswer?: (key: string, value: string) => void // En ligne : champ à deviner (artiste…) envoyé
  fieldsReveal?: FieldsReveal // Au reveal : champs de la question et résultat du joueur
  /** En ligne : règles, essais et points de la manche (useSpeedRound) */
  speed?: SpeedRound
  /** Durée de la révélation annoncée par le serveur (8 s, A-05) */
  revealDurationSeconds?: number
  /** « Le dernier choisit » : par-dessus l'extrait, le temps que le thème soit choisi */
  interlude?: ReactNode
  /** Posé sur l'extrait : où en est la partie */
  overlay?: ReactNode
  /** Au bout de la ligne de réponse */
  aside?: ReactNode
  /** Éditeurs et admins : signaler ce qui est faux, une fois la réponse montrée */
  onFlag?: OnFlag
}

/** Réponse en cours du joueur local, rendue par le serveur (`game:my-answer`) */
export interface RestoredAnswer {
  questionIndex: number
  text: string
  fields: Record<string, string>
  /** Donnée à ce moment du chrono (ms) : sa valeur en manche par paliers */
  atMs?: number
}

/** Ce que le serveur révèle des champs d'une question, et le résultat du joueur local */
export interface FieldsReveal {
  correct?: Record<string, string>
  validated?: Record<string, FieldVerdict>
}

export default function QuestionCard({
  question,
  onAnswer,
  onSkipVote,
  players = [],
  shouldPause = false,
  onMediaReady,
  onMediaStart,
  onMediaError,
  mediaOnScreen = false,
  waitingForGo = false,
  gameStep = 'loading',
  externalTimeRemaining,
  externalIsRevealPhase,
  onFieldAnswer,
  fieldsReveal,
  skipVotes = new Set(),
  startTime,
  isGameEnded = false,
  isMediaReady = false,
  answerSuggestions = [],
  artistSuggestions = NO_SUGGESTIONS,
  revealedAnswer,
  acceptedAnswers,
  validatedAnswers = {},
  myRevealedAnswer,
  muted = false,
  restoredAnswer,
  answerAckPending = false,
  questionNumber,
  totalQuestions,
  readyPlayerIds,
  selfId,
  speed,
  revealDurationSeconds: serverRevealSeconds,
  interlude,
  overlay,
  aside,
  onFlag,
}: QuestionCardProps) {
  const flagging = useFlagging(onFlag)
  const [categories, setCategories] = useState<CategoryInfo[]>(DEFAULT_CATEGORIES)

  useEffect(() => {
    loadCategories().then((cats) => {
      setCategories(cats.length > 0 ? cats : DEFAULT_CATEGORIES)
    })
  }, [])

  if (!question) {
    return (
      <div className={gameStyles.questionCard}>
        <p>Erreur : Question introuvable.</p>
      </div>
    )
  }

  // Contenu du champ = réponse du joueur (une seule par question, modifiable jusqu'au reveal)
  const [userAnswer, setUserAnswer] = useState<string>('')
  const [mediaReady, setMediaReady] = useState<boolean>(false)
  const [shouldStartMedia, setShouldStartMedia] = useState<boolean>(false)
  const inputRefs = useRef<Record<string, HTMLInputElement | null>>({})
  const focusTimeoutRef = useRef<number | null>(null)

  // Chrono et phase tenus par Game (valeurs par défaut si le parent ne les donne pas)
  const timeRemaining =
    externalTimeRemaining !== undefined
      ? externalTimeRemaining
      : question.timeLimit || TIMING.DEFAULT_TIME_LIMIT
  const isRevealPhase = externalIsRevealPhase ?? false

  // Rechargement pendant le reveal : le champ est vide, le serveur rend la réponse validée
  useEffect(() => {
    if (isRevealPhase && myRevealedAnswer && userAnswer === '') setUserAnswer(myRevealedAnswer)
  }, [isRevealPhase, myRevealedAnswer, userAnswer])

  // Résultat du joueur, connu seulement après la validation de fin de guess (aucun retour
  // juste/faux avant le reveal) : validé par le serveur.
  const currentPlayerId = getPlayerId()
  const isCurrentPlayerCorrect = currentPlayerId ? validatedAnswers[currentPlayerId] : undefined

  const timeoutRef = useRef<NodeJS.Timeout | null>(null)
  const mediaReadySentRef = useRef<boolean>(false)
  const previousQuestionIdRef = useRef<string | undefined>(question.id)

  useEffect(() => {
    if (!question) return

    // Réinitialiser l'état du média pour la nouvelle question
    setMediaReady(false)
    mediaReadySentRef.current = false

    // Nettoyer le timeout précédent
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current)
      timeoutRef.current = null
    }

    // Permettre le chargement du média même si on attend le "go" : le média doit charger
    // pour que onMediaReady soit appelé et que game:ready soit envoyé
    setShouldStartMedia(true)

    // Fallback : si le média ne charge pas après 8 secondes (comme READY_WAIT_MS du serveur),
    // envoyer quand même game:ready pour éviter que le joueur reste bloqué. Plus court, la
    // manche partait avant l'extrait, qui perdait autant de secondes d'écoute.
    timeoutRef.current = setTimeout(() => {
      if (!mediaReadySentRef.current && onMediaReady) {
        mediaReadySentRef.current = true
        setMediaReady(true)
        onMediaReady()
      }
      timeoutRef.current = null
    }, 8000)

    if (previousQuestionIdRef.current !== question.id) {
      previousQuestionIdRef.current = question.id

      setUserAnswer('')
    }

    if (focusTimeoutRef.current) {
      clearTimeout(focusTimeoutRef.current)
    }
    focusTimeoutRef.current = window.setTimeout(() => {
      inputRefs.current['online']?.focus()
      focusTimeoutRef.current = null
    }, 100)

    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current)
        timeoutRef.current = null
      }
      if (focusTimeoutRef.current) {
        clearTimeout(focusTimeoutRef.current)
        focusTimeoutRef.current = null
      }
    }
  }, [question.id, question.timeLimit])

  useEffect(() => {
    // Permettre le chargement du média même si on attend le "go" : le média doit charger
    // pour que onMediaReady soit appelé et que game:ready soit envoyé
    if (!shouldStartMedia) {
      setShouldStartMedia(true)
    }
  }, [waitingForGo, shouldStartMedia])

  // Timer géré par Game - QuestionCard affiche les valeurs reçues en props

  const handleMediaReady = useCallback(() => {
    if (mediaReadySentRef.current) return
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current)
      timeoutRef.current = null
    }
    setMediaReady(true)
    mediaReadySentRef.current = true
    if (onMediaReady) {
      setTimeout(() => onMediaReady(), 100)
    }
  }, [onMediaReady])

  // Manette (N-03) : aucun média à charger, prête dès l'affichage de la question
  useEffect(() => {
    if (mediaOnScreen) handleMediaReady()
  }, [mediaOnScreen, question.id, handleMediaReady])
  // … et son chrono part au « go », comme celui de l'écran
  const controllerStartedRef = useRef<string | number | null>(null)
  useEffect(() => {
    if (!mediaOnScreen || waitingForGo || !mediaReady || isRevealPhase) return
    const key = question.id ?? question.mediaUrl
    if (controllerStartedRef.current === key) return
    controllerStartedRef.current = key
    onMediaStart?.()
  }, [
    mediaOnScreen,
    waitingForGo,
    mediaReady,
    isRevealPhase,
    question.id,
    question.mediaUrl,
    onMediaStart,
  ])

  // Envoi automatique avec un court délai (immédiat près de la fin du chrono)
  const isGuessActive = !isRevealPhase && !isGameEnded
  const sendImmediately = timeRemaining > 0 && timeRemaining <= AUTO_SEND_IMMEDIATE_THRESHOLD_S
  const autoSend = useAnswerAutoSend({
    active: isGuessActive,
    delayMs: sendImmediately ? 0 : AUTO_SEND_DELAY_MS,
    send: (answer) => onAnswer(answer, timeRemaining),
  })

  // Une seule fois par réponse rendue : effacée ensuite par le joueur, elle ne revient pas
  const restoredMain = restoredAnswer?.text
  const restoredAtMs = restoredAnswer?.atMs
  useEffect(() => {
    if (!restoredMain) return
    setUserAnswer(restoredMain)
    if (variant === 'steps' && restoredAtMs !== undefined) {
      const { worth } = stepState(restoredAtMs / 1000, roundSeconds)
      answerWorthRef.current = { id: question.id, worth }
    }
    autoSend.submit(restoredMain)
  }, [restoredMain, autoSend.submit])

  // Champs à deviner en plus du titre (artiste, chanson…). Chacun a son propre envoi
  // automatique ; la carte garde de quoi les vider avant un vote « Passer ».
  const extraFields = onFieldAnswer ? guessFieldsOf(question) : []
  const fieldFlushersRef = useRef<Record<string, () => void>>({})
  // Dernières valeurs envoyées par champ : rappelées dans le résultat
  const fieldValuesRef = useRef<Record<string, string>>({})
  const registerFieldFlush = useCallback((key: string, flush: (() => void) | null) => {
    if (flush) fieldFlushersRef.current[key] = flush
    else delete fieldFlushersRef.current[key]
  }, [])

  // Règle « rapidité » (A-01) : Entrée ou une suggestion = un essai jugé tout de suite
  const speedOn = !!speed?.isSpeed
  const rules = speed?.rules ?? CLASSIC_RULES

  const me = players.find((p) => p.id === currentPlayerId)
  // Manche spéciale (X-02), tirée par le serveur en règle classique
  const variant = question.variant
  const guessing = !isRevealPhase && !waitingForGo
  const roundSeconds = question.timeLimit || TIMING.DEFAULT_TIME_LIMIT
  // Le chrono n'est parti qu'une fois qu'il décompte (avant, il vaut la durée ou 0)
  const chronoStartedRef = useRef<string | undefined>(undefined)
  if (guessing && timeRemaining > 0 && timeRemaining < roundSeconds) {
    chronoStartedRef.current = question.id
  }
  const elapsed =
    chronoStartedRef.current === question.id ? roundSeconds - Math.max(0, timeRemaining) : 0
  // Quand l'extrait s'est vraiment fait entendre (le chrono, lui, suit le serveur)
  const { heard, markSound } = useHeardSeconds(question.id ?? question.mediaUrl, shouldPause)
  const steps = variant === 'steps' && guessing ? stepState(elapsed, roundSeconds, heard) : null
  const veil = variant === 'image' && guessing ? imageBlur(elapsed, roundSeconds) : undefined
  // Ce que vaut la réponse : figé au palier de sa dernière modification
  const answerWorthRef = useRef<{ id?: string; worth: number } | null>(null)
  const kept = answerWorthRef.current
  const keptWorth = kept && kept.id === question.id && userAnswer.trim() ? kept.worth : undefined
  // Valeur de la réponse (classique) : à la rapidité, les points viennent du temps
  const worth =
    speedOn || me?.lives != null
      ? undefined
      : variant === 'flash' || variant === 'tempo'
        ? 2
        : steps
          ? (keptWorth ?? steps.worth)
          : undefined
  const mainLocked = speedOn && (speed!.mainTarget.found || speed!.mainTarget.attemptsLeft <= 0)

  // Sans souris : une lettre tapée n'importe où pendant la devinette va dans la réponse
  const getMainInput = useCallback(() => inputRefs.current['online'] ?? null, [])
  useTypeToAnswer(isGuessActive && !mainLocked, getMainInput)

  // Rapidité : un texte laissé dans un champ sans être proposé (suggestion cliquée, Entrée
  // oubliée, essai refusé trop tôt) part tout seul LAST_CALL_LEAD_MS avant la fin de la
  // devinette selon le serveur (`speed.deadline`, pas le chrono affiché).
  const fieldDraftsRef = useRef<Record<string, string>>({})
  useEffect(() => {
    fieldDraftsRef.current = {}
  }, [question])
  const lastCallRef = useRef<() => void>(() => {})
  lastCallRef.current = () => {
    if (!speedOn || isRevealPhase) return
    const offer = (text: string, key?: string) => {
      const trimmed = text.trim()
      const target = key ? speed!.fieldTarget(key) : speed!.mainTarget
      if (!trimmed || target.found || target.attemptsLeft <= 0) return
      if (speed!.pending[key ?? 'main'] || trimmed === speed!.lastSent(key)) return
      speed!.submitGuess(trimmed, key)
    }
    offer(userAnswer)
    for (const { key } of extraFields) offer(fieldDraftsRef.current[key] ?? '', key)
  }
  const deadline = speedOn ? speed!.deadline : null
  useEffect(() => {
    if (deadline === null) return
    const id = window.setTimeout(
      () => lastCallRef.current(),
      Math.max(0, deadline - LAST_CALL_LEAD_MS - Date.now())
    )
    return () => window.clearTimeout(id)
  }, [deadline])

  // Entrée ou suggestion choisie : envoi immédiat, le champ reste modifiable
  const handleSubmit = (answerValue?: string) => {
    if (isRevealPhase) return
    const answer = answerValue !== undefined ? answerValue : userAnswer
    if (answerValue !== undefined) setUserAnswer(answerValue)
    if (speedOn) {
      if (!mainLocked) speed!.submitGuess(answer)
      return
    }
    autoSend.submit(answer)
  }

  const handleAnswerChange = (value: string) => {
    if (isRevealPhase || mainLocked) return
    setUserAnswer(value)
    if (steps) answerWorthRef.current = { id: question.id, worth: steps.worth }
    if (!speedOn) autoSend.update(value)
  }

  // Essai raté sur le titre : le texte reste, sélectionné, pour retaper par-dessus
  const lastGuess = speed?.lastGuess
  useEffect(() => {
    if (!lastGuess || lastGuess.field || lastGuess.correct) return
    inputRefs.current['online']?.select()
  }, [lastGuess])

  // La saisie en attente part AVANT le vote : le serveur valide dès que le vote est
  // unanime, et traite les messages d'un même socket dans l'ordre d'émission.
  const handleSkipVote = onSkipVote
    ? () => {
        autoSend.flush()
        Object.values(fieldFlushersRef.current).forEach((flush) => flush())
        onSkipVote()
      }
    : undefined

  const trimmedAnswer = userAnswer.trim()
  const saveStatus: AnswerSaveStatus =
    trimmedAnswer === ''
      ? 'empty'
      : autoSend.hasPending || autoSend.lastSent !== trimmedAnswer || answerAckPending
        ? 'pending'
        : 'saved'

  const getCategoryId = (category: string | string[]) => {
    return Array.isArray(category) ? category[0] : category
  }

  const getCategoryInfo = (categoryId: string) => {
    return categories.find((c) => c.id === categoryId)
  }

  // Au reveal d'une vidéo (fichier ou YouTube), la scène média adopte un ratio 16:9
  const isVideoReveal =
    isRevealPhase && (question.type === 'video' || isYouTubeUrl(question.mediaUrl))

  // Le chrono du cadran d'écoute (Soundwave) : seulement pendant le guess. Pas de
  // hook ici : ce composant a un retour anticipé (`!question`) plus haut.
  const roundClock =
    isRevealPhase || waitingForGo
      ? null
      : {
          secondsRemaining: timeRemaining,
          totalSeconds: question.timeLimit || TIMING.DEFAULT_TIME_LIMIT,
          ...(steps ? { step: steps.step } : {}),
          tempo: variant === 'tempo',
        }

  const categoryId = getCategoryId(question.category)
  const categoryInfo = getCategoryInfo(categoryId)
  const themeLook = themeLookOf(categoryId)
  const label = categoryLabel(categoryId, categories)
  // « Opening d’animé » le dit déjà
  const songType = formatSongType(question.publicFields)
  const categoryIcon = <ThemeIcon categoryId={categoryId} size={20} colored={false} />
  const totalSeconds = question.timeLimit || TIMING.DEFAULT_TIME_LIMIT
  const kindPlaceholder = ANSWER_PLACEHOLDERS[fieldKindFor([categoryInfo ?? categoryId])]

  // Résultat par champ : titre, champs à deviner, puis ceux qui ne sont qu'affichés (année…)
  const correctFields = fieldsReveal?.correct
  const guessKeys = extraFields.map((f) => f.key)
  const shownKeys = Object.keys(correctFields ?? {}).filter(
    (key) => !PUBLIC_FIELD_KEYS.includes(key) && !guessKeys.includes(key)
  )
  // Points de la manche d'après le serveur, bonus de série compris (aucun en « Survie »)
  const roundTotal =
    speed?.roundPoints && selfId
      ? { points: speed.roundPoints.points[selfId] ?? 0, atMs: speed.roundPoints.foundAt[selfId] }
      : undefined
  // En classique : le titre vaut ce que les champs (1 point chacun, ou un demi) n'expliquent pas
  const titlePoints =
    roundTotal &&
    roundTotal.points -
      extraFields.reduce((sum, { key }) => sum + Number(fieldsReveal?.validated?.[key] ?? 0), 0)
  const revealRows: RevealRow[] | undefined =
    isRevealPhase && revealedAnswer && (extraFields.length > 0 || shownKeys.length > 0)
      ? [
          {
            key: 'answer',
            label: 'Titre',
            correct: revealedAnswer,
            mine: trimmedAnswer,
            ok: isCurrentPlayerCorrect === true,
            points: speedOn ? (speed!.mainTarget.points ?? 0) : titlePoints,
          },
          ...extraFields.map(({ key, label }) => ({
            key,
            label,
            correct: correctFields?.[key] ?? '',
            mine: fieldValuesRef.current[key],
            ok: !!fieldsReveal?.validated?.[key],
            half: fieldsReveal?.validated?.[key] === 0.5,
            points: speedOn
              ? (speed!.fieldTarget(key).points ?? 0)
              : Number(fieldsReveal?.validated?.[key] ?? 0),
          })),
          ...shownKeys.map((key) => ({
            key,
            label: fieldLabel(key),
            correct: correctFields?.[key] ?? '',
            ok: null,
          })),
        ]
      : undefined
  const showResult = isRevealPhase && !!revealedAnswer
  // La télé montre tout : ici, l'avancée et la réponse. Le choix du thème garde sa scène
  const controller = mediaOnScreen && !interlude

  const canFlag = !!onFlag && showResult && !controller
  const flagButton = canFlag && <FlagButton flagging={flagging} />

  const attempts = speedOn
    ? {
        target: speed!.mainTarget,
        pending: !!speed!.pending.main,
        early: speed!.tooEarly(),
        shakeKey: lastGuess && !lastGuess.field && !lastGuess.correct ? lastGuess.seq : 0,
      }
    : undefined
  const skipNeeded = speedOn
    ? Math.floor(players.filter((p) => p.connected !== false).length / 2) + 1
    : undefined

  // « Quatre choix » : un seul essai, le premier titre choisi reste
  const choices = question.choices
  const choiceLocked = speedOn ? mainLocked || attempts!.pending : trimmedAnswer !== ''
  const handlePick = (title: string) => {
    // En pause, le serveur ne reçoit rien : les touches ne choisissent pas sous le voile
    if (choiceLocked || !guessing || shouldPause) return
    if (steps) answerWorthRef.current = { id: question.id, worth: steps.worth }
    handleSubmit(title)
  }
  const choiceStatus = () => {
    if (isRevealPhase) return { tone: 'info', text: '' }
    if (choiceLocked || attempts?.early) {
      return guessStatus({ attempts, saveStatus, missed: false, listOpen: false })
    }
    return { tone: 'info', text: worth ? `${worth} point${worth > 1 ? 's' : ''}` : '' }
  }

  return (
    <div
      className={`${gameStyles.questionCard} ${controller ? gameStyles.controllerCard : ''}`}
      onKeyDown={(e) => e.key === 'Escape' && flagging.cancel()}
    >
      {controller ? (
        <div className={gameStyles.controllerBar}>{overlay}</div>
      ) : (
        <div className={gameStyles.mediaRow}>
          <div
            className={`${gameStyles.mediaContainer} ${gameStyles.gameInterfaceMedia}`}
            data-testid="media-container"
            data-theme="dark"
            style={
              {
                '--decor': `url(${stageOf(themeLook.decor)})`,
                '--decor-focus': themeLook.focus,
              } as CSSProperties
            }
            data-reveal={showResult || undefined}
          >
            {question.mediaUrl && (
              <>
                {/* Transition entre questions : jusqu'au « go » du serveur */}
                {waitingForGo && gameStep !== 'playing' && (
                  <MediaSyncOverlay
                    gameStep={gameStep}
                    mediaReady={mediaReady}
                    questionNumber={questionNumber}
                    totalQuestions={totalQuestions}
                    categoryLabel={label}
                    categoryIcon={categoryIcon}
                    variant={variant}
                    rate={question.rate}
                    worth={worth}
                    readyStatus={
                      readyPlayerIds
                        ? getReadyStatus(players, readyPlayerIds, selfId, mediaReady)
                        : undefined
                    }
                  />
                )}
                {/* Scène du lecteur : passe en 16:9 contraint par la hauteur au reveal vidéo */}
                <div
                  className={`${gameStyles.mediaStage} ${!mediaOnScreen && (isVideoReveal || veil !== undefined) ? gameStyles.mediaStageVideo : ''} ${isRevealPhase ? gameStyles.mediaStageReveal : ''}`}
                >
                  {!mediaOnScreen && (
                    <RoundClockContext.Provider value={roundClock}>
                      <MediaPlayer
                        type={question.type}
                        mediaUrl={question.mediaUrl}
                        autoPlay={shouldStartMedia && !waitingForGo && mediaReady}
                        showVideo={isRevealPhase}
                        timeLimit={playSecondsOf(totalSeconds, question.rate)}
                        rate={isRevealPhase ? 1 : question.rate}
                        // Pendant la transition, l'extrait se charge mais ne joue pas
                        // Par paliers : silence entre deux paliers
                        shouldPause={
                          shouldPause ||
                          waitingForGo ||
                          !!interlude ||
                          (steps !== null && !steps.playing)
                        }
                        onMediaReady={handleMediaReady}
                        onMediaStart={() => {
                          markSound()
                          if (onMediaStart) {
                            onMediaStart()
                          }
                        }}
                        onMediaError={onMediaError}
                        startTime={startTime}
                        startSeconds={getQuestionStartTime(question)}
                        startFraction={question.startFraction}
                        mediaDuration={getQuestionPlayableEnd(question)}
                        muted={muted || veil !== undefined}
                        loudness={question.loudness}
                        volume={question.volume}
                        veil={veil}
                      />
                    </RoundClockContext.Provider>
                  )}
                  {/* Révélation vidéo (UX-10) : un voile empêche le survol (qui montre le titre de
                  la vidéo, le partage et « Plus de vidéos ») */}
                  {/* À l'image : le même voile pendant la devinette (survol, titre de la vidéo) */}
                  {veil !== undefined && !mediaOnScreen && (
                    <div className={gameStyles.revealShield} data-testid="image-shield" />
                  )}
                  {isVideoReveal && !mediaOnScreen && (
                    <div className={gameStyles.revealShield} data-testid="reveal-shield" />
                  )}
                </div>
                {/* Thème au-dessus du cadran, indice dessous : pendant la devinette seulement */}
                <StageLabels
                  visible={!isRevealPhase && !waitingForGo}
                  icon={categoryIcon}
                  label={label}
                  detail={songType && !label.startsWith(songType) ? songType : undefined}
                  spread={veil !== undefined}
                  rate={question.rate}
                  hint={
                    question.hint && variant !== 'flash'
                      ? {
                          text: question.hint,
                          secondsLeft: secondsUntilHint(
                            rules,
                            // Chrono pas encore parti : l'indice attend
                            timeRemaining <= 0 ? totalSeconds : timeRemaining,
                            totalSeconds,
                            variant
                          ),
                        }
                      : undefined
                  }
                />
              </>
            )}
            {showResult && (
              <RevealResult
                mine={userAnswer}
                isCorrect={isCurrentPlayerCorrect}
                correctAnswer={revealedAnswer}
                acceptedAnswers={choices ? undefined : acceptedAnswers}
                rows={revealRows}
                points={roundTotal}
                survival={
                  me?.lives == null
                    ? undefined
                    : {
                        lostLife: me.lostAt === questionNumber,
                        out: me.lives === 0,
                      }
                }
                flagging={canFlag ? flagging : undefined}
                secondsRemaining={timeRemaining}
                durationSeconds={
                  serverRevealSeconds || question.timeLimit || TIMING.DEFAULT_TIME_LIMIT
                }
              />
            )}
            {interlude}
            {overlay}
          </div>
        </div>
      )}

      <div className={gameStyles.gameInterfaceAnswer}>
        {choices ? (
          <ChoiceGrid
            choices={choices}
            hidden={waitingForGo && !isRevealPhase}
            picked={trimmedAnswer}
            locked={choiceLocked}
            onPick={handlePick}
            verdict={mainLocked ? speed!.mainTarget.found : undefined}
            correct={isRevealPhase ? revealedAnswer : undefined}
            status={choiceStatus()}
            skip={
              handleSkipVote && (
                <div className={choiceStyles.actions}>
                  {onFlag && <FlagButton flagging={flagging} waiting={!canFlag} />}
                  <SkipVoteButton
                    className={choiceStyles.skip}
                    onVote={handleSkipVote}
                    skipVotes={skipVotes}
                    players={players}
                    isReveal={isRevealPhase}
                    isGameEnded={isGameEnded}
                    ready={isMediaReady && !waitingForGo}
                    needed={skipNeeded}
                  />
                </div>
              )
            }
          />
        ) : (
          <AnswerInput
            value={userAnswer}
            onChange={handleAnswerChange}
            onSubmit={handleSubmit}
            // Classique : modifiable pendant tout le guess, figé au reveal. Rapidité :
            // figé aussi une fois trouvé ou sans essai
            disabled={isRevealPhase || mainLocked}
            inputRef={(el) => {
              inputRefs.current['online'] = el
            }}
            saveStatus={saveStatus}
            suggestionPool={rules.typingHelp ? answerSuggestions : []}
            attempts={attempts}
            worth={worth}
            skipNeeded={skipNeeded}
            flag={flagButton}
            fix={canFlag && flagging.fix && <FixField flagging={flagging} />}
            isReveal={isRevealPhase}
            isCorrect={isRevealPhase ? isCurrentPlayerCorrect : undefined}
            label={extraFields.length > 0 ? 'Titre' : undefined}
            placeholder={kindPlaceholder ?? (extraFields.length > 0 ? 'Titre' : undefined)}
            extra={
              extraFields.length > 0
                ? extraFields.map(({ key }) => (
                    <ExtraAnswerField
                      key={key}
                      fieldKey={key}
                      label={fieldLabel(key)}
                      suggestionPool={
                        rules.typingHelp && key === 'artist' ? artistSuggestions : NO_SUGGESTIONS
                      }
                      restored={restoredAnswer?.fields[key]}
                      active={isGuessActive}
                      isReveal={isRevealPhase}
                      delayMs={sendImmediately ? 0 : AUTO_SEND_DELAY_MS}
                      send={(fieldKey, value) => {
                        fieldValuesRef.current[fieldKey] = value
                        onFieldAnswer?.(fieldKey, value)
                      }}
                      registerFlush={registerFieldFlush}
                      count={key === 'artist' ? question.artists : undefined}
                      verdict={fieldsReveal?.validated?.[key]}
                      correct={correctFields?.[key]}
                      ackPending={answerAckPending}
                      guess={
                        speedOn
                          ? {
                              target: speed!.fieldTarget(key),
                              pending: !!speed!.pending[key],
                              onDraft: (fieldKey, value) => {
                                fieldDraftsRef.current[fieldKey] = value
                              },
                              submit: (fieldKey, value) => {
                                fieldValuesRef.current[fieldKey] = value
                                speed!.submitGuess(value, fieldKey)
                              },
                              shakeKey:
                                lastGuess?.field === key && !lastGuess.correct ? lastGuess.seq : 0,
                            }
                          : undefined
                      }
                    />
                  ))
                : undefined
            }
            onSkipVote={handleSkipVote}
            skipVotes={skipVotes}
            players={players}
            isGameEnded={isGameEnded}
            isMediaReady={isMediaReady}
            waitingForGo={waitingForGo}
          />
        )}
        {aside}
      </div>
    </div>
  )
}
