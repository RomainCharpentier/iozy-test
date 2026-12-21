/**
 * « On joue ? » (UX-01) : le format, puis la partie rapide ouvre le salon ; le nom se
 * demande au premier geste qui en a besoin, jamais avant l'accueil.
 */
import { vi, beforeEach } from 'vitest'
import { forgetPrefs } from '@/lib/account/usePrefs'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import type { Question } from '@/types'

const { getAll, toastError } = vi.hoisted(() => ({ getAll: vi.fn(), toastError: vi.fn() }))

// Le client ne lit plus que le résumé public (F-02) : calculé ici depuis la banque factice
vi.mock('@/api', async () => {
  const { summaryOf } = await import('@/test/bankSummary')
  return {
    bankApi: { summary: () => getAll().then(summaryOf) },
    ApiError: class ApiError extends Error {},
  }
})
vi.mock('sonner', () => ({ toast: Object.assign(vi.fn(), { error: toastError }) }))
vi.mock('@/utils/sounds', () => ({
  soundManager: { playClick: vi.fn(), playStart: vi.fn(), setEnabled: vi.fn(), setVolume: vi.fn() },
}))

import HomePage from '@/pages/HomePage/HomePage'
import { GameProvider, useGameState } from '@/lib/game/GameContext'
import { settingsService } from '@/services/settingsService'

const q = (id: string, category: string): Question => ({
  id,
  category,
  type: 'video',
  mediaUrl: `https://youtu.be/${id}`,
  answer: id,
})

let lastState: ReturnType<typeof useGameState>['gameState'] = null

function Lobby() {
  const { gameState } = useGameState()
  lastState = gameState
  return <p>Salon ouvert</p>
}

function Where() {
  return <p data-testid="where">{useLocation().pathname}</p>
}

function renderHome(entry = '/') {
  return render(
    <GameProvider>
      <MemoryRouter initialEntries={[entry]}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/salon/nouveau" element={<Lobby />} />
          <Route path="/rejoindre/:code" element={<Where />} />
        </Routes>
      </MemoryRouter>
    </GameProvider>
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  lastState = null
  vi.spyOn(console, 'error').mockImplementation(() => {})
  settingsService.updateSetting('username', 'Romain')
  settingsService.updateSetting('gameFormat', 'soiree')
  localStorage.removeItem('iozytest-prefs')
  forgetPrefs()
})

