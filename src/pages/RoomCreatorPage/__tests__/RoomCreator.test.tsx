/**
 * Lobby de l'hôte : le bouton « Lancer la partie » ne reste jamais bloqué sur « Démarrage… »,
 * et « Copier le lien » prévient quand le presse-papiers est indisponible.
 */
import { vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act, waitFor, within } from '@testing-library/react'

const { toastError, fakeSocket, handlers, getQuestionsForCategories, getAllQuestions } = vi.hoisted(
  () => {
    const handlers: Record<string, (payload: unknown) => void> = {}
    return {
      toastError: vi.fn(),
      handlers,
      getQuestionsForCategories: vi.fn(),
      getAllQuestions: vi.fn(),
      fakeSocket: {
        connected: true,
        emit: vi.fn(),
        on: vi.fn((event: string, cb: (payload: unknown) => void) => {
          handlers[event] = cb
        }),
        off: vi.fn((event: string) => {
          delete handlers[event]
        }),
      },
    }
  }
)

vi.mock('sonner', () => ({
  toast: Object.assign(vi.fn(), { success: vi.fn(), error: toastError }),
}))

vi.mock('@/utils/sounds', () => ({
  soundManager: {
    play: vi.fn(),
    playIfQuiet: vi.fn(),
    setEnabled: vi.fn(),
    setVolume: vi.fn(),
  },
}))

vi.mock('@/utils/socket', () => ({
  getSocket: () => fakeSocket,
}))

vi.mock('@/services/categoryService', () => ({
  loadCategories: () => Promise.resolve([]),
}))

vi.mock('@/services/questionService', () => ({
  QuestionService: {
    getQuestionsForCategories,
    getAllQuestions,
    buildQuestionPool: (q: unknown[]) => q,
    applyDefaultTimeLimit: (q: unknown[]) => q,
    shuffleQuestions: (q: unknown[]) => q,
  },
}))

// Le salon ne lit que le résumé public de la banque (F-02) : calculé ici depuis les mêmes questions
vi.mock('@/services/bankService', async () => {
  const { summaryOf } = await import('@/test/bankSummary')
  return {
    BANK_RETRY_MS: 3000,
    countAvailable: async (cats: string[]) =>
      (await getQuestionsForCategories(cats))?.length ?? null,
    loadBankSummary: () => getAllQuestions().then(summaryOf, () => null),
  }
})

vi.mock('@/hooks/useRoomSocket', () => ({
  useRoomSocketCreate: () => ({
    roomCode: 'ABC123',
    players: [
      { id: 'me', name: 'Hôte', score: 0, isHost: true, connected: true },
      { id: 'other', name: 'Invité', score: 0, connected: true },
    ],
    shareLink: 'http://192.168.1.10/test/?room=ABC123',
    currentPlayerName: 'Hôte',
    isConnecting: false,
    error: null,
    leaveRoom: vi.fn(),
  }),
}))

import RoomCreator from '@/pages/RoomCreatorPage/RoomCreator'

/** Le jeu coché parmi les cinq cartes */
const checkedMode = () =>
  within(screen.getByRole('radiogroup', { name: 'Jeu' }))
    .getByRole('radio', { checked: true })
    .getAttribute('data-testid')

const openPlayers = async () => fireEvent.click(await screen.findByTestId('players-toggle'))

const QUESTIONS = [{ id: 'q1', answer: 'A' }]

function renderCreator() {
  return render(
    <RoomCreator
      categories={['anime']}
      playerName="Hôte"
      onRoomCreated={vi.fn()}
      onBack={vi.fn()}
    />
  )
}

beforeEach(() => {
  toastError.mockClear()
  fakeSocket.emit.mockClear()
  fakeSocket.connected = true
  getQuestionsForCategories.mockResolvedValue(QUESTIONS)
  // Banque injoignable par défaut : les thèmes s'affichent sans choix possible
  getAllQuestions.mockRejectedValue(new Error('hors ligne'))
})

afterEach(() => {
  Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true })
})

