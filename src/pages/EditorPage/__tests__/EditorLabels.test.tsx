/**
 * L'import (cases nommées, réponses proposées, échec partiel) et la gestion des thèmes
 */
import { vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router-dom'
import type { Question } from '@/types'

const { getPlaylistVideos, getYouTubeMetadata, isYouTubePlaylistUrl } = vi.hoisted(() => ({
  getPlaylistVideos: vi.fn(),
  getYouTubeMetadata: vi.fn(),
  isYouTubePlaylistUrl: vi.fn(),
}))

vi.mock('@/services/categoryService', () => ({
  loadCategories: vi.fn().mockResolvedValue([{ id: 'anime', name: 'Anime' }]),
  createCategory: vi.fn(),
  deleteCategory: vi.fn(),
  updateCategory: vi.fn().mockResolvedValue({}),
}))

vi.mock('@/services/questionService', () => ({
  QuestionService: {
    getAllQuestions: vi.fn().mockResolvedValue([]),
    saveQuestions: vi.fn(),
    addQuestion: vi.fn(),
    isConflict: () => false,
  },
}))

vi.mock('@/utils/youtube', () => ({
  isYouTubeUrl: () => true,
  isYouTubePlaylistUrl,
  isValidUrlFormat: () => true,
  getPlaylistVideos,
  getYouTubeThumbnailUrl: () => '',
  extractYouTubeId: vi.fn(() => null),
  getYouTubeMetadata,
  getYouTubeInfo: vi.fn().mockResolvedValue({ duration: 90, loudness: -2.5 }),
  extractYouTubeStartTime: () => null,
  looksStill: () => false,
}))

const { proposeAnswers } = vi.hoisted(() => ({ proposeAnswers: vi.fn() }))
vi.mock('@/services/extractService', () => ({
  proposeAnswers,
  isConfidentProposal: (p: { source: string }) => p.source !== 'IA',
}))

vi.mock('@/services/suggestionService', () => ({
  suggestionService: { hasAi: vi.fn().mockResolvedValue(false), suggest: vi.fn() },
}))

vi.mock('@/utils/sounds', () => ({
  soundManager: { play: vi.fn(), playIfQuiet: vi.fn(), setEnabled: vi.fn(), setVolume: vi.fn() },
}))

vi.mock('sonner', () => ({
  toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }),
}))

import { suggestionService } from '@/services/suggestionService'
import VideoImportPage from '@/pages/EditorPage/VideoImportPage'
import CategoryManager from '@/pages/EditorPage/CategoryManager'

const question: Question = {
  id: 'a',
  category: 'anime',
  type: 'video',
  mediaUrl: 'https://example.com/a',
  answer: 'Réponse A',
}

