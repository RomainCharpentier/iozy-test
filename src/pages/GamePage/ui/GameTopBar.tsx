import gameStyles from '@/pages/GamePage/Game.module.scss'
import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { AnimatePresence, motion } from 'motion/react'
import type { ReactNode } from 'react'
import * as Popover from '@radix-ui/react-popover'
import {
  Ellipsis,
  MessageCircle,
  LogOut,
  Pause,
  Timer,
  UserPlus,
  Volume2,
  VolumeX,
} from 'lucide-react'
import Lives from '@/components/common/Lives'
import { survivalSegments } from '@/lib/game/survival'
import { soundManager } from '@/utils/sounds'
import { setMediaVolume, useMediaVolume } from '@/hooks/useMediaVolume'

interface GameTopBarProps {
  currentQuestionIndex: number
  /** Absent en « Survie » : la partie dure jusqu'au dernier debout */
  totalQuestions?: number
  timeRemaining: number
  /** Absent pour l'hôte qui anime */
  score?: number
  /** « Survie » : les vies restantes, à la place du score */
  lives?: number
  onQuit: () => void // Ouvre la confirmation de sortie (voir QuitGameDialog)
  isGameEnded?: boolean
  inviteLink?: string | null
  muted?: boolean
  onToggleMute?: () => void
  /** Hôte seulement : met la partie en pause pour tous (F-05) */
  onPause?: () => void
  /** Révélation : plus rien à faire, le chrono reste neutre (UX-10) */
  isReveal?: boolean
  /** Faux quand le cadran d'écoute montre déjà le chrono (P3-1) : la pastille n'est plus
   *  que lue (les secondes du cadran ne le sont pas) */
  showTimer?: boolean
  /** Rapidité : points trouvés, crédités au score à la révélation (P2-9) */
  pendingPoints?: number
  /** Pause : la barre passe derrière le voile (UX-26) */
  inert?: boolean
  /** Le chat : absent quand on joue seul */
  chat?: { open: boolean; unread: number; onToggle: () => void }
}

interface ActionButtonProps {
  icon: ReactNode
  description: string // aria-label et infobulle
  onClick: () => void
  danger?: boolean
  pressed?: boolean
  testId?: string
  /** Le panneau que le bouton ouvre */
  expanded?: boolean
  children?: ReactNode
  /** Sous 1024 px, rangé dans le menu « … » (UX-9) */
  wide?: boolean
}

function ActionButton({
  icon,
  description,
  onClick,
  danger = false,
  pressed,
  testId,
  expanded,
  children,
  wide = false,
}: ActionButtonProps) {
  return (
    <button
      type="button"
      className={`${gameStyles.gameInterfaceActionBtn} ${danger ? gameStyles.gameInterfaceActionBtnDanger : ''} ${wide ? gameStyles.gameInterfaceActionWide : ''}`}
      onClick={onClick}
      title={description}
      aria-label={description}
      aria-pressed={pressed}
      aria-expanded={expanded}
      aria-controls={expanded ? 'game-chat' : undefined}
      data-testid={testId}
    >
      <span className={gameStyles.gameInterfaceActionIcon} aria-hidden="true">
        {icon}
      </span>
      {children}
    </button>
  )
}

// En haut au centre : la position par défaut (en haut à droite) recouvrirait les boutons
// « Son » et « Quitter » tant que la souris reste dessus
const TOAST_POSITION = 'top-center' as const

const formatTime = (seconds: number) => {
  if (seconds <= 0) return '0:00'
  const mins = Math.floor(seconds / 60)
  const secs = Math.floor(seconds % 60)
  return `${mins}:${secs.toString().padStart(2, '0')}`
}

// Seuils d'urgence du chrono pendant la devinette (au reveal, il reste neutre : plus rien à
// faire) : au-delà de la couleur, le conteneur pulse sous le seuil critique (voir le CSS,
// qui respecte prefers-reduced-motion).
const TIMER_WARNING_THRESHOLD = 10
const TIMER_DANGER_THRESHOLD = 5

const getTimerUrgencyClass = (timeRemaining: number) => {
  if (timeRemaining <= TIMER_DANGER_THRESHOLD) return gameStyles.gameInterfaceTimerSectionDanger
  if (timeRemaining <= TIMER_WARNING_THRESHOLD) return gameStyles.gameInterfaceTimerSectionWarning
  return ''
}

