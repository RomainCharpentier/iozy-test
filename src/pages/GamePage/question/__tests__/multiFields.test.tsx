import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen } from '@testing-library/react'
import AnswerInput, { type RevealRow } from '@/pages/GamePage/question/AnswerInput'
import ExtraAnswerField from '@/pages/GamePage/question/ExtraAnswerField'

// Liste stable : AnswerInput relance son effet de suggestions si la liste change à chaque rendu
const NO_SUGGESTIONS: string[] = []

const rows: RevealRow[] = [
  {
    key: 'answer',
    label: 'Titre',
    correct: "L'Attaque des Titans",
    mine: 'attaque des titans',
    ok: true,
  },
  {
    key: 'song',
    label: 'Chanson',
    correct: 'Guren no Yumiya',
    mine: 'Shinzou wo Sasageyo',
    ok: false,
  },
  { key: 'artist', label: 'Artiste', correct: 'Linked Horizon', mine: 'Linked Horizon', ok: true },
  { key: 'studio', label: 'Studio', correct: 'Wit Studio', ok: null },
]

describe('résultat par champ', () => {
  it('affiche une ligne par champ, la réponse fausse barrée et le total de points', () => {
    render(
      <AnswerInput
        value="attaque des titans"
        onChange={vi.fn()}
        onSubmit={vi.fn()}
        disabled
        suggestionPool={NO_SUGGESTIONS}
        isReveal
        isCorrect
        correctAnswer="L'Attaque des Titans"
        revealRows={rows}
      />
    )
    const list = screen.getByTestId('reveal-rows')
    expect(list.textContent).toContain('Guren no Yumiya')
    expect(list.querySelector('s')?.textContent).toBe('Shinzou wo Sasageyo')
    expect(list.textContent).toContain('pas noté')
    expect(screen.getByTestId('reveal-total').textContent).toBe('+2 points')
    expect(screen.getByText('Deux points sur trois')).toBeTruthy()
  })

  it('sans lignes, garde l’affichage de la seule bonne réponse', () => {
    render(
      <AnswerInput
        value=""
        onChange={vi.fn()}
        onSubmit={vi.fn()}
        disabled
        suggestionPool={NO_SUGGESTIONS}
        isReveal
        correctAnswer="Naruto"
      />
    )
    expect(screen.queryByTestId('reveal-rows')).toBeNull()
    expect(screen.getByText('Naruto')).toBeTruthy()
  })

  it('étiquette le champ principal quand la barre en porte plusieurs', () => {
    render(
      <AnswerInput
        value=""
        onChange={vi.fn()}
        onSubmit={vi.fn()}
        disabled={false}
        suggestionPool={NO_SUGGESTIONS}
        label="Titre"
        extra={<span>autre champ</span>}
      />
    )
    expect(screen.getByLabelText('Titre')).toBeTruthy()
    expect(screen.getByText('autre champ')).toBeTruthy()
  })
})

describe('ExtraAnswerField', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  const setup = (props: Partial<React.ComponentProps<typeof ExtraAnswerField>> = {}) => {
    const send = vi.fn()
    const registerFlush = vi.fn()
    render(
      <ExtraAnswerField
        fieldKey="artist"
        label="Artiste"
        active
        isReveal={false}
        delayMs={300}
        send={send}
        registerFlush={registerFlush}
        {...props}
      />
    )
    return { send, registerFlush }
  }

  it('envoie la saisie après le délai, avec sa clé', () => {
    const { send } = setup()
    fireEvent.change(screen.getByLabelText('Artiste'), { target: { value: 'Linked Horizon' } })
    expect(send).not.toHaveBeenCalled()
    act(() => {
      vi.advanceTimersByTime(300)
    })
    expect(send).toHaveBeenCalledWith('artist', 'Linked Horizon')
  })

  it('envoie tout de suite sur Entrée', () => {
    const { send } = setup()
    const input = screen.getByLabelText('Artiste')
    fireEvent.change(input, { target: { value: 'Nirvana' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(send).toHaveBeenCalledWith('artist', 'Nirvana')
  })

  it('donne à la carte de quoi vider la saisie en attente avant « Passer »', () => {
    const { send, registerFlush } = setup()
    fireEvent.change(screen.getByLabelText('Artiste'), { target: { value: 'Nirvana' } })
    const flush = registerFlush.mock.calls.find(([, fn]) => typeof fn === 'function')?.[1]
    act(() => flush())
    expect(send).toHaveBeenCalledWith('artist', 'Nirvana')
  })

  it('est figé au reveal et n’envoie plus rien', () => {
    const { send } = setup({ isReveal: true, active: false })
    const input = screen.getByLabelText('Artiste') as HTMLInputElement
    expect(input.readOnly).toBe(true)
    fireEvent.change(input, { target: { value: 'trop tard' } })
    act(() => {
      vi.advanceTimersByTime(1000)
    })
    expect(send).not.toHaveBeenCalled()
  })
})
