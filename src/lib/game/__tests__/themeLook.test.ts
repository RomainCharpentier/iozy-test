import { afterEach, describe, expect, it } from 'vitest'
import { Clapperboard, Rocket, Tag } from 'lucide-react'
import { rememberThemes } from '@/lib/game/knownThemes'
import { themeLookOf } from '@/lib/game/themeLook'

afterEach(() => rememberThemes([]))

describe('themeLookOf', () => {
  it('un thème ajouté prend l’icône et le ton choisis, ses sous-thèmes aussi', () => {
    expect(themeLookOf('musique-rap').Icon).toBe(Tag)
    rememberThemes([{ id: 'musique-rap', name: 'Rap', icon: 'rocket', tone: 'amber' }])
    for (const id of ['musique-rap', 'musique-rap:Années 90']) {
      expect(themeLookOf(id)).toMatchObject({
        Icon: Rocket,
        tone: 'var(--tone-amber)',
        decor: 'ambre',
      })
    }
  })

  it('un thème d’origine garde son décor tant que son ton ne change pas', () => {
    const before = themeLookOf('films')
    rememberThemes([{ id: 'films', name: 'Films', icon: 'clap', tone: 'amber' }])
    expect(themeLookOf('films')).toEqual(before)
    // Une icône que cette version ne connaît pas
    rememberThemes([{ id: 'films', name: 'Films', icon: 'inconnue', tone: 'green' }])
    expect(themeLookOf('films')).toMatchObject({ Icon: Clapperboard, decor: 'vert' })
  })
})
