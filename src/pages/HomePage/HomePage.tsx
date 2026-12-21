import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import HomeMenu, { type BankSize } from '@/pages/HomePage/HomeMenu'
import PublicRooms from '@/pages/HomePage/PublicRooms'
import Friends from '@/pages/HomePage/Friends'
import ThemeShelf from '@/pages/HomePage/ThemeShelf'
import PlayerStrip from '@/pages/HomePage/PlayerStrip'
import { countForCategories } from '@/services/bankService'
import type { Category } from '@/types'
import { useEnsureName } from '@/components/common/NameSheet'
import { useGameState } from '@/lib/game/GameContext'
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

  // `themes` : un thème choisi sur l'accueil ; sans, toute la banque
  const createRoom = async (name: string, themes?: Category[]) => {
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
        ? Math.min(format.questionCount, countForCategories(summary, themes))
        : setup.questionCount
      setGameState({
        categories,
        // Le serveur tire les extraits : le client n'en a plus aucun (F-02)
        questions: [],
        gameMode: 'online',
        players: [],
        playerName: name,
        questionCount,
        timeLimit: format.timeLimit,
        origin: 'quick',
        role: 'host',
        stage: 'lobby',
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
            <ThemeShelf
              summary={bank}
              disabled={isPreparing}
              onPlay={(themes) => ensureName((name) => createRoom(name, themes))}
            />
          </>
        }
        aside={<Friends />}
      />
      {sheet}
    </>
  )
}
