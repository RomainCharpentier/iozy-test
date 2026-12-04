/**
 * Le salon tire dans des packs (N-01) : la source se choisit, et revenir aux thèmes
 * vide les packs envoyés au serveur.
 */
import { vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'

vi.mock('@/utils/sounds', () => ({ soundManager: { playClick: vi.fn() } }))
vi.mock('@/services/categoryService', () => ({
  loadCategories: () => Promise.resolve([{ id: 'animes', name: 'Animes' }]),
}))
vi.mock('@/services/bankService', () => ({
  loadBankSummary: () => Promise.resolve({ total: 5, categories: { animes: 5 }, groups: [] }),
}))

import RoomConfigPanel from '@/pages/RoomCreatorPage/ui/RoomConfigPanel'
import type { PackSummary } from '@/services/packService'

const PACKS: PackSummary[] = [
  {
    id: 'p1',
    name: 'Années 80',
    description: '',
    cover: { emoji: '📼', tone: 'rose' },
    count: 12,
    categories: [],
    updatedAt: '',
  },
  {
    id: 'p2',
    name: 'Vide',
    description: '',
    cover: { emoji: '', tone: 'vert' },
    count: 0,
    categories: [],
    updatedAt: '',
  },
]

function renderPanel(selectedPackIds: string[], onPacksChange = vi.fn()) {
  render(
    <RoomConfigPanel
      categories={['animes']}
      onCategoriesChange={vi.fn()}
      timeLimit={20}
      questionCount={10}
      availableQuestionsCount={12}
      onTimeLimitChange={vi.fn()}
      onQuestionCountChange={vi.fn()}
      onStartGame={vi.fn()}
      onBack={vi.fn()}
      canStart
      startError={null}
      packs={PACKS}
      selectedPackIds={selectedPackIds}
      onPacksChange={onPacksChange}
    />
  )
  return onPacksChange
}

describe('Salon : des packs', () => {
  it('« Jouer ce pack » arrive avec le pack coché, les packs vides ne sont pas proposés', () => {
    renderPanel(['p1'])
    expect(screen.getByRole('radio', { name: 'Des packs' }).getAttribute('aria-checked')).toBe(
      'true'
    )
    expect(screen.getByRole('button', { name: /Années 80/ }).getAttribute('aria-pressed')).toBe(
      'true'
    )
    expect(screen.queryByRole('button', { name: /Vide/ })).toBeNull()
    expect(screen.getByText('12 extraits dans ce pack.')).toBeTruthy()
  })

  it('revenir aux thèmes vide les packs', () => {
    const onPacksChange = renderPanel(['p1'])
    fireEvent.click(screen.getByRole('radio', { name: 'Par thèmes' }))
    expect(onPacksChange).toHaveBeenCalledWith([])
  })

  it('cocher un pack depuis les thèmes', () => {
    const onPacksChange = renderPanel([])
    fireEvent.click(screen.getByRole('radio', { name: 'Des packs' }))
    fireEvent.click(screen.getByRole('button', { name: /Années 80/ }))
    expect(onPacksChange).toHaveBeenCalledWith(['p1'])
  })
})
