import { Suspense } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import ErrorBoundary from '@/components/common/ErrorBoundary'
import PageSkeleton from '@/components/layout/PageSkeleton'
import { lazyPage, preloadPages } from '@/utils/lazyPage'

const Friends = () => <h1>Mes amis</h1>
const show = (page: React.ReactElement, resetKey = '/amis') => (
  <MemoryRouter initialEntries={['/amis']}>
    <ErrorBoundary resetKey={resetKey}>
      <Suspense fallback={<PageSkeleton />}>{page}</Suspense>
    </ErrorBoundary>
  </MemoryRouter>
)

it('sa forme d’attente, au nom de la page, puis la page', async () => {
  const Page = lazyPage(async () => ({ default: Friends }))
  render(show(<Page />))
  expect(screen.getByRole('status').getAttribute('aria-busy')).toBe('true')
  expect(screen.getByText('Amis')).toBeTruthy()
  expect(await screen.findByRole('heading', { name: 'Mes amis' })).toBeTruthy()
})

it('chargée d’avance, elle s’affiche sans forme d’attente', async () => {
  const Page = lazyPage(async () => ({ default: Friends }))
  await preloadPages([Page])
  render(show(<Page />))
  expect(screen.getByRole('heading', { name: 'Mes amis' })).toBeTruthy()
})

it('un chargement d’avance raté ne se voit pas : le clic réessaie', async () => {
  const load = vi.fn().mockRejectedValueOnce(new Error('réseau')).mockResolvedValue({
    default: Friends,
  })
  const Page = lazyPage(load)
  await preloadPages([Page])
  render(show(<Page />))
  expect(await screen.findByRole('heading', { name: 'Mes amis' })).toBeTruthy()
})

it('réseau coupé : on peut réessayer, et une autre page efface l’erreur', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  const Broken = lazyPage(() => Promise.reject(new Error('réseau')))
  const { rerender } = render(show(<Broken />))
  expect(await screen.findByText('Cette page ne répond pas')).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Réessayer' })).toBeTruthy()
  rerender(show(<Friends />, '/profil'))
  expect(screen.getByRole('heading', { name: 'Mes amis' })).toBeTruthy()
})
