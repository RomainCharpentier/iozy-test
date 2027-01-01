/**
 * Réglages : le son, le compte (effacer son nom, se déconnecter), réinitialiser. Le nom et
 * l'avatar vivent dans le Profil, le thème dans l'en-tête.
 */
import { vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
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
vi.mock('@/lib/account/GameAccount', () => ({
  useAccount: () => account,
  useAccountActions: () => ({ logout: vi.fn(), deleteAccount }),
}))

const changePassword = vi.hoisted(() => vi.fn())
vi.mock('@/api/account', () => ({
  accountApi: { changePassword, progress: () => new Promise(() => {}) },
}))

import { ApiError } from '@/api/client'
import SettingsMenu from '@/pages/SettingsPage/SettingsMenu'

const renderMenu = () =>
  render(
    <MemoryRouter>
      <SettingsMenu />
    </MemoryRouter>
  )

describe('SettingsMenu', () => {
  it('sans compte : effacer son nom, pas de déconnexion ni de section avatar', () => {
    account = null
    renderMenu()
    expect(screen.getByRole('button', { name: /Effacer mon nom des parties/ })).toBeTruthy()
    expect(screen.queryByRole('button', { name: /Se déconnecter/ })).toBeNull()
    expect(screen.queryByRole('button', { name: /mot de passe/ })).toBeNull()
    expect(screen.queryByRole('link', { name: 'Ouvrir mon profil' })).toBeNull()
    expect(screen.queryByRole('radiogroup', { name: 'Thème' })).toBeNull()
  })

  it('connecté : « Se déconnecter » est dans les réglages', () => {
    account = { pseudo: 'Léa' }
    renderMenu()
    expect(screen.getByRole('button', { name: /Se déconnecter/ })).toBeTruthy()
  })

  it('connecté : change son mot de passe, l’erreur sous son champ', async () => {
    account = { pseudo: 'Léa' }
    renderMenu()
    fireEvent.click(screen.getByRole('button', { name: 'Changer mon mot de passe' }))
    const current = screen.getByLabelText('Mot de passe actuel')
    const next = screen.getByLabelText('Nouveau mot de passe')
    const save = screen.getByRole('button', { name: 'Enregistrer' })

    fireEvent.change(current, { target: { value: 'faux' } })
    fireEvent.change(next, { target: { value: 'court' } })
    fireEvent.click(save)
    expect(screen.getByRole('alert').id).toBe('settings-password-error')
    expect(changePassword).not.toHaveBeenCalled()

    changePassword.mockRejectedValueOnce(new ApiError('Refusé', 400, { field: 'current' }))
    fireEvent.change(next, { target: { value: 'motdepasse2' } })
    fireEvent.click(save)
    await waitFor(() => expect(screen.getByRole('alert').id).toBe('settings-current-error'))

    changePassword.mockResolvedValueOnce(undefined)
    fireEvent.change(current, { target: { value: 'motdepasse1' } })
    fireEvent.click(save)
    await waitFor(() => expect(screen.queryByTestId('password-form')).toBeNull())
    expect(changePassword).toHaveBeenLastCalledWith('motdepasse1', 'motdepasse2')
  })

  it('connecté : supprime son compte, mot de passe puis confirmation', async () => {
    account = { pseudo: 'Léa' }
    renderMenu()
    fireEvent.click(screen.getByRole('button', { name: 'Supprimer mon compte' }))
    fireEvent.change(screen.getByLabelText('Mot de passe'), { target: { value: 'motdepasse1' } })
    fireEvent.click(screen.getByRole('button', { name: 'Continuer' }))
    expect(deleteAccount).not.toHaveBeenCalled()

    deleteAccount.mockRejectedValueOnce(new ApiError('Refusé', 400, { field: 'current' }))
    fireEvent.click(within(screen.getByRole('dialog')).getByText('Supprimer mon compte'))
    await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('Refusé'))
    expect(deleteAccount).toHaveBeenCalledWith('motdepasse1')
  })

  it('un admin ne supprime pas son compte d’ici', () => {
    account = { pseudo: 'admin', admin: true }
    renderMenu()
    expect(screen.queryByRole('button', { name: 'Supprimer mon compte' })).toBeNull()
  })
})
