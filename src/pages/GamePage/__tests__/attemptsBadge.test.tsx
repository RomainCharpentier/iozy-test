import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import AttemptsBadge from '@/pages/GamePage/question/AttemptsBadge'

describe('AttemptsBadge (règle rapidité)', () => {
  it('trois essais : trois pastilles, et le compte pour les lecteurs d’écran', () => {
    render(<AttemptsBadge target={{ attemptsLeft: 3, found: false }} pending={false} />)
    const badge = screen.getByTestId('attempts-left')
    expect(badge.getAttribute('data-left')).toBe('3')
    expect(badge.textContent).toContain('3 essais restants')
  })

  it('jugement en cours : « … »', () => {
    render(<AttemptsBadge target={{ attemptsLeft: 2, found: false }} pending />)
    expect(screen.getByTestId('attempts-left').textContent).toContain('…')
  })

  it('plus d’essai', () => {
    render(<AttemptsBadge target={{ attemptsLeft: 0, found: false }} pending={false} />)
    expect(screen.getByTestId('attempts-left').textContent).toContain('Plus d’essai')
  })

  it('trouvé : les points (le temps est dans la ligne d’état)', () => {
    render(
      <AttemptsBadge
        target={{ attemptsLeft: 2, found: true, atMs: 2000, points: 114 }}
        pending={false}
      />
    )
    const text = screen.getByTestId('attempts-found').textContent?.replace(/\s/g, ' ')
    expect(text).toContain('✓')
    expect(text).toContain('+114')
  })
})
