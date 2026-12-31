/**
 * L'éditeur : la liste (thème, recherche, filtres, rendu progressif) et la fiche ouverte
 * (enregistrer, suivant, saisie protégée).
 */
import { vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import type { Question } from '@/types'

vi.mock('@/services/categoryService', () => ({
  loadCategories: vi.fn().mockResolvedValue([
    { id: 'animes', name: 'Animes', emoji: '🎌' },
    { id: 'films', name: 'Films', emoji: '🎬' },
    { id: 'jeux', name: 'Jeux vidéo', emoji: '🎮' },
  ]),
}))

vi.mock('@/services/questionService', () => ({
  QuestionService: { updateQuestion: vi.fn(), isConflict: () => false },
}))

vi.mock('@/utils/sounds', () => ({
  soundManager: { play: vi.fn(), playIfQuiet: vi.fn(), setEnabled: vi.fn(), setVolume: vi.fn() },
}))

vi.mock('sonner', () => ({
  toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }),
}))

const { getYouTubeInfo, getYouTubeMetadata, measureLoudness } = vi.hoisted(() => ({
  getYouTubeInfo: vi.fn(),
  getYouTubeMetadata: vi.fn(),
  measureLoudness: vi.fn(),
}))
vi.mock('@/lib/media/measureLoudness', () => ({
  canMeasureLoudness: () => true,
  measureLoudness,
}))
vi.mock('@/utils/youtube', async (original) => ({
  ...(await original<typeof import('@/utils/youtube')>()),
  getYouTubeInfo,
  getYouTubeMetadata,
}))

import { toast } from 'sonner'
import { QuestionService } from '@/services/questionService'
import { loadCategories } from '@/services/categoryService'
import QuestionEditor, { forgetEditorView } from '@/pages/EditorPage/QuestionEditor'

beforeEach(() => {
  forgetEditorView()
  vi.clearAllMocks()
  getYouTubeMetadata.mockResolvedValue(null)
  getYouTubeInfo.mockResolvedValue({})
})

const q = (id: string, category: string): Question => ({
  id,
  category,
  type: 'video',
  mediaUrl: `https://example.com/${id}`,
  answer: `Réponse ${id}`,
})

const QUESTIONS = [q('a1', 'animes'), q('a2', 'animes'), q('f1', 'films')]

function renderEditor(questions = QUESTIONS, entry = '/editeur') {
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <QuestionEditor questions={questions} />
    </MemoryRouter>
  )
}

const list = () => within(screen.getByTestId('extract-list'))
const rows = () => list().getAllByRole('button')
const theme = () => screen.getByLabelText('Thème', { selector: 'select' }) as HTMLSelectElement
const search = () => screen.getByLabelText('Chercher un extrait') as HTMLInputElement
const pickTheme = async (id: string, name: string) => {
  await within(theme()).findByRole('option', { name })
  fireEvent.change(theme(), { target: { value: id } })
}

describe('Le crayon de la Bibliothèque', () => {
  const video = (id: string, startTime?: number): Question => ({
    ...q(id, 'animes'),
    mediaUrl: 'https://www.youtube.com/watch?v=abcdefghijk',
    startTime,
  })
  const bank = [q('a1', 'animes'), video('v1'), video('v2', 30)]
  const sheet = (id: string) => screen.findByRole('region', { name: `Extrait « Réponse ${id} »` })

  it('ouvre la fiche du son : sa vidéo et son début', async () => {
    renderEditor(bank, '/editeur?video=abcdefghijk&debut=30')
    expect(await sheet('v2')).toBeTruthy()
    expect(search().value).toBe('Réponse v2')
  })

  it('un son parti entre-temps le dit', async () => {
    renderEditor(bank, '/editeur?video=abcdefghijk&debut=99')
    expect(await sheet('a1')).toBeTruthy()
    expect(toast.error).toHaveBeenCalledWith('Cet extrait n’est plus dans la banque.')
  })

  it('une saisie en cours n’est pas perdue sans accord', async () => {
    const first = renderEditor(bank)
    fireEvent.change(await screen.findByDisplayValue('Réponse a1'), {
      target: { value: 'Brouillon' },
    })
    first.unmount()
    renderEditor(bank, '/editeur?video=abcdefghijk&debut=0')
    expect(await screen.findByDisplayValue('Brouillon')).toBeTruthy()
    fireEvent.click(await screen.findByRole('button', { name: 'Abandonner' }))
    expect(await sheet('v1')).toBeTruthy()
  })
})

