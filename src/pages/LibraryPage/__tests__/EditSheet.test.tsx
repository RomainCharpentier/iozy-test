/**
 * L'éditeur dans la Bibliothèque : la fiche s'ouvre par-dessus et rend la recherche, les extraits
 * à traiter (à compléter, liens à réparer), la saisie protégée.
 */
import { vi, beforeEach } from 'vitest'
import { act, render, screen, fireEvent, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import type { Question } from '@/types'

vi.mock('@/services/categoryService', () => ({
  loadCategories: vi.fn().mockResolvedValue([
    { id: 'animes', name: 'Animes', emoji: '🎌' },
    { id: 'films', name: 'Films', emoji: '🎬' },
    { id: 'jeux', name: 'Jeux vidéo', emoji: '🎮' },
  ]),
}))

const { getAllQuestions, works, issues, clearLinkIssue } = vi.hoisted(() => ({
  clearLinkIssue: vi.fn(),
  getAllQuestions: vi.fn(),
  works: vi.fn(),
  issues: vi.fn(),
}))
vi.mock('@/services/questionService', () => ({
  QuestionService: {
    getAllQuestions,
    updateQuestion: vi.fn(),
    deleteQuestion: vi.fn(),
    isConflict: () => false,
    isUnauthorized: (e: unknown) => (e as { status?: number })?.status === 401,
  },
}))
vi.mock('@/api/library', () => ({ libraryApi: { works, pending: async () => [] } }))
vi.mock('@/services/extractService', async (original) => ({
  ...(await original<typeof import('@/services/extractService')>()),
  loadLinkIssues: issues,
  clearLinkIssue,
  restoreFromTrash: vi.fn(),
}))
let canEdit = true
vi.mock('@/hooks/useCanEdit', () => ({ useCanEdit: () => canEdit }))

vi.mock('@/utils/sounds', () => ({
  soundManager: { play: vi.fn(), playIfQuiet: vi.fn(), setEnabled: vi.fn(), setVolume: vi.fn() },
}))

vi.mock('sonner', () => ({
  toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }),
}))

const { getYouTubeInfo, getYouTubeMetadata, measureLoudness } = vi.hoisted(() => ({
  getYouTubeInfo: vi.fn(),
  getYouTubeMetadata: vi.fn(),
  measureLoudness: vi.fn(),
}))
vi.mock('@/lib/media/measureLoudness', () => ({
  canMeasureLoudness: () => true,
  measureLoudness,
}))
vi.mock('@/utils/youtube', async (original) => ({
  ...(await original<typeof import('@/utils/youtube')>()),
  getYouTubeInfo,
  getYouTubeMetadata,
}))

import { toast } from 'sonner'
import { QuestionService } from '@/services/questionService'
import { restoreFromTrash, type LinkIssue } from '@/services/extractService'
import LibraryPage, { forgetLibraryView } from '@/pages/LibraryPage/LibraryPage'

beforeEach(() => {
  forgetLibraryView()
  vi.clearAllMocks()
  canEdit = true
  issues.mockResolvedValue({})
  getYouTubeMetadata.mockResolvedValue(null)
  getYouTubeInfo.mockResolvedValue({})
  vi.mocked(QuestionService.updateQuestion).mockImplementation(async (_key, saved) => saved)
})

const video = (id: string) => id.padEnd(11, '0')
const q = (id: string, category = 'films'): Question => ({
  id,
  category,
  type: 'video',
  mediaUrl: `https://www.youtube.com/watch?v=${video(id)}`,
  answer: `Réponse ${id}`,
})
const done = (id: string): Question => ({ ...q(id), hint: 'x', tags: ['Années 90'] })
const dead = (id: string) => ({ key: id, status: 'dead' }) as LinkIssue

/** La page, sa banque chargée ; une œuvre par extrait */
async function renderLibrary(bank: Question[]) {
  getAllQuestions.mockResolvedValue(bank)
  works.mockResolvedValue(
    bank.map((one) => ({
      id: one.id,
      title: one.answer,
      categories: [one.category],
      sounds: [{ video: video(one.id ?? ''), start: one.startTime ?? 0 }],
    }))
  )
  const view = render(
    <MemoryRouter>
      <LibraryPage />
    </MemoryRouter>
  )
  await act(async () => {})
  return view
}

