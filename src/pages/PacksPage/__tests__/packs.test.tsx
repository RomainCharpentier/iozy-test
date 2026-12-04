/**
 * Les packs (phase 5) : la bibliothèque pour tous (sans réponse), le contenu et la
 * corbeille pour qui édite ; les réponses proposées en lot préfèrent les références à l'IA.
 */
import { vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'

const api = vi.hoisted(() => ({
  list: vi.fn(),
  get: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  remove: vi.fn(),
  trashList: vi.fn(),
  restore: vi.fn(),
  purge: vi.fn(),
  links: vi.fn(),
  batch: vi.fn(),
  canEdit: vi.fn(),
}))

vi.mock('@/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/api')>()
  return {
    ...actual,
    packsApi: {
      list: api.list,
      get: api.get,
      create: api.create,
      update: api.update,
      remove: api.remove,
    },
    trashApi: { list: api.trashList, restore: api.restore, purge: api.purge },
    linksApi: { list: api.links, check: vi.fn(), dismiss: vi.fn() },
    suggestApi: { suggest: vi.fn(), batch: api.batch },
  }
})
vi.mock('@/services/bankService', () => ({
  canEditBank: () => api.canEdit(),
  loadBankSummary: () => Promise.resolve({ total: 3, categories: {}, groups: [] }),
}))
vi.mock('@/services/categoryService', () => ({
  loadCategories: () => Promise.resolve([{ id: 'animes', name: 'Animes' }]),
}))
vi.mock('@/services/questionService', () => ({
  QuestionService: { getAllQuestions: () => Promise.resolve([]) },
}))
vi.mock('@/utils/sounds', () => ({
  soundManager: { playClick: vi.fn(), setEnabled: vi.fn(), setVolume: vi.fn() },
}))

import PacksPage from '@/pages/PacksPage/PacksPage'
import PackPage from '@/pages/PacksPage/PackPage'
import { GameProvider, useGameState } from '@/lib/game/GameContext'
import { resetCanEditCache } from '@/hooks/useCanEdit'
import { settingsService } from '@/services/settingsService'
import { daysLeftInTrash, describePackSize, proposeAnswers } from '@/services/packService'

let lastState: ReturnType<typeof useGameState>['gameState'] = null
function Probe() {
  const { gameState } = useGameState()
  lastState = gameState
  return <p data-testid="where">{useLocation().pathname}</p>
}

const SUMMARY = {
  id: 'p1',
  name: 'Années 80',
  description: 'Tubes et génériques',
  cover: { emoji: '📼', tone: 'rose' },
  count: 12,
  categories: ['animes'],
  updatedAt: '2026-12-01T00:00:00.000Z',
}

function renderAt(path: string) {
  return render(
    <GameProvider>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/packs" element={<PacksPage section="packs" />} />
          <Route path="/packs/corbeille" element={<PacksPage section="trash" />} />
          <Route path="/packs/:id" element={<PackPage />} />
          <Route path="/salon/:code" element={<Probe />} />
        </Routes>
      </MemoryRouter>
    </GameProvider>
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  resetCanEditCache()
  lastState = null
  settingsService.updateSetting('username', 'Romain')
  api.list.mockResolvedValue([SUMMARY])
  api.trashList.mockResolvedValue([])
  api.links.mockResolvedValue([])
})

