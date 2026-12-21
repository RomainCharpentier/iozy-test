import styles from '@/pages/HomePage/HomeMenu.module.scss'
import { useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Check, Play } from 'lucide-react'
import Equalizer from '@/components/common/Equalizer'
import { soundManager } from '@/utils/sounds'
import { GAME_FORMATS, describeFormat, getFormat, type GameFormatId } from '@/lib/game/formats'
import { normalizeRoomCode } from '@/services/roomService'
import { radioGroupKeys } from '@/lib/radioGroupKeys'

/** Longueur d'un code de salon (`ROOM_CODE_LENGTH` du serveur) */
const ROOM_CODE_LENGTH = 6

/** Taille de la banque de questions : `undefined` en chargement, `null` si le
 *  serveur ne répond pas. */
export type BankSize = number | null | undefined

interface HomeMenuProps {
  bankSize: BankSize
  isPreparing: boolean
  formatId: GameFormatId
  onFormatChange: (format: GameFormatId) => void
  onQuickGame: () => void
  /** À droite en bureau, sous l'accueil en mobile : le joueur, les amis, les parties publiques */
  aside?: ReactNode
  /** Sous les actions : les thèmes à lancer en un geste */
  themes?: ReactNode
}

/** La phrase sous le titre : vraie et calculée, jamais un slogan. */
export function quickGameSubtitle(bankSize: BankSize, questionCount = 10): string {
  if (bankSize === undefined) return 'Chargement de la banque d’extraits…'
  if (bankSize === null) return 'La banque d’extraits ne répond pas pour l’instant.'
  if (bankSize === 0) return 'La banque est vide : ajoute des extraits dans l’éditeur.'
  const count = Math.min(questionCount, bankSize)
  return `${count} extrait${count > 1 ? 's' : ''} tiré${count > 1 ? 's' : ''} parmi ${bankSize}`
}

/**
 * « On joue ? » : l'accueil d'IozyTest. Une seule grande action, la partie
 * rapide (le salon s'ouvre prêt à partager et à lancer) ; rejoindre un salon
 * reste à côté, sur une surface calme. Les thèmes se choisissent à la création
 * d'une partie, pas ici. À droite en bureau (dessous en mobile), les parties
 * publiques : du contenu plutôt qu'un décor (UX-18, P2-17).
 */
export default function HomeMenu({
  bankSize,
  isPreparing,
  formatId,
  onFormatChange,
  onQuickGame,
  aside,
  themes,
}: HomeMenuProps) {
  const navigate = useNavigate()
  const [roomCode, setRoomCode] = useState<string>('')
  const format = getFormat(formatId)

  const code = normalizeRoomCode(roomCode)
  // Le bouton attend un code complet (UX-22) : 2 lettres menaient à la page d'erreur
  const missing = ROOM_CODE_LENGTH - code.length

  const handleJoinRoom = () => {
    if (missing > 0) return
    soundManager.playClick()
    navigate(`/rejoindre/${code}`)
  }

  const bankEmpty = bankSize === 0
  const available = typeof bankSize === 'number' ? bankSize : undefined

  return (
    <div className={styles.home}>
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
              <Link to="/editeur">Ouvrir l’éditeur</Link>
            </>
          )}
        </p>

        <div className={styles.actions}>
          {/* Le format d'abord (DR-14) : un geste, retenu sur l'appareil */}
          <div
            className={styles.formats}
            role="radiogroup"
            aria-label="Format de la partie"
            onKeyDown={radioGroupKeys}
          >
            {GAME_FORMATS.map((f) => (
              <button
                key={f.id}
                type="button"
                role="radio"
                aria-checked={f.id === format.id}
                tabIndex={f.id === format.id ? 0 : -1}
                className={`${styles.format} ${f.id === format.id ? styles.formatSelected : ''}`}
                onClick={() => onFormatChange(f.id)}
              >
                <span className={styles.formatLabel}>
                  {f.label}
                  {f.id === format.id && <Check size={16} aria-hidden="true" />}
                </span>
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
              <span className={styles.quickHint}>{format.label}</span>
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
              placeholder="Code à 6 lettres"
              maxLength={8}
              autoCapitalize="characters"
              autoComplete="off"
              className={styles.joinInput}
              aria-label="Code du salon"
              aria-describedby="home-join-hint"
            />
            <button type="submit" className={styles.joinButton} disabled={missing > 0}>
              Rejoindre
            </button>
          </div>
          <p id="home-join-hint" className={styles.joinHint} aria-live="polite">
            {code.length > 0 && missing > 0
              ? `Il manque ${missing} lettre${missing > 1 ? 's' : ''}.`
              : ''}
          </p>
        </form>
      </section>

      {themes && <div className={styles.themes}>{themes}</div>}
      {aside && <div className={styles.aside}>{aside}</div>}
    </div>
  )
}
