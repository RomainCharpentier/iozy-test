import styles from '@/pages/HomePage/HomeStage.module.scss'
import { useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, Play, Plus, Users } from 'lucide-react'
import Scene, { type SceneFigure } from '@/components/common/Scene'
import Friends, { FriendAction } from '@/pages/HomePage/Friends'
import { useFriends } from '@/pages/HomePage/useFriends'
import { useAccount } from '@/lib/account/GameAccount'
import { chibiOf } from '@/lib/avatar/player'
import { normalizeRoomCode } from '@/services/roomService'
import { soundManager } from '@/utils/sounds'

/** Longueur d'un code de salon (`ROOM_CODE_LENGTH` du serveur) */
const ROOM_CODE_LENGTH = 6

/** Les personnages du jeu, à la place des amis qu'on n'a pas encore */
const CAST: SceneFigure[] = [
  { id: 'riff', look: { avatar: 'riff', outfit: 'scene' }, scale: 0.9 },
  { id: 'groove', look: { avatar: 'groove', outfit: 'street' }, scale: 0.95 },
  { id: 'kazoo', look: { avatar: 'kazoo', outfit: 'parade' }, scale: 1.05 },
  { id: 'miso', look: { avatar: 'miso', outfit: 'arcade' }, scale: 0.95 },
  { id: 'maestra', look: { avatar: 'maestra', outfit: 'concert' }, scale: 0.9 },
]

interface HomeStageProps {
  disabled: boolean
  busy: boolean
  /** La banque est vide ou muette */
  status?: ReactNode
  onCreate: () => void
  onSolo: () => void
  onInvite: (pseudo: string) => void
}

/**
 * La scène de l'accueil (maquette du 2026-12-29) : le joueur entouré de ses amis, et les trois
 * façons d'entrer : ouvrir un salon, en rejoindre un, jouer seul.
 */
export default function HomeStage({
  disabled,
  busy,
  status,
  onCreate,
  onSolo,
  onInvite,
}: HomeStageProps) {
  const navigate = useNavigate()
  const account = useAccount()
  const friends = useFriends()
  const [listOpen, setListOpen] = useState(false)
  const [roomCode, setRoomCode] = useState('')
  const code = normalizeRoomCode(roomCode)
  // Le bouton attend un code complet (UX-22) : 2 lettres menaient à la page d'erreur
  const missing = ROOM_CODE_LENGTH - code.length

  const actions = {
    disabled,
    onJoin: (room: string) => navigate(`/rejoindre/${room}`),
    onInvite,
  }

  const figures = [...CAST]
  if (account) {
    figures[2] = {
      id: 'moi',
      look: chibiOf(account.look),
      scale: 1.12,
      tag: <span className={styles.tag}>{account.pseudo}</span>,
    }
    // Les premiers de la liste (ceux qui jouent) au plus près : au téléphone, il ne reste qu'eux
    const near = (friends.view?.friends ?? []).filter((f) => f.mutual).slice(0, 4)
    near.forEach((friend, i) => {
      const place = [1, 3, 0, 4][i]
      figures[place] = {
        id: friend.pseudo,
        look: chibiOf(friend.look),
        scale: CAST[place].scale,
        tag: (
          <span className={styles.tag}>
            <button type="button" className={styles.friend} onClick={() => setListOpen(true)}>
              {friend.pseudo}
            </button>
            <FriendAction friend={friend} {...actions} />
          </span>
        ),
      }
    })
  }

  const start = (action: () => void) => () => {
    soundManager.play('enter')
    action()
  }
  const requests = friends.view?.requests.length ?? 0

  return (
    <Scene
      bg="aurore"
      figures={figures}
      className={`${styles.stage} ${account ? styles.signedIn : ''}`}
      labelledBy="home-title"
    >
      <h1 id="home-title" className={styles.title}>
        On joue ?
      </h1>
      {account && (
        <button type="button" className={styles.friends} onClick={() => setListOpen(true)}>
          <Users size={18} aria-hidden="true" />
          Amis
          {requests > 0 && (
            <span
              className={styles.badge}
              aria-label={`${requests} demande${requests > 1 ? 's' : ''}`}
            >
              {requests}
            </span>
          )}
        </button>
      )}
      <div className={styles.dock}>
        {status && (
          <p className={styles.status} role="status">
            {status}
          </p>
        )}
        <button
          type="button"
          className={styles.create}
          onClick={start(onCreate)}
          disabled={disabled}
          aria-busy={busy}
        >
          <Plus size={22} strokeWidth={2.5} aria-hidden="true" />
          Créer un salon
        </button>
        <form
          className={styles.join}
          onSubmit={(e) => {
            e.preventDefault()
            if (missing > 0) return
            soundManager.play('enter')
            navigate(`/rejoindre/${code}`)
          }}
        >
          <input
            type="text"
            value={roomCode}
            onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
            placeholder={`Code à ${ROOM_CODE_LENGTH} lettres`}
            maxLength={8}
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck={false}
            className={styles.code}
            aria-label="Code du salon"
          />
          {code.length > 0 && missing > 0 && (
            <small className={styles.missing}>
              Encore {missing} lettre{missing > 1 ? 's' : ''}
            </small>
          )}
          <button
            type="submit"
            className={styles.enter}
            disabled={missing > 0}
            aria-label="Rejoindre"
            title="Rejoindre"
          >
            <ArrowRight size={20} aria-hidden="true" />
          </button>
        </form>
        <button type="button" className={styles.solo} onClick={start(onSolo)} disabled={disabled}>
          <Play size={18} fill="currentColor" aria-hidden="true" />
          Jouer en solo
        </button>
      </div>
      {listOpen && <Friends {...friends} {...actions} onClose={() => setListOpen(false)} />}
    </Scene>
  )
}
