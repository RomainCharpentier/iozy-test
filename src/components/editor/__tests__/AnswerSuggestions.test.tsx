/**
 * « Remplir avec l'IA » / « Suggérer la réponse » : rien sans un clic, la première proposition
 * est reportée par `onFill` (champs vides), une autre se choisit par `onPick`.
 */
import { vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'

const suggest = vi.fn()
const hasAi = vi.fn()
vi.mock('@/services/suggestionService', () => ({
  suggestionService: {
    suggest: (...args: unknown[]) => suggest(...args),
    hasAi: () => hasAi(),
  },
}))

import AnswerSuggestions from '@/components/editor/AnswerSuggestions'

const onFill = vi.fn()
const onPick = vi.fn()
const ui = (props: Partial<Parameters<typeof AnswerSuggestions>[0]> = {}) => (
  <AnswerSuggestions
    title="Shingeki no Kyojin Opening 1"
    categories={['animes']}
    answer=""
    onFill={onFill}
    onPick={onPick}
    {...props}
  />
)
const titans = { answer: "L'Attaque des Titans", hint: 'Anime · 2013', source: 'IA' }
const attack = { answer: 'Attack on Titan', source: 'AniList' }
const found = (...suggestions: object[]) => ({ query: 'x', kind: 'anime', ai: 'used', suggestions })

beforeEach(() => {
  vi.resetAllMocks()
  hasAi.mockResolvedValue(false)
})

describe('AnswerSuggestions', () => {
  it('au clic, remplit avec la première proposition et laisse choisir une autre', async () => {
    suggest.mockResolvedValue(found(titans, attack))
    render(ui({ answer: 'SNK' }))
    expect(suggest).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: /Suggérer la réponse/ }))
    expect(suggest).toHaveBeenCalledWith('Shingeki no Kyojin Opening 1', ['animes'], 'SNK')
    const other = await screen.findByRole('button', { name: /Attack on Titan/ })
    expect(onFill).toHaveBeenCalledExactlyOnceWith(titans)
    expect(screen.getByRole('status').textContent).toContain('2 propositions')

    fireEvent.click(other)
    expect(onPick).toHaveBeenCalledExactlyOnceWith(attack)
    expect(other.getAttribute('aria-pressed')).toBe('true')
  })

  it('ne parle d’IA que si le serveur l’annonce', async () => {
    const view = render(ui())
    expect(screen.queryByRole('button', { name: /l’IA/ })).toBeNull()
    view.unmount()
    hasAi.mockResolvedValue(true)
    render(ui())
    expect(await screen.findByRole('button', { name: 'Remplir avec l’IA' })).toBeTruthy()
  })

  it('sans vidéo, le bouton est désactivé', () => {
    render(ui({ title: '' }))
    const button = screen.getByRole('button', { name: /Suggérer/ }) as HTMLButtonElement
    expect(button.disabled).toBe(true)
  })

  it('dit quand rien n’est trouvé, et quand le serveur ne répond pas', async () => {
    suggest.mockResolvedValueOnce(found())
    const { rerender } = render(ui({ title: 'zzz' }))
    fireEvent.click(screen.getByRole('button', { name: /Suggérer/ }))
    expect(await screen.findByText(/Aucune proposition/)).toBeTruthy()
    expect(onFill).not.toHaveBeenCalled()

    suggest.mockRejectedValueOnce(new Error('réseau'))
    rerender(ui({ title: 'autre' }))
    // Autre vidéo : l'ancien message disparaît
    expect(screen.queryByText(/Aucune proposition/)).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /Suggérer/ }))
    expect(await screen.findByText(/ne répondent pas/)).toBeTruthy()
  })

  it('avec l’IA, un thème coché ne jette ni la recherche en route ni sa réponse', async () => {
    hasAi.mockResolvedValue(true)
    let answer: (value: unknown) => void = () => {}
    suggest.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)))
    const { rerender } = render(ui({ categories: [] }))
    fireEvent.click(await screen.findByRole('button', { name: 'Remplir avec l’IA' }))
    rerender(ui({ categories: ['chansons'] }))
    answer(found({ ...titans, category: 'animes' }))
    await vi.waitFor(() => expect(onFill).toHaveBeenCalledTimes(1))
    rerender(ui({ categories: ['animes'] }))
    expect(await screen.findByRole('button', { name: /L'Attaque des Titans/ })).toBeTruthy()

    // Une autre vidéo efface tout, sans rien chercher
    rerender(ui({ title: 'autre vidéo' }))
    expect(screen.queryByRole('button', { name: /L'Attaque des Titans/ })).toBeNull()
    expect(suggest).toHaveBeenCalledTimes(1)
  })

  it('une réponse arrivée après un changement de vidéo est ignorée', async () => {
    let answerLate: (value: unknown) => void = () => {}
    suggest.mockReturnValueOnce(new Promise((resolve) => (answerLate = resolve)))
    const { rerender } = render(ui())
    fireEvent.click(screen.getByRole('button', { name: /Suggérer/ }))
    rerender(ui({ title: 'autre vidéo' }))
    answerLate(found(titans))
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(onFill).not.toHaveBeenCalled()
  })
})
