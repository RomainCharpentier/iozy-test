/**
 * L'import (cases nommées, réponses proposées, échec partiel) et la gestion des thèmes
 */
import { vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router-dom'
import type { Question } from '@/types'

const { getPlaylistVideos } = vi.hoisted(() => ({
  getPlaylistVideos: vi.fn(),
}))

vi.mock('@/services/categoryService', () => ({
  loadCategories: vi.fn().mockResolvedValue([{ id: 'anime', name: 'Anime', emoji: '📺' }]),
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
  isYouTubePlaylistUrl: () => true,
  isValidUrlFormat: () => true,
  getPlaylistVideos,
  getYouTubeThumbnailUrl: () => '',
  extractYouTubeId: vi.fn(() => null),
  getYouTubeMetadata: vi.fn().mockResolvedValue(null),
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
  soundManager: { playClick: vi.fn(), setEnabled: vi.fn(), setVolume: vi.fn() },
}))

vi.mock('sonner', () => ({
  toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }),
}))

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

    expect(await screen.findByRole('checkbox', { name: 'Importer « Générique A »' })).toBeTruthy()
    expect(await screen.findByRole('checkbox', { name: 'Importer « Générique B »' })).toBeTruthy()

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
      expect(screen.getAllByRole('checkbox', { name: /^Importer/ })).toHaveLength(1)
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
    render(<CategoryManager onBack={vi.fn()} />)
    fireEvent.click(await screen.findByRole('button', { name: /Modifier/ }))
    fireEvent.change(screen.getByDisplayValue('Anime'), { target: { value: 'Dessins' } })
    fireEvent.submit(screen.getByDisplayValue('Dessins').closest('form') as HTMLFormElement)
    await vi.waitFor(() =>
      expect(service.updateCategory).toHaveBeenCalledWith('anime', { name: 'Dessins', emoji: '📺' })
    )
    expect(service.createCategory).not.toHaveBeenCalled()
  })

  it('un thème ne peut pas prendre le nom d’un autre, renommé ou non', async () => {
    const service = await import('@/services/categoryService')
    // Renommé : son identifiant n'est plus tiré de son nom
    vi.mocked(service.loadCategories).mockResolvedValueOnce([
      { id: 'films', name: 'Cinéma', emoji: '🎬' },
    ])
    render(<CategoryManager onBack={vi.fn()} />)
    fireEvent.click(await screen.findByRole('button', { name: /Ajouter|Nouvelle|Créer/ }))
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
