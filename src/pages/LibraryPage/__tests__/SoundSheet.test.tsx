/**
 * Les outils de l'éditeur dans la Bibliothèque : la fiche à côté de la liste, qui s'enregistre au
 * champ quitté, les listes à traiter, plusieurs sons à la fois, l'import.
 */
import { vi, beforeEach } from 'vitest'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import type { Question } from '@/types'

vi.mock('@/services/categoryService', async (original) => ({
  ...(await original<object>()),
  loadCategories: vi.fn().mockResolvedValue([
    { id: 'chansons', name: 'Chansons' },
    { id: 'films', name: 'Films' },
    { id: 'jeux', name: 'Jeux vidéo' },
  ]),
}))

const { service, sounds, issues, clearLinkIssue, suggest } = vi.hoisted(() => ({
  service: {
    getAllQuestions: vi.fn(),
    updateQuestion: vi.fn(),
    deleteQuestion: vi.fn(),
    addQuestion: vi.fn(),
  },
  sounds: vi.fn(),
  issues: vi.fn(),
  clearLinkIssue: vi.fn(),
  suggest: vi.fn(),
}))
vi.mock('@/services/questionService', () => ({
  QuestionService: {
    ...service,
    isConflict: (e: unknown) => (e as { status?: number })?.status === 409,
    isUnauthorized: (e: unknown) => (e as { status?: number })?.status === 401,
  },
}))
vi.mock('@/api/library', () => ({
  libraryApi: { sounds, pending: async () => [], mine: async () => [] },
}))
vi.mock('@/services/extractService', async (original) => ({
  ...(await original<object>()),
  loadLinkIssues: issues,
  clearLinkIssue,
  restoreFromTrash: vi.fn(),
}))
vi.mock('@/services/suggestionService', () => ({
  suggestionService: { suggest, hasAi: async () => false },
}))
vi.mock('@/components/editor/useHasAi', () => ({ useHasAi: () => false }))
vi.mock('@/hooks/useCanEdit', () => ({ useCanEdit: () => true }))
vi.mock('@/hooks/useYouTubeAPI', () => ({ useYouTubeAPI: () => ({ isReady: false, error: null }) }))
vi.mock('@/utils/sounds', () => ({
  soundManager: { play: vi.fn(), playIfQuiet: vi.fn(), setEnabled: vi.fn(), setVolume: vi.fn() },
}))
vi.mock('sonner', () => ({
  toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }),
}))

const { getYouTubeInfo, getYouTubeMetadata, getPlaylistVideos, measureLoudness } = vi.hoisted(
  () => ({
    getYouTubeInfo: vi.fn(),
    getYouTubeMetadata: vi.fn(),
    getPlaylistVideos: vi.fn(),
    measureLoudness: vi.fn(),
  })
)
vi.mock('@/lib/media/measureLoudness', () => ({
  canMeasureLoudness: () => true,
  measureLoudness,
}))
vi.mock('@/utils/youtube', async (original) => ({
  ...(await original<object>()),
  getYouTubeInfo,
  getYouTubeMetadata,
  getPlaylistVideos,
}))

import { toast } from 'sonner'
import { restoreFromTrash, type LinkIssue } from '@/services/extractService'
import LibraryPage, { forgetLibraryView } from '@/pages/LibraryPage/LibraryPage'

const video = (id: string) => id.padEnd(11, '0')
const q = (id: string, patch: Partial<Question> = {}): Question => ({
  id,
  category: 'films',
  type: 'video',
  mediaUrl: `https://www.youtube.com/watch?v=${video(id)}`,
  answer: `Film ${id}`,
  ...patch,
})
const done = (id: string, patch: Partial<Question> = {}) =>
  q(id, { hint: 'x', fields: { year: '1994' }, tags: ['Années 90'], loudness: 2, ...patch })

beforeEach(() => {
  forgetLibraryView()
  vi.clearAllMocks()
  issues.mockResolvedValue({})
  sounds.mockResolvedValue([])
  getYouTubeMetadata.mockResolvedValue({ title: 'Clip', videoId: 'x', thumbnailUrl: '' })
  getYouTubeInfo.mockResolvedValue({})
  service.updateQuestion.mockImplementation(async (_key, saved) => saved)
  service.deleteQuestion.mockResolvedValue(undefined)
  service.addQuestion.mockImplementation(async (added) => ({ ...added, id: 'new' }))
})

async function open(bank: Question[], state?: object) {
  service.getAllQuestions.mockResolvedValue(bank)
  const view = render(
    <MemoryRouter initialEntries={[{ pathname: '/bibliotheque', state }]}>
      <LibraryPage />
    </MemoryRouter>
  )
  await act(async () => {})
  return view
}

const names = () =>
  [...(screen.queryByTestId('sounds')?.querySelectorAll('[data-id] b') ?? [])].map(
    (name) => name.textContent
  )
const field = (label: string) => screen.getByLabelText<HTMLInputElement>(label, { exact: true })
const type = (label: string, value: string) => fireEvent.change(field(label), { target: { value } })
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }))
const rail = (name: RegExp) =>
  within(screen.getByRole('navigation', { name: 'Thèmes' })).queryByRole('button', { name })
