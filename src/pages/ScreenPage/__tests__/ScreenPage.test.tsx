import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import ScreenPage from '@/pages/ScreenPage/ScreenPage'

const { handlers, socket } = vi.hoisted(() => {
  const handlers = new Map<string, Set<(payload: unknown) => void>>()
  return {
    handlers,
    socket: {
      connected: true,
      emit: vi.fn(),
      on: (event: string, fn: (payload: unknown) => void) => {
        if (!handlers.has(event)) handlers.set(event, new Set())
        handlers.get(event)!.add(fn)
      },
      off: (event: string, fn: (payload: unknown) => void) => handlers.get(event)?.delete(fn),
    },
  }
})
vi.mock('@/utils/socket', () => ({ connectSocket: () => socket, getSocket: () => socket }))
vi.mock('@/components/media/MediaPlayer', () => ({ default: () => null }))
vi.mock('@/components/avatar/ChibiView', () => ({ default: () => null }))

const receive = (event: string, payload: unknown) =>
  act(() => [...(handlers.get(event) ?? [])].forEach((fn) => fn(payload)))
const player = (name: string, score = 0) => ({ id: name, name, score, connected: true })

/** Une télé reliée, un extrait lancé, dans la règle donnée */
function play(mode: 'classic' | 'speed') {
  render(<ScreenPage />)
  const state = {
    phase: 'playing',
    players: [player('Léa'), player('Karim')],
    settings: { rules: { mode } },
  }
  receive('screen:paired', { roomCode: 'ABCDEF', screenToken: 't', state })
  receive('game:start', {
    questionIndex: 0,
    questions: [
      { id: '1', type: 'video', mediaUrl: 'https://youtu.be/aaaaaaaaaaa', category: 'films' },
    ],
  })
  receive('game:go', { startedAt: 0, durationMs: 20000, serverTime: 0 })
}

