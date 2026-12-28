import { themeNameOf } from '@/lib/game/subThemes'
import ds from '@/styles/shared/DesignSystem.module.scss'
import styles from '@/pages/RoomJoinerPage/RoomJoiner.module.scss'
import { useState, useCallback, useEffect } from 'react'
import { toast } from 'sonner'
import { ArrowLeft, ArrowRight, Crown, Hourglass, Play } from 'lucide-react'
import { useRoomSocketJoin } from '@/hooks/useRoomSocket'
import { countAvailable } from '@/services/bankService'
import { QUESTION_COUNT, TIMING } from '@/services/gameService'
import { getSocket } from '@/utils/socket'
import { soundManager } from '@/utils/sounds'
import { settingsService } from '@/services/settingsService'
import SectionHeader from '@/components/common/SectionHeader'
import PlayerList from '@/components/common/PlayerList'
import TeamPicker from '@/components/common/TeamPicker'
import { useAccount, useAccountRename } from '@/lib/account/GameAccount'
import SoundCheckButton from '@/components/common/SoundCheckButton'
import Stage, { StageCast } from '@/components/common/Stage'
import LobbyChat from '@/components/common/LobbyChat'
import { getPlayerId } from '@/utils/playerId'
import { loadCategories } from '@/services/categoryService'
import { describeGame, describeRules, readRules, rulesWithTeams } from '@/lib/game/rules'

interface RoomJoinerProps {
  roomCode: string
  playerName?: string
  /** Appelé au lancement de la partie, avec le nom choisi dans le lobby */
  onJoined: (roomCode: string, playerName: string) => void
  onBack: () => void
}

