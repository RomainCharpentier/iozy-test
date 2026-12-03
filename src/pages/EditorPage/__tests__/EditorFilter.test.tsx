/**
 * Filtre de l'éditeur : les pastilles du haut (une par catégorie, avec son nombre de
 * questions) filtrent la liste ; recliquer la pastille active revient à « Toutes ».
 */
import { vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, within } from '@testing-library/react'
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

import QuestionEditor from '@/pages/EditorPage/QuestionEditor'

const q = (id: string, category: string): Question => ({
  id,
  category,
  type: 'video',
  mediaUrl: `https://example.com/${id}`,
  answer: `Réponse ${id}`,
})

const QUESTIONS = [q('a1', 'animes'), q('a2', 'animes'), q('f1', 'films')]

function renderEditor() {
  return render(
    <MemoryRouter>
      <QuestionEditor questions={QUESTIONS} onSave={vi.fn()} onClose={vi.fn()} />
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
