/**
 * « Suggérer la réponse » : rien n'est rempli d'office, un clic sur une proposition
 * la reporte (réponse + indice) ; une autre vidéo efface les propositions.
 */
import { vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'

const suggest = vi.fn()
vi.mock('@/services/suggestionService', () => ({
  suggestionService: { suggest: (...args: unknown[]) => suggest(...args) },
}))

import AnswerSuggestions from '@/components/editor/AnswerSuggestions'

beforeEach(() => {
  suggest.mockReset()
})

describe('AnswerSuggestions', () => {
  it('propose puis reporte la réponse et l’indice choisis', async () => {
    suggest.mockResolvedValue({
      query: 'Shingeki no Kyojin',
      kind: 'anime',
      ai: 'used',
      suggestions: [
        { answer: "L'Attaque des Titans", hint: 'Anime · 2013 · WIT STUDIO', source: 'IA' },
        { answer: 'Attack on Titan', hint: 'Anime · 2013', source: 'AniList' },
      ],
    })
    const onPick = vi.fn()
    render(
      <AnswerSuggestions
        title="Shingeki no Kyojin Opening 1 Full"
        categories={['animes']}
        onPick={onPick}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: /Suggérer la réponse/ }))
    expect(suggest).toHaveBeenCalledWith('Shingeki no Kyojin Opening 1 Full', ['animes'])
    expect(onPick).not.toHaveBeenCalled()

    const first = await screen.findByRole('button', { name: /L'Attaque des Titans/ })
    expect(screen.getByText(/pour « Shingeki no Kyojin »/)).toBeTruthy()
    expect(screen.getByRole('status').textContent).toContain('2 propositions')

    fireEvent.click(first)
    expect(onPick).toHaveBeenCalledWith(
      "L'Attaque des Titans",
      'Anime · 2013 · WIT STUDIO',
      undefined
    )
    expect(first.getAttribute('aria-pressed')).toBe('true')
  })

  it('sans vidéo, le bouton est désactivé', () => {
    render(<AnswerSuggestions title="" categories={[]} onPick={vi.fn()} />)
    expect(
      (screen.getByRole('button', { name: /Suggérer la réponse/ }) as HTMLButtonElement).disabled
    ).toBe(true)
  })

  it('dit quand rien n’est trouvé, et quand le serveur ne répond pas', async () => {
    suggest.mockResolvedValueOnce({ query: 'zzz', kind: 'other', ai: 'off', suggestions: [] })
    const { rerender } = render(<AnswerSuggestions title="zzz" categories={[]} onPick={vi.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: /Suggérer la réponse/ }))
    expect(await screen.findByText(/Aucune proposition/)).toBeTruthy()

    suggest.mockRejectedValueOnce(new Error('réseau'))
    rerender(<AnswerSuggestions title="autre" categories={[]} onPick={vi.fn()} />)
    // Autre vidéo : l'ancien message disparaît
    expect(screen.queryByText(/Aucune proposition/)).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /Suggérer la réponse/ }))
    expect(await screen.findByText(/ne répondent pas/)).toBeTruthy()
  })

  it('en automatique, cherche dès qu’il y a une catégorie et remplit une réponse vide', async () => {
    suggest.mockResolvedValue({
      query: 'ブラッククローバー',
      kind: 'anime',
      ai: 'off',
      suggestions: [
        { answer: 'Black Clover', hint: 'Anime · 2017 · Studio Pierrot', source: 'AniList' },
      ],
    })
    const onPick = vi.fn()
    const { rerender } = render(
      <AnswerSuggestions
        title="TVアニメ「ブラッククローバー」"
        categories={[]}
        onPick={onPick}
        auto
        answerEmpty
      />
    )
    expect(suggest).not.toHaveBeenCalled()

    rerender(
      <AnswerSuggestions
        title="TVアニメ「ブラッククローバー」"
        categories={['animes']}
        onPick={onPick}
        auto
        answerEmpty
      />
    )
    expect(await screen.findByRole('button', { name: /Black Clover/ })).toBeTruthy()
    expect(suggest).toHaveBeenCalledTimes(1)
    expect(onPick).toHaveBeenCalledWith(
      'Black Clover',
      'Anime · 2017 · Studio Pierrot',
      undefined
    )
  })

  it('en automatique, ne remplace pas une réponse déjà saisie', async () => {
    suggest.mockResolvedValue({
      query: 'x',
      kind: 'anime',
      ai: 'off',
      suggestions: [{ answer: 'Black Clover', source: 'AniList' }],
    })
    const onPick = vi.fn()
    render(<AnswerSuggestions title="x" categories={['animes']} onPick={onPick} auto />)
    expect(await screen.findByRole('button', { name: /Black Clover/ })).toBeTruthy()
    expect(onPick).not.toHaveBeenCalled()
  })
})
