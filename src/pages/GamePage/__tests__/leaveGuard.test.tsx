import { fireEvent, render, screen } from '@testing-library/react'
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom'
import { expect, it } from 'vitest'
import LeaveGuard from '@/pages/GamePage/ui/LeaveGuard'

const game = () =>
  render(
    <MemoryRouter initialEntries={['/salon/ABC234']}>
      <Link to="/profil">Profil</Link>
      <Routes>
        <Route path="/salon/:code" element={<LeaveGuard />} />
        <Route path="/profil" element={<p>Page profil</p>} />
      </Routes>
    </MemoryRouter>
  )

it('un lien de l’en-tête demande avant de sortir de la partie', () => {
  game()
  fireEvent.click(screen.getByText('Profil'))
  expect(screen.queryByText('Page profil')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Rester' }))
  expect(screen.queryByText('Page profil')).toBeNull()

  fireEvent.click(screen.getByText('Profil'))
  fireEvent.click(screen.getByRole('button', { name: 'Sortir' }))
  expect(screen.getByText('Page profil')).toBeTruthy()
})
