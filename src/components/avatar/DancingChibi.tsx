import { useEffect, useState } from 'react'
import { PartyPopper } from 'lucide-react'
import ChibiView, { type ChibiCrop, type ChibiMotion } from '@/components/avatar/ChibiView'
import type { AvatarLook, Pose } from '@/lib/avatar/manifest'

/** Les gestes, à tour de rôle : chaque appui joue le suivant */
const MOVES: ChibiMotion[] = ['dance', 'cheer', 'spin']

/** Le plus long des gestes (`ChibiView.module.scss`) ; le serveur espace autant les appuis */
export const DANCE_MS = 1600

/**
 * Un chibi immobile, sauf quand son joueur le fait danser : `dances` compte ses appuis. En partie,
 * `pose`, `motion` et `motionKey` sont ceux de la manche ; un geste déjà joué ne se rejoue pas.
 */
export default function DancingChibi({
  look,
  dances,
  pose = 'neutral',
  motion = null,
  motionKey,
  crop,
  className,
}: {
  look: AvatarLook
  dances: number
  pose?: Pose
  motion?: ChibiMotion | null
  motionKey?: string
  crop?: ChibiCrop
  className?: string
}) {
  const [done, setDone] = useState({ dances, motionKey: undefined as string | undefined })
  useEffect(() => {
    if (dances === done.dances) return
    const timer = setTimeout(() => setDone({ dances, motionKey }), DANCE_MS)
    return () => clearTimeout(timer)
  }, [dances, done, motionKey])
  const dancing = dances !== done.dances
  const played = motionKey !== undefined && motionKey === done.motionKey

  return (
    <ChibiView
      look={look}
      pose={dancing ? 'happy' : pose}
      motion={dancing ? MOVES[dances % MOVES.length] : played ? null : motion}
      motionKey={dancing ? dances : motionKey}
      crop={crop}
      label=""
      className={className}
    />
  )
}

export function DanceButton({ onDance, className }: { onDance: () => void; className?: string }) {
  return (
    <button
      type="button"
      className={className}
      onClick={onDance}
      data-sound="dance"
      data-testid="dance"
    >
      <PartyPopper size={18} aria-hidden="true" />
      Danser
    </button>
  )
}