const quit = async (label: string) => {
  fireEvent.blur(field(label))
  await act(() => new Promise((resolve) => setTimeout(resolve, 5)))
}
const undo = async (say: unknown = toast.success) => {
  const options = vi.mocked(say as typeof toast).mock.calls.at(-1)?.[1]
  await act(async () => (options?.action as { onClick: () => void }).onClick())
}
const written = () => service.updateQuestion.mock.calls.map(([, saved]) => saved)

describe('La fiche', () => {
  it('s’ouvre au crayon, s’enregistre au champ quitté, et « Annuler » remet l’ancienne', async () => {
    await open([done('a'), done('b')])
    click('Modifier Film a')
    expect(field('Réponse').value).toBe('Film a')
    await quit('Réponse')
    expect(service.updateQuestion).not.toHaveBeenCalled()
    type('Réponse', 'Alien')
    await quit('Réponse')
    expect(written()).toEqual([expect.objectContaining({ id: 'a', answer: 'Alien' })])
    expect(names()).toContain('Alien')
    await undo()
    expect(written().at(-1).answer).toBe('Film a')
    expect(field('Réponse').value).toBe('Film a')
  })

  it('fermer garde la saisie ; les flèches passent au son d’à côté', async () => {
    await open([done('a'), done('b')])
    click('Modifier Film a')
    type('Année', '1979')
    fireEvent.keyDown(document.body, { key: 'ArrowDown' })
    await waitFor(() => expect(field('Réponse').value).toBe('Film b'))
    expect(written()[0]).toMatchObject({ id: 'a', fields: { year: '1979' }, tags: ['Avant 1980'] })
    fireEvent.keyDown(document.body, { key: 'Escape' })
    expect(screen.queryByTestId('sheet')).toBeNull()
  })

  it('un refus du serveur garde la saisie, même la fiche fermée', async () => {
    service.updateQuestion.mockRejectedValue(new Error('refusé'))
    await open([done('a'), done('b')])
    click('Modifier Film a')
    type('Réponse', 'Alien')
    await quit('Réponse')
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('refusé'))
    expect(field('Réponse').value).toBe('Alien')
  })

  it('modifié ailleurs : rien n’est écrasé, « Recharger » relit la banque', async () => {
    service.updateQuestion.mockRejectedValue(Object.assign(new Error('x'), { status: 409 }))
    await open([done('a')])
    click('Modifier Film a')
    type('Réponse', 'Alien')
    await quit('Réponse')
    service.getAllQuestions.mockResolvedValue([done('a', { answer: 'Autre' })])
    await undo(toast.error)
    await waitFor(() => expect(field('Réponse').value).toBe('Autre'))
  })

  it('une réponse vide ou un lien incomplet ne s’enregistre pas', async () => {
    await open([done('a')])
    click('Modifier Film a')
    type('Réponse', ' ')
    await quit('Réponse')
    expect(toast.error).toHaveBeenCalledTimes(1)
    type('Réponse', 'Alien')
    click('Volume et vidéo')
    type('Vidéo', 'https://youtu.be/abc')
    await quit('Vidéo')
    expect(toast.error).toHaveBeenLastCalledWith('Lien YouTube invalide.', expect.anything())
    expect(service.updateQuestion).not.toHaveBeenCalled()
  })

  it('une autre vidéo garde la fiche et relit durée et volume', async () => {
    getYouTubeInfo.mockResolvedValue({ duration: 180 })
    await open([done('a', { startTime: 30 })])
    click('Modifier Film a')
    click('Volume et vidéo')
    type('Vidéo', 'https://youtu.be/abcdefghijk')
    await act(async () => {})
    expect(screen.getByText('non mesuré')).toBeTruthy()
    await quit('Vidéo')
    await waitFor(() => expect(service.updateQuestion).toHaveBeenCalled())
    expect(written()[0]).toMatchObject({
      mediaUrl: 'https://www.youtube.com/watch?v=abcdefghijk',
      hint: 'x',
      startTime: 0,
      duration: 180,
    })
  })

  it('le volume se mesure, se règle, et revient au volume détecté', async () => {
    measureLoudness.mockResolvedValueOnce(-8.2)
    await open([done('a', { loudness: undefined })])
    click('Modifier Film a')
    await act(async () => {})
    click('Volume et vidéo')
    click('Mesurer le volume')
    expect(await screen.findByText('-8,2 dB')).toBeTruthy()
    expect(field('Volume').value).toBe('100')
    type('Volume', '40')
    click('Revenir au volume détecté')
    expect(field('Volume').value).toBe('100')
  })

  it('une suggestion n’est pas enregistrée tant qu’on ne la retient pas', async () => {
    suggest.mockResolvedValue({
      ai: 'off',
      suggestions: [{ answer: 'Film a', fields: { year: '1979' }, source: 'Wikidata' }],
    })
    const bank = [done('a', { fields: {}, tags: [] }), done('b', { fields: {}, tags: [] })]
    await open(bank, { list: 'gaps' })
    fireEvent.click(screen.getAllByRole('button', { name: /^Année, / })[0])
    await act(async () => {})
    click('Suggérer la réponse')
    await waitFor(() => expect(field('Année').value).toBe('1979'))
    expect(field('Année').closest('[data-mark]')?.getAttribute('data-mark')).toBe('new')
    await quit('Réponse')
    expect(service.updateQuestion).not.toHaveBeenCalled()
    click('Suivant')
    await waitFor(() => expect(field('Réponse').value).toBe('Film b'))
    expect(written()).toEqual([expect.objectContaining({ id: 'a', fields: { year: '1979' } })])
  })
})

