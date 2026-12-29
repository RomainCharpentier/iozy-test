import styles from '@/pages/HomePage/HomePage.module.scss'
import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import Doors from '@/pages/HomePage/Doors'
import Replay from '@/pages/HomePage/Replay'
import ThemeTiles from '@/pages/HomePage/ThemeTiles'
import PublicRooms from '@/pages/HomePage/PublicRooms'
import Friends from '@/pages/HomePage/Friends'
import PlayerStrip from '@/pages/HomePage/PlayerStrip'
import { countForCategories, type BankSummary } from '@/services/bankService'
import { loadCategories } from '@/services/categoryService'
import { DEFAULT_CATEGORIES, type Category, type CategoryInfo } from '@/types'
import { useEnsureName } from '@/components/common/NameSheet'
import { useGameState, type RoomPreset } from '@/lib/game/GameContext'
import { settingsService } from '@/services/settingsService'
import { buildQuickGame, loadQuestionBank } from '@/services/quickGameService'
import { normalizeRoomCode } from '@/services/roomService'
import { getFormat } from '@/lib/game/formats'
import type { RecentGame } from '@/lib/game/recentGames'
import { useAccount } from '@/lib/account/GameAccount'

/** Ce qu'une partie gardée règle dans le salon, en plus des thèmes, du nombre et du chrono */
const presetOf = (g: RecentGame): RoomPreset => ({
  solo: g.solo,
  rules: g.rules,
  teams: g.teams,
  hostPlays: g.hostPlays,
  difficulty: g.difficulty,
  isPublic: g.isPublic,
  maxPlayers: g.maxPlayers,
  lateJoin: g.lateJoin,
})

/**
 * L'accueil (2026-12-29) : trois portes (un salon, un code, seul), « Rejouer » pour l'habitué,
 * puis les thèmes, les salons ouverts et les amis.
 * Aucune page avant lui : le nom se demande au premier geste qui en a besoin.
 */
export default function HomePage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const roomParam = searchParams.get('room')
  const { setGameState } = useGameState()
  const { ensureName, sheet } = useEnsureName()
  const account = useAccount()
  // Le résumé de la banque est lu dès l'arrivée : les thèmes s'affichent,
  // et le clic sur « Créer un salon » n'attend plus le réseau.
  const [bank, setBank] = useState<BankSummary | null | undefined>(undefined)
  const [isPreparing, setIsPreparing] = useState(false)
  const [infos, setInfos] = useState<CategoryInfo[]>(DEFAULT_CATEGORIES)
  const [format] = useState(() => getFormat(settingsService.getSetting('gameFormat')))

  useEffect(() => {
    document.title = 'On joue ? · IozyTest'
  }, [])

  useEffect(() => {
    if (roomParam) return
    let cancelled = false
    loadQuestionBank().then((summary) => {
      if (!cancelled) setBank(summary)
    })
    loadCategories().then((list) => {
      if (!cancelled && list.length > 0) setInfos(list)
    })
    return () => {
      cancelled = true
    }
  }, [roomParam])

  // Ancien lien d'invitation (`/?room=CODE`) : la page d'invitation
  if (roomParam) {
    return <Navigate to={`/rejoindre/${normalizeRoomCode(roomParam)}`} replace />
  }

  // `themes` : les seuls thèmes du salon ; sans, toute la banque. `preset` : ses réglages
  const createRoom = async (
    name: string,
    themes?: Category[],
    preset?: RoomPreset,
    custom?: { questionCount: number; timeLimit: number }
  ) => {
    if (isPreparing) return
    setIsPreparing(true)
    try {
      // Banque injoignable à l'arrivée : on retente au clic.
      const summary = bank ?? (await loadQuestionBank())
      if (summary === null) {
        toast.error('La banque d’extraits ne répond pas. Réessaie dans un instant.')
        return
      }
      setBank(summary)
      const setup = buildQuickGame(summary, format.questionCount)
      if (!setup) {
        toast.error('Aucun extrait dans la banque : ajoute-en dans l’éditeur.')
        return
      }
      const categories = themes ?? setup.categories
      const questionCount = themes
        ? Math.min(
            custom?.questionCount ?? format.questionCount,
            countForCategories(summary, themes)
          )
        : setup.questionCount
      if (questionCount === 0) {
        toast.error('Plus aucun extrait dans ces thèmes.')
        return
      }
      setGameState({
        categories,
        // Le serveur tire les extraits : le client n'en a plus aucun (F-02)
        questions: [],
        gameMode: 'online',
        players: [],
        playerName: name,
        questionCount,
        timeLimit: custom?.timeLimit ?? format.timeLimit,
        origin: 'quick',
        role: 'host',
        stage: 'lobby',
        preset,
      })
      navigate('/salon/nouveau')
    } finally {
      setIsPreparing(false)
    }
  }

  const empty = bank?.total === 0

  return (
    <div className={styles.home}>
      <header className={styles.head}>
        <h1 className={styles.title}>On joue ?</h1>
        <PlayerStrip />
      </header>
      {(bank === null || empty) && (
        <p className={styles.status} role="status">
          {empty ? (
            <>
              La banque est vide. <Link to="/editeur">Ouvrir l’éditeur</Link>
            </>
          ) : (
            'La banque d’extraits ne répond pas pour l’instant.'
          )}
        </p>
      )}

      <Doors
        disabled={isPreparing || empty}
        busy={isPreparing}
        format={format}
        available={bank?.total}
        look={account?.look}
        onCreate={() => ensureName(createRoom)}
        onSolo={() =>
          ensureName((name) => createRoom(name, undefined, { solo: true, lateJoin: false }))
        }
      />

      <div className={styles.replay}>
        <Replay
          summary={bank}
          infos={infos}
          disabled={isPreparing || empty}
          onPlay={(game) =>
            ensureName((name) =>
              createRoom(name, game.categories, presetOf(game), {
                questionCount: game.questionCount,
                timeLimit: game.timeLimit,
              })
            )
          }
        />
      </div>

      <ThemeTiles
        summary={bank}
        infos={infos}
        disabled={isPreparing}
        onPlay={(themes) => ensureName((name) => createRoom(name, themes))}
      />

      <div className={styles.people}>
        <PublicRooms />
        <Friends />
      </div>
      {sheet}
    </div>
  )
}
