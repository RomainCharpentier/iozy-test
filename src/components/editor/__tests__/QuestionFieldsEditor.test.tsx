import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import QuestionFieldsEditor from '@/components/editor/QuestionFieldsEditor'

describe('QuestionFieldsEditor', () => {
  it('ne montre rien pour un genre sans champs', () => {
    const { container } = render(
      <QuestionFieldsEditor kind="other" fields={{}} guess={[]} onChange={vi.fn()} />
    )
    expect(container.firstChild).toBeNull()
  })

  it('propose « à deviner » dès la première saisie de l’artiste d’une chanson', () => {
    const onChange = vi.fn()
    render(<QuestionFieldsEditor kind="song" fields={{}} guess={[]} onChange={onChange} />)
    fireEvent.change(screen.getByLabelText('Artiste'), { target: { value: 'Luis Fonsi' } })
    expect(onChange).toHaveBeenCalledWith({ artist: 'Luis Fonsi' }, ['artist'])
  })

  it('garde le choix de la personne : pas de nouvelle activation après un retrait', () => {
    const onChange = vi.fn()
    render(
      <QuestionFieldsEditor
        kind="song"
        fields={{ artist: 'Luis' }}
        guess={[]}
        onChange={onChange}
      />
    )
    fireEvent.change(screen.getByLabelText('Artiste'), { target: { value: 'Luis Fonsi' } })
    expect(onChange).toHaveBeenCalledWith({ artist: 'Luis Fonsi' }, [])
  })

  it('bascule « À deviner » sur un champ', () => {
    const onChange = vi.fn()
    render(
      <QuestionFieldsEditor kind="song" fields={{ year: '2017' }} guess={[]} onChange={onChange} />
    )
    const toggles = screen.getAllByRole('button', { name: /À deviner/ })
    fireEvent.click(toggles[1])
    expect(onChange).toHaveBeenCalledWith({ year: '2017' }, ['year'])
  })

  it('choisit le type de morceau d’un anime et son numéro', () => {
    const onChange = vi.fn()
    render(<QuestionFieldsEditor kind="anime" fields={{}} guess={[]} onChange={onChange} />)
    fireEvent.click(screen.getByRole('button', { name: 'Opening' }))
    expect(onChange).toHaveBeenCalledWith({ type: 'Opening' }, [])
    fireEvent.change(screen.getByLabelText('Numéro'), { target: { value: '2a' } })
    expect(onChange).toHaveBeenLastCalledWith({ number: '2' }, [])
  })

  it('suggère les valeurs connues avec leur nombre de questions', () => {
    const onChange = vi.fn()
    render(
      <QuestionFieldsEditor
        kind="song"
        fields={{ artist: 'Lui' }}
        guess={['artist']}
        onChange={onChange}
        known={{ artist: [{ value: 'Luis Fonsi', count: 3 }] }}
      />
    )
    const input = screen.getByLabelText('Artiste')
    fireEvent.focus(input)
    const option = screen.getByRole('option', { name: /Luis Fonsi/ })
    expect(option.textContent).toContain('3 questions')
    fireEvent.mouseDown(option)
    expect(onChange).toHaveBeenCalledWith({ artist: 'Luis Fonsi' }, ['artist'])
  })
})
