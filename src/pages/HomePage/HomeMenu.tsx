import styles from '@/pages/HomePage/HomeMenu.module.scss'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { ChevronRight, Library, Play } from 'lucide-react'
import { LogoMark } from '@/components/common/Logo'
import Equalizer from '@/components/common/Equalizer'
import { soundManager } from '@/utils/sounds'
import { GAME_FORMATS, describeFormat, getFormat, type GameFormatId } from '@/lib/game/formats'
import { normalizeRoomCode } from '@/services/roomService'

/** Taille de la banque de questions : `undefined` en chargement, `null` si le
 *  serveur ne répond pas. */
export type BankSize = number | null | undefined

interface HomeMenuProps {
  bankSize: BankSize
  isPreparing: boolean
  formatId: GameFormatId
  onFormatChange: (format: GameFormatId) => void
  onQuickGame: () => void
}

/** La phrase sous le titre : vraie et calculée, jamais un slogan. */
export function quickGameSubtitle(bankSize: BankSize, questionCount = 10): string {
  if (bankSize === undefined) return 'Chargement de la banque de questions…'
  if (bankSize === null) return 'La banque de questions ne répond pas pour l’instant.'
  if (bankSize === 0) return 'La banque est vide : ajoute des extraits dans les packs.'
  const count = Math.min(questionCount, bankSize)
  return `${count} extrait${count > 1 ? 's' : ''} tiré${count > 1 ? 's' : ''} parmi ${bankSize}, tous thèmes, rien à régler.`
}

/**
 * « On joue ? » : l'accueil d'IozyTest. Une seule grande action, la partie
 * rapide (le salon s'ouvre prêt à partager et à lancer) ; rejoindre un salon
 * reste à côté, sur une surface calme. Les thèmes se choisissent à la création
 * d'une partie, pas ici. À droite (en haut sur mobile), la marque qui respire :
 * la tuile « Onde » dans ses anneaux.
 */
export default function HomeMenu({
  bankSize,
  isPreparing,
  formatId,
  onFormatChange,
  onQuickGame,
}: HomeMenuProps) {
  const navigate = useNavigate()
  const [roomCode, setRoomCode] = useState<string>('')
  const format = getFormat(formatId)

  const handleJoinRoom = () => {
    const code = normalizeRoomCode(roomCode)
    if (!code) {
      toast.error('Entre le code du salon pour le rejoindre.')
      return
    }
    soundManager.playClick()
    navigate(`/rejoindre/${code}`)
  }

  const bankEmpty = bankSize === 0
  const available = typeof bankSize === 'number' ? bankSize : undefined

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
          {quickGameSubtitle(bankSize, format.questionCount)}
          {bankEmpty && (
            <>
              {' '}
              <Link to="/packs">Ouvrir les packs</Link>
            </>
          )}
        </p>

        <div className={styles.actions}>
          {/* Le format d'abord (DR-14) : un geste, retenu sur l'appareil */}
          <div className={styles.formats} role="radiogroup" aria-label="Format de la partie">
            {GAME_FORMATS.map((f) => (
              <button
                key={f.id}
                type="button"
                role="radio"
                aria-checked={f.id === format.id}
                className={`${styles.format} ${f.id === format.id ? styles.formatSelected : ''}`}
                onClick={() => onFormatChange(f.id)}
              >
                <span className={styles.formatLabel}>{f.label}</span>
                <span className={styles.formatMeta}>{describeFormat(f, available)}</span>
                <span className={styles.formatPitch}>{f.pitch}</span>
              </button>
            ))}
          </div>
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
              <span className={styles.quickHint}>
                {format.label} · le salon s’ouvre, prêt à partager
              </span>
            </span>
            <Equalizer bars={5} className={styles.quickEq} />
          </button>
          <Link to="/packs" className={styles.packLink} data-testid="home-packs">
            <Library size={16} aria-hidden="true" />
            Ou choisis un pack : des sélections toutes prêtes
            <ChevronRight size={16} aria-hidden="true" />
          </Link>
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
              placeholder="K7QF2M"
              maxLength={8}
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
