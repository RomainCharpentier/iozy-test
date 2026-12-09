/**
 * La scène des chibis : ce que chacun montre pendant la devinette (jamais la réponse) et
 * au reveal ; un joueur sans compte porte l'« Invité ».
 */
import { act, render, screen } from '@testing-library/react'
import Troupe, { actorStateOf, TROUPE_FULL_BODY_MAX } from '@/pages/GamePage/ui/Troupe'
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

describe('Troupe', () => {
  it('devinette : « Trouvé ! » sans la réponse ; classique : « Réponse envoyée »', () => {
    const r = round({
      foundPlayerIds: ['lea'],
      answeredPlayers: new Set(['paul']),
      playerAnswers: { lea: 'Le Roi Lion' },
    })
    expect(actorStateOf('lea', r)).toMatchObject({
      pose: 'happy',
      bubble: 'Trouvé !',
      tone: 'found',
    })
    expect(actorStateOf('paul', r)).toMatchObject({ bubble: 'Réponse envoyée', tone: 'wait' })
    render(<Troupe players={players} selfId="paul" questionIndex={0} {...r} />)
    expect(screen.getByTestId('troupe').textContent).not.toMatch(/Roi Lion/)
    // L'animateur ne monte pas sur scène ; soi-même, c'est « Toi »
    expect(screen.getAllByTestId('troupe-actor')).toHaveLength(2)
    expect(screen.getByText('Toi')).toBeTruthy()
  })

  it('reveal : juste content avec ses points, faux déçu, rien dit déçu aussi', () => {
    const r = round({
      isRevealPhase: true,
      playerAnswers: { lea: 'roi lion', paul: 'Bambi' },
      validatedAnswers: { lea: true, paul: false },
      roundPoints: { lea: 92 },
    })
    expect(actorStateOf('lea', r)).toMatchObject({
      pose: 'happy',
      bubble: 'roi lion',
      tone: 'ok',
      points: 92,
    })
    expect(actorStateOf('paul', r)).toMatchObject({
      pose: 'sad',
      bubble: 'Bambi',
      tone: 'ko',
    })
    expect(actorStateOf('zoe', r)).toMatchObject({ pose: 'sad', bubble: null })
    render(<Troupe players={players} questionIndex={0} {...r} />)
    expect(screen.getByText('+92')).toBeTruthy()
  })

  it('essai raté : son chibi fait la moue une seconde, puis revient', () => {
    vi.useFakeTimers()
    try {
      const { rerender } = render(
        <Troupe players={players} selfId="paul" questionIndex={0} {...round()} />
      )
      const pose = (name: string) =>
        screen
          .getAllByTestId('troupe-actor')
          .find((a) => a.textContent?.includes(name))
          ?.getAttribute('data-pose')
      rerender(
        <Troupe players={players} selfId="paul" questionIndex={0} selfMissKey={1} {...round()} />
      )
      expect(pose('Toi')).toBe('sad')
      expect(pose('Léa')).toBe('neutral')
      act(() => {
        vi.advanceTimersByTime(1000)
      })
      expect(pose('Toi')).toBe('neutral')
    } finally {
      vi.useRealTimers()
    }
  })

  it('au-delà de 8 joueurs, les têtes seules', () => {
    const many = Array.from({ length: TROUPE_FULL_BODY_MAX + 1 }, (_, i) => ({
      id: `p${i}`,
      name: `J${i}`,
      score: 0,
    }))
    render(<Troupe players={many} questionIndex={0} {...round()} />)
    expect(screen.getByTestId('troupe').getAttribute('data-heads')).toBe('true')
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
