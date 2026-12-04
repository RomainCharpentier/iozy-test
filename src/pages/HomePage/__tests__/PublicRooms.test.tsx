/**
 * Parties publiques (accueil) : la liste des salons ouverts à tous, « Complet » quand
 * il n'y a plus de place, « Rejoindre » passe par la page d'invitation.
 */
import { vi, afterEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useParams } from 'react-router-dom'

vi.mock('@/utils/sounds', () => ({
  soundManager: { playClick: vi.fn(), setEnabled: vi.fn(), setVolume: vi.fn() },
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
  players: 3,
  maxPlayers: 12,
  full: false,
  questionIndex: null,
  totalQuestions: null,
  settings: {
    categories: ['films', 'animes'],
    packs: [],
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

function renderList() {
  render(
    <MemoryRouter>
      <Routes>
        <Route path="/" element={<PublicRooms />} />
        <Route path="/rejoindre/:code" element={<Invite />} />
      </Routes>
    </MemoryRouter>
  )
}

describe('Parties publiques', () => {
  afterEach(() => vi.restoreAllMocks())

  it('décrit la partie qui attend', () => {
    expect(describePublicRoom(room())).toBe('Rapidité · 10 extraits · 2 thèmes')
    expect(
      describePublicRoom(
        room({
          settings: {
            categories: [],
            packs: ['Disney'],
            mode: 'classic',
            questionCount: null,
            teams: 2,
          },
        })
      )
    ).toBe('Classique · Disney · 2 équipes')
  })

  it('liste les salons, « Complet » désactivé, « Rejoindre » mène à l’invitation', async () => {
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
    expect(rows[1].textContent).toMatch(/En partie · extrait 4 sur 10/)
    expect(screen.getByRole('button', { name: 'Salon de Zoé complet' })).toHaveProperty(
      'disabled',
      true
    )
    expect(screen.getByText('2 salons ouverts à tous.')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Rejoindre le salon de Romain' }))
    expect(await screen.findByText('invitation ABCDEF')).toBeTruthy()
  })

  it('aucun salon : dit comment ouvrir le sien ; serveur muet : le dit', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(reply({ rooms: [] }))
    renderList()
    expect(await screen.findByText(/Aucun salon public pour l’instant/)).toBeTruthy()
    fetchMock.mockRejectedValue(new Error('réseau'))
    fireEvent.click(screen.getByRole('button', { name: 'Actualiser la liste' }))
    expect(await screen.findByText('La liste ne répond pas pour l’instant.')).toBeTruthy()
  })
})
