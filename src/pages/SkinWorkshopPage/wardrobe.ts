import { byRarity, type ChibiCatalogEntry, type Rarity } from '@/services/accountService'
import type { CustomSkin, CustomSkins } from '@/lib/avatar/customSkins'
import type { AvatarManifest } from '@/lib/avatar/manifest'

export interface PieceRow {
  /** L'id de sa palette */
  id: string
  name: string
  /** null : la tenue dessinée, à tout le monde */
  rarity: Rarity | null
  hidden: boolean
  /** Ce que l'atelier en garde (skin, planche refaite ou chroma), sinon elle est du jeu */
  custom?: CustomSkin
}

export interface SkinRow extends PieceRow {
  chromas: PieceRow[]
}

/**
 * Les tenues d'un personnage (la dessinée d'abord) et les chromas de chacune : ceux de la
 * dessinée vont sur toutes, plus ceux faits pour elle. Nom et rareté
 * viennent du catalogue du serveur, réglages de l'admin compris.
 */
export function wardrobeOf(
  m: AvatarManifest,
  entry: ChibiCatalogEntry,
  { skins, overrides = {} }: CustomSkins
): SkinRow[] {
  const outfitOf = new Map(
    m.outfits[0].palettes.map((p) => [p.id, p.outfit ?? (p.accessory ? p.id : null)])
  )
  const rows = entry.palettes.map(({ id, name, rarity }) => ({
    id,
    name,
    rarity,
    hidden: overrides[`${m.id}:${id}`]?.hidden === true,
    custom: skins.find((s) => s.avatar === m.id && s.outfit === id),
  }))
  const [drawn, ...rest] = rows
  // la palette qui porte la tenue a son id ; une autre sur la même tenue en est un chroma
  const chromasOf = (outfit: string | null) =>
    rest.filter((r) => r.id !== outfit && (outfitOf.get(r.id) ?? null) === outfit)
  return [
    // Sa rareté est celle du personnage, pas d'un skin à régler
    { ...drawn, rarity: null, name: m.outfits[0].name.fr, chromas: chromasOf(null) },
    ...rest
      .filter((r) => outfitOf.get(r.id) === r.id)
      .sort(byRarity)
      .map((r) => ({ ...r, chromas: [...chromasOf(null), ...chromasOf(r.id)] })),
  ]
}

/** L'id d'une palette tiré de son nom (règle du serveur : lettre d'abord, 24 au plus), libre */
export function freeId(name: string, taken: Iterable<string>) {
  const slug = name
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
  const base = (/^[a-z]./.test(slug) ? slug : `skin-${slug}`).slice(0, 20)
  const used = new Set(taken)
  let id = base
  for (let n = 2; used.has(id); n++) id = `${base}-${n}`
  return id
}
