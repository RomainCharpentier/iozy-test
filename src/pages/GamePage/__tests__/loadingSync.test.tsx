/**
 * Écran de chargement en ligne (avant le « go ») : il dit qui la salle attend, et une
 * reconnexion pendant le chargement renvoie game:ready (sinon la salle attend sans fin).
 */
import { vi, beforeEach, afterEach } from 'vitest'
import { render, screen, act } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import type { Player } from '@/lib/game/types'
import type { Question } from '@/types'

const { clearCurrentRoom, fakeSocket, mediaProps, soundSpies } = vi.hoisted(() => {
  const handlers = new Map<string, Set<(...args: any[]) => void>>()
  const fakeSocket = {
    connected: true,
    emitted: [] as Array<{ event: string; payload: any }>,
    on(event: string, handler: (...args: any[]) => void) {
      if (!handlers.has(event)) handlers.set(event, new Set())
      handlers.get(event)!.add(handler)
      return fakeSocket
    },
    once(event: string, handler: (...args: any[]) => void) {
      const wrapped = (...args: any[]) => {
        fakeSocket.off(event, wrapped)
        handler(...args)
      }
      return fakeSocket.on(event, wrapped)
    },
    off(event: string, handler: (...args: any[]) => void) {
      handlers.get(event)?.delete(handler)
      return fakeSocket
    },
    emit(event: string, payload?: any) {
      fakeSocket.emitted.push({ event, payload })
      return fakeSocket
    },
    /** Événement envoyé par le serveur */
    serverEmit(event: string, payload?: any) {
      for (const handler of [...(handlers.get(event) ?? [])]) handler(payload)
    },
    reset() {
      handlers.clear()
      fakeSocket.connected = true
      fakeSocket.emitted = []
    },
  }
  return {
    fakeSocket,
    mediaProps: { current: null as any },
    clearCurrentRoom: vi.fn(),
    soundSpies: {} as Record<string, ReturnType<typeof vi.fn>>,
  }
})

vi.mock('@/utils/socket', () => ({
  connectSocket: () => fakeSocket,
  getSocket: () => fakeSocket,
  setCurrentRoom: () => {},
  clearCurrentRoom: () => clearCurrentRoom(),
}))

// Lecteur factice : le test déclenche lui-même onMediaReady / onMediaStart
vi.mock('@/components/media/MediaPlayer', () => ({
  default: (props: any) => {
    mediaProps.current = props
    return <div data-testid="media-player" />
  },
}))

vi.mock('@/services/categoryService', () => ({
  loadCategories: () => Promise.resolve([]),
}))

vi.mock('@/pages/GamePage/question/useAnswerSuggestions', () => ({
  useAnswerSuggestions: () => SUGGESTIONS_FOUND,
}))

vi.mock('@/utils/sounds', () => ({
  // Chaque son est un espion (vi.fn), créé à la première utilisation
  soundManager: new Proxy({}, { get: (_target, name: string) => (soundSpies[name] ??= vi.fn()) }),
}))

/** Combien de fois le départ du chrono a sonné */
const goCount = () => (soundSpies.play?.mock.calls ?? []).filter(([name]) => name === 'go').length

vi.mock('sonner', () => ({
  toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }),
}))

vi.mock('@/utils/playerId', () => ({
  getPlayerId: () => 'me',
}))

import Game from '@/pages/GamePage/Game'

const SUGGESTIONS = ['Naruto', 'Nana', 'Bleach']
// Le même objet à chaque rendu, comme l'état du vrai hook
const SUGGESTIONS_FOUND = { titles: SUGGESTIONS, artists: ['Lady Gaga', 'Bruno Mars'] }
const ROOM = 'ABC123'
const DURATION_MS = 20000

const questions: Question[] = [
  {
    id: 'q1',
    category: 'animes',
    type: 'audio',
    mediaUrl: 'https://example.com/q1.mp3',
    answer: 'Naruto',
    timeLimit: 20,
  } as Question,
  {
    id: 'q2',
    category: 'animes',
    type: 'audio',
    mediaUrl: 'https://example.com/q2.mp3',
    answer: 'Bleach',
    timeLimit: 20,
  } as Question,
]
// Questions telles que le serveur les envoie : sans réponse
const publicQuestions = questions.map(({ answer: _answer, ...q }) => q)

const players: Player[] = [
  { id: 'me', name: 'Moi', score: 0, isHost: true, connected: true },
  { id: 'other', name: 'Autre', score: 0, connected: true },
]

