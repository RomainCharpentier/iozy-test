/**
 * Les outils de l'éditeur dans la Bibliothèque : la fenêtre d'un son, qui s'enregistre au champ
 * quitté, les listes à traiter, plusieurs sons à la fois, l'ajout.
 */
import { vi, beforeEach } from 'vitest'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import type { Question } from '@/types'

vi.mock('@/services/categoryService', async (original) => ({
  ...(await original<object>()),
  loadCategories: vi.fn().mockResolvedValue([
    { id: 'chansons', name: 'Chansons' },
    { id: 'films', name: 'Films' },
    { id: 'jeux', name: 'Jeux vidéo' },
  ]),
}))

const { service, sounds, issues, clearLinkIssue, suggest } = vi.hoisted(() => ({
  service: {
    getAllQuestions: vi.fn(),
    updateQuestion: vi.fn(),
    deleteQuestion: vi.fn(),
    addQuestion: vi.fn(),
  },
  sounds: vi.fn(),
  issues: vi.fn(),
  clearLinkIssue: vi.fn(),
  suggest: vi.fn(),
}))
vi.mock('@/services/questionService', () => ({
  QuestionService: {
    ...service,
    isConflict: (e: unknown) => (e as { status?: number })?.status === 409,
    isUnauthorized: (e: unknown) => (e as { status?: number })?.status === 401,
  },
}))
vi.mock('@/api/library', () => ({
  libraryApi: { sounds, pending: async () => [], mine: async () => [] },
}))
vi.mock('@/services/extractService', async (original) => ({
  ...(await original<object>()),
  loadLinkIssues: issues,
  clearLinkIssue,
  restoreFromTrash: vi.fn(),
}))
vi.mock('@/services/suggestionService', () => ({
  suggestionService: { suggest, hasAi: async () => false },
}))
vi.mock('@/components/editor/useHasAi', () => ({ useHasAi: () => false }))
vi.mock('@/hooks/useCanEdit', () => ({ useCanEdit: () => true }))
const youtube = vi.hoisted(() => ({ isReady: false, error: null }))
vi.mock('@/hooks/useYouTubeAPI', () => ({ useYouTubeAPI: () => ({ ...youtube }) }))
vi.mock('@/utils/sounds', () => ({
  soundManager: { play: vi.fn(), playIfQuiet: vi.fn(), setEnabled: vi.fn(), setVolume: vi.fn() },
}))
vi.mock('sonner', () => ({
  toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }),
}))

const { getYouTubeInfo, getYouTubeMetadata, getPlaylistVideos, measureLoudness } = vi.hoisted(
  () => ({
    getYouTubeInfo: vi.fn(),
    getYouTubeMetadata: vi.fn(),
    getPlaylistVideos: vi.fn(),
    measureLoudness: vi.fn(),
  })
)
vi.mock('@/lib/media/measureLoudness', () => ({
  canMeasureLoudness: () => true,
  measureLoudness,
}))
vi.mock('@/utils/youtube', async (original) => ({
  ...(await original<object>()),
  getYouTubeInfo,
  getYouTubeMetadata,
  getPlaylistVideos,
}))

import { toast } from 'sonner'
import { restoreFromTrash, type LinkIssue } from '@/services/extractService'
import LibraryPage, { forgetLibraryView } from '@/pages/LibraryPage/LibraryPage'

const video = (id: string) => id.padEnd(11, '0')
const q = (id: string, patch: Partial<Question> = {}): Question => ({
  id,
  category: 'films',
  type: 'video',
  mediaUrl: `https://www.youtube.com/watch?v=${video(id)}`,
  answer: `Film ${id}`,
  ...patch,
})
const done = (id: string, patch: Partial<Question> = {}) =>
  q(id, { hint: 'x', fields: { year: '1994' }, tags: ['Années 90'], loudness: 2, ...patch })

beforeEach(() => {
  forgetLibraryView()
  vi.clearAllMocks()
  youtube.isReady = false
  issues.mockResolvedValue({})
  sounds.mockResolvedValue([])
  getYouTubeMetadata.mockResolvedValue({ title: 'Clip', videoId: 'x', thumbnailUrl: '' })
  getYouTubeInfo.mockResolvedValue({})
  service.updateQuestion.mockImplementation(async (_key, saved) => saved)
  service.deleteQuestion.mockResolvedValue(undefined)
  service.addQuestion.mockImplementation(async (added) => ({ ...added, id: 'new' }))
})

