import { describe, expect, it } from 'vitest'
import { NAV_ITEMS, destinationLabelFor, visibleNavItems } from '@/components/layout/navItems'

/**
 * IozyTest est une app voisine d'IozyCore (lot 234) : sa barre ne montre que
 * ses destinations, jamais celles de la collection, qu'on rejoint par la marque.
 */
describe('les destinations de l’app', () => {
  it('ne sont que les siennes : jouer, les packs qui nourrissent le jeu, les soirées (Q-13)', () => {
    expect(NAV_ITEMS.map((item) => item.label)).toEqual(['Jouer', 'Packs', 'Soirées'])
    expect(NAV_ITEMS.every((item) => !item.to.startsWith('/core'))).toBe(true)
  })

  it('allument « Jouer » sur l’invitation et le salon', () => {
    const jouer = NAV_ITEMS.find((item) => item.label === 'Jouer')!
    expect(['/', '/rejoindre/K7QF2M', '/salon/K7QF2M'].every((p) => jouer.activeWhen(p))).toBe(true)
    expect(jouer.activeWhen('/packs')).toBe(false)
  })

  it('nomment la destination d’un lien retour', () => {
    expect(destinationLabelFor('/packs/importer')).toEqual({ to: '/packs', label: 'Packs' })
    expect(destinationLabelFor('/reglages')).toEqual({ to: '/reglages', label: 'Réglages' })
  })
})

/** A-12 : l'entrée « Éditeur » n'apparaît que pour qui peut éditer la banque. */
describe('visibleNavItems', () => {
  it('montre les packs et les soirées à tous (aucune réponse, phases 5 et 7)', () => {
    const all = ['Jouer', 'Packs', 'Soirées']
    expect(visibleNavItems(undefined).map((i) => i.label)).toEqual(all)
    expect(visibleNavItems(false).map((i) => i.label)).toEqual(all)
    expect(visibleNavItems(true).map((i) => i.label)).toEqual(all)
  })
})
