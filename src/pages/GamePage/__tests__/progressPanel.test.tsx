/**
 * Fin de partie : ce que la partie a rapporté au compte (account:progress), ou
 * l'invitation à créer un compte. Serveur simulé (fetch), jamais de réseau.
 */
import { vi, afterEach } from 'vitest'
import { render, screen } from '@testing-library/react'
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
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async () => reply(200, { account }))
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
  unlocked: [
    { slot: 'accessory' as const, id: 'couronne', label: 'Couronne', emoji: '👑' },
    { slot: 'frame' as const, id: 'or', label: 'Or' },
  ],
}

describe('Ta progression (fin de partie)', () => {
  afterEach(() => vi.restoreAllMocks())

  it('avec un compte : XP, niveau gagné, succès et pièces débloquées ; le compte est relu', async () => {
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
    expect(panel.textContent).toMatch(/Succès : Première victoire/)
    expect(panel.textContent).toMatch(/Accessoire 👑, Cadre « Or »/)
    // Une fois au démarrage, une fois pour relire niveau et look
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2))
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