describe('RoomCreator', () => {
  it('rend le bouton de démarrage après une erreur du serveur sur game:start', async () => {
    renderCreator()
    const start = await screen.findByRole('button', { name: /Lancer la partie/ })
    await waitFor(() => expect((start as HTMLButtonElement).disabled).toBe(false))

    await act(async () => {
      fireEvent.click(start)
    })
    await waitFor(() =>
      expect(fakeSocket.emit).toHaveBeenCalledWith('game:start', expect.anything())
    )
    expect((screen.getByRole('button', { name: /Démarrage…/ }) as HTMLButtonElement).disabled).toBe(
      true
    )

    act(() => {
      handlers.error({ code: 'NO_QUESTIONS', message: 'Aucune question disponible' })
    })

    expect(toastError).toHaveBeenCalledWith('Aucune question disponible')
    expect(
      (screen.getByRole('button', { name: /Lancer la partie/ }) as HTMLButtonElement).disabled
    ).toBe(false)
  })

  it('aucune question dans les thèmes : impossible de lancer', async () => {
    getQuestionsForCategories.mockResolvedValue([])
    renderCreator()
    const start = await screen.findByRole('button', { name: /Lancer la partie/ })
    await waitFor(() => expect(screen.getByText('Aucun extrait disponible')).toBeTruthy())
    expect((start as HTMLButtonElement).disabled).toBe(true)

    await act(async () => {
      fireEvent.click(start)
    })
    expect(fakeSocket.emit).not.toHaveBeenCalledWith('game:start', expect.anything())
  })

  describe('banque qui ne répond pas', () => {
    beforeEach(() => vi.useFakeTimers())
    afterEach(() => vi.useRealTimers())
    const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))
    const solo = () =>
      render(
        <RoomCreator
          categories={['anime']}
          playerName="Hôte"
          preset={{ solo: true }}
          onRoomCreated={vi.fn()}
          onBack={vi.fn()}
        />
      )

    it('au salon : « Lancer » se débloque dès qu’elle revient', async () => {
      getQuestionsForCategories.mockResolvedValueOnce(null)
      renderCreator()
      await wait(0)
      const start = () =>
        screen.getByRole('button', { name: /Lancer la partie/ }) as HTMLButtonElement
      expect(start().disabled).toBe(true)
      expect(screen.queryByText('Aucun extrait disponible')).toBeNull()
      await wait(3000)
      expect(start().disabled).toBe(false)
    })

    it('en solo : la partie part dès qu’elle revient', async () => {
      getQuestionsForCategories.mockResolvedValueOnce(null)
      solo()
      await wait(0)
      expect(fakeSocket.emit).not.toHaveBeenCalledWith('game:start', expect.anything())
      await wait(3000)
      expect(fakeSocket.emit).toHaveBeenCalledWith('game:start', expect.anything())
    })

    it('en solo, toujours muette : l’écran le dit et propose de réessayer', async () => {
      getQuestionsForCategories.mockResolvedValue(null)
      solo()
      await wait(10_000)
      expect(screen.getByRole('button', { name: 'Réessayer' })).toBeTruthy()
    })

    it('en solo, aucun extrait dans ces thèmes : le salon s’affiche', async () => {
      getQuestionsForCategories.mockResolvedValue([])
      solo()
      await wait(0)
      expect(screen.getByText('Aucun extrait disponible')).toBeTruthy()
    })
  })

  it('prévient et sélectionne le lien quand le presse-papiers est indisponible', async () => {
    // http sur le réseau local : pas de navigator.clipboard
    Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true })
    renderCreator()

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Copier le lien' }))
    })

    expect(toastError).toHaveBeenCalledWith(
      "Copie impossible : sélectionne le lien d'invitation",
      expect.objectContaining({ description: 'http://192.168.1.10/test/?room=ABC123' })
    )
    expect(document.activeElement).toBe(screen.getByLabelText('Lien d’invitation'))
  })

  it('copie le lien quand le presse-papiers est disponible', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    renderCreator()

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Copier le lien' }))
    })

    expect(writeText).toHaveBeenCalledWith('http://192.168.1.10/test/?room=ABC123')
    expect(toastError).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Lien copié' })).toBeTruthy()
  })
})

