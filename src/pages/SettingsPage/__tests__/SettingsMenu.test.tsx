/**
 * Réglages : le nom et l'avatar sont passés dans le Profil ; ici, un lien y mène.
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

import SettingsMenu from '@/pages/SettingsPage/SettingsMenu'

describe('SettingsMenu', () => {
  it('renvoie au Profil pour le nom et l’avatar', () => {
    render(
      <MemoryRouter>
        <SettingsMenu />
      </MemoryRouter>
    )
    expect(screen.getByRole('link', { name: 'Ouvrir mon profil' }).getAttribute('href')).toBe(
      '/profil'
    )
    expect(screen.queryByRole('radiogroup', { name: 'Avatar' })).toBeNull()
  })
})