describe("Libellés de l'éditeur", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(suggestionService.hasAi).mockResolvedValue(false)
    isYouTubePlaylistUrl.mockReturnValue(true)
    getYouTubeMetadata.mockResolvedValue(null)
    proposeAnswers.mockResolvedValue([])
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  it('nomme chaque case de playlist avec le titre de sa vidéo', async () => {
    getPlaylistVideos.mockResolvedValue([
      {
        videoId: 'v1',
        videoUrl: 'https://example.com/v1',
        title: 'Générique A',
        thumbnailUrl: 'https://example.com/v1.jpg',
      },
      {
        videoId: 'v2',
        videoUrl: 'https://example.com/v2',
        title: 'Générique B',
        thumbnailUrl: 'https://example.com/v2.jpg',
      },
    ])
    render(
      <MemoryRouter>
        <VideoImportPage />
      </MemoryRouter>
    )

    fireEvent.change(screen.getByLabelText("Lien d'une vidéo ou d'une playlist"), {
      target: { value: 'https://example.com/playlist' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Charger' }))

    expect(await screen.findByRole('switch', { name: 'Importer « Générique A »' })).toBeTruthy()
    expect(await screen.findByRole('switch', { name: 'Importer « Générique B »' })).toBeTruthy()

    expect(
      screen.getByRole('group', { name: 'Thème' }).querySelector('button[aria-pressed="false"]')
    ).toBeTruthy()
    // Un clic sur une vidéo ouvre sa fiche
    fireEvent.click(screen.getByRole('button', { name: /Générique B/ }))
    expect(screen.getByRole('region', { name: 'Générique B' })).toBeTruthy()
  })

  it('les propositions remplissent les réponses vides, l’IA reste à confirmer', async () => {
    getPlaylistVideos.mockResolvedValue(
      ['v1', 'v2', 'v3'].map((id) => ({ videoId: id, videoUrl: id, title: id, thumbnailUrl: '' }))
    )
    proposeAnswers.mockResolvedValue([
      { answer: 'Naruto', source: 'AniList' },
      { answer: 'Bleach', source: 'IA' },
      null,
    ])
    render(
      <MemoryRouter>
        <VideoImportPage />
      </MemoryRouter>
    )
    fireEvent.change(screen.getByLabelText("Lien d'une vidéo ou d'une playlist"), {
      target: { value: 'https://example.com/playlist' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Charger' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Anime' }))
    expect((await screen.findByRole('button', { name: /Naruto/ })).textContent).toContain('Sûr')
    expect(screen.getByRole('button', { name: /Bleach/ }).textContent).toContain('À confirmer')
    expect(screen.getByRole('button', { name: /v3/ }).textContent).toContain('À compléter')
    expect(proposeAnswers).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('button', { name: 'Ajouter 2 extraits' })).toBeTruthy()
  })

  const load = () => {
    render(
      <MemoryRouter>
        <VideoImportPage />
      </MemoryRouter>
    )
    fireEvent.change(screen.getByLabelText("Lien d'une vidéo ou d'une playlist"), {
      target: { value: 'https://example.com/x' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Charger' }))
  }
  const pressed = () =>
    screen.getByRole('button', { name: 'Anime' }).getAttribute('aria-pressed') === 'true'

  it('avec l’IA, une vidéo arrive avec sa réponse et son thème, en un seul appel', async () => {
    vi.mocked(suggestionService.hasAi).mockResolvedValue(true)
    vi.mocked(suggestionService.suggest).mockResolvedValue({
      query: '',
      kind: 'other',
      ai: 'used',
      suggestions: [{ answer: 'Naruto', source: 'IA', category: 'anime' }],
    })
    isYouTubePlaylistUrl.mockReturnValue(false)
    getYouTubeMetadata.mockResolvedValue({ videoId: 'v', title: 'Blue Bird', thumbnailUrl: '' })
    load()
    await vi.waitFor(() => expect(pressed()).toBe(true))
    expect((screen.getByLabelText('Réponse') as HTMLInputElement).value).toBe('Naruto')
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(suggestionService.suggest).toHaveBeenCalledExactlyOnceWith('Blue Bird', [], '')
  })

  it('avec l’IA, une playlist prend le thème qui revient le plus, sans rien renvoyer', async () => {
    vi.mocked(suggestionService.hasAi).mockResolvedValue(true)
    getPlaylistVideos.mockResolvedValue(
      ['v1', 'v2'].map((id) => ({ videoId: id, videoUrl: id, title: id, thumbnailUrl: '' }))
    )
    proposeAnswers.mockResolvedValue([{ answer: 'Naruto', source: 'IA', category: 'anime' }, null])
    load()
    // Rien ne part (ni ne se paie) avant le clic
    const fill = (await screen.findAllByRole('button', { name: 'Remplir avec l’IA' }))[0]
    expect(proposeAnswers).not.toHaveBeenCalled()
    fireEvent.click(fill)
    await vi.waitFor(() => expect(pressed()).toBe(true))
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(proposeAnswers).toHaveBeenCalledExactlyOnceWith(['v1', 'v2'], [])
    // Redemander n'envoie que la vidéo restée vide
    fireEvent.click(fill)
    await vi.waitFor(() => expect(proposeAnswers).toHaveBeenCalledTimes(2))
    expect(proposeAnswers).toHaveBeenLastCalledWith(['v2'], ['anime'])
  })

  it('import interrompu : ce qui a échoué reste à l’écran, réponse comprise', async () => {
    const { QuestionService } = await import('@/services/questionService')
    vi.mocked(QuestionService.addQuestion)
      .mockResolvedValueOnce(question)
      .mockRejectedValueOnce(new Error('réseau coupé'))
    const video = (n: string) => ({
      videoId: n,
      videoUrl: `https://example.com/${n}`,
      title: `Générique ${n}`,
      thumbnailUrl: '',
    })
    getPlaylistVideos.mockResolvedValue([video('v1'), video('v2')])
    render(
      <MemoryRouter>
        <VideoImportPage />
        <LocationProbe />
      </MemoryRouter>
    )
    fireEvent.change(screen.getByLabelText("Lien d'une vidéo ou d'une playlist"), {
      target: { value: 'https://example.com/playlist' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Charger' }))
    const answer = () => screen.getByLabelText('Réponse') as HTMLInputElement
    fireEvent.click(await screen.findByRole('button', { name: 'Anime' }))
    fireEvent.change(answer(), { target: { value: 'Un' } })
    fireEvent.click(screen.getByRole('button', { name: /Générique v2/ }))
    fireEvent.change(answer(), { target: { value: 'Deux' } })
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter 2 extraits' }))
    await vi.waitFor(() =>
      expect(screen.getAllByRole('switch', { name: /^Importer/ })).toHaveLength(1)
    )
    expect(answer().value).toBe('Deux')
    // Le volume mesuré part avec l'extrait
    expect(vi.mocked(QuestionService.addQuestion).mock.calls[0][0]).toMatchObject({
      duration: 90,
      loudness: -2.5,
    })
    expect(screen.getByTestId('probe').textContent).toBe('/')
  })

  it('renommer un thème garde son identifiant : ses extraits ne bougent pas', async () => {
    const service = await import('@/services/categoryService')
    render(<CategoryManager />, { wrapper: MemoryRouter })
    fireEvent.click(await screen.findByRole('button', { name: /Modifier/ }))
    fireEvent.change(screen.getByDisplayValue('Anime'), { target: { value: 'Dessins' } })
    fireEvent.submit(screen.getByDisplayValue('Dessins').closest('form') as HTMLFormElement)
    await vi.waitFor(() =>
      expect(service.updateCategory).toHaveBeenCalledWith('anime', { name: 'Dessins', group: '' })
    )
    expect(service.createCategory).not.toHaveBeenCalled()
  })

  it('range les thèmes dans les univers du jeu', async () => {
    const service = await import('@/services/categoryService')
    vi.mocked(service.loadCategories).mockResolvedValueOnce([
      { id: 'series', name: 'Séries TV' },
      { id: 'manga', name: 'Mangas' },
      { id: 'films', name: 'Films' },
    ])
    render(<CategoryManager />, { wrapper: MemoryRouter })
    const group = await screen.findByRole('region', { name: 'Films et séries' })
    expect([...group.querySelectorAll('li')].map((li) => li.textContent)).toEqual([
      'Films',
      'Séries TV',
    ])
    expect(screen.getByRole('region', { name: 'Mangas' })).toBeTruthy()
  })

  it('« Ajouter un thème » s’ouvre vide, même après une fiche ouverte', async () => {
    render(<CategoryManager />, { wrapper: MemoryRouter })
    fireEvent.click(await screen.findByRole('button', { name: /Modifier/ }))
    expect(screen.getByDisplayValue('Anime')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Fermer' }))
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter un thème' }))
    expect((screen.getByLabelText(/Nom du thème/) as HTMLInputElement).value).toBe('')
  })

  it('un thème vide part tout de suite ; avec des extraits, il se confirme', async () => {
    const service = await import('@/services/categoryService')
    vi.mocked(service.deleteCategory)
      .mockResolvedValueOnce({ count: 12, shared: 1 })
      .mockResolvedValue(null)
    render(<CategoryManager />, { wrapper: MemoryRouter })
    const remove = () => screen.findByRole('button', { name: 'Supprimer « Anime »' })
    fireEvent.click(await remove())
    expect(
      await screen.findByText(
        '12 extraits supprimés avec lui. 1 extrait gardé dans un autre thème.'
      )
    ).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Supprimer' }))
    await vi.waitFor(() => expect(service.deleteCategory).toHaveBeenLastCalledWith('anime', true))
    fireEvent.click(await remove())
    await vi.waitFor(() => expect(service.deleteCategory).toHaveBeenCalledTimes(3))
    expect(service.deleteCategory).toHaveBeenLastCalledWith('anime', false)
    expect(screen.queryByText(/supprimés avec lui/)).toBeNull()
  })

  it('un thème s’ajoute dans un groupe, et en change', async () => {
    const service = await import('@/services/categoryService')
    const themes = [
      { id: 'chansons', name: 'Chansons' },
      { id: 'films', name: 'Films' },
    ]
    // À l'ouverture, puis après chaque enregistrement
    for (let i = 0; i < 3; i++) vi.mocked(service.loadCategories).mockResolvedValueOnce(themes)
    render(<CategoryManager />, { wrapper: MemoryRouter })
    fireEvent.click(
      await screen.findByRole('button', { name: 'Ajouter un thème dans « Musique »' })
    )
    const name = () => screen.getByLabelText(/Nom du thème/)
    fireEvent.change(name(), { target: { value: 'Rap français' } })
    fireEvent.submit(name().closest('form') as HTMLFormElement)
    await vi.waitFor(() =>
      expect(service.createCategory).toHaveBeenCalledWith({
        id: 'musique-rap-francais',
        name: 'Rap français',
        group: 'musique',
      })
    )
    fireEvent.click(await screen.findByRole('button', { name: 'Modifier « Films »' }))
    const chip = (label: string) => screen.getByRole('button', { name: label })
    expect(chip('Films et séries').getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(chip('À part'))
    fireEvent.submit(name().closest('form') as HTMLFormElement)
    await vi.waitFor(() =>
      expect(service.updateCategory).toHaveBeenCalledWith('films', { name: 'Films', group: '' })
    )
    await vi.waitFor(() => expect(service.loadCategories).toHaveBeenCalledTimes(3))
  })

  it('un thème ne peut pas prendre le nom d’un autre, renommé ou non', async () => {
    const service = await import('@/services/categoryService')
    // Renommé : son identifiant n'est plus tiré de son nom
    vi.mocked(service.loadCategories).mockResolvedValueOnce([{ id: 'films', name: 'Cinéma' }])
    render(<CategoryManager />, { wrapper: MemoryRouter })
    fireEvent.click(await screen.findByRole('button', { name: 'Ajouter un thème' }))
    const name = document.querySelector('form input') as HTMLInputElement
    fireEvent.change(name, { target: { value: 'cinéma' } })
    fireEvent.submit(name.closest('form') as HTMLFormElement)
    const { toast } = await import('sonner')
    await vi.waitFor(() => expect(toast.error).toHaveBeenCalled())
    expect(service.createCategory).not.toHaveBeenCalled()
  })
})

function LocationProbe() {
  const location = useLocation()
  return <p data-testid="probe">{location.pathname + location.search}</p>
}
