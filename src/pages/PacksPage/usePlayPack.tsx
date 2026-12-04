import { useNavigate } from 'react-router-dom'
import { useGameState } from '@/lib/game/GameContext'
import { useEnsureName } from '@/components/common/NameSheet'
import { getFormat } from '@/lib/game/formats'
import { settingsService } from '@/services/settingsService'
import type { PackSummary } from '@/services/packService'

/**
 * « Jouer ce pack » : le nom si besoin, puis un salon dont le serveur tirera les
 * extraits dans ce pack, au format choisi sur l'accueil (borné à la taille du pack).
 */
export function usePlayPack() {
  const navigate = useNavigate()
  const { setGameState } = useGameState()
  const { ensureName, sheet } = useEnsureName()

  const play = (pack: PackSummary) =>
    ensureName('pour créer le salon', (name: string) => {
      const format = getFormat(settingsService.getSetting('gameFormat'))
      setGameState({
        categories: pack.categories,
        questions: [],
        gameMode: 'online',
        players: [],
        playerName: name,
        questionCount: Math.max(1, Math.min(format.questionCount, pack.count)),
        timeLimit: format.timeLimit,
        origin: 'quick',
        role: 'host',
        stage: 'lobby',
        packs: [{ id: pack.id, name: pack.name }],
      })
      navigate('/salon/nouveau')
    })

  return { play, sheet }
}
