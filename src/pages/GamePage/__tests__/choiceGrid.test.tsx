import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import ChoiceGrid from '@/pages/GamePage/question/ChoiceGrid'
import { describeRules, readRules, rulesBrief } from '@/lib/game/rules'

const TITLES = ['Bleach', 'Naruto', 'Trigun', 'Monster']
const base = {
  choices: TITLES,
  hidden: false,
  picked: '',
  locked: false,
  status: { tone: 'info', text: '' },
}
const states = () => TITLES.map((_, i) => screen.getByTestId(`choice-${i + 1}`).dataset.state)

describe('Quatre choix : la grille', () => {
  it('un clic ou la touche du numéro choisit, même en AZERTY', () => {
    const onPick = vi.fn()
    render(<ChoiceGrid {...base} onPick={onPick} />)
    fireEvent.click(screen.getByTestId('choice-2'))
    fireEvent.keyDown(document.body, { key: '&', code: 'Digit1' })
    fireEvent.keyDown(document.body, { key: '4', code: 'Numpad4' })
    fireEvent.keyDown(document.body, { key: '7', code: 'Digit7' })
    expect(onPick.mock.calls.flat()).toEqual(['Naruto', 'Bleach', 'Monster'])
  })

  it('avant le « go », les titres sont cachés et rien ne se choisit', () => {
    const onPick = vi.fn()
    render(<ChoiceGrid {...base} hidden onPick={onPick} />)
    expect(screen.queryByText('Naruto')).toBeNull()
    fireEvent.click(screen.getByTestId('choice-2'))
    fireEvent.keyDown(document.body, { key: '1', code: 'Digit1' })
    expect(onPick).not.toHaveBeenCalled()
  })

  it('choisi : figé et neutre, sans dire si c’est juste', () => {
    const onPick = vi.fn()
    render(<ChoiceGrid {...base} picked="Naruto" locked onPick={onPick} />)
    expect(states()).toEqual(['off', 'picked', 'off', 'off'])
    fireEvent.click(screen.getByTestId('choice-1'))
    fireEvent.keyDown(document.body, { key: '1', code: 'Digit1' })
    expect(onPick).not.toHaveBeenCalled()
  })

  it('rapidité : jugé tout de suite ; à la révélation, la bonne réponse et son raté', () => {
    const { rerender } = render(
      <ChoiceGrid {...base} picked="Naruto" locked verdict={false} onPick={vi.fn()} />
    )
    expect(states()).toEqual(['off', 'bad', 'off', 'off'])
    rerender(<ChoiceGrid {...base} picked="Naruto" locked correct="Trigun" onPick={vi.fn()} />)
    expect(states()).toEqual(['off', 'bad', 'good', 'off'])
  })

  it('la règle se dit dans le salon et sur l’invitation', () => {
    const rules = readRules({ mode: 'classic', choices: true })
    expect(rulesBrief(rules)).toContain('Classique, quatre choix')
    expect(describeRules(rules)).toBe('Quatre titres au choix · 1 seul essai · 1 point')
    expect(describeRules(readRules({ mode: 'speed', attempts: 5, choices: true }))).toContain(
      '1 seul essai'
    )
  })
})
