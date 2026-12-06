/**
 * Réactions en direct et séries (« en feu ») : les annonces, la scène, la barre.
 */
import { fireEvent, render, screen, within } from '@testing-library/react'
import { vi } from 'vitest'
import Troupe, { stageCharacterOf } from '@/pages/GamePage/ui/Troupe'
import ReactionBar from '@/pages/GamePage/ui/ReactionBar'
import { REACTIONS, isOnFire, reactionLabel, streakNews } from '@/lib/game/liveFeel'
import type { Player } from '@/lib/game/types'

const round = {
  isRevealPhase: true,
  foundPlayerIds: [] as string[],
  answeredPlayers: new Set<string>(),
  playerAnswers: { lea: 'Le Roi Lion' } as Record<string, string>,
  validatedAnswers: { lea: true } as Record<string, boolean>,
}

const names: Record<string, string> = { lea: 'Léa', paul: 'Paul', me: 'Toi' }
const nameOf = (id: string) => names[id] ?? id

describe('Séries', () => {
  it('annonce qui prend feu, qui continue et qui s’éteint', () => {
    expect(isOnFire(2)).toBe(false)
    expect(isOnFire(3)).toBe(true)
    expect(streakNews({ streaks: { lea: 1, paul: 0 } }, nameOf)).toBeNull()
    expect(streakNews({ streaks: { lea: 3 }, streakBonus: { lea: 15 } }, nameOf)).toBe(
      'Léa : 3 d’affilée, en feu (+15) !'
    )
    expect(
      streakNews(
        {
          streaks: { me: 5, paul: 0 },
          streakBonus: { me: 15 },
          streakEnded: [{ playerId: 'paul', length: 4 }],
        },
        nameOf
      )
    ).toBe('Toi : 5 d’affilée (+15) · Paul s’éteint après 4 d’affilée')
  })

  it('en feu : des flammes autour du personnage et un badge à côté du nom', () => {
    const players: Player[] = [
      { id: 'lea', name: 'Léa', score: 0, streak: 4 },
      { id: 'paul', name: 'Paul', score: 0, streak: 1 },
    ]
    expect(stageCharacterOf(players[0]).aura).toBe('flammes')
    expect(stageCharacterOf(players[1]).aura).not.toBe('flammes')
    render(<Troupe players={players} questionIndex={0} {...round} />)
    const [lea, paul] = screen.getAllByTestId('troupe-actor')
    expect(lea.getAttribute('data-fire')).toBe('true')
    expect(within(lea).getByTestId('troupe-fire').textContent).toBe('4')
    expect(paul.getAttribute('data-fire')).toBeNull()
  })
})

describe('Réactions', () => {
  it('la réaction prend la bulle du personnage, le temps qu’elle dure', () => {
    const players: Player[] = [{ id: 'lea', name: 'Léa', score: 0 }]
    const { rerender } = render(
      <Troupe
        players={players}
        questionIndex={0}
        {...round}
        reactions={{ lea: { reaction: 'savais', seq: 1 } }}
      />
    )
    expect(screen.getByText('Je le savais !')).toBeTruthy()
    rerender(<Troupe players={players} questionIndex={0} {...round} reactions={{}} />)
    expect(screen.queryByText('Je le savais !')).toBeNull()
    expect(screen.getByText('Le Roi Lion')).toBeTruthy()
    // Une réaction inconnue ne s'affiche pas
    expect(reactionLabel('Naruto')).toBeNull()
  })

  it('la barre propose les phrases toutes faites et annonce les séries', () => {
    const onReact = vi.fn()
    render(<ReactionBar onReact={onReact} news="Léa : 3 d’affilée, en feu (+15) !" />)
    expect(screen.getAllByRole('button')).toHaveLength(REACTIONS.length)
    fireEvent.click(screen.getByText('Trop facile !'))
    expect(onReact).toHaveBeenCalledWith('facile')
    expect(screen.getByRole('status').textContent).toMatch(/en feu/)
  })

  it('juste après une réaction, les boutons attendent', () => {
    render(<ReactionBar onReact={() => {}} coolingDown />)
    for (const button of screen.getAllByRole('button')) expect(button).toHaveProperty('disabled', true)
  })
})
