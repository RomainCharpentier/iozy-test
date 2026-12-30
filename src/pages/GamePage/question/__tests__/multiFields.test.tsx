import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen } from '@testing-library/react'
import AnswerInput from '@/pages/GamePage/question/AnswerInput'
import RevealResult, { type RevealRow } from '@/pages/GamePage/question/RevealResult'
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
      <RevealResult
        mine="attaque des titans"
        isCorrect
        correctAnswer="L'Attaque des Titans"
        rows={rows}
      />
    )
    const list = screen.getByTestId('reveal-rows')
    expect(list.textContent).toContain('Guren no Yumiya')
    expect(list.querySelector('s')?.textContent).toBe('Shinzou wo Sasageyo')
    // Un champ seulement affiché n'a ni coche ni croix
    expect(list.querySelectorAll('[role="img"]')).toHaveLength(3)
    expect(screen.getByTestId('reveal-total').textContent).toBe('+2 points')
    expect(screen.getByText('2 sur 3')).toBeTruthy()
  })

  it('le titre raté mais l’artiste trouvé : en vert ; rien de rempli : pas de réponse', () => {
    const { rerender } = render(<RevealResult mine="" correctAnswer="Titre" rows={rows.slice(1)} />)
    const result = () => screen.getByTestId('reveal-result')
    expect(result().dataset.result).toBe('correct')
    const empty = rows.map((row) => ({ ...row, mine: '', ok: row.ok === null ? null : false }))
    rerender(<RevealResult mine="" correctAnswer="Titre" rows={empty} />)
    expect(result().dataset.result).toBe('none')
    expect(result().textContent).toContain('Pas de réponse')
  })

  it('sans lignes, garde l’affichage de la seule bonne réponse', () => {
    render(<RevealResult mine="" correctAnswer="Naruto" />)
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
        suggestionPool={[]}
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