const extracts = () => within(screen.getByTestId('extracts')).getAllByRole('button')
const search = () => screen.getByPlaceholderText('Titre, artiste') as HTMLInputElement
const answer = () => screen.getByLabelText('Réponse') as HTMLInputElement
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }))
const openSheet = (id: string) => {
  click(new RegExp(`^Réponse ${id}`))
}

describe('Corriger un son sans quitter la Bibliothèque', () => {
  it('le titre ouvre sa fiche, et la fermer rend la recherche', async () => {
    await renderLibrary([done('a1'), done('a2')])
    fireEvent.change(search(), { target: { value: 'a2' } })
    await waitFor(() => expect(screen.queryByText('Réponse a1')).toBeNull())
    openSheet('a2')
    expect(answer().value).toBe('Réponse a2')
    expect(screen.queryByRole('button', { name: /^Revenir à «/ })).toBeNull()
    click('Fermer')
    expect(screen.queryByTestId('edit')).toBeNull()
    expect(search().value).toBe('a2')
    expect(works).toHaveBeenCalledTimes(1)
  })

  it('la vignette écoute ; de là, le crayon ouvre la fiche avec sa flèche', async () => {
    await renderLibrary([done('a1')])
    click('Écouter « Réponse a1 »')
    expect(screen.queryByRole('button', { name: 'Écouter l’extrait' })).toBeNull()
    click('Modifier « Réponse a1 »')
    click('Revenir à « Réponse a1 »')
    expect(screen.getByTestId('work')).toBeTruthy()
  })

  it('enregistre, ferme et relit les œuvres', async () => {
    await renderLibrary([done('a1'), done('a2')])
    openSheet('a1')
    expect(screen.queryByRole('button', { name: 'Enregistrer et suivant' })).toBeNull()
    fireEvent.change(answer(), { target: { value: 'Naruto' } })
    click('Enregistrer')
    await waitFor(() => expect(screen.queryByTestId('edit')).toBeNull())
    expect(QuestionService.updateQuestion).toHaveBeenCalledExactlyOnceWith(
      'a1',
      expect.objectContaining({ id: 'a1', answer: 'Naruto' })
    )
    expect(works).toHaveBeenCalledTimes(2)
  })

  it('d’une œuvre à plusieurs sons, on revient à ses sons', async () => {
    getAllQuestions.mockResolvedValue([done('a1'), { ...done('a1'), id: 'b1', startTime: 30 }])
    works.mockResolvedValue([
      {
        id: 'w',
        title: 'Naruto',
        categories: ['films'],
        sounds: [
          { video: video('a1'), start: 0, song: 'Un' },
          { video: video('a1'), start: 30, song: 'Deux' },
        ],
      },
    ])
    render(
      <MemoryRouter>
        <LibraryPage />
      </MemoryRouter>
    )
    fireEvent.click(await screen.findByRole('button', { name: /^Naruto/ }))
    // Ouverte par le titre : rien ne se lance
    expect(screen.getByRole('button', { name: 'Écouter l’extrait' })).toBeTruthy()
    click(/^Deux/)
    // Deux plages d'une même vidéo : c'est la bonne qui s'ouvre
    fireEvent.change(answer(), { target: { value: 'y' } })
    click('Enregistrer')
    await waitFor(() =>
      expect(QuestionService.updateQuestion).toHaveBeenLastCalledWith('b1', expect.anything())
    )
    const again = await screen.findByTestId('work')
    expect(again.querySelector('[aria-current]')?.textContent).toContain('Deux')
    expect(screen.getByRole('button', { name: 'Écouter l’extrait' })).toBeTruthy()
    // La flèche revient aux sons, la croix à la Bibliothèque
    click(/^Deux/)
    click('Revenir à « Naruto »')
    expect(screen.getByTestId('work')).toBeTruthy()
    click(/^Deux/)
    click('Fermer')
    expect(screen.queryByTestId('edit')).toBeNull()
    expect(screen.queryByTestId('work')).toBeNull()
  })

  it('supprime ; « Annuler » remet l’extrait', async () => {
    vi.mocked(restoreFromTrash).mockResolvedValue(done('a1'))
    await renderLibrary([done('a1'), done('a2')])
    openSheet('a1')
    click('Supprimer')
    await waitFor(() => expect(screen.queryByTestId('edit')).toBeNull())
    expect(QuestionService.deleteQuestion).toHaveBeenCalledWith('a1')
    const undo = vi.mocked(toast).mock.calls[0][1]?.action as { onClick: () => Promise<void> }
    await act(() => undo.onClick())
    openSheet('a1')
    expect(answer().value).toBe('Réponse a1')
  })

  it('sans droit d’édition, la banque n’est même pas demandée', async () => {
    canEdit = false
    await renderLibrary([q('a1')])
    expect(getAllQuestions).not.toHaveBeenCalled()
    expect(screen.queryByRole('group', { name: 'À traiter' })).toBeNull()
  })

  it('banque illisible : on écoute, rien ne se modifie', async () => {
    getAllQuestions.mockRejectedValueOnce(new Error('Failed to fetch'))
    works.mockResolvedValue([
      { id: 'w', title: 'Naruto', categories: ['films'], sounds: [{ video: 'x', start: 0 }] },
    ])
    render(
      <MemoryRouter>
        <LibraryPage />
      </MemoryRouter>
    )
    fireEvent.click(await screen.findByRole('button', { name: /^Naruto/ }))
    await waitFor(() => expect(toast.error).toHaveBeenCalled())
    expect(screen.queryByRole('button', { name: /Modifier/ })).toBeNull()
  })
})

