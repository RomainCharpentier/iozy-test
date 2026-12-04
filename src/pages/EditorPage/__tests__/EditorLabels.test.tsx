/**
 * Tests d'accessibilité de l'éditeur : chaque case de playlist porte le titre de sa vidéo,
 * et les libellés « Catégories » nomment bien le groupe de choix qu'ils annoncent
 */
import { vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import type { Question } from '@/types'

const { getPlaylistVideos } = vi.hoisted(() => ({
  getPlaylistVideos: vi.fn(),
}))

vi.mock('@/services/categoryService', () => ({
  loadCategories: vi.fn().mockResolvedValue([{ id: 'anime', name: 'Anime', emoji: '📺' }]),
}))

vi.mock('@/services/questionService', () => ({
  QuestionService: { getAllQuestions: vi.fn(), saveQuestions: vi.fn() },
}))

vi.mock('@/utils/youtube', () => ({
  isYouTubeUrl: () => true,
  isYouTubePlaylistUrl: () => true,
  isValidUrlFormat: () => true,
  getPlaylistVideos,
  getYouTubeThumbnailFromUrl: () => null,
  extractYouTubeId: vi.fn(() => null),
  getYouTubeMetadata: vi.fn().mockResolvedValue(null),
  getYouTubeDuration: vi.fn().mockResolvedValue(null),
  extractYouTubeStartTime: () => null,
}))

vi.mock('sonner', () => ({
  toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }),
}))

import VideoImportPage from '@/pages/EditorPage/VideoImportPage'
import QuestionEditor from '@/pages/EditorPage/QuestionEditor'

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

    const group = screen.getByRole('group', { name: 'Catégories (pour toutes les vidéos)' })
    expect(group.querySelector('button[aria-pressed="false"]')).toBeTruthy()
    // Chaque vidéo a ses champs nommés, sans mode d'édition à ouvrir
    expect(screen.getAllByLabelText('Réponse')).toHaveLength(2)
    expect(screen.getAllByLabelText("Début de l'extrait")).toHaveLength(2)
  })

  it('« Modifier » ouvre la même page que l’ajout, avec les champs de la question', async () => {
    const { QuestionService } = await import('@/services/questionService')
    vi.mocked(QuestionService.getAllQuestions).mockResolvedValue([
      { ...question, hint: 'Un indice', startTime: 30, endTime: 95 },
    ])
    ;(QuestionService as unknown as Record<string, unknown>).updateQuestion = vi
      .fn()
      .mockResolvedValue({})
    const youtube = await import('@/utils/youtube')
    vi.mocked(youtube.extractYouTubeId).mockReturnValue('abc')

    render(
      <MemoryRouter initialEntries={['/editor/import-video?edit=a']}>
        <VideoImportPage />
      </MemoryRouter>
    )

    expect(await screen.findByRole('heading', { name: 'Modifier la question' })).toBeTruthy()
    // Pas de champ de lien : la vidéo est celle de la question
    expect(screen.queryByLabelText("Lien d'une vidéo ou d'une playlist")).toBeNull()
    expect(
      ((await screen.findByLabelText(/Titre de l’œuvre|Réponse/)) as HTMLInputElement).value
    ).toBe('Réponse A')
    expect((screen.getByLabelText(/Indice/) as HTMLInputElement).value).toBe('Un indice')
    expect((screen.getByLabelText("Début de l'extrait") as HTMLInputElement).value).toBe('0:30')
    expect((screen.getByLabelText(/Fin de l'extrait/) as HTMLInputElement).value).toBe('1:35')
    const group = screen.getByRole('group', { name: 'Catégorie' })
    expect(group.querySelector('button[aria-pressed="true"]')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))
    await vi.waitFor(() =>
      expect(
        (QuestionService as unknown as { updateQuestion: ReturnType<typeof vi.fn> }).updateQuestion
      ).toHaveBeenCalledWith(
        'a',
        expect.objectContaining({ id: 'a', answer: 'Réponse A', startTime: 30, endTime: 95 })
      )
    )
  })

  it('dans la liste, « Modifier » mène à la page de modification de la question', async () => {
    render(
      <MemoryRouter>
        <Routes>
          <Route
            path="/"
            element={<QuestionEditor questions={[question]} onSave={vi.fn()} onClose={vi.fn()} />}
          />
          <Route path="/editeur/importer" element={<LocationProbe />} />
        </Routes>
      </MemoryRouter>
    )
    fireEvent.click(await screen.findByTitle('Modifier'))
    expect((await screen.findByTestId('probe')).textContent).toBe('/editeur/importer?edit=a')
  })
})

function LocationProbe() {
  const location = useLocation()
  return <p data-testid="probe">{location.pathname + location.search}</p>
}