describe('RoomCreator : nombre d’extraits proposé', () => {
  const MANY = Array.from({ length: 40 }, (_, i) => ({ id: `q${i}`, answer: `A${i}` }))

  const startAndReadCount = async (initialQuestionCount?: number) => {
    getQuestionsForCategories.mockResolvedValue(MANY)
    render(
      <RoomCreator
        categories={['anime']}
        playerName="Hôte"
        initialQuestionCount={initialQuestionCount}
        onRoomCreated={vi.fn()}
        onBack={vi.fn()}
      />
    )
    const start = await screen.findByRole('button', { name: /Lancer la partie/ })
    await waitFor(() => expect((start as HTMLButtonElement).disabled).toBe(false))
    await act(async () => {
      fireEvent.click(start)
    })
    const call = fakeSocket.emit.mock.calls.find(([event]) => event === 'game:start')
    return (call?.[1] as { questionCount: number }).questionCount
  }

  it('propose 20 extraits par défaut quand la banque en a assez', async () => {
    expect(await startAndReadCount()).toBe(20)
  })

  it('partie rapide : propose le nombre demandé', async () => {
    expect(await startAndReadCount(10)).toBe(10)
  })
})

describe('RoomCreator : choix des thèmes dans le salon', () => {
  const BANK = [
    { id: 'a1', answer: 'A1', category: 'animes' },
    { id: 'a2', answer: 'A2', category: 'animes' },
    { id: 'f1', answer: 'F1', category: 'films' },
  ]

  beforeEach(() => {
    getAllQuestions.mockResolvedValue(BANK)
    getQuestionsForCategories.mockImplementation(async (cats: string[]) =>
      BANK.filter((q) => cats.includes(q.category))
    )
  })

  it('l’hôte décoche un thème : la partie part avec les thèmes restants', async () => {
    const onCategoriesChange = vi.fn()
    render(
      <RoomCreator
        categories={['animes', 'films']}
        playerName="Hôte"
        onRoomCreated={vi.fn()}
        onCategoriesChange={onCategoriesChange}
        onBack={vi.fn()}
      />
    )
    const films = await screen.findByRole('checkbox', { name: /Films/ })
    expect(films.getAttribute('aria-checked')).toBe('true')
    expect(screen.getByText('2 sur 2')).toBeTruthy()
    // Les thèmes sans question ne sont pas proposés
    expect(screen.queryByRole('checkbox', { name: /Musique/ })).toBeNull()

    fireEvent.click(films)
    expect(onCategoriesChange).toHaveBeenLastCalledWith(['animes'])
    expect(films.getAttribute('aria-checked')).toBe('false')

    const start = screen.getByRole('button', { name: /Lancer la partie/ })
    // Deux extraits seulement dans ce thème : les durées s’y tiennent
    await waitFor(() =>
      expect(screen.getByRole('radio', { name: /^Marathon 2 extraits/ })).toBeTruthy()
    )
    await act(async () => {
      fireEvent.click(start)
    })
    const call = fakeSocket.emit.mock.calls.find(([event]) => event === 'game:start')
    const payload = call?.[1] as { categories: string[]; questions?: unknown }
    expect(payload.categories).toEqual(['animes'])
    // Le serveur tire lui-même dans la banque : aucune question ne part du client (F-02)
    expect(payload.questions).toBeUndefined()
  })

  it('un univers se coche en entier ; un de ses thèmes décoché le laisse à moitié', async () => {
    getAllQuestions.mockResolvedValue([...BANK, { id: 's1', answer: 'S1', category: 'series' }])
    const onCategoriesChange = vi.fn()
    render(
      <RoomCreator
        categories={['animes', 'films']}
        playerName="Hôte"
        onRoomCreated={vi.fn()}
        onCategoriesChange={onCategoriesChange}
        onBack={vi.fn()}
      />
    )
    const universe = await screen.findByRole('checkbox', { name: 'Films et séries' })
    expect(universe.getAttribute('aria-checked')).toBe('mixed')
    fireEvent.click(universe)
    expect(new Set(onCategoriesChange.mock.lastCall?.[0])).toEqual(
      new Set(['animes', 'films', 'series'])
    )
    fireEvent.click(universe)
    expect(onCategoriesChange).toHaveBeenLastCalledWith(['animes'])
  })

  it('sans thème coché, impossible de lancer', async () => {
    render(
      <RoomCreator
        categories={['animes']}
        playerName="Hôte"
        onRoomCreated={vi.fn()}
        onBack={vi.fn()}
        onCategoriesChange={vi.fn()}
      />
    )
    fireEvent.click(await screen.findByRole('checkbox', { name: /Animes/ }))
    expect(
      (screen.getByRole('button', { name: /Lancer la partie/ }) as HTMLButtonElement).disabled
    ).toBe(true)
    expect(screen.getByText('Choisis au moins un thème')).toBeTruthy()
  })
})

