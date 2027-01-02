/** Un thème de la banque : son nom, son univers, et ce qui part avec lui. */
import { vi, beforeEach } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'

const { service } = vi.hoisted(() => ({
  service: { createCategory: vi.fn(), updateCategory: vi.fn(), deleteCategory: vi.fn() },
}))
vi.mock('@/services/categoryService', () => service)
vi.mock('@/utils/sounds', () => ({
  soundManager: { play: vi.fn(), playIfQuiet: vi.fn(), setEnabled: vi.fn(), setVolume: vi.fn() },
}))
vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }))

import ThemeDialog from '@/pages/LibraryPage/ThemeDialog'

const INFOS = [
  { id: 'chansons', name: 'Chansons' },
  // Renommé : son identifiant n'est plus tiré de son nom
  { id: 'films', name: 'Cinéma' },
]
const onDone = vi.fn()
const open = (props: { id?: string; group?: string }) =>
  render(<ThemeDialog infos={INFOS} onDone={onDone} onClose={vi.fn()} {...props} />)
const save = (name: string) => {
  fireEvent.change(screen.getByLabelText('Nom'), { target: { value: name } })
  fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))
}

beforeEach(() => {
  vi.resetAllMocks()
  service.deleteCategory.mockResolvedValue(null)
})

describe('La fenêtre d’un thème', () => {
  it('renommer garde l’identifiant : ses extraits ne bougent pas', async () => {
    open({ id: 'films' })
    save('Grand écran')
    await waitFor(() => expect(onDone).toHaveBeenCalledWith('films'))
    expect(service.updateCategory).toHaveBeenCalledWith(
      'films',
      expect.objectContaining({ name: 'Grand écran', group: 'ecrans' })
    )
    expect(service.createCategory).not.toHaveBeenCalled()
  })

  it('un nouveau thème prend le genre de son univers, et peut se ranger à part', async () => {
    open({ group: 'musique' })
    save('Rap français')
    await waitFor(() =>
      expect(service.createCategory).toHaveBeenLastCalledWith(
        expect.objectContaining({
          id: 'musique-rap-francais',
          name: 'Rap français',
          group: 'musique',
        })
      )
    )
    fireEvent.click(screen.getByRole('button', { name: 'À part' }))
    save('Divers')
    await waitFor(() =>
      expect(service.createCategory).toHaveBeenLastCalledWith(
        expect.objectContaining({ id: 'divers', name: 'Divers', group: '' })
      )
    )
  })

  it('ne prend pas le nom d’un autre, renommé ou non', () => {
    open({})
    save('cinéma')
    expect(screen.getByRole('alert').textContent).toBe('« Cinéma » existe déjà.')
    expect(service.createCategory).not.toHaveBeenCalled()
  })

  it('vide, il part tout de suite ; avec des extraits, il se confirme', async () => {
    service.deleteCategory.mockResolvedValueOnce({ count: 12, shared: 1 })
    open({ id: 'films' })
    const remove = () =>
      fireEvent.click(screen.getAllByRole('button', { name: 'Supprimer' }).at(-1)!)
    remove()
    await screen.findByText(
      '12 extraits à la corbeille avec lui. 1 extrait gardé dans un autre thème.'
    )
    expect(service.deleteCategory).toHaveBeenCalledExactlyOnceWith('films', false)
    expect(onDone).not.toHaveBeenCalled()
    remove()
    await waitFor(() => expect(onDone).toHaveBeenCalledExactlyOnceWith())
    expect(service.deleteCategory).toHaveBeenLastCalledWith('films', true)
  })
})
