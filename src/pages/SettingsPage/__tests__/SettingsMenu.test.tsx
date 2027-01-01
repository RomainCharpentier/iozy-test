/**
 * Réglages : le son, l'affichage et le compte d'un seul bloc. Chaque changement s'enregistre
 * aussitôt ; un formulaire du compte prend la place de ses lignes.
 */
import { vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

// Pas d'AudioContext dans jsdom
vi.mock('@/utils/sounds', () => ({
  soundManager: {
    play: vi.fn(),
    playIfQuiet: vi.fn(),
    setEnabled: vi.fn(),
    setVolume: vi.fn(),
  },
}))

let account: { pseudo: string; admin?: boolean } | null = null
const deleteAccount = vi.hoisted(() => vi.fn())
const rename = vi.hoisted(() => vi.fn())
vi.mock('@/lib/account/GameAccount', () => ({
  useAccount: () => account,
  useAccountActions: () => ({ logout: vi.fn(), deleteAccount }),
  useAccountRename: () => rename,
}))

const changePassword = vi.hoisted(() => vi.fn())
vi.mock('@/api/account', () => ({ accountApi: { changePassword } }))

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }))
vi.mock('sonner', () => ({ toast }))

import { ApiError } from '@/api/client'
import SettingsMenu from '@/pages/SettingsPage/SettingsMenu'
import { settingsService } from '@/services/settingsService'

const renderMenu = () =>
  render(
    <MemoryRouter>
      <SettingsMenu />
    </MemoryRouter>
  )
const button = (name: string | RegExp) => screen.getByRole('button', { name })
const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label, { selector: 'input' }), { target: { value } })

beforeEach(() => {
  account = null
  settingsService.resetSettings()
  vi.clearAllMocks()
  rename.mockResolvedValue(null)
})

describe('SettingsMenu : son et affichage', () => {
  it('remet les réglages d’origine sans toucher au nom, et sait l’annuler', () => {
    settingsService.updateSetting('username', 'Léa')
    renderMenu()
    expect(screen.queryByRole('button', { name: 'Réglages d’origine' })).toBeNull()

    type('Volume des extraits', '20')
    fireEvent.click(screen.getByRole('radio', { name: 'Clair' }))
    fireEvent.click(button('Réglages d’origine'))
    expect(settingsService.getSettings()).toMatchObject({
      mediaVolume: 60,
      theme: 'dark',
      username: 'Léa',
    })
    expect(screen.queryByRole('button', { name: 'Réglages d’origine' })).toBeNull()

    toast.success.mock.calls[0][1].action.onClick()
    expect(settingsService.getSettings()).toMatchObject({ mediaVolume: 20, theme: 'light' })
  })

  it('effets à zéro : les sons qui en dépendent s’éteignent', () => {
    renderMenu()
    const chat = screen.getByRole('switch', { name: 'Son des messages' }) as HTMLInputElement
    expect(chat.disabled).toBe(false)
    type('Volume des effets', '0')
    expect(chat.disabled).toBe(true)
  })

  it('les effets coupés par l’ancien interrupteur se montrent à zéro et se rallument', () => {
    settingsService.updateSetting('soundEnabled', false)
    renderMenu()
    const effects = screen.getByLabelText('Volume des effets') as HTMLInputElement
    expect(effects.value).toBe('0')
    fireEvent.change(effects, { target: { value: '35' } })
    expect(settingsService.getSettings()).toMatchObject({ soundEnabled: true, soundVolume: 35 })
  })
})

describe('SettingsMenu : compte', () => {
  it('sans compte : le pseudo de l’appareil et la connexion, rien d’autre', async () => {
    renderMenu()
    expect(screen.getByRole('link', { name: 'Se connecter' })).toBeTruthy()
    for (const name of [/Se déconnecter/, /Mot de passe/, /Supprimer/]) {
      expect(screen.queryByRole('button', { name })).toBeNull()
    }

    fireEvent.click(button(/Pseudo/))
    type('Pseudo', 'L')
    fireEvent.click(button('Enregistrer'))
    await waitFor(() => expect(screen.getByRole('alert')).toBeTruthy())
    type('Pseudo', 'Léa')
    fireEvent.click(button('Enregistrer'))
    await waitFor(() => expect(button(/Pseudo/).textContent).toContain('Léa'))
    expect(settingsService.getSetting('username')).toBe('Léa')
  })

  it('connecté : un pseudo déjà pris reste à corriger', async () => {
    account = { pseudo: 'Léa' }
    rename.mockResolvedValueOnce('Ce pseudo est pris.')
    renderMenu()
    expect(button('Se déconnecter')).toBeTruthy()
    fireEvent.click(button(/Pseudo/))
    type('Pseudo', 'Romy')
    fireEvent.click(button('Enregistrer'))
    await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('Ce pseudo est pris.'))
    expect(toast.success).not.toHaveBeenCalled()
  })

  it('connecté : change son mot de passe, l’erreur sous son champ', async () => {
    account = { pseudo: 'Léa' }
    renderMenu()
    fireEvent.click(button('Mot de passe'))

    type('Actuel', 'faux')
    type('Nouveau', 'court')
    fireEvent.click(button('Enregistrer'))
    expect(screen.getByRole('alert').id).toBe('settings-password-error')
    expect(changePassword).not.toHaveBeenCalled()

    changePassword.mockRejectedValueOnce(new ApiError('Refusé', 400, { field: 'current' }))
    type('Nouveau', 'motdepasse2')
    fireEvent.click(button('Enregistrer'))
    await waitFor(() => expect(screen.getByRole('alert').id).toBe('settings-current-error'))

    changePassword.mockResolvedValueOnce(undefined)
    type('Actuel', 'motdepasse1')
    fireEvent.click(button('Enregistrer'))
    await waitFor(() => expect(screen.queryByTestId('password-form')).toBeNull())
    expect(changePassword).toHaveBeenLastCalledWith('motdepasse1', 'motdepasse2')
  })

  it('connecté : ne supprime son compte qu’avec le mot de passe', async () => {
    account = { pseudo: 'Léa' }
    renderMenu()
    fireEvent.click(button('Supprimer mon compte'))
    expect((button('Supprimer') as HTMLButtonElement).disabled).toBe(true)
    fireEvent.click(button('Garder'))
    fireEvent.click(button('Supprimer mon compte'))

    deleteAccount.mockRejectedValueOnce(new ApiError('Refusé', 400, { field: 'current' }))
    type('Mot de passe', 'motdepasse1')
    fireEvent.click(button('Supprimer'))
    await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('Refusé'))
    expect(deleteAccount).toHaveBeenCalledTimes(1)
    expect(deleteAccount).toHaveBeenCalledWith('motdepasse1')
  })

  it('un admin ne supprime pas son compte d’ici', () => {
    account = { pseudo: 'admin', admin: true }
    renderMenu()
    expect(screen.queryByRole('button', { name: 'Supprimer mon compte' })).toBeNull()
  })
})
