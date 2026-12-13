/**
 * Réglages : le son, le compte (effacer son nom, se déconnecter), réinitialiser. Le nom et
 * l'avatar vivent dans le Profil, le thème dans l'en-tête.
 */
import { vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

// Pas d'AudioContext dans jsdom
vi.mock('@/utils/sounds', () => ({
  soundManager: {
    setEnabled: vi.fn(),
    setVolume: vi.fn(),
    playClick: vi.fn(),
    playSuccess: vi.fn(),
  },
}))

let account: { pseudo: string } | null = null
vi.mock('@/lib/account/GameAccount', () => ({
  useAccount: () => account,
  useAccountActions: () => ({ logout: vi.fn() }),
}))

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
    expect(screen.queryByRole('link', { name: 'Ouvrir mon profil' })).toBeNull()
    expect(screen.queryByRole('radiogroup', { name: 'Thème' })).toBeNull()
  })

  it('connecté : « Se déconnecter » est dans les réglages', () => {
    account = { pseudo: 'Léa' }
    renderMenu()
    expect(screen.getByRole('button', { name: /Se déconnecter/ })).toBeTruthy()
  })
})
