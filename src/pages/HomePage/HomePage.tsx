import { useNavigate, useSearchParams } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import HomeMenu, { type BankSize } from '@/pages/HomePage/HomeMenu'
import UsernameGuard from '@/components/common/UsernameGuard'
import { useGameState } from '@/lib/game/GameContext'
import { settingsService } from '@/services/settingsService'
import { buildQuickGame, loadQuestionBank } from '@/services/quickGameService'
import type { BankSummary } from '@/services/bankService'

export default function HomePage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const roomParam = searchParams.get('room')
  const { setGameState } = useGameState()
  // Le résumé de la banque est lu dès l'arrivée : la phrase dit combien d'extraits
  // il y a, et le clic sur « Partie rapide » n'attend plus le réseau.
  const [bank, setBank] = useState<BankSummary | null | undefined>(undefined)
  const [isPreparing, setIsPreparing] = useState(false)

  useEffect(() => {
    if (roomParam) {
      navigate(`/room/join?room=${roomParam}`, { replace: true })
    }
  }, [roomParam, navigate])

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

  if (roomParam) {
    return null
  }

  const startQuickGame = async () => {
    if (isPreparing) return
    setIsPreparing(true)
    try {
      // Banque injoignable à l'arrivée : on retente au clic.
      const summary = bank ?? (await loadQuestionBank())
      if (summary === null) {
        toast.error('La banque de questions ne répond pas. Réessaie dans un instant.')
        return
      }
      setBank(summary)
      const setup = buildQuickGame(summary)
      if (!setup) {
        toast.error('Aucune question dans la banque : ajoute des extraits dans l’éditeur.')
        return
      }
      const name = settingsService.getSettings().username?.trim() || 'Joueur'
      setGameState({
        categories: setup.categories,
        // Le serveur tire les extraits : le client n'en a plus aucun (F-02)
        questions: [],
        gameMode: 'online',
        players: [],
        playerName: name,
        questionCount: setup.questionCount,
        origin: 'quick',
      })
      navigate('/room/create')
    } finally {
      setIsPreparing(false)
    }
  }

  const bankSize: BankSize = bank === undefined ? undefined : bank === null ? null : bank.total

  return (
    <UsernameGuard>
      <HomeMenu bankSize={bankSize} isPreparing={isPreparing} onQuickGame={startQuickGame} />
    </UsernameGuard>
  )
}
