import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import QuestionFieldsEditor from '@/components/editor/QuestionFieldsEditor'

describe('QuestionFieldsEditor', () => {
  it('ne montre rien pour un genre sans champs', () => {
    const { container } = render(
      <QuestionFieldsEditor kind="other" fields={{}} onChange={vi.fn()} />
    )
    expect(container.firstChild).toBeNull()
  })

  it('reporte la saisie d’un champ', () => {
    const onChange = vi.fn()
    render(<QuestionFieldsEditor kind="song" fields={{ year: '2017' }} onChange={onChange} />)
    fireEvent.change(screen.getByLabelText('Artiste'), { target: { value: 'Luis Fonsi' } })
    expect(onChange).toHaveBeenCalledWith({ year: '2017', artist: 'Luis Fonsi' })
  })

  it('choisit le type de morceau d’un anime et son numéro', () => {
    const onChange = vi.fn()
    render(<QuestionFieldsEditor kind="anime" fields={{}} onChange={onChange} />)
    fireEvent.click(screen.getByRole('button', { name: 'Opening' }))
    expect(onChange).toHaveBeenCalledWith({ type: 'Opening' })
    fireEvent.change(screen.getByLabelText('Numéro'), { target: { value: '2a' } })
    expect(onChange).toHaveBeenLastCalledWith({ number: '2' })
  })

  it('suggère les valeurs connues avec leur nombre de questions', () => {
    const onChange = vi.fn()
    function Form() {
      const [fields, setFields] = useState<Record<string, string>>({})
      onChange.mockImplementation(setFields)
      return (
        <QuestionFieldsEditor
          kind="song"
          fields={fields}
          onChange={onChange}
          known={{ artist: [{ value: 'Luis Fonsi', count: 3 }] }}
        />
      )
    }
    render(<Form />)
    const input = screen.getByLabelText('Artiste')
    fireEvent.focus(input)
    fireEvent.change(input, { target: { value: 'lui' } })
    const option = screen.getByRole('option', { name: /Luis Fonsi/ })
    expect(option.textContent).toContain('3 questions')
    fireEvent.mouseDown(option)
    expect(onChange).toHaveBeenLastCalledWith({ artist: 'Luis Fonsi' })
  })
})
