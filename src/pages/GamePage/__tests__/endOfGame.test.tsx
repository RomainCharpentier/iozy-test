import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import EndOfGame from '@/pages/GamePage/ui/end/EndOfGame'
import type { EndOfGame as EndOfGameData } from '@/pages/GamePage/useEndOfGame'
import type { GameRecap } from '@/lib/game/recap'
import type { Player } from '@/lib/game/types'

vi.mock('@/utils/sounds', () => ({
  soundManager: {
    play: vi.fn(),
    playIfQuiet: vi.fn(),
    setEnabled: vi.fn(),
    setVolume: vi.fn(),
  },
}))

const { emit } = vi.hoisted(() => ({ emit: vi.fn() }))
vi.mock('@/utils/socket', async (original) => ({
  ...(await original<typeof import('@/utils/socket')>()),
  getSocket: () => ({ emit }),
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

function renderEnd({
  selfId = 'me',
  isHost = false,
  games = 1,
  roomCode = 'ABC234',
  flagged = [] as number[],
  onFlag = undefined as ((index: number) => void) | undefined,
} = {}) {
  const end: EndOfGameData = {
    recap,
    evening: {
      games,
      players: [
        { id: 'lea', name: 'Léa', points: 117 * games, wins: games, games, present: true },
        { id: 'me', name: 'Romain', points: 0, wins: 0, games, present: true },
      ],
    },
  }
  render(
    <EndOfGame
      end={end}
      roomCode={roomCode}
      players={players}
      totalQuestions={2}
      showTotal={false}
      selfId={selfId}
      flagged={flagged}
      onFlag={onFlag}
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
    expect(rows[1].textContent).toContain('pas répondu')
  })

  it('l’hôte qui animait n’a rien raté : ni filtre, ni colonne « Toi »', () => {
    renderEnd({ selfId: 'animateur' })
    expect(screen.queryByRole('radio', { name: /ratés/ })).toBeNull()
    expect(screen.queryByRole('columnheader', { name: 'Toi' })).toBeNull()
    expect(screen.queryByText('pas répondu')).toBeNull()
  })

  it('« Ceux que j’ai ratés » filtre la liste', () => {
    renderEnd({ selfId: 'lea' })
    fireEvent.click(screen.getByRole('radio', { name: /Ratés 1/ }))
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

  it('le drapeau d’un éditeur signale cet extrait, pas celui déjà signalé en partie', () => {
    const onFlag = vi.fn()
    renderEnd({ onFlag, flagged: [0] })
    const [done, flag] = ['Fruits Basket', 'Naruto'].map((name) =>
      screen.getByRole('button', { name: `Signaler ${name}` })
    )
    expect([done, flag].map((b) => b.getAttribute('aria-pressed'))).toEqual(['true', 'false'])
    fireEvent.click(done)
    fireEvent.click(flag)
    expect(onFlag.mock.calls).toEqual([[1]])
  })

  it('un joueur n’a pas de drapeau', () => {
    renderEnd()
    expect(screen.queryByRole('button', { name: /^Signaler/ })).toBeNull()
  })

  it('un raté montre la réponse écrite, sans rien à contester', () => {
    renderEnd()
    const row = screen.getAllByTestId('recap-row')[0]
    expect(row.textContent).toContain('raté · « Furuba »')
    expect(screen.queryByRole('button', { name: /aurait dû compter/ })).toBeNull()
  })

  it('hôte : pas de panneau de propositions', () => {
    renderEnd({ selfId: 'lea', isHost: true })
    expect(screen.queryByTestId('contests')).toBeNull()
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