describe('Les extraits à traiter', () => {
  it('« À compléter » : une carte par extrait, et la recherche s’y applique', async () => {
    await renderLibrary([q('a1'), q('a2'), done('f1')])
    click(/À compléter 2/)
    expect(extracts()).toHaveLength(2)
    fireEvent.change(search(), { target: { value: 'a2' } })
    await waitFor(() => expect(extracts()).toHaveLength(1))
    fireEvent.change(search(), { target: { value: '' } })
    click(/À compléter/)
    expect(screen.queryByTestId('extracts')).toBeNull()
  })

  it('« Liens à réparer » dit lesquels ; la pastille n’est là que s’il y en a', async () => {
    const first = await renderLibrary([done('a1'), done('a2')])
    expect(screen.queryByRole('button', { name: /Liens à réparer/ })).toBeNull()
    first.unmount()
    issues.mockResolvedValue({ a1: dead('a1') })
    await renderLibrary([done('a1'), done('a2')])
    click(/Liens à réparer 1/)
    expect(extracts().map((card) => card.textContent)).toEqual([
      expect.stringContaining('Lien mort'),
    ])
  })

  it('« Signalés » : le plus signalé d’abord ; « C’est bon » passe au suivant, corriger suffit aussi', async () => {
    clearLinkIssue.mockResolvedValue(undefined)
    const flagged = (key: string, flags: number) => ({ key, status: 'ok', flags }) as LinkIssue
    issues.mockResolvedValue({ a1: flagged('a1', 1), a2: flagged('a2', 3) })
    await renderLibrary([done('a1'), done('a2'), done('a3')])
    expect(screen.queryByRole('button', { name: /Liens à réparer/ })).toBeNull()
    click(/Signalés 2/)
    expect(extracts().map((card) => card.textContent)).toEqual([
      expect.stringContaining('Réponse a2'),
      expect.stringContaining('Réponse a1'),
    ])
    fireEvent.click(extracts()[0])
    expect(screen.getByTestId('edit').textContent).toContain('Signalé par 3 joueurs')
    click('C’est bon')
    await waitFor(() => expect(answer().value).toBe('Réponse a1'))
    expect(clearLinkIssue.mock.calls).toEqual([['a2']])
    fireEvent.change(answer(), { target: { value: 'Naruto' } })
    click('Enregistrer')
    await waitFor(() => expect(screen.queryByTestId('edit')).toBeNull())
    expect(screen.getByRole('button', { name: /Signalés 0/ })).toBeTruthy()
  })

  it('« Enregistrer et suivant » passe à celui d’après, puis ferme au dernier', async () => {
    await renderLibrary([q('a1'), q('a2')])
    click(/À compléter 2/)
    fireEvent.click(extracts()[0])
    fireEvent.change(answer(), { target: { value: 'Naruto' } })
    click('Enregistrer et suivant')
    await waitFor(() => expect(answer().value).toBe('Réponse a2'))
    expect(screen.queryByRole('button', { name: 'Enregistrer et suivant' })).toBeNull()
    click('Enregistrer')
    await waitFor(() => expect(screen.queryByTestId('edit')).toBeNull())
    // Sans modification, rien n'est écrit
    expect(QuestionService.updateQuestion).toHaveBeenCalledTimes(1)
  })

  it('un indice ou un lien, absent des œuvres, trouve son extrait', async () => {
    await renderLibrary([{ ...done('a1'), hint: 'Ninja blond' }, done('a2')])
    fireEvent.change(search(), { target: { value: 'ninja' } })
    await waitFor(() => expect(extracts()).toHaveLength(1))
    fireEvent.change(search(), { target: { value: q('a2').mediaUrl } })
    await waitFor(() => expect(extracts()[0].textContent).toContain('Réponse a2'))
  })

  it('garde recherche et filtre au retour', async () => {
    const view = await renderLibrary([q('a1'), q('a2')])
    click(/À compléter/)
    fireEvent.change(search(), { target: { value: 'a2' } })
    await waitFor(() => expect(extracts()).toHaveLength(1))
    view.unmount()
    await renderLibrary([q('a1'), q('a2')])
    expect(search().value).toBe('a2')
    expect(extracts()).toHaveLength(1)
  })
})

