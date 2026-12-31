import { describe, expect, it } from 'vitest'
import { NAV_ITEMS, destinationLabelFor, visibleNavItems } from '@/components/layout/navItems'

/**
 * IozyTest est une app voisine d'IozyCore (lot 234) : sa barre ne montre que
 * ses destinations, jamais celles de la collection, qu'on rejoint par la marque.
 */
describe('les destinations de l’app', () => {
  it('ne sont que les siennes : jouer, la bibliothèque, les amis, l’éditeur, les skins et les utilisateurs', () => {
    expect(NAV_ITEMS.map((item) => item.label)).toEqual([
      'Jouer',
      'Bibliothèque',
      'Amis',
      'Éditeur',
      'Skins',
      'Utilisateurs',
    ])
    expect(NAV_ITEMS.every((item) => !item.to.startsWith('/core'))).toBe(true)
  })

  it('allument « Jouer » sur l’invitation et le salon', () => {
    const jouer = NAV_ITEMS.find((item) => item.label === 'Jouer')!
    expect(['/', '/rejoindre/K7QF2M', '/salon/K7QF2M'].every((p) => jouer.activeWhen(p))).toBe(true)
    expect(jouer.activeWhen('/editeur')).toBe(false)
  })

  it('nomment la destination d’un lien retour', () => {
    expect(destinationLabelFor('/editeur/importer')).toEqual({ to: '/editeur', label: 'Éditeur' })
    expect(destinationLabelFor('/reglages')).toEqual({ to: '/reglages', label: 'Réglages' })
    expect(destinationLabelFor('/soirees/abc')).toEqual({ to: '/amis', label: 'Amis' })
    // Hors du menu, le Profil se nomme quand même
    expect(destinationLabelFor('/profil')).toEqual({ to: '/profil', label: 'Profil' })
  })
})

/** A-12 : l'entrée « Éditeur » n'apparaît que pour qui peut éditer la banque. */
describe('visibleNavItems', () => {
  it('montre Jouer, Bibliothèque et Amis à tous, l’éditeur à qui gère la banque, les utilisateurs à l’admin', () => {
    const everyone = ['Jouer', 'Bibliothèque', 'Amis']
    expect(visibleNavItems(undefined).map((i) => i.label)).toEqual(everyone)
    expect(visibleNavItems(false).map((i) => i.label)).toEqual(everyone)
    expect(visibleNavItems(true).map((i) => i.label)).toEqual([...everyone, 'Éditeur'])
    expect(visibleNavItems(true, true).map((i) => i.label)).toEqual([
      ...everyone,
      'Éditeur',
      'Skins',
      'Utilisateurs',
    ])
  })
})