async function open(bank: Question[], state?: object) {
  service.getAllQuestions.mockResolvedValue(bank)
  const view = render(
    <MemoryRouter initialEntries={[{ pathname: '/bibliotheque', state }]}>
      <LibraryPage />
    </MemoryRouter>
  )
  await act(async () => {})
  return view
}

const names = () =>
  [...(screen.queryByTestId('sounds')?.querySelectorAll('[data-id] b') ?? [])].map(
    (name) => name.textContent
  )
const field = (label: string) =>
  screen.getByLabelText<HTMLInputElement>(label, { selector: 'input, select' })
const type = (label: string, value: string) => fireEvent.change(field(label), { target: { value } })
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }))
const tab = (name: string) => fireEvent.click(screen.getByRole('tab', { name }))
const shownTab = () => screen.getByRole('tab', { selected: true }).textContent
const key = (name: string) => fireEvent.keyDown(screen.getByTestId('sheet'), { key: name })
const rail = (name: RegExp) =>
  within(screen.getByRole('navigation', { name: 'Thèmes' })).queryByRole('button', { name })
const quit = async (label: string) => {
  fireEvent.blur(field(label))
  await act(() => new Promise((resolve) => setTimeout(resolve, 5)))
}
const undo = async (say: unknown = toast.success) => {
  const options = vi.mocked(say as typeof toast).mock.calls.at(-1)?.[1]
  await act(async () => (options?.action as { onClick: () => void }).onClick())
}
const written = () => service.updateQuestion.mock.calls.map(([, saved]) => saved)

