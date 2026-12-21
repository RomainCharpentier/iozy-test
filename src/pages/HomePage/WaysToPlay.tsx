import styles from '@/pages/HomePage/WaysToPlay.module.scss'
import { Link } from 'react-router-dom'
import { Globe, Mic, TvMinimal, User, Users, type LucideIcon } from 'lucide-react'
import SceneRow, { sceneRowStyles as row } from '@/components/common/SceneRow'
import type { RoomPreset } from '@/lib/game/GameContext'
import { soundManager } from '@/utils/sounds'

interface Way {
  id: string
  title: string
  meta?: string
  decor: string
  Icon: LucideIcon
  tone: string
  preset: RoomPreset
}

const WAYS: Way[] = [
  {
    id: 'solo',
    title: 'En solo',
    meta: 'Tout de suite, sans salon',
    decor: 'violet',
    Icon: User,
    tone: 'var(--tone-violet)',
    preset: { solo: true, lateJoin: false },
  },
  {
    id: 'tv',
    title: 'Sur la télé',
    decor: 'cyan',
    Icon: TvMinimal,
    tone: 'var(--tone-cyan)',
    preset: { screen: true },
  },
  {
    id: 'teams',
    title: 'En équipes',
    meta: '2 équipes',
    decor: 'rose',
    Icon: Users,
    tone: 'var(--tone-pink)',
    preset: { teams: 2 },
  },
  {
    id: 'host',
    title: 'J’anime',
    meta: 'Tu présentes, sans jouer',
    decor: 'ambre',
    Icon: Mic,
    tone: 'var(--tone-amber)',
    preset: { hostPlays: false },
  },
  {
    id: 'public',
    title: 'Ouvert à tous',
    meta: 'Salon public',
    decor: 'vert',
    Icon: Globe,
    tone: 'var(--tone-green)',
    preset: { isPublic: true },
  },
]

interface WaysToPlayProps {
  disabled: boolean
  /** Ouvre un salon préréglé (toute la banque) */
  onPlay: (preset: RoomPreset) => void
}

/** « Façons de jouer » : seul, ou un salon déjà réglé pour la télé, les équipes, l'animateur ou le public. */
export default function WaysToPlay({ disabled, onPlay }: WaysToPlayProps) {
  return (
    <section className={styles.shelf} aria-labelledby="home-ways-title">
      <h2 id="home-ways-title" className={styles.title}>
        Façons de jouer
      </h2>
      <ul className={styles.grid}>
        {WAYS.map(({ id, title, meta, decor, Icon, tone, preset }) => (
          <li key={id}>
            <SceneRow
              bg={decor}
              icon={<Icon size={26} color={tone} aria-hidden="true" />}
              testId={`way-${id}`}
              title={title}
              meta={
                // La télé : ouvrir l'écran de salon sur cet appareil, l'autre geste
                id === 'tv' ? (
                  <Link to="/ecran" className={styles.screenLink}>
                    Cette télé
                  </Link>
                ) : (
                  meta
                )
              }
              action={
                <button
                  type="button"
                  className={row.pill}
                  disabled={disabled}
                  onClick={() => {
                    soundManager.playStart()
                    onPlay(preset)
                  }}
                  aria-label={`Lancer : ${title}`}
                >
                  Lancer
                </button>
              }
            />
          </li>
        ))}
      </ul>
    </section>
  )
}
