/**
 * État du bouton « Passer » / « Suivant » placé à côté du champ de réponse.
 *
 * C'est un vote ; la question (ou le reveal) n'est passée que lorsque tous les joueurs
 * connectés ont voté (ou la majorité, voir `needed`). Après le vote, le bouton reste
 * visible, désactivé. Dès la première voix, le compte se lit à côté : « 1 sur 5 ».
 */
export interface SkipButtonInput {
  isReveal: boolean
  ready: boolean // média lancé, partie en cours
  hasVoted: boolean
  votes: number // votes reçus du serveur (skipVotes)
  total: number // joueurs connectés
  /** Voix suffisantes quand ce n'est pas tout le monde (« Suivant » à la majorité, A-05) */
  needed?: number
}

export interface SkipButtonState {
  icon: string
  label: string
  /** « 1 sur 5 », dès qu'une voix est donnée ; rien quand on joue seul */
  count: string | null
  title: string
  disabled: boolean
}

export function getSkipButtonState({
  isReveal,
  ready,
  hasVoted,
  votes,
  total,
  needed,
}: SkipButtonInput): SkipButtonState {
  const label = isReveal ? 'Suivant' : 'Passer'
  // Le compteur ne peut pas dépasser le nombre de joueurs connectés (déconnexion en cours)
  const safeTotal = needed ?? Math.max(total, votes, 1)
  const count = votes > 0 && total > 1 ? `${votes} sur ${safeTotal}` : null

  if (hasVoted) {
    return {
      icon: '✓',
      label,
      count,
      title: needed
        ? `Vote envoyé : ${needed} voix suffisent`
        : 'Vote envoyé : en attente des autres joueurs',
      disabled: true,
    }
  }

  if (!ready) {
    return {
      icon: '⏭',
      label,
      count,
      title: 'Attendez que le média démarre',
      disabled: true,
    }
  }

  return {
    icon: '⏭',
    label,
    count,
    title: isReveal
      ? needed
        ? `Vote pour passer à la suite : ${needed} voix suffisent`
        : 'Vote pour passer à la suite : tous les joueurs doivent voter'
      : 'Vote pour passer : tous les joueurs doivent voter',
    disabled: false,
  }
}
