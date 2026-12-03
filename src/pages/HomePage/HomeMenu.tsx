import styles from '@/pages/HomePage/HomeMenu.module.scss'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { Play } from 'lucide-react'
import { LogoMark } from '@/components/common/Logo'
import Equalizer from '@/components/common/Equalizer'
import { soundManager } from '@/utils/sounds'
import { QUICK_GAME_QUESTION_COUNT } from '@/services/quickGameService'

/** Taille de la banque de questions : `undefined` en chargement, `null` si le
 *  serveur ne répond pas. */
export type BankSize = number | null | undefined

interface HomeMenuProps {
  bankSize: BankSize
  isPreparing: boolean
  onQuickGame: () => void
}

/** La phrase sous le titre : vraie et calculée, jamais un slogan. */
export function quickGameSubtitle(bankSize: BankSize): string {
  if (bankSize === undefined) return 'Chargement de la banque de questions…'
  if (bankSize === null) return 'La banque de questions ne répond pas pour l’instant.'
  if (bankSize === 0) return 'La banque est vide : ajoute des extraits dans l’éditeur.'
  const count = Math.min(QUICK_GAME_QUESTION_COUNT, bankSize)
  return `${count} extrait${count > 1 ? 's' : ''} tiré${count > 1 ? 's' : ''} parmi ${bankSize}, tous thèmes, rien à régler.`
}

/**
 * « On joue ? » : l'accueil d'IozyTest. Une seule grande action, la partie
 * rapide (le salon s'ouvre prêt à partager et à lancer) ; rejoindre un salon
 * reste à côté, sur une surface calme. Les thèmes se choisissent à la création
 * d'une partie, pas ici. À droite (en haut sur mobile), la marque qui respire :
 * la tuile « Onde » dans ses anneaux.
 */
export default function HomeMenu({ bankSize, isPreparing, onQuickGame }: HomeMenuProps) {
  const navigate = useNavigate()
  const [roomCode, setRoomCode] = useState<string>('')

  const handleJoinRoom = () => {
    if (!roomCode.trim()) {
      toast.error('Entre le code du salon pour le rejoindre.')
      return
    }
    soundManager.playClick()
    navigate(`/room/join?room=${roomCode.trim().toUpperCase()}`)
  }

  const bankEmpty = bankSize === 0

  return (
    <div className={styles.home}>
      <div className={styles.stage} aria-hidden="true">
        <span className={styles.ringOuter} />
        <span className={styles.ringInner} />
        <span className={styles.tile}>
          <LogoMark size={88} />
        </span>
      </div>

      <section className={styles.hero} aria-labelledby="home-title">
        <span className={styles.kicker}>
          <Equalizer bars={3} className={styles.kickerEq} />
          Le blindtest entre amis
        </span>
        <h1 id="home-title" className={styles.title}>
          On joue ?
        </h1>
        <p className={styles.subtitle} role="status">
          {quickGameSubtitle(bankSize)}
          {bankEmpty && (
            <>
              {' '}
              <Link to="/editor">Ouvrir l’éditeur</Link>
            </>
          )}
        </p>

        <div className={styles.actions}>
          <button
            type="button"
            className={styles.quick}
            onClick={() => {
              soundManager.playStart()
              onQuickGame()
            }}
            disabled={isPreparing || bankEmpty}
            aria-busy={isPreparing}
          >
            <span className={styles.quickIcon} aria-hidden="true">
              <Play size={22} fill="currentColor" />
            </span>
            <span className={styles.quickText}>
              <span className={styles.quickLabel}>
                {isPreparing ? 'Préparation…' : 'Partie rapide'}
              </span>
              <span className={styles.quickHint} aria-hidden="true">
                On lance tout de suite
              </span>
            </span>
            <Equalizer bars={5} className={styles.quickEq} />
          </button>
        </div>

        <form
          className={styles.join}
          aria-labelledby="home-join-title"
          onSubmit={(e) => {
            e.preventDefault()
            handleJoinRoom()
          }}
        >
          <span id="home-join-title" className={styles.joinTitle}>
            Rejoindre un salon
          </span>
          <div className={styles.joinRow}>
            <input
              type="text"
              value={roomCode}
              onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
              placeholder="ABC123"
              maxLength={6}
              autoCapitalize="characters"
              autoComplete="off"
              className={styles.joinInput}
              aria-label="Code du salon"
            />
            <button type="submit" className={styles.joinButton} disabled={!roomCode.trim()}>
              Rejoindre
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}