export default function GameTopBar({
  currentQuestionIndex,
  totalQuestions,
  timeRemaining,
  score,
  lives,
  onQuit,
  isGameEnded = false,
  inviteLink,
  muted = false,
  onToggleMute,
  onPause,
  isReveal = false,
  showTimer = true,
  pendingPoints = 0,
  inert,
  chat,
}: GameTopBarProps) {
  // Petit « +N » qui s'envole au-dessus du score à chaque gain de points. On compare au
  // score précédent plutôt que d'écouter un évènement dédié : ça marche quel que soit le
  // mode (solo/en ligne) sans dépendre du flux d'évènements socket.
  const volume = useMediaVolume()
  const previousScoreRef = useRef(score ?? 0)
  const [scorePop, setScorePop] = useState<{ id: number; value: number } | null>(null)
  const scorePopIdRef = useRef(0)

  useEffect(() => {
    const delta = (score ?? 0) - previousScoreRef.current
    previousScoreRef.current = score ?? 0
    if (delta > 0) {
      scorePopIdRef.current += 1
      setScorePop({ id: scorePopIdRef.current, value: delta })
    }
  }, [score])

  const handleCopyInviteLink = async () => {
    if (!inviteLink) return
    soundManager.playClick()
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error('Presse-papiers indisponible')
      }
      await navigator.clipboard.writeText(inviteLink)
      toast.success('Lien du salon copié', { position: TOAST_POSITION })
    } catch (err) {
      console.error('Erreur lors de la copie du lien de salon :', err)
      // Le lien reste accessible : affiché en clair pour une copie manuelle
      toast.error('Impossible de copier le lien du salon', {
        description: inviteLink,
        duration: 15000,
        position: TOAST_POSITION,
      })
    }
  }

  const [menuOpen, setMenuOpen] = useState(false)
  const quit = () => {
    soundManager.playClick()
    onQuit()
  }
  // Sous 1024 px, les libellés tombent : « Son » reste à part, le reste passe dans « … » (UX-9)
  const menuItems = [
    inviteLink && {
      key: 'invite',
      icon: <UserPlus size={19} />,
      label: 'Inviter des joueurs',
      onSelect: handleCopyInviteLink,
    },
    onPause && {
      key: 'pause',
      icon: <Pause size={19} />,
      label: 'Mettre en pause',
      onSelect: onPause,
    },
    {
      key: 'quit',
      icon: <LogOut size={19} />,
      label: 'Quitter la partie',
      onSelect: quit,
      danger: true,
    },
  ].filter(Boolean) as {
    key: string
    icon: ReactNode
    label: string
    onSelect: () => void
    danger?: boolean
  }[]
  const moreMenu = (
    <Popover.Root open={menuOpen} onOpenChange={setMenuOpen}>
      <Popover.Trigger asChild>
        <button
          type="button"
          className={`${gameStyles.gameInterfaceActionBtn} ${gameStyles.gameInterfaceActionNarrow}`}
          aria-label="Plus d’actions"
          title="Plus d’actions"
          data-testid="more-button"
        >
          <span className={gameStyles.gameInterfaceActionIcon} aria-hidden="true">
            <Ellipsis size={19} />
          </span>
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          className={gameStyles.gameMenu}
          side="bottom"
          align="end"
          sideOffset={6}
          collisionPadding={8}
          aria-label="Plus d’actions"
        >
          {menuItems.map((item) => (
            <button
              key={item.key}
              type="button"
              className={`${gameStyles.gameMenuItem} ${item.danger ? gameStyles.gameMenuItemDanger : ''}`}
              onClick={() => {
                setMenuOpen(false)
                item.onSelect()
              }}
            >
              <span aria-hidden="true">{item.icon}</span>
              {item.label}
            </button>
          ))}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )

  const actions = (
    <div className={gameStyles.gameInterfaceHeaderActions}>
      {inviteLink && (
        <ActionButton
          wide={!isGameEnded}
          icon={<UserPlus size={19} />}
          description="Copier le lien du salon pour inviter des joueurs"
          onClick={handleCopyInviteLink}
          testId="invite-button"
        />
      )}
      {!isGameEnded && onToggleMute && (
        <ActionButton
          icon={muted ? <VolumeX size={19} /> : <Volume2 size={19} />}
          description={muted ? 'Rétablir le son' : 'Couper le son'}
          pressed={muted}
          onClick={onToggleMute}
          testId="mute-button"
        />
      )}
      {!isGameEnded && onToggleMute && (
        <input
          type="range"
          min={0}
          max={100}
          step={5}
          value={muted ? 0 : volume}
          onChange={(e) => {
            setMediaVolume(Number(e.target.value))
            if (muted) onToggleMute()
          }}
          className={gameStyles.gameVolume}
          aria-label="Volume des extraits"
          title={`Volume ${muted ? 0 : volume} %`}
          data-testid="volume-slider"
        />
      )}
      {!isGameEnded && onPause && (
        <ActionButton
          wide
          icon={<Pause size={19} />}
          description="Mettre la partie en pause pour tout le monde"
          onClick={onPause}
          testId="pause-button"
        />
      )}
      {/* Écran de fin : une seule sortie, « Quitter le salon » sous le podium (UX-11) */}
      {!isGameEnded && (
        <ActionButton
          wide
          icon={<LogOut size={19} />}
          description="Quitter la partie"
          onClick={quit}
          danger
          testId="quit-button"
        />
      )}
      {!isGameEnded && moreMenu}
      {!isGameEnded && chat && (
        <ActionButton
          icon={<MessageCircle size={19} />}
          description={
            chat.unread > 0 ? `Chat, ${chat.unread} non lu${chat.unread > 1 ? 's' : ''}` : 'Chat'
          }
          expanded={chat.open}
          onClick={chat.onToggle}
          testId="chat-button"
        >
          {chat.unread > 0 && (
            <span className={gameStyles.unread} aria-hidden="true">
              {Math.min(chat.unread, 99)}
            </span>
          )}
        </ActionButton>
      )}
    </div>
  )

  const segments = totalQuestions ?? survivalSegments(currentQuestionIndex)

  // Écran de fin : « Partie terminée » est dit par le podium, la barre ne garde qu'Inviter
  if (isGameEnded) {
    if (!inviteLink) return null
    return (
      <header
        className={`${gameStyles.gameInterfaceHeader} ${gameStyles.gameInterfaceHeaderEnd}`}
        data-testid="game-topbar"
        inert={inert}
      >
        {actions}
      </header>
    )
  }

  return (
    <header
      className={gameStyles.gameInterfaceHeader}
      data-testid="game-topbar"
      data-theme="dark"
      inert={inert}
    >
      <div className={gameStyles.gameInterfaceHeaderMain}>
        <div className={gameStyles.gameInterfaceProgressSection}>
          <div className={gameStyles.gameInterfaceProgressHeader}>
            <span className={gameStyles.gameInterfaceQuestion}>
              Question {currentQuestionIndex + 1}
            </span>
            {totalQuestions !== undefined && (
              <>
                <span className={gameStyles.gameInterfaceSeparator}>sur</span>
                <span className={gameStyles.gameInterfaceTotal}>{totalQuestions}</span>
              </>
            )}
          </div>
          <div className={gameStyles.gameInterfaceProgressContainer}>
            <div
              className={gameStyles.gameInterfaceProgressBar}
              role="progressbar"
              aria-label={`Question ${currentQuestionIndex + 1}${totalQuestions === undefined ? '' : ` sur ${totalQuestions}`}`}
              aria-valuemin={1}
              aria-valuemax={segments}
              aria-valuenow={currentQuestionIndex + 1}
            >
              {Array.from({ length: segments }, (_, i) => (
                <span
                  key={i}
                  className={`${gameStyles.gameInterfaceProgressSegment} ${
                    i < currentQuestionIndex
                      ? gameStyles.gameInterfaceProgressSegmentDone
                      : i === currentQuestionIndex
                        ? gameStyles.gameInterfaceProgressSegmentCurrent
                        : ''
                  }`}
                />
              ))}
            </div>
          </div>
        </div>
        <div className={gameStyles.gameInterfaceMeta}>
          <div
            className={
              showTimer
                ? `${gameStyles.gameInterfaceTimerSection} ${isReveal ? '' : getTimerUrgencyClass(timeRemaining)}`
                : gameStyles.visuallyHidden
            }
          >
            <div className={gameStyles.gameInterfaceTimerIcon} aria-hidden="true">
              <Timer size={16} />
            </div>
            <div className={gameStyles.gameInterfaceTimerValue}>{formatTime(timeRemaining)}</div>
          </div>
          {lives !== undefined && (
            <div className={gameStyles.gameInterfaceScoreSection}>
              <Lives lives={lives} size={20} />
            </div>
          )}
          {lives === undefined && score !== undefined && (
            <div className={gameStyles.gameInterfaceScoreSection}>
              <div className={gameStyles.gameInterfaceScoreLabel}>Score</div>
              <div className={gameStyles.gameInterfaceScoreValue}>{score}</div>
              {pendingPoints > 0 && (
                <div
                  className={gameStyles.gameInterfaceScorePending}
                  title={`+${pendingPoints} à la révélation`}
                  data-testid="score-pending"
                >
                  +{pendingPoints}
                  <span className={gameStyles.visuallyHidden}> à la révélation</span>
                </div>
              )}
              <AnimatePresence>
                {scorePop && (
                  <motion.div
                    key={scorePop.id}
                    className={gameStyles.gameInterfaceScorePop}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.8, ease: 'easeOut' }}
                    onAnimationComplete={() => setScorePop(null)}
                    aria-hidden="true"
                  >
                    +{scorePop.value}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}
        </div>
      </div>
      {actions}
    </header>
  )
}