describe('La fiche', () => {
  it('s’ouvre au crayon, s’enregistre au champ quitté, et « Annuler » remet l’ancienne', async () => {
    await open([done('a'), done('b')])
    click('Modifier Film a')
    expect(field('Réponse').value).toBe('Film a')
    await quit('Réponse')
    expect(service.updateQuestion).not.toHaveBeenCalled()
    type('Réponse', 'Alien')
    await quit('Réponse')
    expect(written()).toEqual([expect.objectContaining({ id: 'a', answer: 'Alien' })])
    expect(names()).toContain('Alien')
    await undo()
    expect(written().at(-1).answer).toBe('Film a')
    expect(field('Réponse').value).toBe('Film a')
  })

  it('un titre accepté ajouté à un son est aussitôt dans la fiche des autres sons de l’œuvre', async () => {
    const sound = (id: string) => done(id, { answer: 'Alien', fields: { year: '1979' } })
    await open([sound('a'), sound('b')])
    service.updateQuestion.mockImplementation(async (_key, saved) => ({
      ...saved,
      siblings: [{ ...sound('b'), aliases: saved.aliases, updatedAt: 'neuf' }],
    }))
    fireEvent.click(screen.getByRole('button', { name: 'Déplier Alien' }))
    fireEvent.click(screen.getAllByRole('button', { name: 'Modifier Alien' })[0])
    tab('Détails')
    type('Aussi accepté', 'Le Huitième Passager')
    await quit('Aussi accepté')
    expect(vi.mocked(toast.success).mock.calls.at(-1)?.[0]).toBe('« Alien » enregistré · 2 sons')
    key('Escape')
    fireEvent.click(screen.getAllByRole('button', { name: 'Modifier Alien' })[1])
    tab('Détails')
    expect(screen.getByText('Le Huitième Passager')).toBeTruthy()
    type('Indice', 'Espace')
    await quit('Indice')
    expect(written().at(-1)).toMatchObject({ id: 'b', updatedAt: 'neuf', hint: 'Espace' })
  })

  it('fermer garde la saisie ; les flèches passent au son d’à côté', async () => {
    await open([done('a'), done('b')])
    click('Modifier Film a')
    type('Année', '1979')
    key('ArrowDown')
    await waitFor(() => expect(field('Réponse').value).toBe('Film b'))
    expect(written()[0]).toMatchObject({ id: 'a', fields: { year: '1979' }, tags: ['Avant 1980'] })
    key('Escape')
    expect(screen.queryByTestId('sheet')).toBeNull()
  })

  it('un refus du serveur garde la saisie, même la fiche fermée', async () => {
    service.updateQuestion.mockRejectedValue(new Error('refusé'))
    await open([done('a'), done('b')])
    click('Modifier Film a')
    type('Réponse', 'Alien')
    await quit('Réponse')
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('refusé'))
    expect(field('Réponse').value).toBe('Alien')
  })

  it('modifié ailleurs : rien n’est écrasé, « Recharger » relit la banque', async () => {
    service.updateQuestion.mockRejectedValue(Object.assign(new Error('x'), { status: 409 }))
    await open([done('a')])
    click('Modifier Film a')
    type('Réponse', 'Alien')
    await quit('Réponse')
    service.getAllQuestions.mockResolvedValue([done('a', { answer: 'Autre' })])
    await undo(toast.error)
    await waitFor(() => expect(field('Réponse').value).toBe('Autre'))
  })

  it('une réponse vide ou un lien incomplet ne s’enregistre pas', async () => {
    await open([done('a')])
    click('Modifier Film a')
    type('Réponse', ' ')
    await quit('Réponse')
    expect(toast.error).toHaveBeenCalledTimes(1)
    type('Réponse', 'Alien')
    tab('Extrait')
    type('Lien YouTube', 'https://youtu.be/abc')
    await quit('Lien YouTube')
    expect(toast.error).toHaveBeenLastCalledWith('Lien YouTube invalide.', expect.anything())
    expect(service.updateQuestion).not.toHaveBeenCalled()
  })

  it('un nouveau lien change la vidéo écoutée, sans attendre l’enregistrement', async () => {
    const loadVideoById = vi.fn()
    const Player = vi.fn(function (this: object, _mount: unknown, { events }: YT.PlayerOptions) {
      const does = { loadVideoById, destroy: vi.fn(), pauseVideo: vi.fn(), playVideo: vi.fn() }
      Object.assign(this, does, { setVolume: vi.fn(), mute: vi.fn(), unMute: vi.fn() })
      queueMicrotask(() => act(() => events?.onReady?.({ target: this } as never)))
    })
    vi.stubGlobal('YT', { Player })
    youtube.isReady = true
    await open([done('a')])
    click('Modifier Film a')
    tab('Extrait')
    click('Lecture')
    await act(async () => {})
    expect(Player.mock.calls[0][1].videoId).toBe(video('a'))

    type('Lien YouTube', 'https://youtu.be/abcdefghijk?t=12')
    await act(async () => {})
    expect(loadVideoById).toHaveBeenLastCalledWith('abcdefghijk', 12)
    await quit('Lien YouTube')
    await waitFor(() => expect(service.updateQuestion).toHaveBeenCalled())
    expect(loadVideoById).toHaveBeenCalledTimes(1)

    // En pause, rien ne repart : l'image du nouveau lien, et « Lecture » le joue
    click('Pause')
    type('Lien YouTube', 'https://youtu.be/lmnopqrstuv')
    await act(async () => {})
    expect(screen.queryByTestId('player')).toBeNull()
    click('Lecture')
    await act(async () => {})
    expect(Player.mock.calls.at(-1)?.[1].videoId).toBe('lmnopqrstuv')
    vi.unstubAllGlobals()
  })

  it('une autre vidéo garde la fiche et relit durée et volume', async () => {
    getYouTubeInfo.mockResolvedValue({ duration: 180 })
    await open([done('a', { startTime: 30 })])
    click('Modifier Film a')
    tab('Extrait')
    type('Lien YouTube', 'https://youtu.be/abcdefghijk')
    await act(async () => {})
    expect(screen.getByText('non mesuré')).toBeTruthy()
    await quit('Lien YouTube')
    await waitFor(() => expect(service.updateQuestion).toHaveBeenCalled())
    expect(written()[0]).toMatchObject({
      mediaUrl: 'https://www.youtube.com/watch?v=abcdefghijk',
      hint: 'x',
      startTime: 0,
      duration: 180,
    })
  })

  it('le volume se mesure, se règle, et revient au volume détecté', async () => {
    measureLoudness.mockResolvedValueOnce(-8.2)
    await open([done('a', { loudness: undefined })])
    click('Modifier Film a')
    await act(async () => {})
    tab('Extrait')
    click('Mesurer le volume')
    expect(await screen.findByText('-8,2 dB')).toBeTruthy()
    expect(field('Volume').value).toBe('100')
    type('Volume', '40')
    click('Revenir au volume détecté')
    expect(field('Volume').value).toBe('100')
  })

  it('une suggestion n’est pas enregistrée tant qu’on ne la retient pas', async () => {
    suggest.mockResolvedValue({
      ai: 'off',
      suggestions: [{ answer: 'Film a', fields: { year: '1979' }, source: 'Wikidata' }],
    })
    const bank = [done('a', { fields: {}, tags: [] }), done('b', { fields: {}, tags: [] })]
    await open(bank, { list: 'gaps' })
    fireEvent.click(screen.getAllByRole('button', { name: /^Année, / })[0])
    await act(async () => {})
    click('Suggérer la réponse')
    await waitFor(() => expect(field('Année').value).toBe('1979'))
    expect(field('Année').closest('[data-mark]')?.getAttribute('data-mark')).toBe('new')
    await quit('Réponse')
    expect(service.updateQuestion).not.toHaveBeenCalled()
    click('C’est bon')
    await waitFor(() => expect(field('Réponse').value).toBe('Film b'))
    expect(written()).toEqual([expect.objectContaining({ id: 'a', fields: { year: '1979' } })])
  })

  it('s’ouvre sur l’onglet où il manque quelque chose, sinon sur « Réponse »', async () => {
    issues.mockResolvedValue({ c: { key: 'c', status: 'dead' } })
    await open([done('a'), done('b', { hint: '' }), done('c')])
    for (const [name, wanted] of [
      ['a', 'Réponse'],
      ['b', 'Détails'],
      ['c', 'Extrait'],
    ]) {
      click(`Modifier Film ${name}`)
      expect(shownTab()).toBe(wanted)
      key('Escape')
    }
  })

  it('« C’est bon » (Entrée) enregistre et ferme ; sans réponse, il ramène au champ', async () => {
    await open([done('a')])
    click('Modifier Film a')
    type('Réponse', '')
    tab('Détails')
    key('Enter')
    expect(toast.error).toHaveBeenCalledWith('La réponse est obligatoire.', expect.anything())
    expect(shownTab()).toBe('Réponse')
    expect(document.activeElement).toBe(field('Réponse'))
    type('Réponse', 'Alien')
    fireEvent.submit(field('Réponse'))
    expect(screen.queryByTestId('sheet')).toBeNull()
    await waitFor(() => expect(names()).toEqual(['Alien']))
    expect(written()).toEqual([expect.objectContaining({ id: 'a', answer: 'Alien' })])
  })
})

