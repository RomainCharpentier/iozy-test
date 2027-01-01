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
    expect(screen.getByText(/En attente de l’hôte/)).toBeTruthy()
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
    // Le serveur refuse de reprendre tant que la télé n'est pas revenue
    expect(screen.queryByRole('button', { name: 'Reprendre' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Continuer sans écran' }))
    expect(onContinue).toHaveBeenCalled()
  })

  it('prend le focus sans viser « Reprendre », puis le rend', () => {
    const field = document.body.appendChild(document.createElement('input'))
    field.focus()
    const { unmount } = render(
      <PauseOverlay
        pause={{ reason: 'host' }}
        isHost
        onResume={vi.fn()}
        onContinueWithoutScreen={vi.fn()}
      />
    )
    // Une touche tapée au moment de la pause ne doit pas relancer la partie
    expect(document.activeElement).toBe(screen.getByRole('alertdialog'))
    unmount()
    expect(document.activeElement).toBe(field)
    field.remove()
  })

  it('écran revenu : reprendre avec lui', () => {
    const onResume = vi.fn()
    render(
      <PauseOverlay
        pause={{ reason: 'screen-lost' }}
        screenConnected
        isHost
        onResume={onResume}
        onContinueWithoutScreen={vi.fn()}
      />
    )
    expect(screen.queryByText(/s’est coupé/)).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Reprendre' }))
    expect(onResume).toHaveBeenCalled()
  })
})

describe('AnimatorPanel (DR-10)', () => {
  const base = {
    questionIndex: 2,
    totalQuestions: 10,
    timeRemaining: 12.3,
    isRevealPhase: false,
    waitingForGo: false,
    players: [
      { id: 'a', name: 'Léa', score: 0 },
      { id: 'b', name: 'Tom', score: 0 },
      { id: 'c', name: 'Zoé', score: 0 },
    ],
    foundIds: ['a'],
    paused: false,
    onPause: vi.fn(),
    onResume: vi.fn(),
    onReveal: vi.fn(),
    onNext: vi.fn(),
    onReady: vi.fn(),
    onStart: vi.fn(),
  }

  it('réponse cachée jusqu’à « Voir la réponse », celle de la question en cours seulement', () => {
    const { rerender } = render(
      <AnimatorPanel
        {...base}
        answer={{ questionIndex: 2, answer: 'Naruto', aliases: ['ナルト'] }}
      />
    )
    expect(screen.queryByText('Naruto')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Voir la réponse' }))
    expect(screen.getByText('Naruto')).toBeTruthy()
    expect(screen.getByText(/13 s · 1 sur 3 a trouvé/)).toBeTruthy()
    const rows = screen.getByRole('list', { name: 'Les joueurs' }).querySelectorAll('li')
    expect(Array.from(rows).map((li) => li.textContent)).toEqual([
      'Léaa trouvé',
      'Tomcherche encore',
      'Zoécherche encore',
    ])
    rerender(<AnimatorPanel {...base} answer={{ questionIndex: 1, answer: 'Bleach' }} />)
    expect(screen.queryByText('Bleach')).toBeNull()
  })

  it('classique : qui a répondu pendant la devinette, qui a raté à la révélation', () => {
    const states = () =>
      Array.from(screen.getByRole('list', { name: 'Les joueurs' }).querySelectorAll('li')).map(
        (li) => li.textContent
      )
    const { rerender } = render(
      <AnimatorPanel {...base} answer={null} foundIds={[]} answeredIds={['a', 'b']} />
    )
    expect(screen.getByText(/2 sur 3 ont répondu/)).toBeTruthy()
    expect(states()).toEqual(['Léaa répondu', 'Toma répondu', 'Zoécherche encore'])
    // Chrono fini ici, verdict du serveur pas encore reçu : personne n'a encore raté
    rerender(
      <AnimatorPanel {...base} answer={null} isRevealPhase foundIds={[]} answeredIds={['a', 'b']} />
    )
    expect(states()).toEqual(['Léaa répondu', 'Toma répondu', 'Zoécherche encore'])
    rerender(
      <AnimatorPanel {...base} answer={null} isRevealPhase validated answeredIds={['a', 'b']} />
    )
    expect(states()).toEqual(['Léaa trouvé', 'Tomraté', 'Zoératé'])
  })

  it('révélation : la réponse s’affiche sans rien demander', () => {
    render(
      <AnimatorPanel {...base} isRevealPhase answer={{ questionIndex: 2, answer: 'Naruto' }} />
    )
    expect(screen.getByText('Naruto')).toBeTruthy()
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