const advance = (ms: number) =>
  act(() => {
    vi.advanceTimersByTime(ms)
  })
const server = (event: string, payload?: any) =>
  act(() => {
    fakeSocket.serverEmit(event, payload)
  })

beforeEach(() => {
  vi.useFakeTimers()
  fakeSocket.reset()
  mediaProps.current = null
  globalThis.localStorage?.clear?.()
})

afterEach(() => {
  vi.useRealTimers()
})

/** Partie en ligne : question 1 annoncée, en attente du « go » */
function startLoading() {
  const view = render(<Game players={players} roomCode={ROOM} onEndGame={() => {}} />, {
    wrapper: MemoryRouter,
  })
  server('room:rejoined')
  server('game:start', { questions: publicQuestions, questionIndex: 0, players })
  return view
}

/** Le lecteur signale le média prêt (QuestionCard 100 ms, puis Game 500 ms) */
function mediaReady() {
  act(() => {
    mediaProps.current.onMediaReady()
  })
  advance(700)
}

const readyEmits = () => fakeSocket.emitted.filter((e) => e.event === 'game:ready').length

describe('Chargement en ligne : qui la salle attend', () => {
  it('affiche le nombre de joueurs prêts et le nom de ceux qu’on attend', () => {
    startLoading()
    mediaReady()
    server('room:state', {
      phase: 'playing',
      players: [...players, { id: 'gone', name: 'Parti', score: 0, connected: false }],
      questions: publicQuestions,
      game: { questionIndex: 0, step: 'loading', readyPlayers: ['me'] },
    })
    const intro = screen.getByTestId('question-intro')
    expect(intro.textContent).toContain('En attente des autres joueurs… (1/2 prêts)')
    // Seuls les joueurs connectés comptent
    expect(screen.getByTestId('waiting-for').textContent).toBe('En attente de : Autre')
  })

  it('le joueur local compte prêt dès que son média l’est, sans attendre room:state', () => {
    startLoading()
    server('room:state', {
      phase: 'playing',
      players,
      questions: publicQuestions,
      game: { questionIndex: 0, step: 'loading', readyPlayers: ['other'] },
    })
    mediaReady()
    expect(screen.getByTestId('question-intro').textContent).toContain('(2/2 prêts)')
    expect(screen.queryByTestId('waiting-for')).toBeNull()
  })

  it('n’affiche pas la liste de la question précédente', () => {
    startLoading()
    server('room:state', {
      phase: 'playing',
      players,
      questions: publicQuestions,
      game: { questionIndex: 0, step: 'loading', readyPlayers: ['other'] },
    })
    server('game:next', { questions: publicQuestions, questionIndex: 1 })
    // Média de la question 2 prêt avant le prochain room:state : liste de la question 1 périmée
    mediaReady()
    const intro = screen.getByTestId('question-intro')
    expect(intro.textContent).toContain('En attente des autres joueurs…')
    expect(intro.textContent).not.toContain('prêts')
    expect(screen.queryByTestId('waiting-for')).toBeNull()
  })
})

describe('Chargement en ligne : reconnexion', () => {
  it('média prêt pendant une coupure : game:ready est renvoyé à la reconnexion', () => {
    startLoading()
    fakeSocket.connected = false
    mediaReady()
    expect(readyEmits()).toBe(0)

    // Séquence serveur de room:rejoin : room:rejoined, puis game:start sur la même question
    fakeSocket.connected = true
    server('room:rejoined')
    server('game:start', { questions: publicQuestions, questionIndex: 0, players })
    expect(readyEmits()).toBeGreaterThan(0)
    expect(fakeSocket.emitted.at(-1)).toEqual({ event: 'game:ready', payload: { roomCode: ROOM } })

    // Le « go » lance bien l'extrait (le média n'est pas rechargé)
    server('game:go', { durationMs: DURATION_MS })
    expect(screen.queryByTestId('question-intro')).toBeNull()
  })

  it('reconnexion avant que le média soit prêt : rien n’est renvoyé', () => {
    startLoading()
    server('room:rejoined')
    server('game:start', { questions: publicQuestions, questionIndex: 0, players })
    expect(readyEmits()).toBe(0)
  })

  it('reconnexion après le « go » : pas de nouveau game:ready', () => {
    startLoading()
    mediaReady()
    server('game:go', { durationMs: DURATION_MS })
    act(() => {
      mediaProps.current.onMediaStart()
    })
    const before = readyEmits()
    server('room:rejoined')
    server('game:start', { questions: publicQuestions, questionIndex: 0, players })
    expect(readyEmits()).toBe(before)
  })
})

