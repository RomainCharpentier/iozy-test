import { useState } from 'react'
import { Check, Volume2 } from 'lucide-react'
import ds from '@/styles/shared/DesignSystem.module.scss'
import { soundManager } from '@/utils/sounds'
import { getSocket } from '@/utils/socket'

/**
 * « Tu entends ? » (A-14) : joue deux secondes de son dans le salon. Le geste débloque
 * aussi l'audio du navigateur, et le serveur note le joueur « son testé » pour l'hôte.
 */
export default function SoundCheckButton({
  roomCode,
  checked,
  primary = false,
}: {
  roomCode: string | null
  checked: boolean
  /** Action principale de l'écran (salon de l'invité) tant que le son n'est pas testé */
  primary?: boolean
}) {
  const [played, setPlayed] = useState(false)
  const done = checked || played

  return (
    <button
      type="button"
      className={`${ds.btn} ${primary && !done ? ds.btnPrimary : ds.btnSecondary}`}
      onClick={() => {
        soundManager.playSoundCheck()
        setPlayed(true)
        if (roomCode) getSocket()?.emit('room:sound-check', { roomCode })
      }}
      title="Joue deux secondes de son : si tu les entends, tu entendras les extraits"
    >
      {done ? <Check size={16} aria-hidden="true" /> : <Volume2 size={16} aria-hidden="true" />}
      {done ? 'Son testé · rejouer' : 'Tester le son'}
    </button>
  )
}
