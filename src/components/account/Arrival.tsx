import styles from '@/components/account/Arrival.module.scss'
import ds from '@/styles/shared/DesignSystem.module.scss'
import { useEffect, useRef, useState } from 'react'
import { Play } from 'lucide-react'
import { toast } from 'sonner'
import Scene from '@/components/common/Scene'
import { useAccountActions } from '@/lib/account/GameAccount'
import { chibiOf, STARTER_CHIBIS } from '@/lib/avatar/player'
import { accountErrorOf, type GameAccount } from '@/services/accountService'

interface ArrivalProps {
  account: GameAccount
  /** Le choix est enregistré : au salon d'où l'on vient, sinon à l'accueil */
  onPlay: () => void
}

/** Juste après l'inscription : un des trois personnages de départ, puis jouer */
export default function Arrival({ account, onPlay }: ArrivalProps) {
  const { update } = useAccountActions()
  const [chosen, setChosen] = useState(() => chibiOf(account.look).avatar)
  const [busy, setBusy] = useState(false)
  const titleRef = useRef<HTMLHeadingElement>(null)
  // Le formulaire vient de disparaître : le focus suit
  useEffect(() => titleRef.current?.focus(), [])

  const play = async () => {
    setBusy(true)
    try {
      // Le salon relit le personnage à l'entrée : enregistré avant d'y aller
      if (chosen !== chibiOf(account.look).avatar) {
        await update({ look: { chibi: { avatar: chosen, palette: 'origin' } } })
      }
    } catch (caught) {
      toast.error(accountErrorOf(caught).message)
      setBusy(false)
      return
    }
    onPlay()
  }

  return (
    <Scene
      bg="aurore"
      figures={STARTER_CHIBIS.map(({ id, name }) => ({
        id,
        look: { avatar: id, palette: 'origin' },
        scale: id === chosen ? 1 : 0.76,
        tag: (
          <button
            type="button"
            className={styles.pick}
            aria-pressed={id === chosen}
            onClick={() => setChosen(id)}
          >
            {name}
          </button>
        ),
      }))}
      className={styles.arrival}
      labelledBy="arrival-title"
      testId="arrival"
    >
      <h1 id="arrival-title" ref={titleRef} tabIndex={-1} className={styles.title}>
        Bienvenue {account.pseudo} !
      </h1>
      <button
        type="button"
        className={`${ds.btn} ${ds.btnPrimary} ${styles.play}`}
        disabled={busy}
        onClick={() => void play()}
      >
        <Play size={20} fill="currentColor" aria-hidden="true" />
        Jouer
      </button>
    </Scene>
  )
}