describe("Liste de l'éditeur", () => {
  it('filtre par thème, avec le nombre de ses extraits', async () => {
    renderEditor()
    expect(rows()).toHaveLength(3)
    await pickTheme('films', 'Films')
    expect(rows()).toHaveLength(1)
    expect(screen.getByRole('button', { name: /^Tout/ }).textContent).toContain('1')
  })

  it('« À compléter » ne garde que les extraits à qui il manque quelque chose', async () => {
    renderEditor([q('a1', 'films'), { ...q('f1', 'films'), hint: 'x', tags: ['Années 90'] }])
    fireEvent.click(await screen.findByRole('button', { name: /À compléter 1/ }))
    expect(rows().map((r) => r.textContent)).toEqual([expect.stringContaining('Réponse a1')])
  })

  it('trouve sans les accents', () => {
    renderEditor([{ ...q('p', 'films'), answer: 'Amélie Poulain' }, q('f1', 'films')])
    fireEvent.change(search(), { target: { value: 'amelie' } })
    expect(rows()).toHaveLength(1)
    expect(list().getByText('Amélie Poulain')).toBeTruthy()
  })

  it('une grande banque arrive par morceaux, en défilant', () => {
    renderEditor(Array.from({ length: 200 }, (_, i) => q(`n${i}`, 'films')))
    expect(rows()).toHaveLength(60)
    fireEvent.scroll(screen.getByTestId('extract-list'))
    expect(rows()).toHaveLength(120)
  })

  it('garde recherche, thème et extrait ouvert au retour', async () => {
    const view = renderEditor()
    await pickTheme('animes', 'Animes')
    fireEvent.change(search(), { target: { value: 'réponse' } })
    fireEvent.click(list().getByText('Réponse a2'))
    view.unmount()
    renderEditor()
    expect(search().value).toBe('réponse')
    expect(screen.getByRole('heading', { name: 'Réponse a2' })).toBeTruthy()
    await waitFor(() => expect(theme().value).toBe('animes'))
  })

  it('revient à tous les thèmes si celui retenu a été supprimé', async () => {
    const view = renderEditor()
    await pickTheme('films', 'Films')
    view.unmount()
    vi.mocked(loadCategories).mockResolvedValueOnce([{ id: 'animes', name: 'Animes', emoji: '🎌' }])
    renderEditor([q('a1', 'animes')])
    await waitFor(() => expect(theme().value).toBe('all'))
    expect(list().getByText('Réponse a1')).toBeTruthy()
  })

  it('ne demande à YouTube que le titre de l’extrait ouvert', async () => {
    renderEditor(
      Array.from({ length: 30 }, (_, i) => ({
        ...q(`y${i}`, 'films'),
        mediaUrl: `https://www.youtube.com/watch?v=abcdefghi${String(i).padStart(2, '0')}`,
      }))
    )
    await waitFor(() => expect(getYouTubeMetadata).toHaveBeenCalledTimes(1))
  })
})

