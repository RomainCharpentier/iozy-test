/**
 * Fin de partie : ce que la partie a rapporté au compte (account:progress), ou
 * l'invitation à créer un compte. Serveur simulé (fetch), jamais de réseau.
 */
import { vi, afterEach } from 'vitest'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
vi.mock('@/utils/sounds', () => ({
  soundManager: {
    setEnabled: vi.fn(),
    setVolume: vi.fn(),
    playClick: vi.fn(),
    playSuccess: vi.fn(),
  },
}))

import ProgressPanel from '@/pages/GamePage/ui/end/ProgressPanel'
import { AccountProvider } from '@/lib/account/GameAccount'

function reply(status: number, body: unknown) {
  return {
    ok: true,
    status,
    statusText: '',
    headers: new Headers(),
    json: async () => body,
  } as unknown as Response
}

function withAccount(account: unknown) {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async () =>
    // Un objet neuf à chaque lecture, comme le vrai serveur
    reply(200, { account: structuredClone(account) })
  )
}

const GAIN = {
  xp: 75,
  levelBefore: 1,
  level: 2,
  achievements: [
    {
      id: 'premiere-victoire',
      name: 'Première victoire',
      description: 'Finir premier d’une partie.',
    },
  ],
  packs: 2,
}

describe('Ta progression (fin de partie)', () => {
  afterEach(() => vi.restoreAllMocks())

  it('avec un compte : XP, niveau gagné, succès et paquets gagnés ; le compte est relu', async () => {
    const fetchMock = withAccount({
      pseudo: 'Léa',
      avatar: '🦊',
      createdAt: 'x',
      level: 1,
      look: null,
    })
    render(
      <AccountProvider>
        <ProgressPanel gain={GAIN} />
      </AccountProvider>
    )
    const panel = await screen.findByTestId('progress-gain')
    expect(panel.textContent).toMatch(/\+75 XP/)
    expect(panel.textContent).toMatch(/Niveau 2 !/)
    expect(panel.textContent).toMatch(/Première victoireSuccès débloqué/)
    expect(screen.getByTestId('progress-packs').textContent).toMatch(/2 paquets à ouvrir/)
    expect(screen.getByRole('button', { name: 'Ouvrir un paquet' })).toBeTruthy()
    // Le compte au démarrage, puis relu (niveau et look) avec sa progression pour la barre
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3))
    // … une seule fois : le compte relu ne relance pas la lecture
    await act(() => new Promise((done) => setTimeout(done, 50)))
    expect(fetchMock).toHaveBeenCalledTimes(3)
  })

  it('un paquet s’ouvre sur place, un personnage gagné se choisit', async () => {
    const account = { pseudo: 'Léa', avatar: '🦊', createdAt: 'x', level: 1, look: null }
    const progress = { xp: 75, from: 0, to: 100, packs: { earned: 2, opened: 1, available: 1 } }
    const miso = {
      slot: 'palette',
      id: 'miso:origin',
      label: 'Miso',
      avatar: 'miso',
      character: true,
      rarity: 'rare',
      isNew: true,
      shards: 0,
    }
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input)
      if (url.endsWith('/packs/open')) return reply(200, { pieces: [miso], progress })
      if (url.endsWith('/progress')) return reply(200, { ...progress, packs: { available: 2 } })
      return reply(200, { account: structuredClone(account) })
    })
    render(
      <AccountProvider>
        <ProgressPanel gain={GAIN} />
      </AccountProvider>
    )
    fireEvent.click(await screen.findByRole('button', { name: 'Ouvrir un paquet' }))
    const dialog = await screen.findByTestId('pack-opening')
    fireEvent.click(within(dialog).getByTestId('pack-seal'))
    fireEvent.click(await within(dialog).findByRole('button', { name: 'Tout retourner' }))
    expect(dialog.textContent).toMatch(/PersonnageMiso/)
    fireEvent.click(within(dialog).getByRole('button', { name: 'Choisir Miso' }))
    await vi.waitFor(() => {
      const patch = fetchMock.mock.calls.find(([, init]) => init?.method === 'PATCH')
      expect(JSON.parse(String(patch?.[1]?.body))).toEqual({
        look: { chibi: { avatar: 'miso', palette: 'origin' } },
      })
    })
    expect(screen.getByTestId('progress-packs').textContent).toMatch(/1 paquet à ouvrir/)
  })

  it('avec un compte, gains pas encore arrivés : on patiente', async () => {
    withAccount({ pseudo: 'Léa', avatar: '🦊', createdAt: 'x', level: 1, look: null })
    render(
      <AccountProvider>
        <ProgressPanel gain={null} />
      </AccountProvider>
    )
    expect(await screen.findByText('On fait les comptes…')).toBeTruthy()
  })

  it('sans compte : l’invitation mène au Profil', async () => {
    withAccount(null)
    render(
      <AccountProvider>
        <ProgressPanel gain={null} />
      </AccountProvider>
    )
    const invite = await screen.findByTestId('progress-invite')
    expect(invite.querySelector('a')?.getAttribute('href')).toMatch(/profil$/)
  })
})
