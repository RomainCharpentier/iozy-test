/**
 * Les places des joueurs : ce que chacune montre pendant la devinette (jamais la réponse) et
 * au reveal ; un joueur sans compte porte l'« Invité ».
 */
import { act, fireEvent, render, screen } from '@testing-library/react'
import Seats, { SEATS_ROW_MAX, seatStateOf } from '@/pages/GamePage/ui/Seats'
import { chibiOf, GUEST_CHIBI } from '@/lib/avatar/player'
import type { Player } from '@/lib/game/types'

const round = (over = {}) => ({
  isRevealPhase: false,
  foundPlayerIds: [] as string[],
  answeredPlayers: new Set<string>(),
  playerAnswers: {} as Record<string, string>,
  validatedAnswers: {} as Record<string, boolean>,
  ...over,
})

const players: Player[] = [
  { id: 'lea', name: 'Léa', score: 0 },
  { id: 'paul', name: 'Paul', score: 0 },
  { id: 'hote', name: 'Hôte', score: 0, isAnimator: true },
]

describe('Places des joueurs', () => {
  it('devinette : « Trouvé ! » sans la réponse ; classique : « Répondu »', () => {
    const r = round({
      foundPlayerIds: ['lea'],
      answeredPlayers: new Set(['paul']),
      playerAnswers: { lea: 'Le Roi Lion' },
    })
    expect(seatStateOf('lea', r)).toMatchObject({
      pose: 'happy',
      label: 'Trouvé',
      tone: 'ok',
    })
    expect(seatStateOf('paul', r)).toMatchObject({ label: 'Répondu', tone: 'done' })
    render(<Seats players={players} selfId="paul" questionIndex={0} {...r} />)
    expect(screen.getByTestId('game-players-panel').textContent).not.toMatch(/Roi Lion/)
    // L'animateur n'a pas de place ; la sienne se reconnaît à sa teinte
    expect(screen.getAllByTestId('seat')).toHaveLength(2)
    const self = screen.getAllByTestId('seat').find((s) => s.textContent?.includes('Paul'))
    expect(self?.getAttribute('data-self')).toBe('true')
  })

  it('reveal : juste content avec ses points, faux déçu, rien dit déçu aussi', () => {
    const r = round({
      isRevealPhase: true,
      playerAnswers: { lea: 'roi lion', paul: 'Bambi' },
      validatedAnswers: { lea: true, paul: false },
      roundPoints: { lea: 92 },
    })
    expect(seatStateOf('lea', r)).toMatchObject({
      pose: 'happy',
      label: '+92',
      tone: 'ok',
      points: 92,
    })
    expect(seatStateOf('paul', r)).toMatchObject({
      pose: 'sad',
      label: 'Bambi',
      tone: 'ko',
    })
    expect(seatStateOf('zoe', r)).toMatchObject({ pose: 'sad', label: null })
    render(<Seats players={players} questionIndex={0} {...r} />)
    // Sur l'étiquette, et à côté du score quand la place est trop serrée pour elle
    expect(screen.getAllByText('+92').length).toBeGreaterThan(0)
  })

  it('essai raté : son chibi fait la moue une seconde, puis revient', () => {
    vi.useFakeTimers()
    try {
      const { rerender } = render(
        <Seats players={players} selfId="paul" questionIndex={0} {...round()} />
      )
      const pose = (name: string) =>
        screen
          .getAllByTestId('seat')
          .find((a) => a.textContent?.includes(name))
          ?.getAttribute('data-pose')
      rerender(
        <Seats players={players} selfId="paul" questionIndex={0} selfMissKey={1} {...round()} />
      )
      expect(pose('Paul')).toBe('sad')
      expect(pose('Léa')).toBe('neutral')
      act(() => {
        vi.advanceTimersByTime(1000)
      })
      expect(pose('Paul')).toBe('neutral')
    } finally {
      vi.useRealTimers()
    }
  })

  it('jusqu’à six, des cartes ; au-delà, une rangée à trier, et « Voir tout »', () => {
    const many = (count: number): Player[] =>
      Array.from({ length: count }, (_, i) => ({ id: `p${i}`, name: `J${i}`, score: i }))
    const { rerender } = render(
      <Seats players={many(SEATS_ROW_MAX)} questionIndex={0} {...round()} />
    )
    const panel = screen.getByTestId('game-players-panel')
    expect(panel.getAttribute('data-view')).toBe('cards')
    expect(screen.queryByRole('radiogroup')).toBeNull()
    rerender(<Seats players={many(SEATS_ROW_MAX + 1)} questionIndex={0} {...round()} />)
    expect(panel.getAttribute('data-view')).toBe('row')
    fireEvent.click(screen.getByRole('button', { name: 'Voir tout' }))
    expect(panel.getAttribute('data-view')).toBe('all')
  })

  it('tri « Réponse » : ceux qui ont répondu d’abord, sans rien changer à la révélation', () => {
    const many: Player[] = Array.from({ length: 7 }, (_, i) => ({
      id: `p${i}`,
      name: `J${i}`,
      score: 0,
    }))
    const first = () => screen.getAllByTestId('seat')[0].textContent
    const r = round({ answeredPlayers: new Set(['p4']) })
    const { rerender } = render(<Seats players={many} questionIndex={0} {...r} />)
    expect(first()).toMatch(/J0/)
    fireEvent.click(screen.getByRole('radio', { name: 'Réponse' }))
    expect(first()).toMatch(/J4/)
    rerender(<Seats players={many} questionIndex={0} {...r} isRevealPhase />)
    expect(first()).toMatch(/J4/)
  })

  it('champ vidé avant la fin : rien répondu, ni ✗ ni « Raté »', () => {
    const state = seatStateOf(
      'lea',
      round({ isRevealPhase: true, playerAnswers: { lea: '' }, validatedAnswers: { lea: false } })
    )
    expect(state).toMatchObject({ label: null, tone: 'none' })
  })

  it('l’ordre du classement ne change qu’à l’extrait suivant ; un arrivant se met au bout', () => {
    const names = () =>
      screen.getAllByTestId('seat').map((s) => s.textContent?.match(/Léa|Paul|Zoé/)?.[0])
    const at = (lea: number, paul: number, more: Player[] = []): Player[] => [
      { id: 'lea', name: 'Léa', score: lea },
      { id: 'paul', name: 'Paul', score: paul },
      ...more,
    ]
    const zoe: Player = { id: 'zoe', name: 'Zoé', score: 9 }
    const { rerender } = render(<Seats players={at(2, 1)} questionIndex={0} {...round()} />)
    expect(names()).toEqual(['Léa', 'Paul'])
    rerender(
      <Seats players={at(2, 3, [zoe])} questionIndex={0} {...round({ isRevealPhase: true })} />
    )
    expect(names()).toEqual(['Léa', 'Paul', 'Zoé'])
    rerender(<Seats players={at(2, 3, [zoe])} questionIndex={1} {...round()} />)
    expect(names()).toEqual(['Zoé', 'Paul', 'Léa'])
  })

  it('« Survie » : éliminé à la révélation de sa chute, puis l’extrait de sa chute', () => {
    const out: Player[] = [
      { id: 'lea', name: 'Léa', score: 3, lives: 0, outAt: 4 },
      { id: 'paul', name: 'Paul', score: 3, lives: 2 },
    ]
    const { rerender } = render(
      <Seats players={out} questionIndex={3} {...round({ isRevealPhase: true })} />
    )
    expect(screen.getByText('éliminé')).toBeTruthy()
    rerender(<Seats players={out} questionIndex={4} {...round()} />)
    expect(screen.queryByText('éliminé')).toBeNull()
    expect(screen.getByText('extrait 4')).toBeTruthy()
  })
})

describe('Chibi d’un joueur', () => {
  it('un invité porte l’« Invité » gris, le même pour tous ; un compte, le sien', () => {
    expect(chibiOf(undefined)).toEqual(GUEST_CHIBI)
    expect(chibiOf(null)).toEqual(GUEST_CHIBI)
    expect(GUEST_CHIBI).toEqual({ avatar: 'orbit-7', palette: 'invite' })
    const look = {
      bg: 'aucun',
      frame: 'aucun',
      accessory: null,
      title: null,
      chibi: { avatar: 'groove', palette: 'lagon' },
    }
    expect(chibiOf(look)).toEqual({ avatar: 'groove', palette: 'lagon' })
  })
})
