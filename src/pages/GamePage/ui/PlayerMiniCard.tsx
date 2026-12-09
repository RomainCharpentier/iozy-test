import { useEffect, useRef, useState, type ReactNode } from 'react'
import * as Popover from '@radix-ui/react-popover'
import { Crown, Flame } from 'lucide-react'
import styles from '@/pages/GamePage/ui/PlayerMiniCard.module.scss'
import ChibiView from '@/components/avatar/ChibiView'
import { chibiOf, sceneOf } from '@/lib/avatar/player'
import { isOnFire } from '@/lib/game/liveFeel'
import { rankLabel } from '@/lib/game/podium'
import { teamById } from '@/lib/game/teams'
import type { Player } from '@/lib/game/types'

/** Délais du survol : on ouvre après un court arrêt, on ferme vite */
const OPEN_DELAY_MS = 250
const CLOSE_DELAY_MS = 120

interface PlayerMiniCardProps {
  player: Player
  /** Rang de compétition dans le classement (égalités au même rang) */
  rank: number
  isSelf?: boolean
  /** La ligne du classement : un seul `<button>`, qui ouvre la carte */
  children: ReactNode
}

/**
 * Le profil d'un joueur en mini, sur sa ligne du classement : au survol (souris), au toucher
 * ou au clavier (Entrée). Son chibi sur son décor, son nom, son titre, son niveau, puis où il en
 * est dans la partie. Rien d'interactif dedans : le focus reste où il est (le champ de réponse).
 */
export default function PlayerMiniCard({ player, rank, isSelf, children }: PlayerMiniCardProps) {
  const [open, setOpen] = useState(false)
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  const openLater = (next: boolean, ms: number) => {
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setOpen(next), ms)
  }
  // Téléphone : le classement est un bandeau en haut, la carte s'ouvre dessous
  const narrow =
    typeof window !== 'undefined' && window.matchMedia?.('(max-width: 767px)').matches === true

  const look = player.look
  const scene = sceneOf(look?.bg)
  const team = teamById(player.team)
  const onFire = isOnFire(player.streak)

  return (
    <Popover.Root
      open={open}
      onOpenChange={(next) => {
        window.clearTimeout(timer.current)
        setOpen(next)
      }}
    >
      <Popover.Trigger
        asChild
        onPointerEnter={(e) => e.pointerType === 'mouse' && openLater(true, OPEN_DELAY_MS)}
        onPointerLeave={(e) => e.pointerType === 'mouse' && openLater(false, CLOSE_DELAY_MS)}
        // Ouverte au survol, un clic la garde ouverte au lieu de la refermer
        onClick={(e) => open && e.preventDefault()}
      >
        {children}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          className={styles.card}
          side={narrow ? 'bottom' : 'left'}
          align="start"
          sideOffset={8}
          collisionPadding={12}
          onOpenAutoFocus={(e) => e.preventDefault()}
          onCloseAutoFocus={(e) => e.preventDefault()}
          onPointerEnter={(e) => e.pointerType === 'mouse' && window.clearTimeout(timer.current)}
          onPointerLeave={(e) => e.pointerType === 'mouse' && openLater(false, CLOSE_DELAY_MS)}
          aria-label={`Profil de ${player.name}`}
          data-testid="player-mini-card"
        >
          <div className={styles.scene} aria-hidden="true">
            <div
              className={styles.world}
              style={scene ? { backgroundImage: `url(${scene})` } : undefined}
            >
              <div className={styles.figure}>
                <ChibiView look={chibiOf(look)} label="" className={styles.chibi} />
              </div>
            </div>
          </div>
          <div className={styles.body}>
            <p className={styles.name}>
              {player.name}
              {isSelf && <span className={styles.self}> · toi</span>}
            </p>
            {look?.title && <p className={styles.title}>{look.title}</p>}
            <p className={styles.level}>
              {typeof player.level === 'number' ? `Niveau ${player.level}` : 'Invité, sans compte'}
            </p>
            <ul className={styles.facts}>
              <li>
                {/* Personne n'a marqué : pas de rang, tout le monde serait « 1er » */}
                {player.score > 0 && (
                  <>
                    <strong>{rankLabel(rank)}</strong> ·{' '}
                  </>
                )}
                {player.score} {player.score > 1 ? 'points' : 'point'}
              </li>
              {onFire && (
                <li className={styles.fire}>
                  <Flame size={13} aria-hidden="true" />
                  {player.streak} d’affilée
                </li>
              )}
              {team && (
                <li className={styles.team} style={{ '--team': team.tone } as React.CSSProperties}>
                  Équipe {team.name}
                </li>
              )}
              {player.isHost && (
                <li>
                  <Crown size={13} aria-hidden="true" /> Hôte
                </li>
              )}
            </ul>
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
