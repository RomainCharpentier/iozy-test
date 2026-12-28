/**
 * Petit chat et séries (« en feu ») : les annonces, la scène, le fil.
 */
import { fireEvent, render, screen, within } from '@testing-library/react'
import { vi } from 'vitest'
import Seats from '@/pages/GamePage/ui/Seats'
import ChatPanel from '@/pages/GamePage/ui/ChatPanel'
import { isOnFire, streakNews } from '@/lib/game/liveFeel'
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

  it('en feu : un badge à côté du nom', () => {
    const players: Player[] = [
      { id: 'lea', name: 'Léa', score: 0, streak: 4 },
      { id: 'paul', name: 'Paul', score: 0, streak: 1 },
    ]
    render(<Seats players={players} questionIndex={0} {...round} />)
    const [lea, paul] = screen.getAllByTestId('seat')
    expect(within(lea).getByTestId('seat-fire').textContent).toBe('4 d’affilée')
    expect(within(paul).queryByTestId('seat-fire')).toBeNull()
  })
})

describe('Chat', () => {
  it('le message se pose sur la place du joueur, le temps qu’il dure', () => {
    const players: Player[] = [{ id: 'lea', name: 'Léa', score: 0 }]
    const { rerender } = render(
      <Seats
        players={players}
        questionIndex={0}
        {...round}
        bubbles={{ lea: { text: 'trop facile', seq: 1 } }}
      />
    )
    expect(screen.getByText('trop facile')).toBeTruthy()
    rerender(<Seats players={players} questionIndex={0} {...round} bubbles={{}} />)
    expect(screen.queryByText('trop facile')).toBeNull()
    expect(screen.getByText('Le Roi Lion')).toBeTruthy()
  })

  it('au salon, le chat ne prend pas le curseur ; en partie, le tiroir s’ouvre dedans', () => {
    const props = { messages: [], nameOf, onSend: () => true, open: true }
    const { unmount } = render(<ChatPanel {...props} />)
    expect(document.activeElement).toBe(document.body)
    unmount()
    render(<ChatPanel {...props} drawer />)
    expect(document.activeElement).toBe(screen.getByTestId('chat-input'))
  })

  it('le fil montre les messages et les séries ; Entrée envoie et vide le champ', () => {
    const onSend = vi.fn(() => true)
    render(
      <ChatPanel
        messages={[
          { seq: 1, playerId: 'lea', text: 'gg' },
          { seq: 2, playerId: 'me', text: 'merci' },
        ]}
        nameOf={nameOf}
        selfId="me"
        onSend={onSend}
        open
        news="Léa : 3 d’affilée, en feu (+15) !"
      />
    )
    const log = screen.getByRole('log')
    expect(log.textContent).toContain('Léa gg')
    expect(log.textContent).toContain('Toi merci')
    expect(screen.getByTestId('streak-news').textContent).toMatch(/en feu/)
    const input = screen.getByLabelText('Ton message') as HTMLInputElement
    fireEvent.change(input, { target: { value: 'revanche ?' } })
    fireEvent.submit(input.closest('form')!)
    expect(onSend).toHaveBeenCalledWith('revanche ?')
    expect(input.value).toBe('')
  })

  it('fermé pendant qu’on devine : rien ne part', () => {
    render(<ChatPanel messages={[]} nameOf={nameOf} onSend={() => true} open={false} />)
    const input = screen.getByLabelText('Ton message') as HTMLInputElement
    expect(input.disabled).toBe(true)
    expect(input.placeholder).toBe('Chat fermé')
    expect(screen.getByRole('button', { name: 'Envoyer' })).toHaveProperty('disabled', true)
  })
})
