import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import PauseOverlay from '@/pages/GamePage/ui/PauseOverlay'
import AnimatorPanel from '@/pages/GamePage/ui/AnimatorPanel'

describe('PauseOverlay (F-05)', () => {
  it("l'hôte reprend ; un joueur attend", () => {
    const onResume = vi.fn()
    const { rerender } = render(
      <PauseOverlay
        pause={{ reason: 'host' }}
        isHost
        onResume={onResume}
        onContinueWithoutScreen={vi.fn()}
      />
    )
    fireEvent.click(screen.getByRole('button', { name: /Reprendre/ }))
    expect(onResume).toHaveBeenCalled()
    rerender(
      <PauseOverlay
        pause={{ reason: 'host' }}
        isHost={false}
        onResume={onResume}
        onContinueWithoutScreen={vi.fn()}
      />
    )
    expect(screen.queryByRole('button')).toBeNull()
    expect(screen.getByText(/L’hôte reprendra/)).toBeTruthy()
  })

  it('écran perdu : continuer sans lui', () => {
    const onContinue = vi.fn()
    render(
      <PauseOverlay
        pause={{ reason: 'screen-lost' }}
        isHost
        onResume={vi.fn()}
        onContinueWithoutScreen={onContinue}
      />
    )
    expect(screen.getByText(/écran du salon s’est coupé/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Continuer sans écran' }))
    expect(onContinue).toHaveBeenCalled()
  })
})

describe('AnimatorPanel (DR-10)', () => {
  const base = {
    questionIndex: 2,
    totalQuestions: 10,
    timeRemaining: 12.3,
    isRevealPhase: false,
    waitingForGo: false,
    foundCount: 1,
    playerCount: 3,
    paused: false,
    onPause: vi.fn(),
    onResume: vi.fn(),
    onReveal: vi.fn(),
    onNext: vi.fn(),
    onReady: vi.fn(),
    onStart: vi.fn(),
  }

  it('montre la réponse de la question en cours, pas celle d’une autre', () => {
    const { rerender } = render(
      <AnimatorPanel
        {...base}
        answer={{ questionIndex: 2, answer: 'Naruto', aliases: ['ナルト'] }}
      />
    )
    expect(screen.getByRole('heading', { name: 'Naruto' })).toBeTruthy()
    expect(screen.getByText(/13 s · 1 sur 3 ont trouvé/)).toBeTruthy()
    rerender(<AnimatorPanel {...base} answer={{ questionIndex: 1, answer: 'Bleach' }} />)
    expect(screen.queryByText('Bleach')).toBeNull()
  })

  it('prêt tout de suite, chrono au go, révéler puis suivant', () => {
    const onReady = vi.fn()
    const onStart = vi.fn()
    const onReveal = vi.fn()
    const { rerender } = render(
      <AnimatorPanel
        {...base}
        answer={null}
        waitingForGo
        onReady={onReady}
        onStart={onStart}
        onReveal={onReveal}
      />
    )
    expect(onReady).toHaveBeenCalledTimes(1)
    expect(onStart).not.toHaveBeenCalled()
    rerender(
      <AnimatorPanel
        {...base}
        answer={null}
        onReady={onReady}
        onStart={onStart}
        onReveal={onReveal}
      />
    )
    expect(onStart).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByRole('button', { name: /Révéler/ }))
    expect(onReveal).toHaveBeenCalled()
    const onNext = vi.fn()
    rerender(<AnimatorPanel {...base} answer={null} isRevealPhase onNext={onNext} />)
    fireEvent.click(screen.getByRole('button', { name: /Extrait suivant/ }))
    expect(onNext).toHaveBeenCalled()
  })
})