describe('Bibliothèque', () => {
  it('un invité voit les packs et les joue, sans pouvoir en créer', async () => {
    api.canEdit.mockResolvedValue(false)
    renderAt('/packs')
    expect(await screen.findByText('Années 80')).toBeTruthy()
    expect(screen.getByText(/12 extraits · ≈ \d+ min/)).toBeTruthy()
    await waitFor(() => expect(api.canEdit).toHaveBeenCalled())
    expect(screen.queryByRole('link', { name: /Créer un pack/ })).toBeNull()
    expect(screen.queryByRole('navigation', { name: 'Rayons de l’admin' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Jouer le pack Années 80' }))
    expect((await screen.findByTestId('where')).textContent).toBe('/salon/nouveau')
    expect(lastState?.packs).toEqual([{ id: 'p1', name: 'Années 80' }])
    expect(lastState?.role).toBe('host')
  })

  it('qui édite a les rayons : banque, à vérifier, corbeille', async () => {
    api.canEdit.mockResolvedValue(true)
    renderAt('/packs')
    expect(await screen.findByRole('navigation', { name: 'Rayons de l’admin' })).toBeTruthy()
    expect(await screen.findByRole('link', { name: /Créer un pack/ })).toBeTruthy()
    expect(screen.getByRole('link', { name: /Corbeille/ })).toBeTruthy()
  })

  it('la page d’un pack, vue invité : ni titres ni réponses', async () => {
    api.canEdit.mockResolvedValue(false)
    renderAt('/packs/p1')
    expect(await screen.findByRole('heading', { name: 'Années 80' })).toBeTruthy()
    expect(screen.getByText(/Les titres sont cachés/)).toBeTruthy()
    expect(api.get).not.toHaveBeenCalled()
  })
})

describe('Page d’un pack (éditeur)', () => {
  const detail = {
    ...SUMMARY,
    questionIds: ['q1'],
    createdAt: '2026-12-01T00:00:00.000Z',
    questions: [
      {
        id: 'q1',
        category: 'animes',
        type: 'video',
        mediaUrl: 'https://youtu.be/a',
        answer: 'Naruto',
      },
    ],
    missing: [],
  }

  it('retirer un extrait du pack l’enregistre avec la version lue', async () => {
    api.canEdit.mockResolvedValue(true)
    api.get.mockResolvedValue(detail)
    api.update.mockResolvedValue({
      ...detail,
      questionIds: [],
      updatedAt: '2026-12-02T00:00:00.000Z',
    })
    renderAt('/packs/p1')
    fireEvent.click(await screen.findByRole('button', { name: 'Retirer « Naruto » du pack' }))
    await waitFor(() => expect(api.update).toHaveBeenCalled())
    expect(api.update.mock.calls[0][1]).toMatchObject({
      questionIds: [],
      updatedAt: SUMMARY.updatedAt,
    })
    expect(await screen.findByText(/Ce pack est vide/)).toBeTruthy()
  })

  it('supprimer le pack dit que les extraits restent', async () => {
    api.canEdit.mockResolvedValue(true)
    api.get.mockResolvedValue(detail)
    renderAt('/packs/p1')
    fireEvent.click(await screen.findByRole('button', { name: /Supprimer le pack/ }))
    expect(await screen.findByText(/Ses 1 extraits restent dans la banque/)).toBeTruthy()
  })
})

describe('Corbeille', () => {
  it('restaurer remet l’extrait et le retire de la liste', async () => {
    api.canEdit.mockResolvedValue(true)
    api.trashList.mockResolvedValue([
      {
        id: 'q9',
        deletedAt: new Date().toISOString(),
        question: {
          id: 'q9',
          category: 'animes',
          type: 'video',
          mediaUrl: 'x',
          answer: 'Goldorak',
        },
      },
    ])
    api.restore.mockResolvedValue({ id: 'q9' })
    renderAt('/packs/corbeille')
    fireEvent.click(await screen.findByRole('button', { name: 'Restaurer « Goldorak »' }))
    await waitFor(() => expect(api.restore).toHaveBeenCalledWith('q9'))
    await waitFor(() => expect(screen.queryByText('Goldorak')).toBeNull())
  })
})

describe('packService', () => {
  it('compte la durée d’un pack', () => {
    expect(describePackSize(1)).toBe('1 extrait · ≈ 1 min')
    expect(describePackSize(25)).toBe('25 extraits · ≈ 13 min')
  })

  it('jours restants dans la corbeille', () => {
    const now = Date.parse('2026-12-31T00:00:00Z')
    expect(daysLeftInTrash('2026-12-30T00:00:00Z', now)).toBe(29)
    expect(daysLeftInTrash('2026-11-01T00:00:00Z', now)).toBe(0)
  })

  it('préfère une référence publique à l’IA, et ne casse pas si l’aide est en panne', async () => {
    api.batch.mockResolvedValueOnce({
      results: [
        {
          suggestions: [
            { answer: 'Aladdin (IA)', source: 'IA' },
            { answer: 'Aladdin', source: 'Wikidata' },
          ],
        },
        { suggestions: [{ answer: 'Hercule ?', source: 'IA' }] },
        { suggestions: [] },
      ],
    })
    const proposals = await proposeAnswers(['a', 'b', 'c'], ['films'])
    expect(proposals.map((p) => p?.answer ?? null)).toEqual(['Aladdin', 'Hercule ?', null])
    api.batch.mockRejectedValueOnce(new Error('panne'))
    expect(await proposeAnswers(['a'], ['films'])).toEqual([null])
  })
})