describe('Les listes à traiter', () => {
  it('« À compléter » dit ce qui manque, et n’est là que s’il y en a', async () => {
    const first = await open([done('a')])
    expect(rail(/À compléter/)).toBeNull()
    first.unmount()
    await open([done('a'), q('b'), done('c', { hint: '' })])
    fireEvent.click(rail(/^À compléter/)!)
    expect(names()).toEqual(['Film b', 'Film c'])
    click(/^Année 1/)
    expect(names()).toEqual(['Film b'])
  })

  it('« À vérifier » : le plus signalé d’abord ; « C’est bon » passe au suivant', async () => {
    clearLinkIssue.mockResolvedValue(undefined)
    const flagged = (key: string, flags: number) => ({ key, status: 'ok', flags }) as LinkIssue
    issues.mockResolvedValue({ a: flagged('a', 1), b: flagged('b', 3) })
    await open([done('a'), done('b'), done('c')])
    fireEvent.click(rail(/^À vérifier/)!)
    expect(names()).toEqual(['Film b', 'Film a'])
    expect(within(screen.getByTestId('sheet')).getByText('Signalé par 3 joueurs')).toBeTruthy()
    click('C’est bon')
    await waitFor(() => expect(field('Réponse').value).toBe('Film a'))
    expect(clearLinkIssue.mock.calls).toEqual([['b']])
  })
})

describe('Plusieurs sons à la fois', () => {
  it('les range dans un thème, et « Annuler » les y remet', async () => {
    await open([done('a'), done('b'), done('c')])
    for (const name of ['Choisir Film a', 'Choisir Film b']) {
      fireEvent.click(screen.getByLabelText(name))
    }
    expect(screen.getByText('2 choisis')).toBeTruthy()
    fireEvent.change(screen.getByLabelText('Thème des sons choisis'), { target: { value: 'jeux' } })
    await waitFor(() => expect(toast.success).toHaveBeenCalled())
    expect(written().map(({ id, category }) => [id, category])).toEqual([
      ['a', 'jeux'],
      ['b', 'jeux'],
    ])
    await undo()
    await waitFor(() => expect(written()).toHaveLength(4))
    expect(
      written()
        .slice(2)
        .every(({ category }) => category === 'films')
    ).toBe(true)
  })

  it('les supprime ; « Annuler » les ressort de la corbeille', async () => {
    vi.mocked(restoreFromTrash).mockImplementation(async (id) => done(id))
    await open([done('a'), done('b'), done('c')])
    fireEvent.click(screen.getByLabelText('Choisir Film a'))
    fireEvent.click(screen.getByLabelText('Choisir Film b'))
    click('Supprimer')
    await waitFor(() => expect(names()).toEqual(['Film c']))
    expect(service.deleteQuestion.mock.calls).toEqual([['a'], ['b']])
    await undo(toast)
    await waitFor(() => expect(names()).toEqual(['Film a', 'Film b', 'Film c']))
  })
})

describe('Importer', () => {
  it('charge une playlist sans les vidéos déjà là, et n’ajoute que ce qui est complet', async () => {
    const found = ['a', 'n1', 'n2'].map((id) => ({
      videoId: video(id),
      videoUrl: `https://www.youtube.com/watch?v=${video(id)}`,
      title: `Vidéo ${id}`,
      thumbnailUrl: '',
    }))
    getPlaylistVideos.mockResolvedValue(found)
    await open([done('a')], { list: 'imports' })
    type('Lien d’une vidéo ou d’une playlist', 'https://www.youtube.com/playlist?list=PL1234567890')
    click('Charger')
    await waitFor(() => expect(names()).toEqual(['Sans réponse', 'Sans réponse']))
    fireEvent.click(screen.getAllByRole('button', { name: /^Écouter Vidéo n1/ })[0])
    await act(async () => {})
    type('Réponse', 'Alien')
    fireEvent.change(screen.getByLabelText('Thème'), { target: { value: 'films' } })
    fireEvent.click(within(screen.getByTestId('sheet')).getByRole('button', { name: 'Ajouter' }))
    await waitFor(() => expect(service.addQuestion).toHaveBeenCalledTimes(1))
    expect(service.addQuestion.mock.calls[0][0]).toMatchObject({
      answer: 'Alien',
      category: 'films',
    })
    await waitFor(() => expect(names()).toEqual(['Sans réponse']))
  })
})
