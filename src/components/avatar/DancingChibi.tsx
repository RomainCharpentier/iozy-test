import { useEffect, useState } from 'react'
import { PartyPopper } from 'lucide-react'
import ChibiView, { type ChibiCrop, type ChibiMotion } from '@/components/avatar/ChibiView'
import type { AvatarLook } from '@/lib/avatar/manifest'

/** Les gestes, à tour de rôle : chaque appui joue le suivant */
const MOVES: ChibiMotion[] = ['dance', 'cheer', 'spin']

/** Le plus long des gestes (`ChibiView.module.scss`) ; le serveur espace autant les appuis */
export const DANCE_MS = 1600

/** Un chibi immobile, sauf quand son joueur le fait danser : `dances` compte ses appuis. */
export default function DancingChibi({
  look,
  dances,
  crop,
  className,
}: {
  look: AvatarLook
  dances: number
  crop?: ChibiCrop
  className?: string
}) {
  const [done, setDone] = useState(dances)
  useEffect(() => {
    if (dances === done) return
    const timer = setTimeout(() => setDone(dances), DANCE_MS)
    return () => clearTimeout(timer)
  }, [dances, done])
  const dancing = dances !== done

  return (
    <ChibiView
      look={look}
      pose={dancing ? 'happy' : 'neutral'}
      motion={dancing ? MOVES[dances % MOVES.length] : null}
      motionKey={dances}
      crop={crop}
      label=""
      className={className}
    />
  )
}

export function DanceButton({ onDance, className }: { onDance: () => void; className?: string }) {
  return (
    <button type="button" className={className} onClick={onDance} data-testid="dance">
      <PartyPopper size={18} aria-hidden="true" />
      Danser
    </button>
  )
}
