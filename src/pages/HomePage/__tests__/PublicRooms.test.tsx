/**
 * Parties publiques (accueil) : la liste des salons ouverts à tous, « Complet » quand
 * il n'y a plus de place, « Rejoindre » passe par la page d'invitation.
 */
import { vi, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useParams } from 'react-router-dom'

vi.mock('@/utils/sounds', () => ({
  soundManager: { play: vi.fn(), playIfQuiet: vi.fn(), setEnabled: vi.fn(), setVolume: vi.fn() },
}))

import PublicRooms, { describePublicRoom } from '@/pages/HomePage/PublicRooms'
import type { PublicRoom } from '@/services/roomService'

const room = (over: Partial<PublicRoom> = {}): PublicRoom => ({
  code: 'ABCDEF',
  phase: 'waiting',
  host: {
    name: 'Romain',
    avatar: '🦊',
    look: { bg: 'rose', frame: 'aucun', accessory: '👑', title: null },
  },
  looks: [null, null, null],
  players: 3,
  maxPlayers: 12,
  full: false,
  questionIndex: null,
  totalQuestions: null,
  settings: {
    categories: ['films', 'animes'],
    mode: 'speed',
    questionCount: 10,
    teams: 0,
  },
  ...over,
})

function reply(body: unknown) {
  return {
    ok: true,
    status: 200,
    statusText: '',
    headers: new Headers(),
    json: async () => body,
  } as unknown as Response
}

function Invite() {
  return <p>invitation {useParams().code}</p>
}

const onOpen = vi.fn()

function renderList() {
  render(
    <MemoryRouter>
      <Routes>
        <Route
          path="/"
          element={
            <PublicRooms summary={null} infos={[]} columns={4} disabled={false} onOpen={onOpen} />
          }
        />
        <Route path="/rejoindre/:code" element={<Invite />} />
      </Routes>
    </MemoryRouter>
  )
}

describe('Parties publiques', () => {
  afterEach(() => vi.restoreAllMocks())

  it('décrit la partie qui attend', () => {
    expect(describePublicRoom(room())).toBe('Rapidité')
    expect(
      describePublicRoom(
        room({
          settings: {
            categories: ['anime'],
            mode: 'classic',
            questionCount: null,
            teams: 2,
          },
        })
      )
    ).toBe('Classique · 2 équipes')
  })

  it('liste les salons, « Complet » désactivé, « Entrer » mène à l’invitation', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      reply({
        rooms: [
          room(),
          room({
            code: 'PLEINS',
            host: { name: 'Zoé', avatar: '🐼', look: null },
            players: 12,
            full: true,
            phase: 'playing',
            questionIndex: 3,
            totalQuestions: 10,
          }),
        ],
      })
    )
    renderList()
    const rows = await screen.findAllByTestId('public-room')
    expect(rows).toHaveLength(2)
    expect(rows[1].textContent).toMatch(/En partie · 4\/10/)
    expect(screen.getByRole('button', { name: 'Salon de Zoé complet' })).toHaveProperty(
      'disabled',
      true
    )
    fireEvent.click(screen.getByRole('button', { name: 'Entrer dans le salon de Romain' }))
    expect(await screen.findByText('invitation ABCDEF')).toBeTruthy()
  })

  it('aucun salon : on peut ouvrir le sien', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(reply({ rooms: [] }))
    renderList()
    fireEvent.click(await screen.findByRole('button', { name: 'Ouvrir le mien' }))
    expect(onOpen).toHaveBeenCalled()
  })

  it('serveur muet : la section disparaît', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('réseau'))
    renderList()
    await waitFor(() => expect(screen.queryByText('Salons publics')).toBeNull())
  })
})
