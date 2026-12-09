/**
 * La mini-carte d'un joueur, sur sa ligne du classement.
 */
import { fireEvent, render, screen, within } from '@testing-library/react'
import PlayersPanel from '@/pages/GamePage/ui/PlayersPanel'
import type { Player } from '@/lib/game/types'

const players: Player[] = [
  {
    id: 'lea',
    name: 'Léa',
    score: 140,
    streak: 4,
    team: 'cyan',
    level: 7,
    look: { bg: 'aucun', frame: 'aucun', title: 'Oreille d’or', chibi: null },
  },
  { id: 'me', name: 'Paul', score: 140, isHost: true, level: null, look: null },
  { id: 'zoe', name: 'Zoé', score: 20 },
]

it('un clic sur une ligne ouvre son profil en mini', async () => {
  render(<PlayersPanel players={players} selfId="me" />)
  fireEvent.click(screen.getByRole('button', { name: /Léa/ }))
  const card = await screen.findByTestId('player-mini-card')
  expect(within(card).getByText('Léa')).toBeTruthy()
  expect(within(card).getByText('Oreille d’or')).toBeTruthy()
  expect(within(card).getByText('Niveau 7')).toBeTruthy()
  expect(card.textContent).toContain('1er · 140 points')
  expect(card.textContent).toContain('4 d’affilée')
  expect(card.textContent).toContain('Équipe Cyan')
})

it('sans compte : « Invité » ; égalité de score, même rang ; l’hôte est dit', async () => {
  render(<PlayersPanel players={players} selfId="me" />)
  fireEvent.click(screen.getByRole('button', { name: /Paul/ }))
  const card = await screen.findByTestId('player-mini-card')
  expect(card.textContent).toContain('Invité, sans compte')
  expect(card.textContent).toContain('· toi')
  expect(card.textContent).toContain('1er · 140 points')
  expect(card.textContent).toContain('Hôte')
})

it('à 0 point, pas de rang', async () => {
  render(
    <PlayersPanel
      players={[
        { id: 'a', name: 'Ana', score: 0 },
        { id: 'b', name: 'Bob', score: 0 },
      ]}
    />
  )
  fireEvent.click(screen.getByRole('button', { name: /Bob/ }))
  const card = await screen.findByTestId('player-mini-card')
  expect(card.textContent).toContain('0 point')
  expect(card.textContent).not.toContain('1er')
})
