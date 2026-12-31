/**
 * Règle métier de la réponse, testée sur le composant Game complet :
 * - une seule réponse par question, modifiable pendant tout le guess (même après envoi,
 *   même après choix d'une suggestion) ;
 * - le contenu du champ compte, sans Entrée (envoi automatique) ;
 * - la saisie en attente part avant le vote « Passer » ;
 * - champ figé au reveal (y compris après room:state / reconnexion) ;
 * - aucun retour juste/faux avant le reveal.
 */
import { vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import type { Player } from '@/lib/game/types'
import type { Question } from '@/types'

const { fakeSocket, mediaProps, soundSpies } = vi.hoisted(() => {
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
      fakeSocket.emitted = []
    },
  }
  return {
    fakeSocket,
    mediaProps: { current: null as any },
    soundSpies: {} as Record<string, ReturnType<typeof vi.fn>>,
  }
})

vi.mock('@/utils/socket', () => ({
  connectSocket: () => fakeSocket,
  getSocket: () => fakeSocket,
  setCurrentRoom: () => {},
  clearCurrentRoom: () => {},
  disconnectSocketIfConnected: () => {},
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
import { AUTO_SEND_DELAY_MS } from '@/pages/GamePage/question/useAnswerAutoSend'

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
    hint: 'Village caché',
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

const input = () => screen.getByRole('combobox', { name: 'Ta réponse' }) as HTMLInputElement
const skipButton = () => screen.getByTestId('skip-button') as HTMLButtonElement
const answersSent = () =>
  fakeSocket.emitted.filter((e) => e.event === 'game:answer').map((e) => e.payload.answer)
const emittedEvents = () => fakeSocket.emitted.map((e) => e.event)

const type = (value: string) => fireEvent.change(input(), { target: { value } })
const pressEnter = () => fireEvent.keyDown(input(), { key: 'Enter' })
const advance = (ms: number) =>
  act(() => {
    vi.advanceTimersByTime(ms)
  })
const server = (event: string, payload?: any) =>
  act(() => {
    fakeSocket.serverEmit(event, payload)
  })

/** Aucun retour juste/faux visible ni annoncé */
const expectNoCorrectnessFeedback = () => {
  const text = document.body.textContent ?? ''
  expect(text).not.toMatch(
    /Correct !|Incorrect|incorrecte|est correcte|Bonne réponse|bonne réponse|Bien joué|Raté/
  )
  expect(screen.queryByTestId('reveal-result')).toBeNull()
  expect(input().getAttribute('placeholder')).not.toBe('Pas de réponse')
}

beforeEach(() => {
  vi.useFakeTimers()
  fakeSocket.reset()
  mediaProps.current = null
  globalThis.localStorage?.clear?.()
})

afterEach(() => {
  vi.useRealTimers()
})

/** Partie en ligne démarrée sur la question 1, chrono lancé */
function startOnlineGame() {
  render(<Game players={players} roomCode={ROOM} onEndGame={() => {}} />, { wrapper: MemoryRouter })
  server('room:rejoined')
  server('game:start', { questions: publicQuestions, questionIndex: 0, players })
  server('game:go', { durationMs: DURATION_MS })
  act(() => {
    mediaProps.current.onMediaStart()
  })
  advance(150)
}

/** Fin du guess côté serveur : validation puis reveal */
function serverReveal(validated: Record<string, boolean>, answers: Record<string, string>) {
  server('game:answers-validated', {
    validatedAnswers: { ...validated, _validated: true },
    correctPlayers: Object.keys(validated).filter((id) => validated[id]),
    players,
    playerAnswers: answers,
    questionIndex: 0,
    correctAnswer: 'Naruto',
  })
  server('game:reveal', { questionIndex: 0, durationMs: DURATION_MS, correctAnswer: 'Naruto' })
}

describe('Réponse en ligne', () => {
  it('modifiable après envoi : Entrée envoie, le champ reste éditable et le renvoi remplace', () => {
    startOnlineGame()
    type('Bleach')
    pressEnter()
    expect(answersSent()).toEqual(['Bleach'])
    expect(input().readOnly).toBe(false)

    type('Naruto')
    pressEnter()
    expect(answersSent()).toEqual(['Bleach', 'Naruto'])
    expect(input().readOnly).toBe(false)
    expectNoCorrectnessFeedback()
  })

  it('saisie non revalidée : le contenu du champ part tout seul et c’est lui qui compte', () => {
    startOnlineGame()
    type('Bleach')
    pressEnter()
    type('Naruto') // pas d'Entrée
    expect(screen.getByTestId('answer-status-pending')).toBeTruthy()
    advance(AUTO_SEND_DELAY_MS)
    expect(answersSent()).toEqual(['Bleach', 'Naruto'])

    // Accusé du serveur : l'indicateur passe à « enregistrée »
    server('game:answer-stored', { playerId: 'me' })
    expect(screen.queryByTestId('answer-status-pending')).not.toBeNull()
    server('game:answer-stored', { playerId: 'me' })
    expect(screen.getByTestId('answer-status-saved')).toBeTruthy()
  })

  it('suggestion choisie à la souris ou au clavier : complète le champ, Entrée envoie', () => {
    startOnlineGame()
    type('Nan')
    fireEvent.click(screen.getByRole('option', { name: 'Nana' }))
    expect(input().value).toBe('Nana')
    expect(input().readOnly).toBe(false)
    fireEvent.keyDown(input(), { key: 'Enter' })
    expect(answersSent()).toEqual(['Nana'])

    type('Nar')
    fireEvent.keyDown(input(), { key: 'Enter' })
    expect(input().value).toBe('Naruto')
    expect(answersSent()).toEqual(['Nana'])
    fireEvent.keyDown(input(), { key: 'Enter' })
    expect(answersSent()).toEqual(['Nana', 'Naruto'])

    type('Naruto Shippuden')
    advance(AUTO_SEND_DELAY_MS)
    expect(answersSent()).toEqual(['Nana', 'Naruto', 'Naruto Shippuden'])
  })

  it('la saisie en attente part AVANT le vote « Passer » (double-clic : un seul vote)', () => {
    startOnlineGame()
    type('Naruto') // délai non écoulé
    fireEvent.click(skipButton())
    fireEvent.click(skipButton())
    const relevant = fakeSocket.emitted
      .map((e) => e.event)
      .filter((e) => e === 'game:answer' || e === 'game:skip-vote')
    expect(relevant).toEqual(['game:answer', 'game:skip-vote'])
    expect(fakeSocket.emitted.find((e) => e.event === 'game:skip-vote')?.payload).toEqual({
      roomCode: ROOM,
      questionIndex: 0,
      phase: 'guess',
    })
    expect(answersSent()).toEqual(['Naruto'])

    // Après le vote, le guess continue : la réponse reste modifiable
    expect(input().readOnly).toBe(false)
  })

  it('guess : un room:state diffusé ne remet pas le chrono à zéro ni la saisie', () => {
    startOnlineGame()
    type('Naruto')
    const before = screen.getByTestId('round-badge').textContent
    expect(before).toContain('0:19')

    server('room:state', {
      phase: 'playing',
      players,
      questions: publicQuestions,
      game: { questionIndex: 0, step: 'playing', durationMs: DURATION_MS, timeRemainingMs: 19000 },
    })
    // Avant tout nouveau tick du chrono : rien n'a été réinitialisé
    expect(screen.getByTestId('round-badge').textContent).toContain('0:19')
    expect(input().value).toBe('Naruto')
    expect(input().readOnly).toBe(false)
  })

  it('rechargement en devinette : le champ retrouve la réponse gardée par le serveur', () => {
    render(<Game players={players} roomCode={ROOM} onEndGame={() => {}} />, {
      wrapper: MemoryRouter,
    })
    // Reçus d'un bloc, comme sur le réseau
    act(() => {
      fakeSocket.serverEmit('game:start', {
        questions: publicQuestions,
        questionIndex: 0,
        players,
      })
      fakeSocket.serverEmit('game:sync', {
        startedAt: Date.now() - 5000,
        durationMs: DURATION_MS,
        timeRemainingMs: 15000,
        serverTime: Date.now(),
        questionIndex: 0,
      })
    })
    // Le temps restant du serveur, pas la durée pleine, même avant le départ de l'extrait
    expect(screen.getByTestId('round-badge').textContent).toMatch(/0:1[45]/)
    server('game:my-answer', { questionIndex: 0, text: 'Naruto', fields: {} })
    expect(input().value).toBe('Naruto')

    // Effacée ensuite, elle ne revient pas
    type('')
    advance(AUTO_SEND_DELAY_MS)
    expect(input().value).toBe('')
    expect(answersSent().at(-1)).toBe('')

    // Partie suivante : même numéro de question, champ neuf
    server('game:end', { players })
    server('game:start', { questions: publicQuestions, questionIndex: 0, players })
    server('game:go', { durationMs: DURATION_MS })
    expect(input().value).toBe('')
  })

  it.each([
    ['retour en pleine manche', 'sync'],
    ['extrait pas encore chargé au départ', 'go'],
    ['départ aussitôt recalé par le serveur (joueur lent)', 'go puis sync'],
  ])('%s, vidéo qui ne part pas : le chrono descend quand même', (_cas, how) => {
    soundSpies.play?.mockClear()
    render(<Game players={players} roomCode={ROOM} onEndGame={() => {}} />, {
      wrapper: MemoryRouter,
    })
    act(() => {
      fakeSocket.serverEmit('game:start', { questions: publicQuestions, questionIndex: 0, players })
      if (how !== 'sync') fakeSocket.serverEmit('game:go', { durationMs: DURATION_MS })
      if (how !== 'go')
        fakeSocket.serverEmit('game:sync', {
          startedAt: 0,
          durationMs: DURATION_MS,
          timeRemainingMs: how === 'sync' ? DURATION_MS - 600 : DURATION_MS,
          serverTime: 0,
          questionIndex: 0,
        })
    })
    advance(8000)
    expect(screen.getByTestId('round-badge').textContent).toMatch(/0:1[12]/)
    // Le lecteur finit par partir : le chrono ne recule pas, le signal ne se rejoue pas
    act(() => {
      mediaProps.current.onMediaStart()
    })
    advance(1000)
    expect(screen.getByTestId('round-badge').textContent).toMatch(/0:1[01]/)
    // Revenu en pleine manche, il n'y a pas de départ à annoncer
    expect(goCount()).toBe(how === 'sync' ? 0 : 1)
  })

  it('rechargé pendant une pause : le chrono montre le temps figé, et repart de là', () => {
    const pause = { reason: 'host', since: Date.now() }
    render(<Game players={players} roomCode={ROOM} onEndGame={() => {}} />, {
      wrapper: MemoryRouter,
    })
    const state = {
      phase: 'playing',
      players,
      pause,
      questions: publicQuestions,
      game: { questionIndex: 0, step: 'playing', durationMs: DURATION_MS, timeRemainingMs: 11000 },
    }
    // Le vrai ordre : room:rejoin et game:get-state répondent en rafale
    act(() => {
      fakeSocket.serverEmit('room:rejoined')
      for (let i = 0; i < 2; i++) {
        fakeSocket.serverEmit('room:state', state)
        fakeSocket.serverEmit('game:start', {
          questions: publicQuestions,
          questionIndex: 0,
          players,
        })
        fakeSocket.serverEmit('game:sync', {
          startedAt: 0,
          durationMs: DURATION_MS,
          timeRemainingMs: 11000,
          serverTime: 0,
          questionIndex: 0,
          phase: 'guess',
          paused: true,
        })
        fakeSocket.serverEmit('game:paused', {
          reason: 'host',
          questionIndex: 0,
          remainingMs: 11000,
        })
      }
      fakeSocket.serverEmit('room:state', state)
    })
    advance(5000)
    expect(screen.getByTestId('round-badge').textContent).toMatch(/0:1[01]/)
    server('game:resumed', { questionIndex: 0, remainingMs: 11000 })
    advance(2000)
    expect(screen.getByTestId('round-badge').textContent).toMatch(/0:0[89]/)
  })

  it('coupure avant le « go » : la réponse déjà tapée part quand même au départ', () => {
    render(<Game players={players} roomCode={ROOM} onEndGame={() => {}} />, {
      wrapper: MemoryRouter,
    })
    server('game:start', { questions: publicQuestions, questionIndex: 0, players })
    type('Naruto')
    advance(AUTO_SEND_DELAY_MS)
    // Retour de coupure, chrono pas encore parti : le serveur renvoie game:start
    server('room:rejoined')
    server('game:start', { questions: publicQuestions, questionIndex: 0, players })
    fakeSocket.emitted = []
    server('game:go', { durationMs: DURATION_MS })
    expect(answersSent()).toEqual(['Naruto'])
  })

  it('chaque réponse porte le numéro et la clé de son extrait', () => {
    startOnlineGame()
    type('Naruto')
    advance(AUTO_SEND_DELAY_MS)
    expect(fakeSocket.emitted.find((e) => e.event === 'game:answer')?.payload).toEqual({
      roomCode: ROOM,
      questionIndex: 0,
      extract: 'q1',
      answer: 'Naruto',
    })
  })

  it('par paliers : rechargée, la réponse garde la valeur du palier où elle a été donnée', () => {
    render(<Game players={players} roomCode={ROOM} onEndGame={() => {}} />, {
      wrapper: MemoryRouter,
    })
    server('room:rejoined')
    const questions = publicQuestions.map((q) => ({ ...q, variant: 'steps' }))
    server('game:start', { questions, questionIndex: 0, players })
    server('game:sync', {
      startedAt: Date.now() - 15000,
      durationMs: DURATION_MS,
      timeRemainingMs: DURATION_MS - 15000,
      serverTime: Date.now(),
      questionIndex: 0,
    })
    server('game:my-answer', { questionIndex: 0, text: 'Naruto', fields: {}, atMs: 2000 })
    act(() => {
      mediaProps.current.onMediaStart()
    })
    advance(200)
    expect(screen.getByTestId('answer-worth').textContent).toContain('3')
  })

  it('animateur : rechargé, il retrouve qui a répondu, puis qui a trouvé', () => {
    const animated = [{ ...players[0], isAnimator: true }, players[1]]
    const state = (game: object) =>
      server('room:state', {
        phase: 'playing',
        players: animated,
        questions: publicQuestions,
        game: { step: 'playing', questionIndex: 0, durationMs: DURATION_MS, ...game },
      })
    render(<Game players={animated} roomCode={ROOM} onEndGame={() => {}} />, {
      wrapper: MemoryRouter,
    })
    state({ answeredPlayers: ['other'] })
    expect(screen.getByText(/1 sur 1 a répondu/)).toBeTruthy()
    state({ correctAnswer: 'Naruto', validatedAnswers: { other: true, _validated: true } })
    const row = screen.getByRole('list', { name: 'Les joueurs' }).querySelector('li')
    expect(row?.textContent).toBe('Autrea trouvé')
  })

  it('animateur : personne n’a répondu, tout le monde a raté à la révélation', () => {
    const animated = [{ ...players[0], isAnimator: true }, players[1]]
    render(<Game players={animated} roomCode={ROOM} onEndGame={() => {}} />, {
      wrapper: MemoryRouter,
    })
    server('room:state', {
      phase: 'playing',
      players: animated,
      questions: publicQuestions,
      game: { step: 'playing', questionIndex: 0, durationMs: DURATION_MS },
    })
    server('game:answers-validated', {
      validatedAnswers: { _validated: true },
      correctPlayers: [],
      players: animated,
      playerAnswers: {},
      questionIndex: 0,
      correctAnswer: 'Naruto',
    })
    server('game:reveal', { questionIndex: 0, durationMs: DURATION_MS, correctAnswer: 'Naruto' })
    const row = screen.getByRole('list', { name: 'Les joueurs' }).querySelector('li')
    expect(row?.textContent).toBe('Autreraté')
  })

  it('écran de fin : le vainqueur qui part garde sa première place', () => {
    vi.useFakeTimers()
    startOnlineGame()
    const final = [
      { ...players[0], score: 1 },
      { ...players[1], score: 3 },
    ]
    server('game:end', { players: final })
    act(() => void vi.advanceTimersByTime(300))
    server('room:state', { phase: 'finished', players: [{ ...final[0], isHost: true }] })
    expect(screen.getAllByText(/Autre/).length).toBeGreaterThan(0)
    expect(screen.queryByText(/Tu l.emportes/)).toBeNull()
    vi.useRealTimers()
  })

  it('coupé pendant la fin de partie : le podium prend les derniers scores', () => {
    startOnlineGame()
    server('room:state', {
      phase: 'finished',
      settings: { rules: { mode: 'classic' } },
      players: [
        { ...players[0], score: 1 },
        { ...players[1], score: 7 },
      ],
    })
    expect(screen.getAllByText('7').length).toBeGreaterThan(0)
  })

  it('écran de fin rechargé : le vainqueur parti reste sur le podium', () => {
    startOnlineGame()
    server('room:state', {
      phase: 'finished',
      players: [{ ...players[0], score: 1, isHost: true }],
      finalPlayers: [
        { ...players[1], score: 7 },
        { ...players[0], score: 1 },
      ],
    })
    expect(screen.getAllByText('7').length).toBeGreaterThan(0)
  })

  it('joueur : une arrivée ou un rechargement lui rend qui a déjà répondu, jamais quoi', () => {
    startOnlineGame()
    server('room:state', {
      phase: 'playing',
      players,
      questions: publicQuestions,
      game: {
        step: 'playing',
        questionIndex: 0,
        durationMs: DURATION_MS,
        answeredPlayers: ['other'],
      },
    })
    expect(screen.getByText('Répondu')).toBeTruthy()
  })

  it('qui a répondu : un champ vidé ne compte plus, un joueur parti non plus', () => {
    startOnlineGame()
    server('game:answer-stored', { playerId: 'other' })
    expect(screen.getByText('Répondu')).toBeTruthy()
    server('game:answer-stored', { playerId: 'other', answered: false })
    expect(screen.queryByText('Répondu')).toBeNull()
    server('game:answer-stored', { playerId: 'parti' })
    expect(screen.queryByText('Répondu')).toBeNull()
  })

  it('arrivée en plein reveal : le démarrage du média ne rouvre pas le champ', () => {
    render(<Game players={players} roomCode={ROOM} onEndGame={() => {}} />, {
      wrapper: MemoryRouter,
    })
    // Séquence de game:get-state pour une question déjà validée
    server('room:joined', {})
    server('room:state', {
      phase: 'playing',
      players,
      questions: publicQuestions,
      game: {
        questionIndex: 0,
        step: 'playing',
        durationMs: DURATION_MS,
        validatedAnswers: { other: true, _validated: true },
        correctAnswer: 'Naruto',
      },
    })
    server('game:start', { questions: publicQuestions, questionIndex: 0, players })
    server('game:sync', {
      startedAt: 0,
      durationMs: DURATION_MS,
      timeRemainingMs: 0,
      serverTime: Date.now(),
      questionIndex: 0,
    })
    expect(input().readOnly).toBe(true)

    // Un lecteur audio qui démarre maintenant ne doit pas relancer un guess
    act(() => {
      mediaProps.current.onMediaStart()
    })
    advance(200)
    expect(input().readOnly).toBe(true)
    type('Naruto')
    expect(answersSent()).toEqual([])
  })

  it('média lent qui démarre après le reveal serveur : le champ reste figé', () => {
    render(<Game players={players} roomCode={ROOM} onEndGame={() => {}} />, {
      wrapper: MemoryRouter,
    })
    server('room:rejoined')
    server('game:start', { questions: publicQuestions, questionIndex: 0, players })
    server('game:go', { durationMs: DURATION_MS })
    type('Naruto')
    advance(AUTO_SEND_DELAY_MS)
    // Fin du guess côté serveur avant le premier PLAYING du lecteur local
    serverReveal({ me: true }, { me: 'Naruto' })
    expect(input().readOnly).toBe(true)

    act(() => {
      mediaProps.current.onMediaStart()
    })
    // Jamais rouvert, même brièvement (pas d'attente du prochain tick du chrono)
    expect(input().readOnly).toBe(true)
    advance(200)
    expect(input().readOnly).toBe(true)
    expect(input().value).toBe('Naruto')
  })

  it('champ vidé pendant le guess : la réponse est retirée (réponse vide envoyée)', () => {
    startOnlineGame()
    type('Naruto')
    pressEnter()
    type('')
    advance(AUTO_SEND_DELAY_MS)
    expect(answersSent()).toEqual(['Naruto', ''])
  })

  it('aucun retour juste/faux avant le reveal, puis champ figé au reveal', () => {
    startOnlineGame()
    type('Bleach')
    advance(AUTO_SEND_DELAY_MS)
    expectNoCorrectnessFeedback()

    serverReveal({ me: false }, { me: 'Bleach' })
    expect(input().readOnly).toBe(true)
    // Réponse fausse : bandeau « Raté ! » (pas un bandeau vert de réussite)
    const banner = screen.getByTestId('reveal-result')
    expect(banner.getAttribute('data-result')).toBe('incorrect')
    expect(banner.textContent).toContain('Raté !')
    expect(banner.textContent).toContain('Naruto')
    expect(banner.textContent).not.toContain('Bien joué')
    expect(screen.getByTestId('game-announcer').textContent).toContain('Ta réponse est fausse.')

    // Plus aucune modification ni envoi possible
    const sentBefore = answersSent().length
    type('Naruto')
    pressEnter()
    advance(AUTO_SEND_DELAY_MS)
    expect(input().value).toBe('Bleach')
    expect(answersSent()).toHaveLength(sentBefore)
  })

  it('reveal : un room:state diffusé (arrivée/départ d’un joueur) ne rouvre pas le champ', () => {
    startOnlineGame()
    serverReveal({}, {})
    expect(input().readOnly).toBe(true)

    server('room:state', {
      phase: 'playing',
      players: players.slice(0, 1),
      questions: publicQuestions,
      game: {
        questionIndex: 0,
        step: 'playing',
        durationMs: DURATION_MS,
        validatedAnswers: { _validated: true },
        correctAnswer: 'Naruto',
      },
    })
    advance(200)
    expect(input().readOnly).toBe(true)
  })

  it('reconnexion pendant le reveal (game:start + game:sync à 0) : le champ reste figé', () => {
    startOnlineGame()
    type('Bleach')
    advance(AUTO_SEND_DELAY_MS)
    serverReveal({ me: false }, { me: 'Bleach' })

    // Séquence serveur de room:rejoin : room:rejoined, room:state, game:start, game:sync
    server('room:rejoined')
    server('room:state', {
      phase: 'playing',
      players,
      questions: publicQuestions,
      game: {
        questionIndex: 0,
        step: 'playing',
        durationMs: DURATION_MS,
        validatedAnswers: { me: false, _validated: true },
        correctAnswer: 'Naruto',
      },
    })
    server('game:start', { questions: publicQuestions, questionIndex: 0, players })
    server('game:sync', {
      startedAt: 0,
      durationMs: DURATION_MS,
      timeRemainingMs: 0,
      serverTime: Date.now(),
      questionIndex: 0,
    })
    advance(200)
    expect(input().readOnly).toBe(true)
    expect(input().value).toBe('Bleach')
    expect(answersSent()).toEqual(['Bleach'])
  })

  it.each([
    ['rechargement', false],
    ['reprise après une pause', true],
  ])('%s pendant la révélation : la barre reprend au vrai reste', (_cas, dejaLa) => {
    if (dejaLa) {
      startOnlineGame()
      serverReveal({}, {})
      server('game:paused', { reason: 'host', questionIndex: 0, remainingMs: 6000 })
      advance(5000)
      server('game:resumed', { questionIndex: 0, remainingMs: 6000 })
    } else {
      render(<Game players={players} roomCode={ROOM} onEndGame={() => {}} />, {
        wrapper: MemoryRouter,
      })
      server('room:rejoined')
      server('game:start', { questions: publicQuestions, questionIndex: 0, players })
    }
    // Révélation avancée par « Passer » : il reste du temps au chrono de la devinette
    server('game:sync', {
      startedAt: Date.now() - 5000,
      durationMs: DURATION_MS,
      timeRemainingMs: 15000,
      serverTime: Date.now(),
      questionIndex: 0,
      phase: 'reveal',
      revealRemainingMs: 6000,
      revealDurationMs: 8000,
    })
    server('room:state', {
      phase: 'playing',
      players,
      questions: publicQuestions,
      game: {
        questionIndex: 0,
        step: 'playing',
        durationMs: DURATION_MS,
        validatedAnswers: { _validated: true },
        correctAnswer: 'Naruto',
      },
    })
    const bar = () =>
      screen.getByRole('progressbar', { name: 'Temps restant avant la question suivante' })
    expect(bar().getAttribute('aria-valuemax')).toBe('8')
    advance(100)
    expect(bar().getAttribute('aria-valuenow')).toBe('6')
    advance(4000)
    expect(bar().getAttribute('aria-valuenow')).toBe('2')
  })

  it('reconnexion pendant le guess : saisie conservée, renvoyée, chrono réaligné', () => {
    startOnlineGame()
    type('Naruto')
    advance(AUTO_SEND_DELAY_MS)
    expect(answersSent()).toEqual(['Naruto'])

    server('disconnect')
    expect(screen.getByTestId('connection-lost')).toBeTruthy()

    server('connect')
    server('room:rejoined')
    expect(answersSent()).toEqual(['Naruto', 'Naruto'])
    expect(screen.queryByTestId('connection-lost')).toBeNull()

    server('game:start', { questions: publicQuestions, questionIndex: 0, players })
    server('game:sync', {
      startedAt: 0,
      durationMs: DURATION_MS,
      timeRemainingMs: 8000,
      serverTime: Date.now(),
      questionIndex: 0,
    })
    advance(150)
    expect(input().value).toBe('Naruto')
    expect(input().readOnly).toBe(false)
    // Le chrono suit le serveur (~8 s, marge de sécurité incluse), pas la durée complète
    expect(screen.getByTestId('round-badge').textContent).toMatch(/0:0[6-8]/)
  })

  // Le serveur ignore toute réponse avant le départ du chrono : elle doit repartir avec lui
  it.each([
    ['game:go', { durationMs: DURATION_MS }],
    [
      'game:sync',
      {
        startedAt: 0,
        durationMs: DURATION_MS,
        timeRemainingMs: DURATION_MS - 2000,
        serverTime: 0,
        questionIndex: 0,
      },
    ],
  ])('réponse tapée avant le départ : renvoyée à %s', (event, payload) => {
    render(<Game players={players} roomCode={ROOM} onEndGame={() => {}} />, {
      wrapper: MemoryRouter,
    })
    server('room:rejoined')
    server('game:start', { questions: publicQuestions, questionIndex: 0, players })
    type('Naruto')
    advance(AUTO_SEND_DELAY_MS + 50)

    fakeSocket.emitted = []
    server(event, payload)
    expect(answersSent()).toEqual(['Naruto'])
  })

  it('thème au-dessus du cadran, indice à mi-chrono', () => {
    render(<Game players={players} roomCode={ROOM} onEndGame={() => {}} />, {
      wrapper: MemoryRouter,
    })
    server('room:rejoined')
    server('game:start', {
      questions: publicQuestions,
      questionIndex: 0,
      players,
      rules: { mode: 'classic', hintAtStart: false, typingHelp: true },
    })
    server('game:go', { durationMs: DURATION_MS })
    act(() => {
      mediaProps.current.onMediaStart()
    })
    advance(150)
    expect(screen.getByTestId('round-theme').textContent).toContain('Animé')
    // Avant mi-chrono : l'heure d'ouverture, jamais le texte de l'indice
    expect(screen.getByTestId('round-hint-wait').textContent).toBe('Indice dans 10 s')
    expect(screen.queryByText(/Village caché/)).toBeNull()
    advance(10500)
    expect(screen.getByTestId('round-hint').textContent).toContain('Village caché')
  })

  it('manche par paliers : silence entre deux paliers, la réponse garde la valeur de son palier', () => {
    render(<Game players={players} roomCode={ROOM} onEndGame={() => {}} />, {
      wrapper: MemoryRouter,
    })
    server('room:rejoined')
    server('game:start', {
      questions: [{ ...publicQuestions[0], variant: 'steps' }, publicQuestions[1]],
      questionIndex: 0,
      players,
      rules: { mode: 'classic', hintAtStart: true, typingHelp: true },
    })
    expect(screen.getByTestId('round-variant').textContent).toContain('Par paliers')
    server('game:go', { durationMs: DURATION_MS })
    act(() => {
      mediaProps.current.onMediaStart()
    })
    advance(500)
    expect(mediaProps.current.shouldPause).toBe(false)
    expect(screen.getByTestId('answer-worth').textContent).toBe('3 pts')
    type('Naru')
    advance(1000)
    // 1,5 s : le premier palier se tait
    expect(mediaProps.current.shouldPause).toBe(true)
    // L'indice attend le troisième palier, même réglé « dès le début »
    expect(screen.getByTestId('round-hint-wait')).toBeTruthy()
    advance(6000)
    // 7,5 s : deuxième palier, le son revient ; la réponse vaut toujours 3
    expect(mediaProps.current.shouldPause).toBe(false)
    expect(screen.getByTestId('answer-worth').textContent).toBe('3 pts')
    type('Naruto')
    expect(screen.getByTestId('answer-worth').textContent).toBe('2 pts')
  })

  it('manche éclair : annoncée, 2 points, sans indice', () => {
    render(<Game players={players} roomCode={ROOM} onEndGame={() => {}} />, {
      wrapper: MemoryRouter,
    })
    server('room:rejoined')
    server('game:start', {
      questions: [{ ...publicQuestions[0], variant: 'flash', timeLimit: 8 }, publicQuestions[1]],
      questionIndex: 0,
      players,
      rules: { mode: 'classic', hintAtStart: true, typingHelp: true },
    })
    expect(screen.getByTestId('round-variant').textContent).toContain('Éclair')
    server('game:go', { durationMs: 8000 })
    act(() => {
      mediaProps.current.onMediaStart()
    })
    advance(500)
    expect(screen.getByTestId('answer-worth').textContent).toBe('2 pts')
    expect(screen.queryByTestId('round-hint')).toBeNull()
    expect(screen.queryByTestId('round-hint-wait')).toBeNull()
    type('Naruto')
    server('game:answers-validated', {
      validatedAnswers: { me: true, _validated: true },
      correctPlayers: ['me'],
      players,
      playerAnswers: { me: 'Naruto' },
      questionIndex: 0,
      correctAnswer: 'Naruto',
      roundPoints: { me: 2 },
    })
    server('game:reveal', { questionIndex: 0, durationMs: DURATION_MS, correctAnswer: 'Naruto' })
    expect(screen.getByTestId('reveal-points').textContent).toContain('+2 points')
  })

  it('vitesse folle : annoncée, lue à sa vitesse, normale à la révélation', () => {
    render(<Game players={players} roomCode={ROOM} onEndGame={() => {}} />, {
      wrapper: MemoryRouter,
    })
    server('room:rejoined')
    server('game:start', {
      questions: [
        { ...publicQuestions[0], variant: 'tempo', rate: 2, timeLimit: 15 },
        publicQuestions[1],
      ],
      questionIndex: 0,
      players,
      rules: { mode: 'classic', hintAtStart: true, typingHelp: true },
    })
    expect(screen.getByTestId('round-variant').textContent).toContain('Accéléré×\u00a02')
    server('game:go', { durationMs: 15000 })
    act(() => {
      mediaProps.current.onMediaStart()
    })
    advance(500)
    // Deux fois plus vite : le départ garde trente secondes de média devant lui
    expect(mediaProps.current).toMatchObject({ rate: 2, timeLimit: 30 })
    expect(screen.getByTestId('round-tempo').textContent).toContain('Accéléré')
    expect(screen.getByTestId('answer-worth').textContent).toBe('2 pts')
    server('game:answers-validated', {
      validatedAnswers: { me: false, _validated: true },
      correctPlayers: [],
      players,
      questionIndex: 0,
      correctAnswer: 'Naruto',
    })
    server('game:reveal', { questionIndex: 0, durationMs: DURATION_MS, correctAnswer: 'Naruto' })
    expect(mediaProps.current).toMatchObject({ rate: 1, timeLimit: 30 })
  })

  it('survie : des vies à la place du score, ni « sur N » ni points', () => {
    const alive = players.map((p) => ({ ...p, lives: 3, outAt: null }))
    render(<Game players={alive} roomCode={ROOM} onEndGame={() => {}} />, { wrapper: MemoryRouter })
    server('room:rejoined')
    server('game:start', { questions: publicQuestions, questionIndex: 0, players: alive })
    server('game:go', { durationMs: DURATION_MS })
    const mine = () => screen.getAllByTestId('seat').find((seat) => seat.dataset.self)
    const lives = () => mine()?.querySelector('[data-testid="lives"]')?.getAttribute('data-lives')
    expect(screen.getByTestId('round-badge').textContent).toContain('Extrait 1')
    expect(screen.getByTestId('round-badge').textContent).not.toContain('sur')
    expect(mine()?.textContent).not.toContain('pt')
    expect(lives()).toBe('3')
    // Sans réponse, le serveur ne juge personne : la vie est perdue quand même
    server('game:answers-validated', {
      validatedAnswers: { _validated: true },
      correctPlayers: [],
      players: alive.map((p) => (p.id === 'me' ? { ...p, lives: 2, lostAt: 1 } : p)),
      questionIndex: 0,
      correctAnswer: 'Naruto',
    })
    server('game:reveal', { questionIndex: 0, durationMs: DURATION_MS, correctAnswer: 'Naruto' })
    expect(screen.getByTestId('reveal-result').textContent).toContain('Une vie en moins')
    expect(lives()).toBe('2')
    // Dernier debout : le serveur retire les extraits pas joués, le podium reste
    server('game:end', { players: alive })
    advance(500)
    server('room:state', {
      phase: 'finished',
      players: alive,
      questions: publicQuestions.slice(0, 1),
    })
    advance(500)
    expect(screen.queryByTestId('answer-status')).toBeNull()
    expect(screen.queryByTestId('round-badge')).toBeNull()
  })

  it('le dernier choisit : trois thèmes pour lui, puis l’extrait suivant', () => {
    render(<Game players={players} roomCode={ROOM} onEndGame={() => {}} />, {
      wrapper: MemoryRouter,
    })
    server('room:rejoined')
    server('game:start', { questions: publicQuestions, questionIndex: 0, players })
    const state = (playerId: string) =>
      server('room:state', {
        phase: 'playing',
        players,
        game: {
          questionIndex: 0,
          step: 'playing',
          themePick: { playerId, themes: ['films', 'jeux'], durationMs: 8000, remainingMs: 8000 },
        },
      })
    state('autre')
    expect(screen.getByTestId('theme-pick-wait').textContent).toContain('choisit le thème')
    expect(screen.getByTestId('round-badge').textContent).toContain('Extrait 2')
    state('me')
    fireEvent.click(screen.getByRole('button', { name: 'Films' }))
    expect(fakeSocket.emitted.find((e) => e.event === 'game:pick-theme')?.payload).toEqual({
      roomCode: ROOM,
      theme: 'films',
    })
    expect(screen.getByRole('button', { name: 'Jeux vidéo' }).hasAttribute('disabled')).toBe(true)
    // Le thème choisi remplace l'extrait qui suit : même partie, question et scores gardés
    const scored = players.map((p) => ({ ...p, score: 4 }))
    server('room:state', { phase: 'playing', players: scored, game: { questionIndex: 0 } })
    server('game:next', {
      questions: [publicQuestions[0], { ...publicQuestions[1], id: 'autre', category: 'films' }],
      questionIndex: 1,
    })
    expect(screen.queryByTestId('theme-pick')).toBeNull()
    expect(screen.getByTestId('round-badge').textContent).toContain('Extrait 2')
    expect(screen.getAllByTestId('seat')[0].textContent).toContain('4pts')
  })

  it('manche éclair avec un artiste montré : le résultat affiche ses 2 points, pas 1', () => {
    render(<Game players={players} roomCode={ROOM} onEndGame={() => {}} />, {
      wrapper: MemoryRouter,
    })
    server('room:rejoined')
    const flash = [{ ...publicQuestions[0], variant: 'flash', timeLimit: 8 }, publicQuestions[1]]
    server('game:start', { questions: flash, questionIndex: 0, players })
    server('game:go', { durationMs: 8000 })
    type('Naruto')
    server('game:answers-validated', {
      validatedAnswers: { me: true, _validated: true },
      correctPlayers: ['me'],
      players,
      playerAnswers: { me: 'Naruto' },
      questionIndex: 0,
      correctAnswer: 'Naruto',
      correctFields: { artist: 'Flow' },
      roundPoints: { me: 2 },
    })
    server('game:reveal', { questionIndex: 0, durationMs: DURATION_MS, correctAnswer: 'Naruto' })
    expect(screen.getByTestId('reveal-total').textContent).toBe('+2 points')
  })

  it('transition entre questions : écran « Question N sur M » puis signal sonore', () => {
    startOnlineGame()
    serverReveal({}, {})
    server('game:next', { questions: publicQuestions, questionIndex: 1 })
    const intro = screen.getByTestId('question-intro')
    expect(intro.textContent).toContain('Extrait 2')
    expect(intro.textContent).toContain('sur 2')
    expect(intro.textContent).toContain('Animé')

    // Pendant la transition, l'extrait se charge mais ne joue pas
    expect(mediaProps.current.shouldPause).toBe(true)

    server('game:go', { durationMs: DURATION_MS })
    expect(screen.queryByTestId('question-intro')).toBeNull()
    soundSpies.play?.mockClear()
    act(() => {
      mediaProps.current.onMediaStart()
    })
    // Début du chrono : signal sonore (pas de message à l'écran)
    expect(goCount()).toBe(1)
    expect(screen.queryByText('À vous !')).toBeNull()
  })

  it('question suivante : la saisie en attente de la question précédente ne part pas', () => {
    startOnlineGame()
    serverReveal({}, {})
    server('game:next', { questions: publicQuestions, questionIndex: 1 })
    expect(input().value).toBe('')
    expect(input().readOnly).toBe(false)
    expect(emittedEvents().filter((e) => e === 'game:answer')).toHaveLength(0)
  })
})

describe('Fin de partie manquée pendant une coupure', () => {
  /** Le serveur passe à la question `index` et lance l'extrait */
  function playQuestion(index: number) {
    server('game:next', { questions: publicQuestions, questionIndex: index })
    server('game:go', { durationMs: DURATION_MS })
    act(() => {
      mediaProps.current.onMediaStart()
    })
    advance(150)
  }

  it('room:state « finished » vaut game:end : « Rejouer » repart d’une partie vierge', () => {
    startOnlineGame()
    playQuestion(1)
    // Reconnexion en pleine question 2 : game:sync fixe une échéance locale
    server('game:sync', { timeRemainingMs: 10000, serverTime: Date.now(), questionIndex: 1 })
    // Dernière question validée, puis coupure : game:end n'arrive jamais,
    // room:rejoin renvoie seulement l'état « finished »
    server('game:answers-validated', {
      validatedAnswers: { me: false, _validated: true },
      correctPlayers: [],
      players,
      playerAnswers: {},
      questionIndex: 1,
      correctAnswer: 'Bleach',
    })
    server('room:rejoined')
    server('room:state', { phase: 'finished', players, questions: publicQuestions })

    // L'hôte relance : nouvelle partie, jusqu'à sa dernière question
    server('game:start', { questions: publicQuestions, questionIndex: 0, players })
    server('game:go', { durationMs: DURATION_MS })
    act(() => {
      mediaProps.current.onMediaStart()
    })
    advance(150)
    advance(DURATION_MS) // la question 1 de la nouvelle partie se joue jusqu'au bout
    playQuestion(1)
    // L'échéance de l'ancienne partie ne compte plus : le chrono part entier
    advance(1000)
    expect(input().readOnly).toBe(false)
    type('Bleach')
    expect(input().value).toBe('Bleach')
  })
})

describe('Jeu « Artistes »', () => {
  const artist = () => screen.getByRole('combobox', { name: 'Artiste' }) as HTMLInputElement
  const fieldsSent = () =>
    fakeSocket.emitted.filter((e) => e.event === 'game:answer').map((e) => e.payload.fields)

  it('l’artiste a son autocomplétion : Entrée complète, puis envoie', () => {
    render(<Game players={players} roomCode={ROOM} onEndGame={() => {}} />, {
      wrapper: MemoryRouter,
    })
    server('room:rejoined')
    server('game:start', {
      questions: publicQuestions.map((q) => ({ ...q, guess: ['artist'] })),
      questionIndex: 0,
      players,
    })
    server('game:go', { durationMs: DURATION_MS })
    act(() => {
      mediaProps.current.onMediaStart()
    })
    advance(150)

    fireEvent.change(artist(), { target: { value: 'gaga' } })
    expect(screen.getAllByRole('option').map((o) => o.getAttribute('aria-label'))).toEqual([
      'Lady Gaga',
    ])
    fireEvent.keyDown(artist(), { key: 'Enter' })
    expect(artist().value).toBe('Lady Gaga')
    expect(screen.queryByRole('listbox')).toBeNull()
    advance(AUTO_SEND_DELAY_MS)
    expect(fieldsSent().at(-1)).toEqual({ artist: 'Lady Gaga' })
  })

  it('un duo : une case par artiste, envoyées ensemble ; un seul de juste vaut un demi-point', () => {
    render(<Game players={players} roomCode={ROOM} onEndGame={() => {}} />, {
      wrapper: MemoryRouter,
    })
    server('room:rejoined')
    server('game:start', {
      questions: publicQuestions.map((q) => ({ ...q, guess: ['artist'], artists: 2 })),
      questionIndex: 0,
      players,
    })
    server('game:go', { durationMs: DURATION_MS })
    act(() => {
      mediaProps.current.onMediaStart()
    })
    advance(150)

    const box = (n: number) =>
      screen.getByRole('combobox', { name: `Artiste ${n}` }) as HTMLInputElement
    fireEvent.change(box(1), { target: { value: 'brun' } })
    expect(screen.getAllByRole('option').map((o) => o.getAttribute('aria-label'))).toEqual([
      'Bruno Mars',
    ])
    fireEvent.keyDown(box(1), { key: 'Enter' })
    fireEvent.keyDown(box(1), { key: 'Enter' })
    expect(box(1).value).toBe('Bruno Mars')
    expect(fieldsSent().at(-1)).toEqual({ artist: 'Bruno Mars' })
    // Le nom envoyé, on passe à l'autre artiste
    expect(document.activeElement).toBe(box(2))
    fireEvent.change(box(2), { target: { value: 'Adele' } })
    advance(AUTO_SEND_DELAY_MS)
    expect(fieldsSent().at(-1)).toEqual({ artist: 'Bruno Mars × Adele' })

    advance(DURATION_MS)
    server('game:answers-validated', {
      questionIndex: 0,
      correctAnswer: 'Naruto',
      validatedAnswers: { me: false },
      validatedFields: { me: { artist: 0.5 } },
      correctFields: { artist: 'Lady Gaga × Bruno Mars' },
      playerAnswers: {},
      roundPoints: { me: 0.5 },
      players: [{ ...players[0], score: 0.5 }],
    })
    server('game:reveal', { questionIndex: 0, correctAnswer: 'Naruto' })
    expect(screen.getByTestId('reveal-rows').textContent).toContain('+0,5')
    expect(screen.getByTestId('reveal-total').textContent).toBe('+0,5 point')
    expect(box(1).className).toContain('inputCorrect')
    expect(box(2).className).toContain('inputIncorrect')
  })
})
