import { themeNameOf } from '@/lib/game/subThemes'
import styles from '@/pages/InvitePage/InvitePage.module.scss'
import { useEffect, useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { ArrowRight, RefreshCw } from 'lucide-react'
import { useGameState } from '@/lib/game/GameContext'
import { useAccount, useAccountRename } from '@/lib/account/GameAccount'
import { checkPlayerName, knownPlayerName, NAME_MAX } from '@/components/common/NameSheet'
import { settingsService } from '@/services/settingsService'
import { loadCategories } from '@/services/categoryService'
import {
  describePlayers,
  loadRoomPreview,
  normalizeRoomCode,
  type PreviewResult,
} from '@/services/roomService'
import {
  describeGame,
  describeRules,
  readRules,
  rulesWithTeams,
  DEFAULT_RULES,
} from '@/lib/game/rules'
import { soundManager } from '@/utils/sounds'
import { TIMING } from '@/services/gameService'
import { modeOf } from '@/lib/game/modes'
import Stage, { StageCast, StageChibi } from '@/components/common/Stage'

/** Nouvelle tentative quand le serveur ne répond pas (UX-01, `lancement-injoignable`) */
const RETRY_MS = 5000

/**
 * L'invitation (UX-01, E2), adresse du lien et du QR : qui invite, à quoi, avec qui,
 * et le nom au même endroit. Un code inconnu garde la saisie et propose de réessayer.
 */
export default function InvitePage() {
  const navigate = useNavigate()
  const { code: rawCode = '' } = useParams()
  const code = normalizeRoomCode(rawCode)
  const { gameState, setGameState } = useGameState()
  const account = useAccount()
  const rename = useAccountRename()
  const [result, setResult] = useState<PreviewResult | null>(null)
  const [name, setName] = useState(() => knownPlayerName(account?.pseudo))
  const [nameError, setNameError] = useState<string | null>(null)
  const [typedCode, setTypedCode] = useState(code)
  const [themeNames, setThemeNames] = useState<Record<string, string>>({})

  useEffect(() => {
    if (account?.pseudo) setName(account.pseudo)
  }, [account])

  useEffect(() => {
    let cancelled = false
    let timer: number | undefined
    const load = async () => {
      const next = await loadRoomPreview(code)
      if (cancelled) return
      setResult(next)
      if (next.status === 'unreachable') timer = window.setTimeout(load, RETRY_MS)
    }
    setResult(null)
    load()
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [code])

  useEffect(() => {
    let cancelled = false
    loadCategories().then((cats) => {
      if (!cancelled) setThemeNames(Object.fromEntries(cats.map((c) => [c.id, c.name])))
    })
    return () => {
      cancelled = true
    }
  }, [])

  const enter = async () => {
    const problem = checkPlayerName(name)
    if (problem) {
      setNameError(problem)
      return
    }
    // Avec un compte, un pseudo modifié ici change celui du compte
    const renameProblem = await rename(name)
    if (renameProblem) {
      setNameError(renameProblem)
      return
    }
    if (!account) settingsService.updateSetting('username', name.trim())
    soundManager.playClick()
    setGameState({
      categories: [],
      questions: [],
      gameMode: 'online',
      players: [],
      playerName: name.trim(),
      roomCode: code,
      role: 'guest',
      stage: 'lobby',
    })
    navigate(`/salon/${code}`)
  }

  const retypeCode = () => {
    const next = normalizeRoomCode(typedCode)
    if (next) navigate(`/rejoindre/${next}`, { replace: true })
  }

  // Déjà dans ce salon (« Retour » du navigateur, lien rouvert) : y revenir aussitôt
  if (gameState?.roomCode === code) return <Navigate to={`/salon/${code}`} replace />

  if (result === null) {
    return (
      <div className={styles.page} aria-busy="true">
        <p className={styles.muted}>Recherche du salon {code}…</p>
      </div>
    )
  }

  if (result.status !== 'ok') {
    const unreachable = result.status === 'unreachable'
    return (
      <div className={styles.page}>
        <Stage figure={<StageChibi pose="sad" />} labelledBy="invite-error-title">
          <div className={styles.card}>
            <h1 id="invite-error-title" className={styles.title}>
              {unreachable ? 'Le serveur ne répond pas' : `Aucun salon avec le code ${code}`}
            </h1>
            {unreachable && (
              <p className={styles.lead} role="status">
                Nouvelle tentative toutes les 5 secondes.
              </p>
            )}
            {!unreachable && (
              <form
                className={styles.codeRow}
                onSubmit={(e) => {
                  e.preventDefault()
                  retypeCode()
                }}
              >
                <input
                  className={`iozy-field ${styles.codeInput}`}
                  value={typedCode}
                  onChange={(e) => setTypedCode(e.target.value.toUpperCase())}
                  aria-label="Code du salon"
                  maxLength={8}
                  autoCapitalize="characters"
                  autoComplete="off"
                />
                <button type="submit" className="iozy-btn iozy-btn--primary">
                  <RefreshCw size={16} aria-hidden="true" />
                  Réessayer
                </button>
              </form>
            )}
            <button
              type="button"
              className={`iozy-btn iozy-btn--ghost ${styles.home}`}
              onClick={() => navigate('/')}
            >
              Aller à l’accueil
            </button>
          </div>
        </Stage>
      </div>
    )
  }

  const { preview } = result
  const hostName = preview.host?.name ?? 'Quelqu’un'
  const names = preview.players.map((p) => p.name)
  const rules = rulesWithTeams(
    readRules(preview.settings.rules, DEFAULT_RULES),
    preview.settings.teams
  )
  const questionCount = preview.settings.questionCount ?? null
  const playing = preview.phase === 'playing'
  // L'hôte a fermé les arrivées en pleine partie
  const lateClosed = playing && preview.settings.lateJoin === false

  return (
    <div className={styles.page}>
      {/* Le décor du jeu choisi, comme au salon, et ceux qui sont déjà là, en chibis (DA 4b) */}
      <Stage
        bg={modeOf(rules).decor}
        figure={
          <StageCast looks={preview.players.map((p, i) => ({ id: String(i), look: p.look }))} />
        }
        labelledBy="invite-title"
      >
        <div className={styles.card}>
          <h1 id="invite-title" className={styles.title}>
            {preview.settings.isPublic
              ? `Le salon public de ${hostName}`
              : `${hostName} t’invite à un blindtest`}
          </h1>
          <p className={styles.lead}>
            Salon <span className={styles.code}>{preview.code}</span>
            {names.length > 0 && <> · avec {describePlayers(names)}</>}
          </p>

          <ul className={styles.facts}>
            {questionCount !== null && (
              <li>
                {describeGame({
                  questionCount,
                  survival: rules.survival,
                  themeNames: preview.settings.categories.map((id) => themeNameOf(id, themeNames)),
                  totalThemes: Object.keys(themeNames).length,
                  timeLimitSeconds: preview.settings.defaultTimeLimit ?? TIMING.DEFAULT_TIME_LIMIT,
                })}
              </li>
            )}
            <li>{describeRules(rules)}</li>
            {playing && (
              <li className={styles.playing} role="status">
                La partie a commencé
                {preview.questionIndex !== null &&
                  ` (extrait ${preview.questionIndex + 1}${preview.totalQuestions ? ` sur ${preview.totalQuestions}` : ''})`}
              </li>
            )}
            {preview.phase === 'finished' && <li>La partie vient de finir</li>}
            {lateClosed && !preview.full && (
              <li className={styles.playing} role="status" data-testid="invite-late-closed">
                Arrivées fermées pendant la partie
              </li>
            )}
            {preview.full && (
              <li className={styles.playing} role="status" data-testid="invite-full">
                Complet · {preview.players.length} joueurs
              </li>
            )}
          </ul>

          <form
            className={styles.nameForm}
            onSubmit={(e) => {
              e.preventDefault()
              void enter()
            }}
          >
            <label className={styles.label} htmlFor="invite-name">
              {account ? 'Ton pseudo' : 'Ton nom de joueur'}
            </label>
            <input
              id="invite-name"
              className={`iozy-field ${styles.nameInput}`}
              value={name}
              onChange={(e) => {
                setName(e.target.value)
                setNameError(null)
              }}
              placeholder="Ton nom"
              maxLength={NAME_MAX}
              autoFocus={!name}
              autoComplete="nickname"
              aria-invalid={!!nameError}
              aria-describedby={nameError ? 'invite-name-error' : undefined}
            />
            {nameError && (
              <p id="invite-name-error" className={styles.error} role="alert">
                {nameError}
              </p>
            )}
            <button
              type="submit"
              className={`iozy-btn iozy-btn--primary ${styles.enter}`}
              disabled={preview.full === true || lateClosed}
            >
              {playing ? 'Entrer dans la partie' : 'Entrer dans le salon'}
              <ArrowRight size={18} aria-hidden="true" />
            </button>
          </form>
        </div>
      </Stage>
    </div>
  )
}