describe("Fiche de l'éditeur", () => {
  const answer = () => screen.getByLabelText('Réponse') as HTMLInputElement

  it('« Enregistrer et suivant » enregistre puis ouvre l’extrait d’après', async () => {
    vi.mocked(QuestionService.updateQuestion).mockImplementation(async (_key, saved) => saved)
    renderEditor()
    fireEvent.change(answer(), { target: { value: 'Naruto' } })
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer et suivant' }))
    await waitFor(() => expect(answer().value).toBe('Réponse a2'))
    expect(QuestionService.updateQuestion).toHaveBeenCalledExactlyOnceWith(
      'a1',
      expect.objectContaining({ id: 'a1', answer: 'Naruto' })
    )
    expect(list().getByText('Naruto')).toBeTruthy()
  })

  it('sans modification, « Enregistrer et suivant » n’écrit rien', async () => {
    renderEditor()
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer et suivant' }))
    await waitFor(() => expect(answer().value).toBe('Réponse a2'))
    expect(QuestionService.updateQuestion).not.toHaveBeenCalled()
  })

  it('le volume part de la mesure, se règle, et revient au volume détecté', async () => {
    vi.mocked(QuestionService.updateQuestion).mockImplementation(async (_key, saved) => saved)
    renderEditor([{ ...q('a1', 'films'), loudness: 2 }])
    const volume = () => screen.getByLabelText('Volume') as HTMLInputElement
    const reset = () =>
      screen.getByRole('button', { name: 'Revenir au volume détecté' }) as HTMLButtonElement
    expect(volume().value).toBe('63')
    expect(reset().disabled).toBe(true)
    fireEvent.change(volume(), { target: { value: '40' } })
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))
    await waitFor(() =>
      expect(QuestionService.updateQuestion).toHaveBeenCalledWith(
        'a1',
        expect.objectContaining({ volume: 40, loudness: 2 })
      )
    )
    fireEvent.click(reset())
    expect(volume().value).toBe('63')
  })

  it('un extrait sans mesure se mesure d’un clic, et un échec se dit', async () => {
    const { toast } = await import('sonner')
    renderEditor([{ ...q('a1', 'films'), mediaUrl: 'https://www.youtube.com/watch?v=abcdefghijk' }])
    expect(screen.getByText('non mesuré')).toBeTruthy()
    const measure = () => screen.getByRole('button', { name: 'Mesurer le volume' })
    // Partage de l'onglet refusé : rien à dire
    measureLoudness.mockRejectedValueOnce(new DOMException('', 'NotAllowedError'))
    fireEvent.click(measure())
    await waitFor(() => expect((measure() as HTMLButtonElement).disabled).toBe(false))
    expect(toast.error).not.toHaveBeenCalled()
    measureLoudness.mockRejectedValueOnce(new Error('sans son'))
    fireEvent.click(measure())
    await waitFor(() => expect(toast.error).toHaveBeenCalled())
    await waitFor(() => expect((measure() as HTMLButtonElement).disabled).toBe(false))
    measureLoudness.mockResolvedValueOnce(-8.2)
    fireEvent.click(measure())
    expect(await screen.findByText('-8,2 dB')).toBeTruthy()
    expect(measureLoudness).toHaveBeenLastCalledWith('abcdefghijk', 0, undefined)
    expect((screen.getByLabelText('Volume') as HTMLInputElement).value).toBe('100')
  })

  it('change la vidéo : le reste de la fiche reste, la durée et l’image fixe se relisent', async () => {
    vi.mocked(QuestionService.updateQuestion).mockImplementation(async (_key, saved) => saved)
    getYouTubeMetadata.mockResolvedValue({ title: 'Titre (Official Audio)' })
    getYouTubeInfo.mockResolvedValue({ duration: 180 })
    renderEditor([{ ...q('a1', 'films'), hint: 'Indice', startTime: 30, loudness: 2 }])
    const video = () => screen.getByLabelText('Vidéo') as HTMLInputElement
    fireEvent.change(video(), { target: { value: 'https://youtu.be/abcdefghijk' } })
    expect(screen.getByText('non mesuré')).toBeTruthy()
    await waitFor(() =>
      expect((screen.getByLabelText('Image fixe') as HTMLInputElement).checked).toBe(true)
    )
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))
    await waitFor(() =>
      expect(QuestionService.updateQuestion).toHaveBeenCalledWith(
        'a1',
        expect.objectContaining({
          id: 'a1',
          mediaUrl: 'https://www.youtube.com/watch?v=abcdefghijk',
          hint: 'Indice',
          startTime: 0,
          duration: 180,
          still: true,
        })
      )
    )
    await waitFor(() => expect(video().value).toBe('https://www.youtube.com/watch?v=abcdefghijk'))
  })

  it('refuse un lien incomplet ou une vidéo introuvable', async () => {
    const { toast } = await import('sonner')
    renderEditor([q('a1', 'films')])
    const type = (value: string) =>
      fireEvent.change(screen.getByLabelText('Vidéo'), { target: { value } })
    type('https://youtu.be/abc')
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))
    expect(toast.error).toHaveBeenCalledWith('Lien YouTube invalide.')
    type('https://youtu.be/abcdefghijk')
    expect((await screen.findByRole('alert')).textContent).toMatch(/introuvable/)
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))
    await waitFor(() => expect(toast.error).toHaveBeenCalledTimes(2))
    expect(QuestionService.updateQuestion).not.toHaveBeenCalled()
  })

  it('l’année saisie remplace le choix de l’époque', () => {
    renderEditor([{ ...q('a1', 'films'), tags: ['Années 90'] }])
    expect(screen.getByRole('group', { name: 'Époque' })).toBeTruthy()
    fireEvent.change(screen.getByLabelText('Année'), { target: { value: '1994' } })
    expect(screen.queryByRole('group', { name: 'Époque' })).toBeNull()
  })

  it('un refus du serveur garde la saisie et l’extrait ouvert', async () => {
    vi.mocked(QuestionService.updateQuestion).mockRejectedValue(new Error('refusé'))
    renderEditor()
    fireEvent.change(answer(), { target: { value: 'Naruto' } })
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer et suivant' }))
    const { toast } = await import('sonner')
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('refusé'))
    expect(answer().value).toBe('Naruto')
  })

  it('prévient avant de perdre une saisie', async () => {
    renderEditor()
    fireEvent.change(answer(), { target: { value: 'Naruto' } })
    fireEvent.click(list().getByText('Réponse f1'))
    fireEvent.click(await screen.findByRole('button', { name: 'Garder' }))
    expect(answer().value).toBe('Naruto')

    fireEvent.click(list().getByText('Réponse f1'))
    fireEvent.click(await screen.findByRole('button', { name: 'Abandonner' }))
    expect(answer().value).toBe('Réponse f1')
  })

  it('les autres réponses s’ajoutent et se retirent en étiquettes', () => {
    renderEditor([{ ...q('a1', 'animes'), aliases: ['Un'] }])
    const input = screen.getByLabelText('Aussi accepté')
    fireEvent.change(input, { target: { value: 'Deux' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(screen.getByText('Deux')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /Retirer « Un »/ }))
    expect(screen.queryByText('Un')).toBeNull()
  })
})
