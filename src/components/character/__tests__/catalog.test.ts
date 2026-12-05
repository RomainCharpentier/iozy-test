/**
 * Chaque pièce du catalogue serveur a son calque côté client : une couleur dans sa table,
 * un cri dans `CATCHPHRASES`, ou un dessin qui change le personnage.
 */
import { describe, expect, it } from 'vitest'
// @ts-expect-error module JS du serveur, sans types
import { CHARACTER } from '../../../../server/domain/character.js'
import {
  AURAS,
  CATCHPHRASES,
  CHEERS,
  IDLES,
  CLOTH,
  DEFAULT_CHARACTER,
  HAIR,
  IRIS,
  SKIN,
  drawCharacter,
  type CharacterSlot,
} from '@/components/character/parts'

type Item = { id: string }
const catalog = CHARACTER as Record<CharacterSlot, Item[]>
const ids = (slot: CharacterSlot) => catalog[slot].map((item) => item.id)
const draw = (slot: CharacterSlot, id: string) =>
  drawCharacter({ ...DEFAULT_CHARACTER, [slot]: id }, { ids: 'x', crop: 'corps' })

describe('Catalogue du personnage', () => {
  it('les couleurs du serveur existent dans les tables du dessin', () => {
    for (const [slot, table] of [
      ['skin', SKIN],
      ['hairColor', HAIR],
      ['iris', IRIS],
      ['cloth', CLOTH],
    ] as const) {
      for (const id of ids(slot)) expect(table, `${slot}:${id}`).toHaveProperty(id)
    }
  })

  it('chaque cri a son texte', () => {
    for (const id of ids('catchphrase')) expect(CATCHPHRASES, id).toHaveProperty(id)
  })

  it('chaque pièce dessinée change le dessin', () => {
    const slots: CharacterSlot[] = [
      'hair',
      'eyes',
      'brows',
      'mouth',
      'marks',
      'outfit',
      'headwear',
      'glasses',
      'companion',
      'aura',
      'neck',
      'stance',
    ]
    for (const slot of slots) {
      const seen = new Set(ids(slot).map((id) => draw(slot, id)))
      expect(seen.size, slot).toBe(ids(slot).length)
    }
  })

  it('chaque animation du serveur est jouée par le client', () => {
    for (const id of ids('idle')) {
      if (id !== 'auto') expect(IDLES as readonly string[], `idle:${id}`).toContain(id)
    }
    for (const id of ids('cheer')) expect(CHEERS as readonly string[], `cheer:${id}`).toContain(id)
    for (const id of ids('aura')) expect(AURAS as readonly string[], `aura:${id}`).toContain(id)
  })

  it('une pastille (tête seule) ne porte jamais l’effet', () => {
    const head = drawCharacter({ ...DEFAULT_CHARACTER, aura: 'coeurs' }, { ids: 'x', crop: 'tete' })
    expect(head).not.toContain('pz-aura')
  })
})
