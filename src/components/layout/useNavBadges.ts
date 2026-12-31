import { useFriends } from '@/lib/account/Friends'
import { useProposalCount } from '@/lib/bank/proposalCount'

/** Ce qui attend dans une destination du menu, par adresse */
export function useNavBadges(): Record<string, number> {
  return {
    '/amis': useFriends().view?.requests.length ?? 0,
    '/bibliotheque': useProposalCount(),
  }
}
