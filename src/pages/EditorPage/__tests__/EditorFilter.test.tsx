/**
 * Filtre de l'éditeur : les pastilles du haut (une par catégorie, avec son nombre de
 * questions) filtrent la liste ; recliquer la pastille active revient à « Toutes ».
 */
import { vi, beforeEach } from 'vitest'
import { act, render, screen, fireEvent, waitFor, within } from '@testing-library/react'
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
  QuestionService: { getAllQuestions: vi.fn(), saveQuestions: vi.fn() },
}))

vi.mock('sonner', () => ({
  toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }),
}))

const { getYouTubeMetadata } = vi.hoisted(() => ({ getYouTubeMetadata: vi.fn() }))
vi.mock('@/utils/youtube', async (original) => ({
  ...(await original<typeof import('@/utils/youtube')>()),
  getYouTubeMetadata,
}))

import { loadCategories } from '@/services/categoryService'
import QuestionEditor, { forgetEditorView } from '@/pages/EditorPage/QuestionEditor'

beforeEach(() => forgetEditorView())

const q = (id: string, category: string): Question => ({
  id,
  category,
  type: 'video',
  mediaUrl: `https://example.com/${id}`,
  answer: `Réponse ${id}`,
})

const QUESTIONS = [q('a1', 'animes'), q('a2', 'animes'), q('f1', 'films')]

function renderEditor(questions = QUESTIONS) {
  return render(
    <MemoryRouter>
      <QuestionEditor questions={questions} onSave={vi.fn()} />
    </MemoryRouter>
  )
}

const chip = (name: RegExp) =>
  within(screen.getByRole('group', { name: 'Filtrer par catégorie' })).getByRole('button', {
    name,
  })

describe("Filtre par catégorie de l'éditeur", () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  it('propose « Toutes » et les catégories non vides, avec leur nombre', async () => {
    renderEditor()
    await screen.findByRole('button', { name: /Animes/ })
    expect(chip(/Toutes/).getAttribute('aria-pressed')).toBe('true')
    expect(chip(/Toutes/).textContent).toContain('3')
    expect(chip(/Animes/).textContent).toContain('2')
    expect(chip(/Films/).textContent).toContain('1')
    expect(screen.queryByRole('button', { name: /Jeux vidéo/ })).toBeNull()
    // Plus de liste déroulante en doublon
    expect(screen.queryByRole('combobox')).toBeNull()
  })

  it('filtre la liste au clic, et revient à « Toutes » au second clic', async () => {
    renderEditor()
    const animes = await screen.findByRole('button', { name: /Animes/ })
    fireEvent.click(animes)
    expect(animes.getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByText(/2 questions/)).toBeTruthy()
    expect(screen.queryByText('Réponse f1')).toBeNull()

    fireEvent.click(animes)
    expect(chip(/Toutes/).getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByText(/3 questions/)).toBeTruthy()
  })
})

describe("Liste de l'éditeur", () => {
  const search = () => screen.getByPlaceholderText(/Rechercher/) as HTMLInputElement

  it('trouve sans les accents', async () => {
    renderEditor([{ ...q('p', 'films'), answer: 'Amélie Poulain' }, q('f1', 'films')])
    fireEvent.change(search(), { target: { value: 'amelie' } })
    await waitFor(() => expect(screen.queryByText('Réponse f1')).toBeNull())
    expect(screen.getByText('Amélie Poulain')).toBeTruthy()
  })

  it('garde recherche, thème et page au retour d’une modification', async () => {
    const many = Array.from({ length: 45 }, (_, i) => q(`n${i}`, 'films'))
    const view = renderEditor(many)
    fireEvent.click(await screen.findByRole('button', { name: /^Films/ }))
    fireEvent.change(search(), { target: { value: 'réponse' } })
    await waitFor(() => expect(screen.getByText(/45 questions/)).toBeTruthy())
    await act(() => new Promise((r) => setTimeout(r, 350)))
    fireEvent.click(screen.getByRole('button', { name: /Suivant/ }))
    view.unmount()
    renderEditor(many)
    expect(search().value).toBe('réponse')
    expect((await screen.findByRole('button', { name: /^Films/ })).ariaPressed).toBe('true')
    expect(screen.getByText('Page 2 sur 3')).toBeTruthy()
  })

  it('revient à « Toutes » si le thème retenu a été supprimé', async () => {
    const view = renderEditor()
    fireEvent.click(await screen.findByRole('button', { name: /^Films/ }))
    view.unmount()
    vi.mocked(loadCategories).mockResolvedValueOnce([{ id: 'animes', name: 'Animes', emoji: '🎌' }])
    renderEditor([q('a1', 'animes')])
    expect(await screen.findByText('Réponse a1')).toBeTruthy()
    expect(chip(/Toutes/).ariaPressed).toBe('true')
  })

  it('ne demande à YouTube que les titres de la page affichée', async () => {
    const youtube = Array.from({ length: 30 }, (_, i) => ({
      ...q(`y${i}`, 'films'),
      mediaUrl: `https://www.youtube.com/watch?v=abcdefghi${String(i).padStart(2, '0')}`,
    }))
    getYouTubeMetadata.mockResolvedValue({ title: 'Titre', thumbnailUrl: '' })
    renderEditor(youtube)
    await waitFor(() => expect(getYouTubeMetadata).toHaveBeenCalledTimes(20))
    await act(() => new Promise((r) => setTimeout(r, 50)))
    expect(getYouTubeMetadata).toHaveBeenCalledTimes(20)
  })
})
