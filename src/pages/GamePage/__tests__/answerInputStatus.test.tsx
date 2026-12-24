import { describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen } from '@testing-library/react'
import AnswerInput from '@/pages/GamePage/question/AnswerInput'
import RevealResult from '@/pages/GamePage/question/RevealResult'
import { matchRange, rankSuggestions } from '@/pages/GamePage/question/suggestionMatch'
import type { TargetState } from '@/pages/GamePage/useSpeedRound'

const target = (t: Partial<TargetState>): TargetState => ({ attemptsLeft: 3, found: false, ...t })

function renderInput(props: Partial<Parameters<typeof AnswerInput>[0]> = {}) {
  const onSubmit = vi.fn()
  const onChange = vi.fn()
  const utils = render(
    <AnswerInput value="" onChange={onChange} onSubmit={onSubmit} disabled={false} {...props} />
  )
  return { onSubmit, onChange, ...utils }
}
const status = () => screen.getByTestId('answer-status')

describe('suggestions : classement et surlignage', () => {
  it('la réponse identique d’abord, puis le début, puis un mot, puis le milieu', () => {
    const pool = ['Naruto Shippuden', 'Bleach', 'Boruto', 'Naruto', 'Le Naruto']
    expect(rankSuggestions(pool, 'naruto')).toEqual(['Naruto', 'Naruto Shippuden', 'Le Naruto'])
    expect(rankSuggestions(pool, 'ruto')).toEqual([
      'Naruto Shippuden',
      'Boruto',
      'Naruto',
      'Le Naruto',
    ])
  })

  it('surligne en indices de la réponse d’origine, accents et ponctuation compris', () => {
    expect(matchRange('Pokémon', 'poke')).toEqual([0, 4])
    expect(matchRange('L’Attaque des Titans', "l'att")).toEqual([0, 5])
    expect(matchRange('Super Mario Bros.', 'mario')).toEqual([6, 11])
    expect(matchRange('Bleach', 'xyz')).toBeNull()
  })
})