describe('la page de la télé', () => {
  beforeEach(() => handlers.clear())
  afterEach(cleanup)

  it('classique : compte les réponses, personne n’a encore « trouvé »', () => {
    play('classic')
    expect(screen.getByText('0 sur 2 a répondu')).toBeTruthy()
    receive('game:answer-stored', { playerId: 'Léa' })
    receive('game:answer-stored', { playerId: 'Léa' })
    expect(screen.getByText('1 sur 2 a répondu')).toBeTruthy()
    receive('game:next', {
      questionIndex: 1,
      questions: [],
      currentQuestion: { id: '2', type: 'video', mediaUrl: 'x', category: 'films' },
    })
    expect(screen.getByText('0 sur 2 a répondu')).toBeTruthy()
  })

  it('l’indice s’ouvre à la moitié du chrono, comme sur les téléphones', () => {
    vi.useFakeTimers()
    try {
      render(<ScreenPage />)
      receive('screen:paired', {
        roomCode: 'ABCDEF',
        screenToken: 't',
        state: {
          phase: 'playing',
          players: [player('Léa')],
          settings: { rules: { hintAtStart: false } },
        },
      })
      const question = { id: '1', type: 'video', mediaUrl: 'x', category: 'films', timeLimit: 20 }
      receive('game:start', { questionIndex: 0, questions: [{ ...question, hint: 'Un requin' }] })
      receive('game:go', { startedAt: 0, durationMs: 20000, serverTime: 0 })
      expect(screen.queryByText(/Un requin/)).toBeNull()
      expect(screen.getByTestId('round-hint-wait')).toBeTruthy()
      act(() => vi.advanceTimersByTime(10500))
      expect(screen.getByTestId('round-hint').textContent).toContain('Un requin')
    } finally {
      vi.useRealTimers()
    }
  })

  it('un absent n’est plus attendu, sauf s’il a déjà répondu', () => {
    play('classic')
    const away = { ...player('Karim'), connected: false }
    receive('room:state', { players: [player('Léa'), away] })
    expect(screen.getByText('0 sur 1 a répondu')).toBeTruthy()
    receive('game:answer-stored', { playerId: 'Karim' })
    expect(screen.getByText('1 sur 2 a répondu')).toBeTruthy()
  })

  it('rapidité : compte ceux qui ont trouvé', () => {
    play('speed')
    receive('game:player-found', { playerId: 'Karim', questionIndex: 0 })
    expect(screen.getByText('1 sur 2 a trouvé')).toBeTruthy()
  })

  it('révélation : la chanson et l’artiste sous la réponse, rien à l’extrait suivant', () => {
    play('classic')
    expect(screen.queryByTestId('screen-credits')).toBeNull()
    receive('game:reveal', {
      correctAnswer: 'Naruto',
      correctFields: { type: 'Opening', artist: 'Stance Punks', song: 'No Boy, No Cry' },
    })
    expect(screen.getByTestId('screen-credits').textContent).toBe(
      'Chanson No Boy, No CryArtiste Stance Punks'
    )
    receive('game:next', {
      questionIndex: 1,
      questions: [],
      currentQuestion: { id: '2', type: 'video', mediaUrl: 'x', category: 'films' },
    })
    receive('game:reveal', { correctAnswer: 'Alien', correctFields: {} })
    expect(screen.queryByTestId('screen-credits')).toBeNull()
  })

  it('reconnectée pendant la révélation, la télé remontre la réponse', () => {
    play('classic')
    // Ordre du serveur après screen:rejoin : l'extrait, le chrono, puis l'état du salon
    receive('game:start', {
      questionIndex: 0,
      questions: [
        { id: '1', type: 'video', mediaUrl: 'https://youtu.be/aaaaaaaaaaa', category: 'films' },
      ],
    })
    receive('game:sync', {
      questionIndex: 0,
      timeRemainingMs: 0,
      phase: 'reveal',
      revealRemainingMs: 5000,
    })
    receive('room:state', {
      phase: 'playing',
      players: [player('Léa', 1), player('Karim')],
      game: {
        questionIndex: 0,
        correctAnswer: 'Naruto',
        acceptedAnswers: [],
        correctFields: { song: 'No Boy, No Cry' },
        validatedAnswers: { _validated: true, Léa: true, Karim: false },
        playerAnswers: { Léa: 'naruto', Karim: 'Bleach' },
        answeredPlayers: ['Léa', 'Karim'],
        foundPlayers: [],
      },
    })
    expect(screen.getByTestId('screen-credits').textContent).toBe('Chanson No Boy, No Cry')
    expect(screen.getAllByText('Naruto').length).toBeGreaterThan(0)
    expect(screen.queryByText(/a répondu/)).toBeNull()
  })

  it('reconnectée pendant la devinette, la télé sait encore qui a répondu', () => {
    play('classic')
    receive('room:state', {
      phase: 'playing',
      game: { questionIndex: 0, answeredPlayers: ['Léa'], foundPlayers: [] },
    })
    expect(screen.getByText('1 sur 2 a répondu')).toBeTruthy()
  })

  it('le vainqueur quitte le salon : le podium ne change pas', () => {
    play('classic')
    receive('game:end', { players: [player('Léa', 5), player('Karim', 2)] })
    receive('room:state', { phase: 'finished', players: [player('Karim', 2)] })
    expect(screen.getAllByText('Léa').length).toBeGreaterThan(0)
  })

  it('égalité en tête : les deux premiers sont 1ers, personne sur la marche à zéro point', () => {
    play('classic')
    receive('game:end', { players: [player('Léa', 5), player('Karim', 5), player('Zoé', 0)] })
    expect(screen.getByText('Égalité en tête')).toBeTruthy()
    const steps = screen.getAllByRole('listitem')
    expect(steps.map((s) => s.getAttribute('data-rank'))).toEqual(['1', '1'])
    expect(screen.queryByText('Zoé')).toBeNull()
  })
})
