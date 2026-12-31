/**
 * Liens à réparer (A-08) dans l'éditeur : un badge « Lien mort » ou « Signalé » sur la carte,
 * et une pastille « Liens à réparer » qui ne garde que ces extraits.
 */
import { vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import type { Question } from '@/types'

vi.mock('@/services/categoryService', () => ({
  loadCategories: vi.fn().mockResolvedValue([{ id: 'animes', name: 'Animes', emoji: '🎌' }]),
}))

vi.mock('@/services/questionService', () => ({
  QuestionService: { getAllQuestions: vi.fn(), saveQuestions: vi.fn() },
}))

vi.mock('@/utils/sounds', () => ({
  soundManager: { play: vi.fn(), playIfQuiet: vi.fn(), setEnabled: vi.fn(), setVolume: vi.fn() },
}))

vi.mock('sonner', () => ({
  toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }),
}))

vi.mock('@/services/extractService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/extractService')>()
  return {
    ...actual,
    loadLinkIssues: vi.fn().mockResolvedValue({
      a1: {
        key: 'a1',
        status: 'dead',
        checkedAt: '2026-12-05T03:00:00.000Z',
        question: { id: 'a1', answer: 'Réponse a1', mediaUrl: 'x', category: ['animes'] },
      },
      a2: {
        key: 'a2',
        status: 'reported',
        checkedAt: null,
        reports: 2,
        question: { id: 'a2', answer: 'Réponse a2', mediaUrl: 'y', category: ['animes'] },
      },
    }),
  }
})

import QuestionEditor, { forgetEditorView } from '@/pages/EditorPage/QuestionEditor'

const q = (id: string): Question => ({
  id,
  category: 'animes',
  type: 'video',
  mediaUrl: `https://example.com/${id}`,
  answer: `Réponse ${id}`,
})

function renderEditor() {
  return render(
    <MemoryRouter>
      <QuestionEditor questions={[q('a1'), q('a2'), q('a3')]} />
    </MemoryRouter>
  )
}

describe("Liens à réparer dans l'éditeur", () => {
  beforeEach(() => {
    forgetEditorView()
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  it('met un badge sur les liens morts ou signalés, pas sur les autres', async () => {
    renderEditor()
    const dead = await screen.findByTestId('link-issue-a1')
    expect(dead.textContent).toContain('Lien mort')
    expect(screen.getByTestId('link-issue-a2').textContent).toContain('Signalé')
    // La fiche dit quoi faire
    expect(screen.getByText(/réimporte-le avec un autre lien/)).toBeTruthy()
    expect(screen.queryByTestId('link-issue-a3')).toBeNull()
  })

  it('« Liens à réparer » ne garde que ces extraits, puis rend la liste', async () => {
    renderEditor()
    const chip = await screen.findByRole('button', { name: /Liens à réparer/ })
    expect(chip.textContent).toContain('2')
    fireEvent.click(chip)
    expect(chip.getAttribute('aria-pressed')).toBe('true')
    const rows = () => screen.getByTestId('extract-list').children
    expect(rows()).toHaveLength(2)
    fireEvent.click(screen.getByRole('button', { name: /^Tout/ }))
    expect(rows()).toHaveLength(3)
  })
})

it('deux plages d’une même vidéo : un clic ouvre la bonne', async () => {
  forgetEditorView()
  const twin = (id: string) => ({ ...q(id), mediaUrl: 'https://example.com/meme-video' })
  render(
    <MemoryRouter>
      <QuestionEditor questions={[twin('b1'), twin('b2')]} />
    </MemoryRouter>
  )
  fireEvent.click(screen.getByRole('button', { name: /Réponse b2/ }))
  expect((screen.getByLabelText('Réponse') as HTMLInputElement).value).toBe('Réponse b2')
})