describe('saisie : la ligne d’état', () => {
  it('rapidité : comment proposer, puis « Pas ça », puis plus d’essai', () => {
    const { rerender, onChange, onSubmit } = renderInput({
      attempts: { target: target({}), pending: false },
    })
    expect(status().textContent).toBe('Entrée pour proposer · 3 essais')
    rerender(
      <AnswerInput
        value="zzz"
        onChange={onChange}
        onSubmit={onSubmit}
        disabled={false}
        attempts={{ target: target({ attemptsLeft: 2 }), pending: false, shakeKey: 1 }}
      />
    )
    expect(status().textContent).toBe('Pas ça. Encore 2 essais.')
    expect(status().dataset.tone).toBe('miss')
    rerender(
      <AnswerInput
        value="zzz"
        onChange={onChange}
        onSubmit={onSubmit}
        disabled
        attempts={{ target: target({ attemptsLeft: 0 }), pending: false, shakeKey: 3 }}
      />
    )
    expect(status().textContent).toMatch(/Plus d’essai/)
  })

  it('rapidité : un essai refusé avant le début de l’extrait le dit', () => {
    renderInput({ value: 'Tetris', attempts: { target: target({}), pending: false, early: true } })
    expect(status().textContent).toContain('Trop tôt')
  })

  it('rapidité : trouvé, avec le temps et les points', () => {
    renderInput({
      value: 'Naruto',
      disabled: true,
      attempts: { target: target({ found: true, atMs: 1900, points: 112 }), pending: false },
    })
    expect(status().textContent).toBe('Trouvé en 1,9 s · +112 à la révélation')
    expect(status().dataset.tone).toBe('found')
  })

  it('rapidité : trouvé, la réponse laisse place à « Trouvé ✓ » au bout d’une seconde', () => {
    vi.useFakeTimers()
    try {
      renderInput({
        value: 'Naruto',
        disabled: true,
        attempts: { target: target({ found: true, points: 112 }), pending: false },
      })
      const field = screen.getByRole('combobox') as HTMLInputElement
      expect(field.value).toBe('Naruto')
      act(() => {
        vi.advanceTimersByTime(1000)
      })
      expect(field.value).toBe('Trouvé ✓')
    } finally {
      vi.useRealTimers()
    }
  })

  it('classique : la réponse s’enregistre toute seule', () => {
    renderInput({ saveStatus: 'saved', value: 'Naruto' })
    expect(status().textContent).toMatch(/Réponse enregistrée/)
  })

  it('pas de ligne d’état au reveal', () => {
    renderInput({ isReveal: true, disabled: true })
    expect(screen.queryByTestId('answer-status')).toBeNull()
  })

  it('au reveal, les autres réponses acceptées sous la réponse', () => {
    render(
      <RevealResult
        mine=""
        correctAnswer="My Hero Academia"
        acceptedAnswers={['Boku no Hero Academia', 'MHA', 'BNHA']}
      />
    )
    expect(screen.getByTestId('reveal-accepted').textContent).toBe(
      'Aussi accepté : Boku no Hero Academia · MHA · BNHA'
    )
  })

  it('Entrée complète avec la première suggestion, sans l’envoyer', () => {
    const { onSubmit, onChange } = renderInput({
      value: 'Supe',
      suggestionPool: ['Super Mario Bros.', 'Superman'],
      attempts: { target: target({}), pending: false },
    })
    const first = screen.getByRole('option', { name: 'Super Mario Bros.' })
    expect(first.getAttribute('aria-selected')).toBe('true')
    fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Enter' })
    expect(onChange).toHaveBeenCalledWith('Super Mario Bros.')
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('Échap ferme la liste : Entrée envoie alors la saisie telle quelle', () => {
    const { onSubmit } = renderInput({
      value: 'Supe',
      suggestionPool: ['Super Mario Bros.'],
      attempts: { target: target({}), pending: false },
    })
    const input = screen.getByRole('combobox')
    fireEvent.keyDown(input, { key: 'Escape' })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(onSubmit).toHaveBeenCalledWith()
  })
})

describe('saisie : le bouton « Proposer »', () => {
  it('propose la saisie ; grisé si vide ou pendant le jugement ; absent une fois trouvé', () => {
    const { onSubmit, rerender, onChange } = renderInput({
      value: '',
      attempts: { target: target({}), pending: false },
    })
    expect((screen.getByTestId('propose-button') as HTMLButtonElement).disabled).toBe(true)
    const props = { onChange, onSubmit, disabled: false }
    rerender(
      <AnswerInput {...props} value="Naruto" attempts={{ target: target({}), pending: false }} />
    )
    fireEvent.click(screen.getByTestId('propose-button'))
    expect(onSubmit).toHaveBeenCalledTimes(1)
    rerender(
      <AnswerInput {...props} value="Naruto" attempts={{ target: target({}), pending: true }} />
    )
    expect((screen.getByTestId('propose-button') as HTMLButtonElement).disabled).toBe(true)
    rerender(
      <AnswerInput
        {...props}
        disabled
        value="Naruto"
        attempts={{ target: target({ found: true }), pending: false }}
      />
    )
    expect(screen.queryByTestId('propose-button')).toBeNull()
  })

  it('règle classique : pas de bouton (la réponse s’enregistre toute seule)', () => {
    renderInput({ value: 'Naruto' })
    expect(screen.queryByTestId('propose-button')).toBeNull()
  })
})

describe('saisie : réponse tapée en entier', () => {
  it('réponse déjà écrite en entier : la liste se ferme, elle cachait les joueurs', () => {
    render(
      <AnswerInput
        value="naruto"
        onChange={vi.fn()}
        onSubmit={vi.fn()}
        suggestionPool={['Naruto', 'Bleach']}
      />
    )
    fireEvent.focus(screen.getByRole('combobox'))
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'naruto ' } })
    expect(screen.queryByRole('listbox')).toBeNull()
  })

  it('Entrée envoie quand la suggestion est déjà ce qui est tapé', () => {
    const onSubmit = vi.fn()
    render(
      <AnswerInput
        value="naruto"
        onChange={vi.fn()}
        onSubmit={onSubmit}
        disabled={false}
        suggestionPool={['Naruto', 'Naruto Shippuden']}
      />
    )
    fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Enter' })
    expect(onSubmit).toHaveBeenCalledWith('Naruto')
  })
})
