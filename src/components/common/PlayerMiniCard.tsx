import { formatPoints } from '@/lib/game/rules'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import * as Popover from '@radix-ui/react-popover'
import { Crown, Flame, Trophy } from 'lucide-react'
import styles from '@/components/common/PlayerMiniCard.module.scss'
import ChibiView from '@/components/avatar/ChibiView'
import Lives from '@/components/common/Lives'
import { loadCategories } from '@/services/categoryService'
import { loadPlayerCard, type PlayerCardData } from '@/services/roomService'
import { chibiOf, stageOf } from '@/lib/avatar/player'
import { isOnFire } from '@/lib/game/liveFeel'
import { rankLabel } from '@/lib/game/podium'
import { teamById } from '@/lib/game/teams'
import type { Player } from '@/lib/game/types'

/** Délais du survol : on ouvre après un court arrêt, on ferme vite */
const OPEN_DELAY_MS = 250
const CLOSE_DELAY_MS = 120

const seconds = (ms: number) =>
  `${(ms / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} s`

interface PlayerMiniCardProps {
  player: Player
  /** En partie : rang de compétition dans le classement (égalités au même rang), et le score */
  rank?: number
  isSelf?: boolean
  /** Le salon : de quoi lire sa carte (chiffres, thèmes, succès, vos parties) s'il a un compte */
  roomCode?: string | null
  /** Où s'ouvre la carte en bureau : à côté d'une ligne, au-dessus d'une place en partie */
  side?: 'left' | 'top'
  /** La ligne du classement : un seul `<button>`, qui ouvre la carte */
  children: ReactNode
}

/**
 * La carte d'un joueur, sur sa ligne (salon, classement) : au survol (souris), au toucher ou au
 * clavier (Entrée). Son chibi sur son décor, son nom, son titre, son niveau ; avec un compte, ses
 * chiffres, ses deux thèmes forts, ses derniers succès et le score de vos parties ensemble ; en
 * partie, où il en est. Rien d'interactif dedans : le focus reste où il est (le champ de réponse).
 */
export default function PlayerMiniCard({
  player,
  rank,
  isSelf,
  roomCode,
  side = 'left',
  children,
}: PlayerMiniCardProps) {
  const [open, setOpen] = useState(false)
  const [card, setCard] = useState<{ id: string; data: PlayerCardData | null } | null>(null)
  const [themeNames, setThemeNames] = useState<Record<string, string>>({})
  const hasAccount = typeof player.level === 'number'
  // Lue à la première ouverture, gardée tant que la ligne existe
  useEffect(() => {
    if (!open || !roomCode || !hasAccount || card?.id === player.id) return
    let alive = true
    loadPlayerCard(roomCode, player.id).then((data) => alive && setCard({ id: player.id, data }))
    loadCategories().then(
      (list) => alive && setThemeNames(Object.fromEntries(list.map((t) => [t.id, t.name])))
    )
    return () => {
      alive = false
    }
  }, [open, roomCode, hasAccount, player.id, card?.id])
  const details = card?.id === player.id ? card.data : null
  const timer = useRef<number | undefined>(undefined)
  /** La souris a bougé sur la place : une seule ouverture par passage, Échap la ferme pour de bon */
  const hovered = useRef(false)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  const openLater = (next: boolean, ms: number) => {
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setOpen(next), ms)
  }
  // Téléphone : le classement est un bandeau en haut, la carte s'ouvre dessous
  const narrow =
    typeof window !== 'undefined' && window.matchMedia?.('(max-width: 767px)').matches === true

  const look = player.look
  const scene = stageOf(look?.bg)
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
        // Au mouvement, pas à l'entrée : au départ d'une partie, une place vient se mettre sous la
        // souris immobile, et sa carte couvrait les réponses
        onPointerMove={(e) => {
          if (e.pointerType !== 'mouse' || hovered.current || !(e.movementX || e.movementY)) return
          hovered.current = true
          openLater(true, OPEN_DELAY_MS)
        }}
        onPointerLeave={(e) => {
          if (e.pointerType !== 'mouse') return
          hovered.current = false
          openLater(false, CLOSE_DELAY_MS)
        }}
        // Ouverte au survol, un clic la garde ouverte au lieu de la refermer
        onClick={(e) => open && e.preventDefault()}
      >
        {children}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          className={styles.card}
          side={narrow ? 'bottom' : side}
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
            <div className={styles.world} style={{ backgroundImage: `url(${scene})` }}>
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
              {hasAccount ? `Niveau ${player.level}` : 'Invité, sans compte'}
            </p>
            {details && (
              <>
                <dl className={styles.nums}>
                  <div>
                    <dt>parties</dt>
                    <dd>{details.stats.games}</dd>
                  </div>
                  <div>
                    <dt>victoires</dt>
                    <dd>{details.stats.wins}</dd>
                  </div>
                  {/* Pas de record en Classique : la case n'apparaît qu'avec un temps */}
                  {details.stats.bestMs !== null && (
                    <div>
                      <dt>record</dt>
                      <dd>{seconds(details.stats.bestMs)}</dd>
                    </div>
                  )}
                </dl>
                {details.themes.length > 0 && (
                  <ul className={styles.themes} aria-label="Thèmes forts">
                    {details.themes.map((t, i) => (
                      <li key={t.id}>
                        <span>{themeNames[t.id] ?? t.id}</span>
                        <span className={styles.track} aria-hidden="true">
                          <i
                            style={{
                              width: `${(t.found / details.themes[0].found) * 100}%`,
                              background: i === 0 ? 'var(--tone-pink)' : 'var(--tone-violet)',
                            }}
                          />
                        </span>
                        <span className={styles.found}>{t.found}</span>
                      </li>
                    ))}
                  </ul>
                )}
                {details.achievements.length > 0 && (
                  <ul className={styles.medals} aria-label="Derniers succès">
                    {details.achievements.map((name) => (
                      <li key={name}>
                        <Trophy size={12} aria-hidden="true" />
                        {name}
                      </li>
                    ))}
                  </ul>
                )}
                {!isSelf && details.versus && (
                  <p className={styles.versus} data-testid="player-versus">
                    Vos parties
                    <strong>
                      {details.versus.me} – {details.versus.them}
                    </strong>
                  </p>
                )}
              </>
            )}
            <ul className={styles.facts}>
              {rank !== undefined && (
                <li>
                  {/* Personne n'a marqué : pas de rang, tout le monde serait « 1er » */}
                  {player.score > 0 && (
                    <>
                      <strong>{rankLabel(rank)}</strong> ·{' '}
                    </>
                  )}
                  {typeof player.lives === 'number' ? (
                    <Lives lives={player.lives} size={13} />
                  ) : (
                    formatPoints(player.score)
                  )}
                </li>
              )}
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
