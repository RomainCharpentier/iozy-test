import styles from '@/pages/HomePage/Doors.module.scss'
import { useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, Play, Plus } from 'lucide-react'
import ChibiView from '@/components/avatar/ChibiView'
import { chibiOf, stageOf } from '@/lib/avatar/player'
import type { AvatarLook } from '@/lib/avatar/manifest'
import type { PlayerLook } from '@/lib/game/types'
import { describeFormat, type GameFormat } from '@/lib/game/formats'
import { normalizeRoomCode } from '@/services/roomService'
import { soundManager } from '@/utils/sounds'

/** Longueur d'un code de salon (`ROOM_CODE_LENGTH` du serveur) */
const ROOM_CODE_LENGTH = 6

interface DoorProps {
  id: string
  title: string
  meta: string
  decor?: string | null
  chibi: AvatarLook
  main?: boolean
  children: ReactNode
}

/** Une porte : le décor, un personnage, le nom, une seule action. Toujours sombre, comme la scène. */
function Door({ id, title, meta, decor, chibi, main, children }: DoorProps) {
  return (
    <section
      className={styles.door}
      data-theme="dark"
      data-main={main || undefined}
      aria-labelledby={`door-${id}`}
      data-testid={`door-${id}`}
    >
      <img className={styles.decor} src={stageOf(decor)} alt="" aria-hidden="true" />
      <ChibiView look={chibi} label="" className={styles.chibi} />
      <div className={styles.text}>
        <h2 id={`door-${id}`} className={styles.name}>
          {title}
        </h2>
        <p className={styles.meta}>{meta}</p>
        {children}
      </div>
    </section>
  )
}

interface DoorsProps {
  disabled: boolean
  busy: boolean
  /** Le format retenu sur l'appareil : la partie en solo part avec lui */
  format: GameFormat
  available?: number
  /** Le joueur connecté : son personnage et son décor sur la porte « En solo » */
  look?: PlayerLook | null
  onCreate: () => void
  onSolo: () => void
}

/** Les trois façons d'entrer (2026-12-29) : ouvrir un salon, en rejoindre un, jouer seul */
export default function Doors({
  disabled,
  busy,
  format,
  available,
  look,
  onCreate,
  onSolo,
}: DoorsProps) {
  const navigate = useNavigate()
  const [roomCode, setRoomCode] = useState('')
  const code = normalizeRoomCode(roomCode)
  // Le bouton attend un code complet (UX-22) : 2 lettres menaient à la page d'erreur
  const missing = ROOM_CODE_LENGTH - code.length

  const start = (action: () => void) => () => {
    soundManager.playStart()
    action()
  }

  return (
    <div className={styles.doors}>
      <Door
        id="friends"
        title="Entre amis"
        meta="De 2 à 20 joueurs"
        decor="violet"
        chibi={{ avatar: 'groove', outfit: 'street' }}
        main
      >
        <button
          type="button"
          className={styles.create}
          onClick={start(onCreate)}
          disabled={disabled}
          aria-busy={busy}
        >
          <Plus size={20} strokeWidth={3} aria-hidden="true" />
          Créer un salon
        </button>
      </Door>

      <Door
        id="join"
        title="Rejoindre"
        meta={
          code.length > 0 && missing > 0
            ? `Encore ${missing} lettre${missing > 1 ? 's' : ''}`
            : `Code à ${ROOM_CODE_LENGTH} lettres`
        }
        decor="aurore"
        chibi={{ avatar: 'kazoo', outfit: 'parade' }}
      >
        <form
          className={styles.join}
          onSubmit={(e) => {
            e.preventDefault()
            if (missing > 0) return
            soundManager.playClick()
            navigate(`/rejoindre/${code}`)
          }}
        >
          <input
            type="text"
            value={roomCode}
            onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
            placeholder="ABC123"
            maxLength={8}
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck={false}
            className={styles.code}
            aria-label="Code du salon"
          />
          <button
            type="submit"
            className={styles.enter}
            disabled={missing > 0}
            aria-label="Rejoindre"
            title="Rejoindre"
          >
            <ArrowRight size={18} aria-hidden="true" />
          </button>
        </form>
      </Door>

      <Door
        id="solo"
        title="En solo"
        meta={describeFormat(format, available)}
        decor={look ? look.bg : 'cyan'}
        chibi={look ? chibiOf(look) : { avatar: 'pulsar', outfit: 'ninja' }}
      >
        <button
          type="button"
          className={styles.solo}
          onClick={start(onSolo)}
          disabled={disabled}
          aria-label="Jouer en solo"
        >
          <Play size={16} fill="currentColor" aria-hidden="true" />
          Jouer
        </button>
      </Door>
    </div>
  )
}
