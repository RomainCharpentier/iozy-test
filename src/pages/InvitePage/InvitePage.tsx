import styles from '@/pages/InvitePage/InvitePage.module.scss'
import { useEffect, useState, type CSSProperties } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { ArrowRight, Crown, RotateCcw, Users } from 'lucide-react'
import { useGameState } from '@/lib/game/GameContext'
import { useAccount, useAccountRename } from '@/lib/account/GameAccount'
import { checkPlayerName, knownPlayerName, NAME_MAX } from '@/components/common/NameSheet'
import { settingsService } from '@/services/settingsService'
import { loadRoomPreview, normalizeRoomCode, type PreviewResult } from '@/services/roomService'
import { readRules, rulesWithTeams } from '@/lib/game/rules'
import { modeOf } from '@/lib/game/modes'
import { chibiOf } from '@/lib/avatar/player'
import { soundManager } from '@/utils/sounds'
import Arrival from '@/components/account/Arrival'
import CredentialsForm from '@/components/account/CredentialsForm'
import Scene from '@/components/common/Scene'
import LostScene from '@/components/common/LostScene'
import GameFacts from '@/components/common/GameFacts'

/** Les personnages sur la scène, l'hôte d'abord ; au-delà, la pastille dit combien ils sont */
const CAST_MAX = 5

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
  // Son compte se crée ou se retrouve ici même, puis on entre
  const [door, setDoor] = useState<'name' | 'signup' | 'login'>('name')
  const [arriving, setArriving] = useState(false)
  const [result, setResult] = useState<PreviewResult | null>(null)
  const [name, setName] = useState(() => knownPlayerName(account?.pseudo))
  const [nameError, setNameError] = useState<string | null>(null)
  const [typedCode, setTypedCode] = useState(code)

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
    join(name.trim())
  }

  const join = (playerName: string) => {
    soundManager.play('enter')
    setGameState({
      categories: [],
      questions: [],
      gameMode: 'online',
      players: [],
      playerName,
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
      <div className={styles.loading} aria-busy="true">
        <p>Recherche du salon {code}…</p>
      </div>
    )
  }

  if (result.status !== 'ok') {
    const unreachable = result.status === 'unreachable'
    return (
      <LostScene
        title={unreachable ? 'Le serveur ne répond pas' : `Aucun salon avec le code ${code}`}
      >
        {unreachable ? (
          <p className={styles.lead} role="status">
            Nouvelle tentative toutes les 5 secondes.
          </p>
        ) : (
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
              <RotateCcw size={18} aria-hidden="true" />
              Réessayer
            </button>
          </form>
        )}
        <Link to="/" className={styles.link}>
          Aller à l’accueil
        </Link>
      </LostScene>
    )
  }

  const { preview } = result
  const hostName = preview.host?.name ?? 'Quelqu’un'
  const cast = [...preview.players]
    .sort((a, b) => Number(b.isHost) - Number(a.isHost))
    .slice(0, CAST_MAX)
  const playing = preview.phase === 'playing'
  // L'hôte a fermé les arrivées en pleine partie
  const lateClosed = playing && preview.settings.lateJoin === false
  const closed = preview.full === true || lateClosed
  const state = preview.full
    ? 'Le salon est complet'
    : lateClosed
      ? 'Arrivées fermées pendant la partie'
      : playing
        ? `La partie a commencé${
            preview.questionIndex === null
              ? ''
              : ` (extrait ${preview.questionIndex + 1}${preview.totalQuestions ? ` sur ${preview.totalQuestions}` : ''})`
          }`
        : preview.phase === 'finished'
          ? 'La partie vient de finir'
          : null

  if (account && arriving) {
    return (
      <Arrival
        account={account}
        onPlay={() => (closed ? setArriving(false) : join(account.pseudo))}
      />
    )
  }

  return (
    <div className={styles.page} style={{ '--n': cast.length } as CSSProperties}>
      {/* Le décor du jeu choisi, comme au salon, et ceux qui sont déjà là */}
      <Scene
        bg={modeOf(rulesWithTeams(readRules(preview.settings.rules), preview.settings.teams)).decor}
        figures={cast.map((p, i) => ({
          id: String(i),
          look: chibiOf(p.look),
          tag: (
            <span className={styles.tag}>
              {p.isHost && <Crown size={14} strokeWidth={2.5} aria-label="Hôte" />}
              <span>{p.name}</span>
            </span>
          ),
        }))}
        className={styles.scene}
      />
      <section className={styles.panel} aria-labelledby="invite-title">
        <h1 id="invite-title" className={styles.title}>
          {preview.settings.isPublic
            ? `Le salon public de ${hostName}`
            : `${hostName} t’invite à un blindtest`}
        </h1>
        <GameFacts settings={preview.settings}>
          <li>
            <Users size={18} aria-hidden="true" />
            {preview.players.length} joueur{preview.players.length > 1 ? 's' : ''}
          </li>
        </GameFacts>
        {state && (
          <p
            className={styles.state}
            role="status"
            data-testid={
              preview.full ? 'invite-full' : lateClosed ? 'invite-late-closed' : undefined
            }
          >
            {state}
          </p>
        )}
        {!account && door !== 'name' ? (
          <>
            <CredentialsForm
              name={name.trim()}
              startWithLogin={door === 'login'}
              tabs={false}
              autoFocus
              onSignup={() => setArriving(true)}
              onLogin={(pseudo) => !closed && join(pseudo)}
            />
            <button type="button" className={styles.link} onClick={() => setDoor('name')}>
              Jouer sans compte
            </button>
          </>
        ) : (
          <>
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
                disabled={closed}
              >
                <ArrowRight size={20} aria-hidden="true" />
                {playing ? 'Entrer dans la partie' : 'Entrer dans le salon'}
              </button>
            </form>
            {!account && (
              <div className={styles.doors}>
                <button type="button" className={styles.link} onClick={() => setDoor('signup')}>
                  Créer un compte
                </button>
                <button type="button" className={styles.link} onClick={() => setDoor('login')}>
                  J’ai déjà un compte
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  )
}
