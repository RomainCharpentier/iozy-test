import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { radioGroupKeys } from '@/lib/radioGroupKeys'

function Group() {
  const [value, setValue] = useState('a')
  return (
    <div role="radiogroup" aria-label="Choix" onKeyDown={radioGroupKeys}>
      {['a', 'b', 'c'].map((v) => (
        <button
          key={v}
          type="button"
          role="radio"
          aria-checked={v === value}
          tabIndex={v === value ? 0 : -1}
          onClick={() => setValue(v)}
        >
          {v}
        </button>
      ))}
    </div>
  )
}

describe('radioGroupKeys', () => {
  it('les flèches choisissent l’option voisine, en boucle', () => {
    render(<Group />)
    const a = screen.getByRole('radio', { name: 'a' })
    a.focus()
    fireEvent.keyDown(a, { key: 'ArrowRight' })
    expect(screen.getByRole('radio', { name: 'b' }).getAttribute('aria-checked')).toBe('true')
    expect(document.activeElement).toBe(screen.getByRole('radio', { name: 'b' }))
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowLeft' })
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowLeft' })
    expect(screen.getByRole('radio', { name: 'c' }).getAttribute('aria-checked')).toBe('true')
  })
})