describe('Les listes à traiter', () => {
  it('« À compléter » dit ce qui manque, et n’est là que s’il y en a', async () => {
    const first = await open([done('a')])
    expect(rail(/À compléter/)).toBeNull()
    first.unmount()
    await open([done('a'), q('b'), done('c', { hint: '' })])
    fireEvent.click(rail(/^À compléter/)!)
    expect(names()).toEqual(['Film b', 'Film c'])
    click(/^Année 1/)
    expect(names()).toEqual(['Film b'])
  })

  it('« À vérifier » : le plus signalé d’abord ; « C’est bon » passe au suivant', async () => {
    clearLinkIssue.mockResolvedValue(undefined)
    const flagged = (key: string, flags: number) => ({ key, status: 'ok', flags }) as LinkIssue
    issues.mockResolvedValue({ a: flagged('a', 1), b: flagged('b', 3) })
    await open([done('a'), done('b'), done('c')])
    fireEvent.click(rail(/^À vérifier/)!)
    expect(names()).toEqual(['Film b', 'Film a'])
    click(/^Écouter Film b/)
    expect(within(screen.getByTestId('sheet')).getByText('Signalé par 3 joueurs')).toBeTruthy()
    click('C’est bon')
    await waitFor(() => expect(field('Réponse').value).toBe('Film a'))
    expect(clearLinkIssue.mock.calls).toEqual([['b']])
  })

  it('la correction écrite en partie est déjà posée : « C’est bon » l’enregistre', async () => {
    clearLinkIssue.mockResolvedValue(undefined)
    const faults = { answer: 'Alien 2', sound: '' }
    issues.mockResolvedValue({ a: { key: 'a', status: 'ok', flags: 1, faults } as LinkIssue })
    await open([done('a'), done('b')])
    fireEvent.click(rail(/^À vérifier/)!)
    click(/^Écouter Film a/)
    expect(
      within(screen.getByTestId('sheet')).getByText('Signalé par 1 joueur · titre, son')
    ).toBeTruthy()
    expect(field('Réponse').value).toBe('Alien 2')
    expect(written()).toHaveLength(0)
    click('C’est bon')
    await waitFor(() => expect(written().map(({ answer }) => answer)).toEqual(['Alien 2']))
  })
})

