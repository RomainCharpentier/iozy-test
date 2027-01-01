/**
 * « On joue ? » : trois portes, « Rejouer », les thèmes ; le nom se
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
  soundManager: { play: vi.fn(), playIfQuiet: vi.fn(), setEnabled: vi.fn(), setVolume: vi.fn() },
}))

import HomePage from '@/pages/HomePage/HomePage'
import { GameProvider, useGameState } from '@/lib/game/GameContext'
import { rememberGame } from '@/lib/game/recentGames'
import { DEFAULT_RULES } from '@/lib/game/rules'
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
  localStorage.removeItem('iozytest-recent')
  forgetPrefs()
})

describe('On joue ?', () => {
  it('la scène : les deux personnages de droite sont tournés vers le centre', () => {
    getAll.mockResolvedValue({})
    const { container } = renderHome()
    const figures = [...container.querySelectorAll('[data-figure]')]
    expect(figures.map((f) => !!f.querySelector('[class*="mirrored"]'))).toEqual([
      false,
      false,
      false,
      true,
      true,
    ])
  })

  it('« Créer un salon » : un clic ouvre le salon, tous thèmes, 10 extraits, le joueur en hôte', async () => {
    getAll.mockResolvedValue({
      films: Array.from({ length: 12 }, (_, i) => q(`f${i}`, 'films')),
      animes: [q('a1', 'animes')],
    })
    renderHome()
    fireEvent.click(screen.getByRole('button', { name: /Créer un salon/ }))

    expect(await screen.findByText('Salon ouvert')).toBeTruthy()
    expect(lastState?.gameMode).toBe('online')
    expect(lastState?.questionCount).toBe(10)
    expect(lastState?.timeLimit).toBe(20)
    expect(lastState?.role).toBe('host')
    // Aucune question ne passe par le client : le serveur tire dans la banque (F-02)
    expect(lastState?.questions).toHaveLength(0)
    expect([...(lastState?.categories ?? [])].sort()).toEqual(['animes', 'films'])
    expect(lastState?.playerName).toBe('Romain')
  })

  it('un thème ouvre le salon sur ce seul thème', async () => {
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

  it('« En solo » : une partie fermée, au format retenu sur l’appareil', async () => {
    settingsService.updateSetting('gameFormat', 'express')
    getAll.mockResolvedValue({
      films: Array.from({ length: 12 }, (_, i) => q(`f${i}`, 'films')),
    })
    renderHome()
    await screen.findByRole('button', { name: /Jouer : Films/ })
    fireEvent.click(screen.getByRole('button', { name: 'Jouer en solo' }))
    expect(await screen.findByText('Salon ouvert')).toBeTruthy()
    expect(lastState?.preset).toEqual({ solo: true, lateJoin: false })
    expect(lastState?.questionCount).toBe(5)
    expect(lastState?.timeLimit).toBe(15)
  })

  it('« Rejouer » : absent au début, puis la dernière partie avec ses réglages', async () => {
    getAll.mockResolvedValue({
      films: Array.from({ length: 12 }, (_, i) => q(`f${i}`, 'films')),
      animes: [q('a1', 'animes')],
    })
    const first = renderHome()
    await screen.findByRole('button', { name: /Jouer : Films/ })
    expect(screen.queryByRole('heading', { name: 'Rejouer' })).toBeNull()
    first.unmount()

    const game = {
      categories: ['films'],
      questionCount: 8,
      timeLimit: 15,
      rules: { ...DEFAULT_RULES, mode: 'speed' as const },
      solo: true,
    }
    rememberGame({ ...game, categories: ['films', 'animes'], solo: false })
    rememberGame(game)
    rememberGame(game)
    renderHome()
    // La plus récente d'abord ; l'autre à un geste
    await screen.findByRole('button', { name: /Jouer : Films/ })
    fireEvent.click(screen.getByRole('button', { name: 'Partie plus ancienne' }))
    expect(screen.getByRole('button', { name: /Tous les thèmes, 8 extraits/ })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Partie plus récente' }))
    fireEvent.click(
      screen.getByRole('button', { name: 'Rejouer : Rapidité, Films, 8 extraits · En solo' })
    )
    expect(await screen.findByText('Salon ouvert')).toBeTruthy()
    expect(lastState?.categories).toEqual(['films'])
    expect(lastState?.questionCount).toBe(8)
    expect(lastState?.preset).toMatchObject({ solo: true, rules: { mode: 'speed' } })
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
    fireEvent.click(await screen.findByRole('button', { name: /Rejouer : Ciné/ }))
    expect(await screen.findByText('Salon ouvert')).toBeTruthy()
    expect(lastState?.categories).toEqual(['films'])
    expect(lastState?.questionCount).toBe(5)
    expect(lastState?.timeLimit).toBe(15)
    expect(lastState?.preset?.teams).toBe(2)
    expect(lastState?.preset?.rules?.mode).toBe('speed')
  })

  it('banque vide : pas de salon à créer, l’éditeur est proposé', async () => {
    getAll.mockResolvedValue({})
    renderHome()
    expect(await screen.findByText(/La banque est vide\./)).toBeTruthy()
    expect(
      (screen.getByRole('button', { name: /Créer un salon/ }) as HTMLButtonElement).disabled
    ).toBe(true)
    expect(screen.getByRole('link', { name: 'Ouvrir la bibliothèque' })).toBeTruthy()
  })

  it('banque injoignable : le clic retente puis prévient, sans ouvrir de salon', async () => {
    getAll.mockRejectedValue(new Error('réseau'))
    renderHome()
    await screen.findByText('La banque d’extraits ne répond pas pour l’instant.')
    fireEvent.click(screen.getByRole('button', { name: /Créer un salon/ }))
    await waitFor(() =>
      expect(toastError).toHaveBeenCalledWith(
        'La banque d’extraits ne répond pas. Réessaie dans un instant.'
      )
    )
    expect(getAll).toHaveBeenCalledTimes(2)
    expect(screen.queryByText('Salon ouvert')).toBeNull()
  })

  it('sans nom : la feuille le demande au clic, puis le salon s’ouvre', async () => {
    settingsService.updateSetting('username', '')
    getAll.mockResolvedValue({ films: [q('f1', 'films'), q('f2', 'films')] })
    renderHome()
    // L'accueil s'affiche d'abord : aucune page avant lui
    fireEvent.click(screen.getByRole('button', { name: /Créer un salon/ }))
    const field = await screen.findByRole('textbox', { name: 'Ton nom de joueur' })
    fireEvent.change(field, { target: { value: 'Léa' } })
    fireEvent.click(screen.getByRole('button', { name: 'C’est parti' }))
    expect(await screen.findByText('Salon ouvert')).toBeTruthy()
    expect(lastState?.playerName).toBe('Léa')
    expect(settingsService.getSetting('username')).toBe('Léa')
  })

  it('fermer la feuille du nom rend le focus à « Créer un salon »', async () => {
    settingsService.updateSetting('username', '')
    getAll.mockResolvedValue({ films: [q('f1', 'films')] })
    renderHome()
    const quick = screen.getByRole('button', { name: /Créer un salon/ })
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
    expect(screen.getByText('Encore 4 lettres')).toBeTruthy()
  })

  it('ancien lien d’invitation (/?room=) : la page d’invitation', async () => {
    getAll.mockResolvedValue({})
    renderHome('/?room=abc234')
    expect((await screen.findByTestId('where')).textContent).toBe('/rejoindre/ABC234')
  })
})
