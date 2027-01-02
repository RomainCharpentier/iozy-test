import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { FixField, FlagButton } from '@/pages/GamePage/question/Flagging'
import RevealResult from '@/pages/GamePage/question/RevealResult'
import { useFlagging, type OnFlag } from '@/pages/GamePage/question/useFlagging'

const onFlag = vi.fn<OnFlag>()
const rows = [
  { key: 'answer', label: 'Titre', correct: 'Naruto', ok: true },
  { key: 'artist', label: 'Artiste', correct: 'KANA-BOON', ok: null },
]

function Round() {
  const flagging = useFlagging(onFlag)
  return (
    <>
      <RevealResult
        mine="Naruto"
        isCorrect
        correctAnswer="Naruto"
        rows={rows}
        flagging={flagging}
      />
      <FixField flagging={flagging} />
      <FlagButton flagging={flagging} />
    </>
  )
}

const flag = () => screen.getByTestId('flag-button')
const touch = (name: string) => fireEvent.click(screen.getByRole('button', { name }))

afterEach(() => onFlag.mockReset())

describe('Signaler pendant la partie', () => {
  it('rien ne se touche avant le drapeau ; le fautif part aussitôt, sa correction à Entrée', () => {
    render(<Round />)
    expect(screen.queryByRole('button', { name: 'Signaler KANA-BOON' })).toBeNull()
    fireEvent.click(flag())
    touch('Signaler KANA-BOON')
    expect(onFlag.mock.calls).toEqual([['artist']])
    expect(screen.getByTestId('reveal-rows').querySelector('s')?.textContent).toBe('KANA-BOON')
    const field = screen.getByRole('textbox')
    fireEvent.change(field, { target: { value: ' FLOW ' } })
    fireEvent.keyDown(field, { key: 'Enter' })
    expect(onFlag.mock.calls.slice(1)).toEqual([['artist', 'FLOW']])
    expect(screen.queryByRole('textbox')).toBeNull()
  })

  it('l’extrait passe : ce qui est écrit part avec lui, une fois', () => {
    const { unmount } = render(<Round />)
    fireEvent.click(flag())
    touch('Signaler Naruto')
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Boruto' } })
    unmount()
    expect(onFlag.mock.calls).toEqual([['answer'], ['answer', 'Boruto']])
  })

  it('le son se signale sans rien à écrire, et un vide ne part pas', () => {
    const { unmount } = render(<Round />)
    fireEvent.click(flag())
    touch('Signaler le son')
    expect(screen.queryByRole('textbox')).toBeNull()
    fireEvent.click(flag())
    touch('Signaler KANA-BOON')
    unmount()
    expect(onFlag.mock.calls).toEqual([['sound'], ['artist']])
  })
})
