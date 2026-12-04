import { describe, expect, it } from 'vitest'
import { NAV_ITEMS, destinationLabelFor, visibleNavItems } from '@/components/layout/navItems'

/**
 * IozyTest est une app voisine d'IozyCore (lot 234) : sa barre ne montre que
 * ses destinations, jamais celles de la collection, qu'on rejoint par la marque.
 */
describe('les destinations de l’app', () => {
  it('ne sont que les siennes : jouer, et l’éditeur qui nourrit le jeu', () => {
    expect(NAV_ITEMS.map((item) => item.label)).toEqual(['Jouer', 'Éditeur'])
    expect(NAV_ITEMS.every((item) => !item.to.startsWith('/core'))).toBe(true)
  })

  it('allument « Jouer » sur les thèmes et le salon', () => {
    const jouer = NAV_ITEMS.find((item) => item.label === 'Jouer')!
    expect(['/', '/categories', '/room/create'].every((p) => jouer.activeWhen(p))).toBe(true)
    expect(jouer.activeWhen('/editor')).toBe(false)
  })

  it('nomment la destination d’un lien retour', () => {
    expect(destinationLabelFor('/editor/import-video')).toEqual({ to: '/editor', label: 'Éditeur' })
    expect(destinationLabelFor('/settings')).toEqual({ to: '/settings', label: 'Réglages' })
  })
})

/** A-12 : l'entrée « Éditeur » n'apparaît que pour qui peut éditer la banque. */
describe('visibleNavItems', () => {
  it('cache l’éditeur tant que le serveur n’a pas dit oui', () => {
    expect(visibleNavItems(undefined).map((i) => i.label)).toEqual(['Jouer'])
    expect(visibleNavItems(false).map((i) => i.label)).toEqual(['Jouer'])
  })

  it('montre l’éditeur à qui peut éditer', () => {
    expect(visibleNavItems(true).map((i) => i.label)).toEqual(['Jouer', 'Éditeur'])
  })
})
