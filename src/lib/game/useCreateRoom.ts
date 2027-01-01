import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { useEnsureName } from '@/components/common/NameSheet'
import { useKept } from '@/hooks/useKept'
import { useGameState, type RoomPreset } from '@/lib/game/GameContext'
import { getFormat } from '@/lib/game/formats'
import { accountErrorOf, inviteFriend } from '@/services/accountService'
import { countForCategories, type BankSummary } from '@/services/bankService'
import { buildQuickGame, loadQuestionBank } from '@/services/quickGameService'
import { settingsService } from '@/services/settingsService'
import type { Category } from '@/types'

/**
 * Ouvrir un salon, depuis l'accueil ou la page Amis. `preload` : lire le résumé de la banque dès
 * l'arrivée (l'accueil en montre les thèmes, et le clic n'attend plus le réseau).
 */
export function useCreateRoom(preload: boolean) {
  const navigate = useNavigate()
  const { setGameState } = useGameState()
  const { ensureName, sheet } = useEnsureName()
  const [bank, setBank] = useKept<BankSummary | null | undefined>('bank-summary', undefined)
  const [isPreparing, setIsPreparing] = useState(false)
  const [format] = useState(() => getFormat(settingsService.getSetting('gameFormat')))

  const readBank = useCallback(() => {
    setBank((known) => known ?? undefined)
    void loadQuestionBank().then((summary) => setBank((known) => summary ?? known ?? null))
  }, [setBank])
  useEffect(() => {
    if (preload) readBank()
  }, [preload, readBank])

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

  // L'ami l'apprend quand le salon existe : le serveur garde l'invitation jusque-là
  const invite = (pseudo: string) =>
    ensureName((name) => {
      inviteFriend(pseudo)
        .then(() => toast.success(`Invitation envoyée à ${pseudo}`))
        .catch((error) => toast.error(accountErrorOf(error).message))
      createRoom(name)
    })

  return { bank, readBank, isPreparing, createRoom, invite, ensureName, sheet }
}
