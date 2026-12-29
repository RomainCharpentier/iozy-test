import { describeThemes, universesOf } from '@/lib/game/universes'
import type { CategoryInfo } from '@/types'

const infos = [
  { id: 'films', name: 'Films' },
  { id: 'series', name: 'Séries' },
  { id: 'jeux', name: 'Jeux' },
  { id: 'manga', name: 'Mangas' },
] as CategoryInfo[]
const all = ['films', 'series', 'jeux', 'manga']

describe('univers', () => {
  it('garde les seuls thèmes de la banque ; un thème ajouté a sa place', () => {
    expect(universesOf(all, infos).map((u) => [u.name, u.categories])).toEqual([
      ['Films et séries', ['films', 'series']],
      ['Jeux vidéo', ['jeux']],
      ['Mangas', ['manga']],
    ])
  })

  it('films animés et YouTubeurs rejoignent leur univers', () => {
    const ids = ['chansons', 'youtubeurs', 'disney', 'films-animes']
    expect(universesOf(ids, []).map((u) => u.categories)).toEqual([
      ['chansons', 'youtubeurs'],
      ['disney', 'films-animes'],
    ])
  })

  it('dit les thèmes en peu de mots', () => {
    expect(describeThemes(all, all, infos)).toBe('Tous les thèmes')
    expect(describeThemes(['series', 'films'], all, infos)).toBe('Films et séries')
    expect(describeThemes(['films'], all, infos)).toBe('Films')
    expect(describeThemes(['films', 'jeux'], all, infos)).toBe('Films, Jeux')
    expect(describeThemes(['films', 'jeux', 'manga'], all, infos)).toBe('3 thèmes')
  })
})
