import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import MyGames from '@/pages/HomePage/MyGames'
import type { GameType } from '@/services/prefsService'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import HomeMenu, { type BankSize } from '@/pages/HomePage/HomeMenu'
import PublicRooms from '@/pages/HomePage/PublicRooms'
import Friends from '@/pages/HomePage/Friends'
import ForYou from '@/pages/HomePage/ForYou'
import WaysToPlay from '@/pages/HomePage/WaysToPlay'
import PlayerStrip from '@/pages/HomePage/PlayerStrip'
import { countForCategories } from '@/services/bankService'
import type { Category } from '@/types'
import { useEnsureName } from '@/components/common/NameSheet'
import { useGameState, type RoomPreset } from '@/lib/game/GameContext'
import { settingsService } from '@/services/settingsService'
import { buildQuickGame, loadQuestionBank } from '@/services/quickGameService'
import { normalizeRoomCode } from '@/services/roomService'
import { getFormat, type GameFormatId } from '@/lib/game/formats'
import type { BankSummary } from '@/services/bankService'
import { useAccount } from '@/lib/account/GameAccount'

/**
 * L'accueil (UX-01) : le format, puis « Partie rapide » ; rejoindre par code à côté.
 * Aucune page avant lui : le nom se demande au premier geste qui en a besoin.
 */
/** Ce qu'un type de partie règle dans le salon, en plus des thèmes, du nombre et du chrono */
const presetOf = (t: Omit<GameType, 'categories' | 'questionCount' | 'timeLimit'>): RoomPreset => ({
  rules: t.rules,
  teams: t.teams,
  hostPlays: t.hostPlays,
  difficulty: t.difficulty,
  isPublic: t.isPublic,
  maxPlayers: t.maxPlayers,
  lateJoin: t.lateJoin,
})

export default function HomePage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const roomParam = searchParams.get('room')
  const { setGameState } = useGameState()
  const { ensureName, sheet } = useEnsureName()
  const account = useAccount()
  // Le résumé de la banque est lu dès l'arrivée : la phrase dit combien d'extraits
  // il y a, et le clic sur « Partie rapide » n'attend plus le réseau.
  const [bank, setBank] = useState<BankSummary | null | undefined>(undefined)
  const [isPreparing, setIsPreparing] = useState(false)
  const [formatId, setFormatId] = useState<GameFormatId>(
    () => getFormat(settingsService.getSetting('gameFormat')).id
  )

  useEffect(() => {
    document.title = 'On joue ? · IozyTest'
  }, [])

  useEffect(() => {
    if (roomParam) return
    let cancelled = false
    loadQuestionBank().then((summary) => {
      if (!cancelled) setBank(summary)
    })
    return () => {
      cancelled = true
    }
  }, [roomParam])

  // Ancien lien d'invitation (`/?room=CODE`) : la page d'invitation
  if (roomParam) {
    return <Navigate to={`/rejoindre/${normalizeRoomCode(roomParam)}`} replace />
  }

  const changeFormat = (next: GameFormatId) => {
    setFormatId(next)
    settingsService.updateSetting('gameFormat', next)
  }

  // `themes` : un salon recommandé ; sans, toute la banque. `preset` : une façon de jouer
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
      const format = getFormat(formatId)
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

  const bankSize: BankSize = bank === undefined ? undefined : bank === null ? null : bank.total

  return (
    <>
      <HomeMenu
        bankSize={bankSize}
        isPreparing={isPreparing}
        formatId={formatId}
        onFormatChange={changeFormat}
        onQuickGame={() => ensureName(createRoom)}
        look={account?.look}
        who={<PlayerStrip />}
        main={
          <>
            <PublicRooms />
            <MyGames
              disabled={isPreparing}
              onPlay={({ categories, questionCount, timeLimit, ...rest }) =>
                ensureName((name) =>
                  createRoom(name, categories, presetOf(rest), { questionCount, timeLimit })
                )
              }
            />
            <ForYou
              summary={bank}
              disabled={isPreparing}
              onPlay={(themes) => ensureName((name) => createRoom(name, themes))}
            />
            <WaysToPlay
              disabled={isPreparing || !bank?.total}
              onPlay={(preset) => ensureName((name) => createRoom(name, undefined, preset))}
            />
          </>
        }
        aside={<Friends />}
      />
      {sheet}
    </>
  )
}
