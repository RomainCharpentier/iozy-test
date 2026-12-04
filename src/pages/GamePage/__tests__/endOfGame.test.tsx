import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import EndOfGame from '@/pages/GamePage/ui/end/EndOfGame'
import type { EndOfGame as EndOfGameData } from '@/pages/GamePage/useEndOfGame'
import type { Contest, GameRecap } from '@/lib/game/recap'
import type { Player } from '@/lib/game/types'

vi.mock('@/utils/sounds', () => ({
  soundManager: {
    playClick: vi.fn(),
    playStart: vi.fn(),
    playSuccess: vi.fn(),
    setEnabled: vi.fn(),
    setVolume: vi.fn(),
  },
}))

const players: Player[] = [
  { id: 'lea', name: 'Léa', score: 117, isHost: true, connected: true },
  { id: 'me', name: 'Romain', score: 0, isHost: false, connected: true },
] as Player[]

const recap: GameRecap = {
  mode: 'speed',
  totalQuestions: 2,
  rounds: [
    {
      index: 0,
      questionId: 'q1',
      answer: 'Fruits Basket',
      fields: { type: 'Opening', artist: 'Ritsuko Okazaki' },
      mediaUrl: 'https://www.youtube.com/watch?v=aaaaaaaaaaa',
      startTime: 5,
      duration: 90,
      timeLimit: 20,
      startFraction: 0,
      found: ['lea'],
      foundAt: { lea: 1900 },
      roundPoints: { lea: 117 },
      answers: { me: 'Furuba', lea: 'Fruits Basket' },
      scores: { lea: 117, me: 0 },
    },
    {
      index: 1,
      questionId: 'q2',
      answer: 'Naruto',
      mediaUrl: 'https://www.youtube.com/watch?v=bbbbbbbbbbb',
      found: [],
      foundAt: {},
      roundPoints: {},
      answers: {},
      scores: { lea: 117, me: 0 },
    },
  ],
}

function renderEnd({ selfId = 'me', isHost = false, contests = [] as Contest[], games = 1 } = {}) {
  const end: EndOfGameData = {
    recap,
    evening: {
      games,
      players: [
        { id: 'lea', name: 'Léa', points: 117 * games, wins: games, games, present: true },
        { id: 'me', name: 'Romain', points: 0, wins: 0, games, present: true },
      ],
    },
    contests,
    contest: vi.fn(),
    resolve: vi.fn(),
  }
  render(
    <EndOfGame
      end={end}
      players={players}
      totalQuestions={2}
      showTotal={false}
      selfId={selfId}
      isHost={isHost}
      shouldPlaySound={false}
      onRestart={() => {}}
      onChangeThemes={() => {}}
      onQuit={() => {}}
    />
  )
  return end
}

describe('Écran de fin (phase 3)', () => {
  it('les extraits : réponse, champs, qui a trouvé, le plus rapide, ce que j’ai fait', () => {
    renderEnd()
    const rows = screen.getAllByTestId('recap-row')
    expect(rows).toHaveLength(2)
    const first = rows[0].textContent?.replace(/\s/g, ' ') ?? ''
    expect(first).toContain('Fruits Basket')
    expect(first).toContain('Opening · Ritsuko Okazaki')
    expect(first).toContain('Léa · 1,9 s')
    expect(first).toContain('raté · « Furuba »')
    expect(rows[1].textContent).toContain('personne')
    expect(rows[1].textContent).toContain('passé')
  })

  it('« Ceux que j’ai ratés » filtre la liste', () => {
    renderEnd({ selfId: 'lea' })
    fireEvent.click(screen.getByRole('radio', { name: /Ceux que j’ai ratés 1/ }))
    const rows = screen.getAllByTestId('recap-row')
    expect(rows).toHaveLength(1)
    expect(rows[0].textContent).toContain('Naruto')
  })

  it('« Réécouter » ouvre le lecteur au départ joué, « Arrêter » le ferme', () => {
    renderEnd()
    fireEvent.click(
      within(screen.getAllByTestId('recap-row')[0]).getByRole('button', { name: /Réécouter/ })
    )
    const frame = screen.getByTestId('replay-frame') as HTMLIFrameElement
    expect(frame.src).toContain('youtube-nocookie.com/embed/aaaaaaaaaaa')
    expect(frame.src).toContain('start=5')
    fireEvent.click(
      within(screen.getAllByTestId('recap-row')[0]).getByRole('button', { name: /Arrêter/ })
    )
    expect(screen.queryByTestId('replay')).toBeNull()
  })

  it('contester : un raté avec une réponse écrite part à l’hôte, puis son statut s’affiche', () => {
    const end = renderEnd()
    fireEvent.click(screen.getByRole('button', { name: 'Ma réponse aurait dû compter' }))
    expect(end.contest).toHaveBeenCalledWith(0)
  })

  it('hôte : tranche les réponses proposées', () => {
    const end = renderEnd({
      selfId: 'lea',
      isHost: true,
      contests: [
        {
          id: 'c1',
          questionIndex: 0,
          answer: 'Fruits Basket',
          text: 'Furuba',
          playerId: 'me',
          playerName: 'Romain',
          status: 'pending',
        },
      ],
    })
    const panel = screen.getByTestId('contests')
    expect(panel.textContent).toContain('« Furuba » pour Fruits Basket')
    fireEvent.click(within(panel).getByRole('button', { name: /Accepter/ }))
    expect(end.resolve).toHaveBeenCalledWith('c1', true)
  })

  it('soirée : affichée à partir de la 2e partie, avec le rang de la partie', () => {
    renderEnd({ games: 1 })
    expect(screen.queryByTestId('evening')).toBeNull()
    expect(screen.getByTestId('moments').textContent).toContain('Éclair')
  })

  it('soirée de deux parties : classement cumulé et « Partie 2 de la soirée »', () => {
    renderEnd({ games: 2 })
    const evening = screen.getByTestId('evening')
    expect(evening.textContent).toContain('2 parties')
    expect(evening.textContent).toContain('234')
    expect(screen.getByText(/Partie 2 de la soirée/)).toBeTruthy()
  })
})
