import { expect, it } from 'vitest'
import { freeId, wardrobeOf } from '@/pages/SkinWorkshopPage/wardrobe'
import type { CustomSkin } from '@/lib/avatar/customSkins'
import type { AvatarManifest } from '@/lib/avatar/manifest'
import type { ChibiCatalogEntry } from '@/services/accountService'

it('range chaque chroma sous sa tenue, avec les réglages de l’admin', () => {
  const palettes = [
    { id: 'origine' },
    { id: 'neon' },
    { id: 'rock', outfit: 'rock' },
    { id: 'minuit', outfit: 'rock' },
  ]
  const m = {
    id: 'pulsar',
    outfits: [{ id: 'studio', name: { fr: 'Studio' }, palettes }],
  } as unknown as AvatarManifest
  const entry = {
    id: 'pulsar',
    palettes: palettes.map((p, i) => ({ id: p.id, name: p.id, rarity: i ? 'rare' : null })),
  } as unknown as ChibiCatalogEntry
  const rows = wardrobeOf(m, entry, {
    skins: [{ avatar: 'pulsar', outfit: 'minuit', kind: 'chroma' } as CustomSkin],
    overrides: { 'pulsar:rock': { hidden: true } },
  })
  expect(rows.map((r) => [r.name, r.hidden, r.chromas.map((c) => c.id)])).toEqual([
    ['Studio', false, ['neon']],
    ['rock', true, ['neon', 'minuit']],
  ])
  expect(rows[1].chromas[1].custom?.kind).toBe('chroma')
})

it('tire du nom un id libre, accepté par le serveur', () => {
  expect(freeId('Épée d’Été', [])).toBe('epee-d-ete')
  expect(freeId('Rock', ['rock', 'rock-2'])).toBe('rock-3')
  for (const name of ['80s', '夜', 'Un nom vraiment très très long'])
    expect(freeId(name, [])).toMatch(/^[a-z][a-z0-9-]{1,23}$/)
})