describe('Plusieurs sons à la fois', () => {
  it('les range dans un thème, et « Annuler » les y remet', async () => {
    await open([done('a'), done('b'), done('c')])
    for (const name of ['Choisir Film a', 'Choisir Film b']) {
      fireEvent.click(screen.getByLabelText(name))
    }
    expect(screen.getByText('2 choisis')).toBeTruthy()
    fireEvent.change(screen.getByLabelText('Thème des sons choisis'), { target: { value: 'jeux' } })
    await waitFor(() => expect(toast.success).toHaveBeenCalled())
    expect(written().map(({ id, category }) => [id, category])).toEqual([
      ['a', 'jeux'],
      ['b', 'jeux'],
    ])
    await undo()
    await waitFor(() => expect(written()).toHaveLength(4))
    expect(
      written()
        .slice(2)
        .every(({ category }) => category === 'films')
    ).toBe(true)
  })

  it('les supprime ; « Annuler » les ressort de la corbeille', async () => {
    vi.mocked(restoreFromTrash).mockImplementation(async (id) => done(id))
    await open([done('a'), done('b'), done('c')])
    fireEvent.click(screen.getByLabelText('Choisir Film a'))
    fireEvent.click(screen.getByLabelText('Choisir Film b'))
    click('Supprimer')
    await waitFor(() => expect(names()).toEqual(['Film c']))
    expect(service.deleteQuestion.mock.calls).toEqual([['a'], ['b']])
    await undo(toast)
    await waitFor(() => expect(names()).toEqual(['Film a', 'Film b', 'Film c']))
  })
})

