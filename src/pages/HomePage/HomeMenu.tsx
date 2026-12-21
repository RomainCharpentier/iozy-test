import styles from '@/pages/HomePage/HomeMenu.module.scss'
import { useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, Play } from 'lucide-react'
import Stage, { StageChibi } from '@/components/common/Stage'
import type { PlayerLook } from '@/lib/game/types'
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
  /** Le joueur sur la scène : son décor et son chibi (l'« Invité » sans compte) */
  look?: PlayerLook | null
  /** En haut de la scène : qui joue, son niveau, ses paquets */
  who?: ReactNode
  /** Sous la scène : les salons en cours, les thèmes */
  main?: ReactNode
  /** À droite en bureau, dessous en mobile : les amis, ou le compte à créer */
  aside?: ReactNode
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
 * « On joue ? » (accueil 4b, 2026-12-21) : la scène du joueur, son décor et son chibi, avec le
 * titre, le format, « Partie rapide » et le code d'un salon ; dessous les salons en cours et
 * les thèmes, à droite les amis. Le même écran tient sans compte et sans personne en ligne.
 */
export default function HomeMenu({
  bankSize,
  isPreparing,
  formatId,
  onFormatChange,
  onQuickGame,
  look,
  who,
  main,
  aside,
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
      <Stage bg={look?.bg} figure={<StageChibi look={look} />} labelledBy="home-title">
        <div className={styles.top}>
          {who}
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
        </div>

        <div className={styles.bottom}>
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
                className={styles.format}
                onClick={() => onFormatChange(f.id)}
              >
                <span className={styles.formatLabel}>{f.label}</span>
                <span className={styles.formatMeta}>{describeFormat(f, available)}</span>
              </button>
            ))}
          </div>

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
                <Play size={20} fill="currentColor" />
              </span>
              {isPreparing ? 'Préparation…' : 'Partie rapide'}
            </button>

            <form
              className={styles.join}
              onSubmit={(e) => {
                e.preventDefault()
                handleJoinRoom()
              }}
            >
              <input
                type="text"
                value={roomCode}
                onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                placeholder="Code"
                maxLength={8}
                autoCapitalize="characters"
                autoComplete="off"
                className={styles.joinInput}
                aria-label="Code du salon"
                aria-describedby="home-join-hint"
              />
              <button
                type="submit"
                className={styles.joinButton}
                disabled={missing > 0}
                aria-label="Rejoindre"
                title="Rejoindre"
              >
                <ArrowRight size={18} aria-hidden="true" />
              </button>
            </form>
          </div>
          <p id="home-join-hint" className={styles.joinHint} aria-live="polite">
            {code.length > 0 && missing > 0
              ? `Il manque ${missing} lettre${missing > 1 ? 's' : ''}.`
              : ''}
          </p>
        </div>
      </Stage>

      <div className={styles.below}>
        <div className={styles.main}>{main}</div>
        {aside && <div className={styles.aside}>{aside}</div>}
      </div>
    </div>
  )
}