describe('Quitter la page en pleine partie', () => {
  const leaveEmits = () => fakeSocket.emitted.filter((e) => e.event === 'room:leave').length

  it('beforeunload demande confirmation sans quitter le salon (le joueur peut rester)', () => {
    startLoading()
    const event = new Event('beforeunload', { cancelable: true })
    act(() => {
      window.dispatchEvent(event)
    })
    expect(event.defaultPrevented).toBe(true)
    expect(leaveEmits()).toBe(0)
  })

  it('au podium, plus rien à perdre : la page se ferme sans demander', () => {
    startLoading()
    server('game:end', { players })
    const event = new Event('beforeunload', { cancelable: true })
    act(() => {
      window.dispatchEvent(event)
    })
    expect(event.defaultPrevented).toBe(false)
  })

  it('recharger ou fermer la page ne quitte pas le salon : la grâce du serveur garde la place (A-13)', () => {
    startLoading()
    act(() => {
      window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: false }))
      window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true }))
    })
    expect(leaveEmits()).toBe(0)
  })

  it('l’onglet retient son salon pour s’y raccrocher après un rechargement', () => {
    sessionStorage.clear()
    startLoading()
    expect(JSON.parse(sessionStorage.getItem('iozytest-partie-en-cours') ?? '{}').roomCode).toBe(
      ROOM
    )
  })
})

describe('Minuteurs annulés quand la partie s’arrête', () => {
  beforeEach(() => {
    Object.values(soundSpies).forEach((spy) => spy.mockClear())
  })

  it('game:ready n’est pas émis après le départ du joueur', () => {
    const { unmount } = startLoading()
    act(() => {
      mediaProps.current.onMediaReady()
    })
    advance(200) // QuestionCard a transmis, le « prêt » de Game est encore en attente
    unmount()
    advance(1000)
    expect(readyEmits()).toBe(0)
  })

  it('le repli du « go » ne lance pas de chrono après le départ du joueur', () => {
    const { unmount } = startLoading()
    mediaReady()
    server('game:go', { durationMs: DURATION_MS })
    // onMediaStart n'arrive jamais (lecture bloquée), le joueur part avant le repli de 3 s
    unmount()
    advance(5000)
    expect(goCount()).toBe(0)
  })

  it('le repli du « go » ne lance pas de chrono après game:end', () => {
    startLoading()
    mediaReady()
    server('game:go', { durationMs: DURATION_MS })
    server('game:end', { players })
    advance(5000)
    expect(goCount()).toBe(0)
  })

  it('sans onMediaStart, le repli lance toujours le chrono de la question', () => {
    startLoading()
    mediaReady()
    server('game:go', { durationMs: DURATION_MS })
    advance(3100)
    expect(goCount()).toBe(1)
  })
})

describe('Le chrono suit le serveur, pas le lecteur', () => {
  it('au « go », le temps entier s’affiche en attendant le son, jamais 0', () => {
    startLoading()
    mediaReady()
    server('game:go', { durationMs: DURATION_MS })
    expect(screen.getByTestId('round-timer').textContent).toBe('0:20')
    server('room:state', {
      phase: 'playing',
      players,
      questions: publicQuestions,
      game: { questionIndex: 0, step: 'playing', durationMs: DURATION_MS },
    })
    expect(screen.getByTestId('round-timer').textContent).toBe('0:20')
  })

  const shown = (view: ReturnType<typeof render>) =>
    view.container.textContent?.match(/0:\d\d/)?.[0]
  // Le serveur prévient une seconde avant le départ
  const go = () =>
    server('game:go', { startedAt: 6_000, serverTime: 5_000, durationMs: DURATION_MS })

  it('un extrait qui part 2 s après le « go » : 19 s restent, pas 20', () => {
    const view = startLoading()
    mediaReady()
    go()
    advance(2000)
    act(() => mediaProps.current.onMediaStart())
    expect(shown(view)).toBe('0:19')
  })

  it('lecture jamais partie : le repli de 3 s compte aussi depuis le « go »', () => {
    const view = startLoading()
    mediaReady()
    go()
    advance(3000)
    expect(shown(view)).toBe('0:18')
  })
})

it('changer de page en pleine partie garde le salon : une coupure y ramène', () => {
  const view = startLoading()
  clearCurrentRoom.mockClear()
  view.unmount()
  expect(clearCurrentRoom).not.toHaveBeenCalled()
})