/** La fiche du premier extrait */
async function renderEditor(bank: Question[] = [q('a1'), q('a2')]) {
  const view = await renderLibrary(bank)
  openSheet(bank[0].id ?? '')
  return view
}

describe("Fiche de l'éditeur", () => {
  it('le volume part de la mesure, se règle, et revient au volume détecté', async () => {
    await renderEditor([{ ...q('a1'), loudness: 2 }])
    const volume = () => screen.getByLabelText('Volume') as HTMLInputElement
    const reset = () =>
      screen.getByRole('button', { name: 'Revenir au volume détecté' }) as HTMLButtonElement
    expect(volume().value).toBe('63')
    expect(reset().disabled).toBe(true)
    fireEvent.change(volume(), { target: { value: '40' } })
    fireEvent.click(reset())
    expect(volume().value).toBe('63')
    fireEvent.change(volume(), { target: { value: '40' } })
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))
    await waitFor(() =>
      expect(QuestionService.updateQuestion).toHaveBeenCalledWith(
        'a1',
        expect.objectContaining({ volume: 40, loudness: 2 })
      )
    )
  })

  it('un extrait sans mesure se mesure d’un clic, et un échec se dit', async () => {
    await renderEditor([q('a1')])
    expect(screen.getByText('non mesuré')).toBeTruthy()
    const measure = () => screen.getByRole('button', { name: 'Mesurer le volume' })
    // Partage de l'onglet refusé : rien à dire
    measureLoudness.mockRejectedValueOnce(new DOMException('', 'NotAllowedError'))
    fireEvent.click(measure())
    await waitFor(() => expect((measure() as HTMLButtonElement).disabled).toBe(false))
    expect(toast.error).not.toHaveBeenCalled()
    measureLoudness.mockRejectedValueOnce(new Error('sans son'))
    fireEvent.click(measure())
    await waitFor(() => expect(toast.error).toHaveBeenCalled())
    await waitFor(() => expect((measure() as HTMLButtonElement).disabled).toBe(false))
    measureLoudness.mockResolvedValueOnce(-8.2)
    fireEvent.click(measure())
    expect(await screen.findByText('-8,2 dB')).toBeTruthy()
    expect(measureLoudness).toHaveBeenLastCalledWith(video('a1'), 0, undefined)
    expect((screen.getByLabelText('Volume') as HTMLInputElement).value).toBe('100')
  })

  it('change la vidéo : le reste de la fiche reste, la durée et l’image fixe se relisent', async () => {
    getYouTubeMetadata.mockResolvedValue({ title: 'Titre (Official Audio)' })
    getYouTubeInfo.mockResolvedValue({ duration: 180 })
    await renderEditor([{ ...q('a1'), hint: 'Indice', startTime: 30, loudness: 2 }])
    const video = () => screen.getByLabelText('Vidéo') as HTMLInputElement
    fireEvent.change(video(), { target: { value: 'https://youtu.be/abcdefghijk' } })
    expect(screen.getByText('non mesuré')).toBeTruthy()
    await waitFor(() =>
      expect((screen.getByLabelText('Image fixe') as HTMLInputElement).checked).toBe(true)
    )
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))
    await waitFor(() =>
      expect(QuestionService.updateQuestion).toHaveBeenCalledWith(
        'a1',
        expect.objectContaining({
          id: 'a1',
          mediaUrl: 'https://www.youtube.com/watch?v=abcdefghijk',
          hint: 'Indice',
          startTime: 0,
          duration: 180,
          still: true,
        })
      )
    )
  })

  it('refuse un lien incomplet ou une vidéo introuvable', async () => {
    await renderEditor([q('a1')])
    const type = (value: string) =>
      fireEvent.change(screen.getByLabelText('Vidéo'), { target: { value } })
    type('https://youtu.be/abc')
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))
    expect(toast.error).toHaveBeenCalledWith('Lien YouTube invalide.')
    type('https://youtu.be/abcdefghijk')
    expect((await screen.findByRole('alert')).textContent).toMatch(/introuvable/)
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))
    await waitFor(() => expect(toast.error).toHaveBeenCalledTimes(2))
    expect(QuestionService.updateQuestion).not.toHaveBeenCalled()
  })

  it('l’année saisie remplace le choix de l’époque', async () => {
    await renderEditor([{ ...q('a1'), tags: ['Années 90'] }])
    expect(screen.getByRole('group', { name: 'Époque' })).toBeTruthy()
    fireEvent.change(screen.getByLabelText('Année'), { target: { value: '1994' } })
    expect(screen.queryByRole('group', { name: 'Époque' })).toBeNull()
  })

  it('un refus du serveur garde la saisie et l’extrait ouvert', async () => {
    vi.mocked(QuestionService.updateQuestion).mockRejectedValue(new Error('refusé'))
    await renderEditor()
    fireEvent.change(answer(), { target: { value: 'Naruto' } })
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('refusé'))
    expect(answer().value).toBe('Naruto')
  })

  it('prévient avant de perdre une saisie, et la garde quand on quitte la page', async () => {
    const view = await renderEditor()
    fireEvent.change(answer(), { target: { value: 'Naruto' } })
    click('Fermer')
    fireEvent.click(await screen.findByRole('button', { name: 'Garder' }))
    expect(answer().value).toBe('Naruto')
    // « Précédent » du navigateur, puis retour
    view.unmount()
    await renderLibrary([q('a1'), q('a2')])
    expect(answer().value).toBe('Naruto')

    click('Fermer')
    fireEvent.click(await screen.findByRole('button', { name: 'Abandonner' }))
    await waitFor(() => expect(screen.queryByTestId('edit')).toBeNull())
    openSheet('a1')
    expect(answer().value).toBe('Réponse a1')
  })

  it('les autres réponses s’ajoutent et se retirent en étiquettes', async () => {
    await renderEditor([{ ...q('a1'), aliases: ['Un'] }])
    const input = screen.getByLabelText('Aussi accepté')
    fireEvent.change(input, { target: { value: 'Deux' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(screen.getByText('Deux')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /Retirer « Un »/ }))
    expect(screen.queryByText('Un')).toBeNull()
  })
})
