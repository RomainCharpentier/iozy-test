/**
 * La mini-carte d'un joueur, sur sa place en partie.
 */
import { vi } from 'vitest'
import { act, createEvent, fireEvent, render, screen, within } from '@testing-library/react'
import Seats from '@/pages/GamePage/ui/Seats'
import type { Player } from '@/lib/game/types'

const round = {
  questionIndex: 0,
  isRevealPhase: false,
  foundPlayerIds: [],
  answeredPlayers: new Set<string>(),
  playerAnswers: {},
  validatedAnswers: {},
}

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

it('un clic sur une place ouvre son profil en mini', async () => {
  render(<Seats {...round} players={players} selfId="me" />)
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
  render(<Seats {...round} players={players} selfId="me" />)
  fireEvent.click(screen.getByRole('button', { name: /Paul/ }))
  const card = await screen.findByTestId('player-mini-card')
  expect(card.textContent).toContain('Invité, sans compte')
  expect(card.textContent).toContain('· toi')
  expect(card.textContent).toContain('1er · 140 points')
  expect(card.textContent).toContain('Hôte')
})

it('une place arrivée sous une souris immobile n’ouvre rien ; la souris qui bouge, si', () => {
  vi.useFakeTimers()
  try {
    render(<Seats {...round} players={players} selfId="me" />)
    const seat = screen.getByRole('button', { name: /Léa/ })
    // React tire `onPointerEnter` de `pointerover`
    const mouse = (type: 'pointerOver' | 'pointerMove', movementX: number) => {
      const event = createEvent[type](seat)
      Object.defineProperties(event, {
        pointerType: { value: 'mouse' },
        movementX: { value: movementX },
      })
      fireEvent(seat, event)
      act(() => {
        vi.advanceTimersByTime(300)
      })
    }
    mouse('pointerOver', 0)
    mouse('pointerMove', 0)
    expect(screen.queryByTestId('player-mini-card')).toBeNull()
    mouse('pointerMove', 4)
    expect(screen.getByTestId('player-mini-card')).toBeTruthy()
    // Fermée par Échap, elle le reste tant que la souris ne sort pas
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' })
    expect(screen.queryByTestId('player-mini-card')).toBeNull()
    mouse('pointerMove', 4)
    expect(screen.queryByTestId('player-mini-card')).toBeNull()
  } finally {
    vi.useRealTimers()
  }
})

it('à 0 point, pas de rang', async () => {
  render(
    <Seats
      {...round}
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

it('avec un compte et le salon : ses chiffres, ses thèmes forts, ses succès, vos parties', async () => {
  const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const url = String(input)
    const body = url.includes('/players/lea/card')
      ? {
          name: 'Léa',
          level: 7,
          stats: { games: 38, wins: 9, bestMs: 1400 },
          themes: [
            { id: 'animes', found: 82 },
            { id: 'series', found: 51 },
          ],
          achievements: ['Oreille affûtée', 'Éclair', 'Otaku'],
          versus: { me: 1, them: 3, games: 4 },
        }
      : [
          { id: 'animes', name: 'Animes', emoji: '🎌' },
          { id: 'series', name: 'Séries TV', emoji: '📺' },
        ]
    return { ok: true, status: 200, headers: new Headers(), json: async () => body } as Response
  })
  render(<Seats {...round} players={players} selfId="me" roomCode="ABC123" />)
  fireEvent.click(screen.getByRole('button', { name: /Léa/ }))
  const card = await screen.findByTestId('player-mini-card')
  expect((await within(card).findByTestId('player-versus')).textContent).toContain('1 – 3')
  expect(card.textContent).toContain('38')
  expect(card.textContent).toContain('1,4 s')
  expect(await within(card).findByText('Animes')).toBeTruthy()
  expect(within(card).getByText('Otaku')).toBeTruthy()
  expect(
    fetchMock.mock.calls.some(([u]) => String(u).includes('/rooms/ABC123/players/lea/card'))
  ).toBe(true)
  fetchMock.mockRestore()
})