export default function RoomJoiner({
  roomCode,
  playerName: initialPlayerName,
  onJoined,
  onBack,
}: RoomJoinerProps) {
  const [playerName, setPlayerName] = useState<string>(
    () => initialPlayerName || settingsService.getSetting('username') || ''
  )
  const [hasJoined, setHasJoined] = useState(!!initialPlayerName)
  // Avec un compte, le nom est son pseudo : il se lit, il ne se retape pas.
  const account = useAccount()
  const rename = useAccountRename()

  // Vrai entre le clic sur « Démarrer la partie » (invité devenu hôte) et la réponse du serveur
  const [isStarting, setIsStarting] = useState(false)

  const handleError = useCallback(
    (code: string, message: string) => {
      setIsStarting(false)
      // Salon plein (public) : rien à attendre ici, retour à l'accueil
      if (code === 'ROOM_FULL') {
        toast.error('Ce salon est complet. Choisis-en un autre sur l’accueil.')
        onBack()
        return
      }
      // Fermé, ou serveur redémarré pendant l'attente : il n'y a plus rien à attendre
      if (code === 'ROOM_NOT_FOUND') {
        toast.error('Ce salon n’existe plus.')
        onBack()
        return
      }
      if (code === 'LATE_JOIN_CLOSED') {
        toast.error(message)
        onBack()
        return
      }
      // Les codes techniques ne s'affichent pas tels quels au joueur
      toast.error(
        code.startsWith('INVALID_') || !message
          ? 'Impossible de joindre le salon. Réessaie.'
          : message
      )
    },
    [onBack]
  )

  const { players, isHost, settings, gameStarted, leaveRoom } = useRoomSocketJoin({
    roomCode,
    playerName: playerName.trim(),
    enabled: hasJoined,
    onJoined: (code) => onJoined(code, playerName.trim()),
    onJoinedSuccess: () => soundManager.playSuccess(),
    onGameStart: () => soundManager.playStart(),
    onError: handleError,
  })

  // Noms des thèmes, pour annoncer la partie (A-06)
  const [themeNames, setThemeNames] = useState<Record<string, string>>({})
  useEffect(() => {
    let cancelled = false
    loadCategories().then((cats) => {
      if (!cancelled) setThemeNames(Object.fromEntries(cats.map((c) => [c.id, c.name])))
    })
    return () => {
      cancelled = true
    }
  }, [])

  const handleJoin = async () => {
    if (!playerName.trim()) {
      toast.error('Entre ton nom pour rejoindre le salon.')
      return
    }
    // Avec un compte, un pseudo modifié ici change celui du compte
    const problem = await rename(playerName)
    if (problem) {
      toast.error(problem)
      return
    }
    setHasJoined(true)
  }

  // Le serveur ne répond pas : rendre le bouton au lieu de le laisser sur « Démarrage… »
  useEffect(() => {
    if (!isStarting || gameStarted) return
    const timeoutId = window.setTimeout(() => {
      toast.error('Le jeu ne répond pas. Réessaie.')
      setIsStarting(false)
    }, 5000)
    return () => clearTimeout(timeoutId)
  }, [isStarting, gameStarted])

  // Invité devenu hôte (l'hôte a quitté le salon) : il lance la partie avec les réglages du salon.
  // game:start revient à tout le salon, lui compris, et le lobby bascule alors vers /game.
  const handleStartAsHost = async () => {
    if (isStarting || !settings) return
    setIsStarting(true)
    try {
      if ((await countAvailable(settings.categories)) === 0) {
        toast.error('Aucun extrait disponible dans ces thèmes.')
        setIsStarting(false)
        return
      }
      const socket = getSocket()
      if (!socket?.connected) {
        toast.error('Impossible de joindre le jeu. Vérifie ta connexion.')
        setIsStarting(false)
        return
      }
      const timeLimit = settings.defaultTimeLimit ?? TIMING.DEFAULT_TIME_LIMIT
      // Le serveur tire les extraits dans la banque, avec les thèmes du salon (F-02)
      socket.emit('game:start', {
        roomCode,
        categories: settings.categories,
        defaultTimeLimit: timeLimit,
        questionCount: settings.questionCount ?? QUESTION_COUNT.DEFAULT,
        ...(settings.rules ? { rules: settings.rules } : {}),
      })
    } catch (err) {
      console.error('Erreur au démarrage de la partie :', err)
      toast.error('La partie n’a pas pu démarrer. Réessaie.')
      setIsStarting(false)
    }
  }

  const handleBack = useCallback(() => {
    leaveRoom()
    onBack()
  }, [leaveRoom, onBack])

  if (!hasJoined) {
    return (
      <div className={styles.page}>
        <SectionHeader
          level={1}
          title={
            <>
              Rejoindre le salon <span className={styles.code}>{roomCode}</span>
            </>
          }
        />
        <form
          className={`${ds.card} ${styles.card}`}
          onSubmit={(e) => {
            e.preventDefault()
            void handleJoin()
          }}
        >
          <label className={styles.field}>
            <span className={styles.label}>Ton nom</span>
            <input
              type="text"
              value={playerName}
              onChange={(e) => setPlayerName(e.target.value)}
              placeholder="Ton nom"
              maxLength={20}
              className={ds.input}
              autoFocus={!account}
            />
          </label>
          <div className={styles.actions}>
            <button type="button" className={`${ds.btn} ${ds.btnTertiary}`} onClick={onBack}>
              <ArrowLeft size={15} />
              Jouer
            </button>
            <button
              type="submit"
              className={`${ds.btn} ${ds.btnPrimary}`}
              disabled={!playerName.trim()}
              aria-label={
                !playerName.trim() ? 'Entre ton nom pour rejoindre' : 'Rejoindre le salon'
              }
            >
              Rejoindre
              <ArrowRight size={16} />
            </button>
          </div>
        </form>
      </div>
    )
  }

  const connected = players.filter((p) => p.connected !== false).length
  const hostName = players.find((p) => p.isHost)?.name
  const soundChecked = players.some((p) => p.id === getPlayerId() && p.soundChecked)

  // Salon de l'invité (UX-5) : où en est la partie, ce qui l'attend en deux lignes, qui est
  // là ; « Tester le son » en action principale, « Quitter » en lien discret, en bas.
  return (
    <div className={styles.page}>
      <Stage
        bg={players.find((p) => p.isHost)?.look?.bg}
        figure={<StageCast looks={players} />}
        labelledBy="joiner-code"
      >
        <div className={styles.stageTop}>
          <p className={styles.kicker}>
            {hostName ? `Le salon de ${hostName} · ` : ''}
            {connected} joueur{connected > 1 ? 's' : ''}
            {connected < players.length ? ` sur ${players.length}` : ''}
          </p>
          <h1
            id="joiner-code"
            className={styles.stageCode}
            aria-label={`Salon ${roomCode.split('').join(' ')}`}
          >
            {roomCode}
          </h1>
        </div>
        <div className={styles.stageBottom}>
          {gameStarted ? (
            <p className={`${styles.status} ${styles.statusStarting}`} role="status">
              <Play size={16} aria-hidden="true" />
              La partie démarre !
            </p>
          ) : isHost ? (
            <div className={styles.hostStart}>
              <p className={styles.status} role="status">
                <Crown size={16} aria-hidden="true" />
                Tu es maintenant l’hôte.
              </p>
              <button
                type="button"
                className={`${ds.btn} ${ds.btnPrimary}`}
                onClick={handleStartAsHost}
                disabled={!settings || isStarting}
              >
                <Play size={16} aria-hidden="true" />
                {isStarting ? 'Démarrage…' : 'Démarrer la partie'}
              </button>
            </div>
          ) : (
            <p className={styles.status} role="status">
              <Hourglass size={16} aria-hidden="true" />
              En attente que l’hôte lance la partie…
            </p>
          )}
        </div>
      </Stage>

      <div className={styles.columns}>
        <div className={styles.column}>
          {settings && (settings.questionCount || settings.rules) && (
            <section
              className={`${ds.card} ${styles.card}`}
              aria-label="La partie"
              data-testid="joiner-game-summary"
            >
              {settings.questionCount ? (
                <p className={styles.summaryLine}>
                  {describeGame({
                    questionCount: settings.questionCount,
                    survival: rulesWithTeams(readRules(settings.rules), settings.teams).survival,
                    themeNames: settings.categories.map((id) => themeNameOf(id, themeNames)),
                    totalThemes: Object.keys(themeNames).length,
                    timeLimitSeconds: settings.defaultTimeLimit ?? TIMING.DEFAULT_TIME_LIMIT,
                  })}
                </p>
              ) : null}
              {settings.rules && (
                <p className={styles.summaryRule}>
                  {describeRules(rulesWithTeams(readRules(settings.rules), settings.teams))}
                </p>
              )}
            </section>
          )}

          <section className={`${ds.card} ${styles.card}`} aria-labelledby="joiner-players">
            <SectionHeader title={<span id="joiner-players">Joueurs</span>} />
            <PlayerList
              players={players}
              showSoundCheck
              roomCode={roomCode}
              selfId={getPlayerId()}
            />
            {roomCode && settings?.teams ? (
              <TeamPicker
                roomCode={roomCode}
                count={settings.teams}
                players={players}
                selfId={getPlayerId()}
              />
            ) : null}
            <SoundCheckButton roomCode={roomCode} checked={soundChecked} primary />
          </section>
        </div>
        {roomCode && (
          <section className={`${ds.card} ${styles.card}`}>
            <LobbyChat roomCode={roomCode} players={players} />
          </section>
        )}
      </div>

      <button type="button" className={styles.leave} onClick={handleBack}>
        <ArrowLeft size={15} aria-hidden="true" />
        Quitter le salon
      </button>
    </div>
  )
}