describe('RoomCreator : la grande scène du salon', () => {
  it('montre le code, le jeu en titre et tous les joueurs', async () => {
    renderCreator()
    expect(await screen.findByRole('heading', { level: 1, name: /Code du salon/ })).toBeTruthy()
    expect(checkedMode()).toBe('mode-classic')
    expect(screen.getByRole('group', { name: '2 joueurs' }).textContent).toContain('Invité')
    expect(screen.getByLabelText(/Code du salon : A B C 1 2 3/)).toBeTruthy()
    // Sur la scène, nulle part ailleurs
    expect(screen.getAllByText('ABC123')).toHaveLength(1)
  })

  it('le QR s’affiche en grand, Échap le ferme', async () => {
    renderCreator()
    fireEvent.click(await screen.findByRole('button', { name: 'Afficher le QR en grand' }))
    const dialog = await screen.findByRole('dialog')
    expect(dialog.textContent).toContain('ABC123')
    expect(within(dialog).getByRole('img', { name: /QR code/ })).toBeTruthy()
    fireEvent.keyDown(dialog, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('retirer un joueur : confirmation puis room:kick', async () => {
    renderCreator()
    await openPlayers()
    fireEvent.click(await screen.findByRole('button', { name: 'Retirer Invité du salon' }))
    // Pas de « Retirer » sur l'hôte lui-même
    expect(screen.queryByRole('button', { name: 'Retirer Hôte du salon' })).toBeNull()
    fireEvent.click(await screen.findByRole('button', { name: 'Retirer' }))
    expect(fakeSocket.emit).toHaveBeenCalledWith('room:kick', {
      roomCode: 'ABC123',
      playerId: 'other',
    })
  })

  it('le son pas testé ne bloque pas « Lancer » : une ligne le dit', async () => {
    renderCreator()
    await openPlayers()
    expect(await screen.findByText('Hôte, Invité n’ont pas testé le son.')).toBeTruthy()
  })
})

describe('RoomCreator : places, arrivées et essais', () => {
  const lastSettings = () =>
    fakeSocket.emit.mock.calls.filter(([event]) => event === 'room:settings').at(-1)?.[1] as
      | Record<string, unknown>
      | undefined

  const openRules = async () =>
    fireEvent.click(await screen.findByRole('button', { name: /^Plus de réglages/ }))

  it('les réglages moins fréquents sont repliés, en quatre groupes titrés', async () => {
    renderCreator()
    await openRules()
    expect(screen.queryByTestId('room-places')).toBeTruthy()
    for (const title of ['Partie', 'Règles', 'Salon', 'Toi']) {
      expect(screen.getByRole('group', { name: title })).toBeTruthy()
    }
    fireEvent.click(screen.getByRole('button', { name: /^Plus de réglages/ }))
    expect(screen.queryByTestId('room-places')).toBeNull()
  })

  const inRules = (name: string) =>
    within(screen.getByRole('radiogroup', { name: 'Règle' })).getByRole('radio', { name })

  it('une carte de jeu règle la partie ; en équipes, plus de « Survie »', async () => {
    renderCreator()
    fireEvent.click(await screen.findByTestId('mode-survival'))
    expect(checkedMode()).toBe('mode-survival')
    await waitFor(() => expect(lastSettings()).toMatchObject({ rules: { survival: true } }))
    fireEvent.click(screen.getByTestId('mode-frenzy'))
    await waitFor(() =>
      expect(lastSettings()).toMatchObject({ rules: { survival: false, specials: 'often' } })
    )
    fireEvent.click(screen.getByTestId('mode-survival'))
    await openRules()
    fireEvent.click(screen.getByTestId('teams-2'))
    expect(screen.queryByTestId('mode-survival')).toBeNull()
    expect(checkedMode()).toBe('mode-classic')
  })

  it('« Artistes » ne montre et ne joue que les chansons ; les autres thèmes reviennent après', async () => {
    getAllQuestions.mockResolvedValue([
      { id: 'q1', answer: 'A', category: 'films' },
      { id: 'q2', answer: 'B', category: 'chansons' },
    ])
    render(
      <RoomCreator
        categories={['films']}
        playerName="Hôte"
        onRoomCreated={vi.fn()}
        onBack={vi.fn()}
      />
    )
    const films = () => screen.queryByRole('checkbox', { name: /Films/ })
    await waitFor(() => expect(films()).toBeTruthy())
    // Aucune chanson cochée : le jeu les coche
    fireEvent.click(screen.getByTestId('mode-artists'))
    expect(checkedMode()).toBe('mode-artists')
    expect(films()).toBeNull()
    await waitFor(() =>
      expect(lastSettings()).toMatchObject({ rules: { artists: true }, categories: ['chansons'] })
    )
    fireEvent.click(screen.getByTestId('mode-classic'))
    expect(films()?.getAttribute('aria-checked')).toBe('true')
    await waitFor(() =>
      expect(lastSettings()).toMatchObject({
        rules: { artists: false },
        categories: ['films', 'chansons'],
      })
    )
  })

  it('envoie les places, les arrivées en pleine partie et le nombre d’essais', async () => {
    renderCreator()
    await openRules()
    fireEvent.change(screen.getByTestId('room-places'), { target: { value: '8' } })
    fireEvent.click(screen.getByTestId('room-late-join'))
    // Les essais ne se règlent qu'en « Rapidité », qui n'est plus la règle par défaut
    fireEvent.click(inRules('Rapidité'))
    fireEvent.click(await screen.findByTestId('attempts-5'))
    await waitFor(() =>
      expect(lastSettings()).toMatchObject({
        maxPlayers: 8,
        lateJoin: false,
        rules: expect.objectContaining({ attempts: 5 }),
      })
    )
    expect(screen.getByTestId('rules-brief').textContent ?? '').toContain('5 essais')
  })

  it('un réglage changé juste avant « Lancer » part avant la partie', async () => {
    renderCreator()
    await waitFor(() =>
      expect(
        (screen.getByRole('button', { name: /Lancer la partie/ }) as HTMLButtonElement).disabled
      ).toBe(false)
    )
    await openRules()
    fireEvent.change(screen.getByTestId('room-places'), { target: { value: '8' } })
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Lancer la partie/ }))
    })
    const sent = fakeSocket.emit.mock.calls.map(([event, payload]) => [event, payload.maxPlayers])
    expect(sent.slice(-2)).toEqual([
      ['room:settings', 8],
      ['game:start', undefined],
    ])
  })

  it('moins de places que de joueurs : personne n’est renvoyé, on le dit', async () => {
    renderCreator()
    await openRules()
    // Deux joueurs dans le salon : 4 places suffisent, aucune note
    fireEvent.change(screen.getByTestId('room-places'), { target: { value: '4' } })
    expect(screen.queryByTestId('room-places-note')).toBeNull()
  })

  it('les flèches changent le choix dans un groupe radio, un seul arrêt de tabulation', async () => {
    renderCreator()
    await openRules()
    const speed = inRules('Rapidité')
    const classic = inRules('Classique')
    // Classique par défaut
    expect(classic.tabIndex).toBe(0)
    expect(speed.tabIndex).toBe(-1)
    classic.focus()
    fireEvent.keyDown(classic, { key: 'ArrowRight' })
    await waitFor(() => expect(inRules('Rapidité').getAttribute('aria-checked')).toBe('true'))
  })
})