describe('On joue ?', () => {
  it('dit combien d’extraits la partie rapide tire', async () => {
    getAll.mockResolvedValue({
      films: Array.from({ length: 24 }, (_, i) => q(`f${i}`, 'films')),
    })
    renderHome()
    expect(screen.getByRole('heading', { level: 1, name: 'On joue ?' })).toBeTruthy()
    expect(await screen.findByText('10 extraits tirés parmi 24')).toBeTruthy()
  })

  it('Partie rapide : un clic ouvre le salon, tous thèmes, 10 extraits, le joueur en hôte', async () => {
    getAll.mockResolvedValue({
      films: Array.from({ length: 12 }, (_, i) => q(`f${i}`, 'films')),
      animes: [q('a1', 'animes')],
    })
    renderHome()
    await screen.findByText(/parmi 13/)
    fireEvent.click(screen.getByRole('button', { name: /Partie rapide/ }))

    expect(await screen.findByText('Salon ouvert')).toBeTruthy()
    expect(lastState?.gameMode).toBe('online')
    expect(lastState?.questionCount).toBe(10)
    expect(lastState?.timeLimit).toBe(20)
    expect(lastState?.role).toBe('host')
    // Aucune question ne passe par le client : le serveur tire dans la banque (F-02)
    expect(lastState?.questions).toHaveLength(0)
    expect([...(lastState?.categories ?? [])].sort()).toEqual(['animes', 'films'])
    expect(lastState?.playerName).toBe('Romain')
    expect(lastState?.origin).toBe('quick')
  })

  it('un salon recommandé ouvre le salon sur ce seul thème', async () => {
    getAll.mockResolvedValue({
      films: Array.from({ length: 12 }, (_, i) => q(`f${i}`, 'films')),
      animes: Array.from({ length: 3 }, (_, i) => q(`a${i}`, 'animes')),
    })
    renderHome()
    fireEvent.click(await screen.findByRole('button', { name: /Jouer : Animes/ }))
    expect(await screen.findByText('Salon ouvert')).toBeTruthy()
    expect(lastState?.categories).toEqual(['animes'])
    expect(lastState?.questionCount).toBe(3)
  })

  it('une façon de jouer ouvre un salon préréglé sur toute la banque', async () => {
    getAll.mockResolvedValue({ films: [q('f1', 'films')], animes: [q('a1', 'animes')] })
    renderHome()
    fireEvent.click(await screen.findByRole('button', { name: 'Lancer : En équipes' }))
    expect(await screen.findByText('Salon ouvert')).toBeTruthy()
    expect(lastState?.preset).toEqual({ teams: 2 })
    expect([...(lastState?.categories ?? [])].sort()).toEqual(['animes', 'films'])
  })

  it('une partie enregistrée rouvre le salon avec ses thèmes, son nombre, son chrono et ses règles', async () => {
    localStorage.setItem(
      'iozytest-prefs',
      JSON.stringify({
        favoriteThemes: [],
        gameTypes: [
          {
            id: 'ciné',
            name: 'Ciné du dimanche',
            categories: ['films'],
            questionCount: 5,
            timeLimit: 15,
            teams: 2,
            rules: { mode: 'speed', attempts: 5 },
          },
        ],
      })
    )
    getAll.mockResolvedValue({
      films: Array.from({ length: 12 }, (_, i) => q(`f${i}`, 'films')),
      animes: [q('a1', 'animes')],
    })
    renderHome()
    fireEvent.click(await screen.findByRole('button', { name: 'Jouer : Ciné du dimanche' }))
    expect(await screen.findByText('Salon ouvert')).toBeTruthy()
    expect(lastState?.categories).toEqual(['films'])
    expect(lastState?.questionCount).toBe(5)
    expect(lastState?.timeLimit).toBe(15)
    expect(lastState?.preset?.teams).toBe(2)
    expect(lastState?.preset?.rules?.mode).toBe('speed')
  })

  it('un thème mis en préféré devient un salon « Tes thèmes »', async () => {
    getAll.mockResolvedValue({
      films: Array.from({ length: 12 }, (_, i) => q(`f${i}`, 'films')),
      animes: Array.from({ length: 3 }, (_, i) => q(`a${i}`, 'animes')),
    })
    renderHome()
    fireEvent.click(await screen.findByRole('button', { name: /Tes thèmes/ }))
    fireEvent.click(await screen.findByRole('button', { name: /Films/, pressed: false }))
    expect(await screen.findByTestId('foryou-mine')).toBeTruthy()
    expect(JSON.parse(localStorage.getItem('iozytest-prefs') ?? '{}').favoriteThemes).toEqual([
      'films',
    ])
  })

  it('ne compte pas les extraits sans thème, que la partie ne tire jamais', async () => {
    getAll.mockResolvedValue({
      films: [q('f1', 'films'), q('f2', 'films')],
      autres: [q('x', '')],
    })
    renderHome()
    expect(await screen.findByText('2 extraits tirés parmi 2')).toBeTruthy()
  })

  it('banque vide : pas de partie rapide, l’éditeur est proposé', async () => {
    getAll.mockResolvedValue({})
    renderHome()
    expect(
      await screen.findByText(/La banque est vide : ajoute des extraits dans l’éditeur./)
    ).toBeTruthy()
    expect(
      (screen.getByRole('button', { name: /Partie rapide/ }) as HTMLButtonElement).disabled
    ).toBe(true)
    expect(screen.getByRole('link', { name: 'Ouvrir l’éditeur' })).toBeTruthy()
  })

  it('banque injoignable : le clic retente puis prévient, sans ouvrir de salon', async () => {
    getAll.mockRejectedValue(new Error('réseau'))
    renderHome()
    await screen.findByText('La banque d’extraits ne répond pas pour l’instant.')
    fireEvent.click(screen.getByRole('button', { name: /Partie rapide/ }))
    await waitFor(() =>
      expect(toastError).toHaveBeenCalledWith(
        'La banque d’extraits ne répond pas. Réessaie dans un instant.'
      )
    )
    expect(getAll).toHaveBeenCalledTimes(2)
    expect(screen.queryByText('Salon ouvert')).toBeNull()
  })

  it('format Express : 5 extraits de 15 s, retenu sur l’appareil', async () => {
    getAll.mockResolvedValue({
      films: Array.from({ length: 12 }, (_, i) => q(`f${i}`, 'films')),
    })
    renderHome()
    await screen.findByText(/parmi 12/)
    fireEvent.click(screen.getByRole('radio', { name: /Express/ }))
    expect(settingsService.getSetting('gameFormat')).toBe('express')
    expect(screen.getByText('5 extraits tirés parmi 12')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /Partie rapide/ }))
    await screen.findByText('Salon ouvert')
    expect(lastState?.questionCount).toBe(5)
    expect(lastState?.timeLimit).toBe(15)
  })

  it('sans nom : la feuille le demande au clic, puis le salon s’ouvre', async () => {
    settingsService.updateSetting('username', '')
    getAll.mockResolvedValue({ films: [q('f1', 'films'), q('f2', 'films')] })
    renderHome()
    // L'accueil s'affiche d'abord : aucune page avant lui
    await screen.findByText(/parmi 2/)
    fireEvent.click(screen.getByRole('button', { name: /Partie rapide/ }))
    const field = await screen.findByRole('textbox', { name: 'Ton nom de joueur' })
    fireEvent.change(field, { target: { value: 'Léa' } })
    fireEvent.click(screen.getByRole('button', { name: 'C’est parti' }))
    expect(await screen.findByText('Salon ouvert')).toBeTruthy()
    expect(lastState?.playerName).toBe('Léa')
    expect(settingsService.getSetting('username')).toBe('Léa')
  })

  it('fermer la feuille du nom rend le focus à « Partie rapide »', async () => {
    settingsService.updateSetting('username', '')
    getAll.mockResolvedValue({ films: [q('f1', 'films')] })
    renderHome()
    await screen.findByText(/parmi 1/)
    const quick = screen.getByRole('button', { name: /Partie rapide/ })
    quick.focus()
    fireEvent.click(quick)
    await screen.findByRole('textbox', { name: 'Ton nom de joueur' })
    fireEvent.click(screen.getByRole('button', { name: 'Fermer' }))
    await waitFor(() => expect(document.activeElement).toBe(quick))
  })

  it('rejoindre par code, sans souci de casse, mène à l’invitation', async () => {
    getAll.mockResolvedValue({ films: [q('f1', 'films')] })
    renderHome()
    fireEvent.change(screen.getByRole('textbox', { name: 'Code du salon' }), {
      target: { value: 'k7qf2m' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Rejoindre' }))
    expect((await screen.findByTestId('where')).textContent).toBe('/rejoindre/K7QF2M')
  })

  it('code incomplet : « Rejoindre » attend les 6 lettres et dit combien il en manque', async () => {
    getAll.mockResolvedValue({ films: [q('f1', 'films')] })
    renderHome()
    fireEvent.change(screen.getByRole('textbox', { name: 'Code du salon' }), {
      target: { value: 'k7' },
    })
    const join = screen.getByRole('button', { name: 'Rejoindre' }) as HTMLButtonElement
    expect(join.disabled).toBe(true)
    expect(screen.getByText('Il manque 4 lettres.')).toBeTruthy()
  })

  it('formats : un seul arrêt de tabulation, les flèches changent le choix', async () => {
    getAll.mockResolvedValue({ films: [q('f1', 'films')] })
    renderHome()
    const radios = screen.getAllByRole('radio')
    expect(radios.map((r) => r.tabIndex)).toEqual([-1, 0, -1])
    radios[1].focus()
    fireEvent.keyDown(screen.getByRole('radiogroup', { name: 'Format de la partie' }), {
      key: 'ArrowRight',
    })
    expect(settingsService.getSetting('gameFormat')).toBe('marathon')
  })

  it('ancien lien d’invitation (/?room=) : la page d’invitation', async () => {
    getAll.mockResolvedValue({})
    renderHome('/?room=abc234')
    expect((await screen.findByTestId('where')).textContent).toBe('/rejoindre/ABC234')
  })

  it('n’offre pas le choix des thèmes : il se fait à la création d’une partie', async () => {
    getAll.mockResolvedValue({ films: [q('f', 'films')] })
    renderHome()
    expect(screen.queryByRole('button', { name: /thèmes/i })).toBeNull()
  })
})