describe('Ajouter', () => {
  const paste = async (url: string) => {
    click('Ajouter')
    type('Lien YouTube, vidéo ou playlist', url)
    await act(() => new Promise((resolve) => setTimeout(resolve, 350)))
  }

  it('un lien ouvre la fiche ; il manque le thème, puis le son est ajouté', async () => {
    getYouTubeMetadata.mockResolvedValue({ title: 'Clip', videoId: video('n1'), thumbnailUrl: '' })
    await open([done('a')])
    await paste(`https://youtu.be/${video('n1')}`)
    expect(screen.getByRole('dialog', { name: 'Ajouter' })).toBeTruthy()
    type('Réponse', 'Alien')
    click('C’est bon')
    expect(toast.error).toHaveBeenCalledWith('Il manque le thème.', expect.anything())
    expect(service.addQuestion).not.toHaveBeenCalled()
    await waitFor(() => expect(document.activeElement).toBe(field('Thème')))
    type('Thème', 'films')
    click('C’est bon')
    expect(screen.queryByTestId('sheet')).toBeNull()
    await waitFor(() => expect(service.addQuestion).toHaveBeenCalledTimes(1))
    expect(service.addQuestion.mock.calls[0][0]).toMatchObject({
      answer: 'Alien',
      category: 'films',
    })
  })

  it('« À vérifier », erreur possible : valider, ou changer de vidéo, sort le son de la liste', async () => {
    const long = (id: string) => done(id, { category: 'animes-openings', duration: 241 })
    issues.mockResolvedValue({ e: { status: 'ok', flags: 1 } as LinkIssue })
    await open([long('a'), long('b'), long('c'), done('d', { duration: 241 }), done('e')])
    fireEvent.click(rail(/^À vérifier/)!)
    expect(names()).toEqual(['Film e', 'Film a', 'Film b', 'Film c'])
    click(/^Trop longs/)
    expect(names()).toEqual(['Film a', 'Film b', 'Film c'])
    click('Film a : c’est bon')
    await waitFor(() => expect(names()).toEqual(['Film b', 'Film c']))
    expect(written()[0]).toMatchObject({ id: 'a', checked: true, duration: 241 })

    // « C'est bon » le garde aussi, et passe au suivant
    fireEvent.click(screen.getByText('Film b'))
    await act(async () => {})
    expect(shownTab()).toBe('Extrait')
    expect(screen.getByText('Erreur possible · 4:01')).toBeTruthy()
    click('C’est bon')
    await waitFor(() => expect(names()).toEqual(['Film c']))
    expect(written()[1]).toMatchObject({ id: 'b', checked: true })

    getYouTubeInfo.mockResolvedValue({ duration: 90 })
    type('Lien YouTube', `https://youtu.be/${video('n1')}`)
    await waitFor(() => expect(screen.queryByText(/^Erreur possible ·/)).toBeNull())
    click('C’est bon')
    await waitFor(() => expect(names()).toEqual([]))
    expect(written()[2]).toMatchObject({ id: 'c', duration: 90 })
    expect(written()[2]).not.toHaveProperty('checked')
  })

  it('un ajout refusé garde la vidéo et sa réponse dans « Importer »', async () => {
    service.addQuestion.mockRejectedValueOnce(new Error('réseau coupé'))
    await open([done('a')])
    await paste(`https://youtu.be/${video('n1')}`)
    type('Réponse', 'Alien')
    type('Thème', 'films')
    click('C’est bon')
    await waitFor(() => expect(toast.error).toHaveBeenCalled())
    fireEvent.click(rail(/^Importer/)!)
    await waitFor(() => expect(names()).toEqual(['Alien']))
  })

  it('une vidéo déjà là le dit, sans rien charger', async () => {
    await open([done('a')])
    await paste(`https://youtu.be/${video('a')}`)
    expect(screen.getByText('Déjà dans la bibliothèque')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Écouter Film a' })).toBeTruthy()
    expect(getYouTubeMetadata).not.toHaveBeenCalled()
    type('Lien YouTube, vidéo ou playlist', 'https://youtu.be/abc')
    expect(screen.getByRole('alert').textContent).toBe('Lien YouTube invalide.')
  })

  it('la fiche dit si le son est déjà là, suggestions comprises, et le nomme', async () => {
    const halo = { category: 'chansons', answer: 'Halo', fields: { artist: 'Beyoncé' } }
    await open([done('a', halo), done('b')])
    await paste(`https://youtu.be/${video('n1')}`)
    const sheet = within(screen.getByTestId('sheet'))
    type('Réponse', 'halo')
    expect(sheet.getByText('1 son dans la bibliothèque')).toBeTruthy()
    type('Réponse', 'Alien')
    type('Thème', 'films')
    expect(sheet.getByText('Pas encore dans la bibliothèque')).toBeTruthy()
    type('Réponse', '')
    suggest.mockResolvedValue({
      ai: 'off',
      suggestions: [{ answer: 'Halo', fields: { artist: 'Beyonce' }, source: 'MusicBrainz' }],
    })
    type('Thème', 'chansons')
    await act(async () => {})
    // L'IA se paie : rien ne part sans un clic
    expect(suggest).not.toHaveBeenCalled()
    click('Suggérer la réponse')
    await waitFor(() => expect(sheet.getByText('Déjà dans la bibliothèque')).toBeTruthy())
    expect(sheet.getByRole('button', { name: 'Écouter Halo' }).textContent).toContain('Beyoncé')
  })

  it('une playlist remplit la liste, sans les vidéos déjà là ; n’ajoute que le complet', async () => {
    const found = ['a', 'n1', 'n2'].map((id) => ({
      videoId: video(id),
      videoUrl: `https://www.youtube.com/watch?v=${video(id)}`,
      title: `Vidéo ${id}`,
      thumbnailUrl: '',
    }))
    getPlaylistVideos.mockResolvedValue(found)
    await open([done('a')])
    await paste('https://www.youtube.com/playlist?list=PL1234567890')
    expect(screen.queryByTestId('sheet')).toBeNull()
    await waitFor(() => expect(names()).toEqual(['Sans réponse', 'Sans réponse']))
    fireEvent.click(screen.getAllByRole('button', { name: /^Écouter Vidéo n1/ })[0])
    await act(async () => {})
    type('Réponse', 'Alien')
    type('Thème', 'films')
    click('C’est bon')
    await waitFor(() => expect(service.addQuestion).toHaveBeenCalledTimes(1))
    expect(service.addQuestion.mock.calls[0][0]).toMatchObject({
      answer: 'Alien',
      category: 'films',
    })
    key('Escape')
    await waitFor(() => expect(names()).toEqual(['Sans réponse']))
  })
})