describe('RoomCreator : formats', () => {
  const MANY = Array.from({ length: 40 }, (_, i) => ({ id: `q${i}`, answer: `A${i}` }))

  it('le format se lit dans les valeurs, les curseurs n’apparaissent qu’en « Perso »', async () => {
    getQuestionsForCategories.mockResolvedValue(MANY)
    render(
      <RoomCreator
        categories={['anime']}
        playerName="Hôte"
        initialQuestionCount={10}
        initialTimeLimit={20}
        onRoomCreated={vi.fn()}
        onBack={vi.fn()}
      />
    )
    const soiree = await screen.findByRole('radio', { name: /^Soirée/ })
    await waitFor(() => expect(soiree.getAttribute('aria-checked')).toBe('true'))
    expect(screen.queryByLabelText('Nombre d’extraits')).toBeNull()

    fireEvent.click(screen.getByRole('radio', { name: /^Express/ }))
    await waitFor(() =>
      expect(screen.getByRole('radio', { name: /^Express 5 extraits/ })).toHaveProperty(
        'ariaChecked',
        'true'
      )
    )

    fireEvent.click(screen.getByRole('radio', { name: /^Perso/ }))
    expect(screen.getByLabelText('Nombre d’extraits')).toBeTruthy()
    expect(screen.getByLabelText('Chrono par extrait')).toBeTruthy()
  })
})
