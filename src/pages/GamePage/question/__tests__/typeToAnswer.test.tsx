import { describe, it, expect, afterEach } from 'vitest'
import { render, cleanup, fireEvent } from '@testing-library/react'
import { useRef } from 'react'
import { useTypeToAnswer } from '@/pages/GamePage/question/useTypeToAnswer'

function Harness({ active }: { active: boolean }) {
  const ref = useRef<HTMLInputElement>(null)
  useTypeToAnswer(active, () => ref.current)
  return (
    <div>
      <input ref={ref} aria-label="réponse" />
      <button type="button">Passer</button>
      <input aria-label="autre" />
    </div>
  )
}

afterEach(cleanup)

describe('useTypeToAnswer : répondre sans souris pendant la devinette', () => {
  it('une lettre tapée hors du champ y ramène le focus', () => {
    const { getByLabelText, getByText } = render(<Harness active />)
    getByText('Passer').focus()
    fireEvent.keyDown(document, { key: 'a' })
    expect(document.activeElement).toBe(getByLabelText('réponse'))
  })

  it('les flèches ramènent aussi au champ (liste des suggestions)', () => {
    const { getByLabelText } = render(<Harness active />)
    ;(document.activeElement as HTMLElement | null)?.blur()
    fireEvent.keyDown(document, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(getByLabelText('réponse'))
  })

  it('Espace sur un bouton reste au bouton', () => {
    const { getByText } = render(<Harness active />)
    getByText('Passer').focus()
    fireEvent.keyDown(document, { key: ' ' })
    expect(document.activeElement).toBe(getByText('Passer'))
  })

  it('un autre champ garde sa frappe, et rien ne bouge hors devinette', () => {
    const { getByLabelText, getByText, rerender } = render(<Harness active />)
    getByLabelText('autre').focus()
    fireEvent.keyDown(document, { key: 'a' })
    expect(document.activeElement).toBe(getByLabelText('autre'))
    rerender(<Harness active={false} />)
    getByText('Passer').focus()
    fireEvent.keyDown(document, { key: 'a' })
    expect(document.activeElement).toBe(getByText('Passer'))
  })

  it('Ctrl+lettre (raccourci) ne vole pas le focus', () => {
    const { getByText } = render(<Harness active />)
    getByText('Passer').focus()
    fireEvent.keyDown(document, { key: 'c', ctrlKey: true })
    expect(document.activeElement).toBe(getByText('Passer'))
  })
})
